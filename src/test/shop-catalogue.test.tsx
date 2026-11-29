import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ShopCatalogue } from "@/components/game/ShopCatalogue";

const actions = vi.hoisted(() => ({ purchase: vi.fn(), sale: vi.fn() }));
vi.mock("@/lib/game", () => {
  const query = (key: string) => () => ({
    queryKey: [key],
    queryFn: () => Promise.reject(Error("Unavailable")),
  });
  return {
    q: {
      character: query("character"),
      wallet: query("wallet"),
      shopItems: query("shopItems"),
      inventory: query("inventory"),
      locations: query("locations"),
      equipment: query("equipment"),
    },
    formatNaira: (amount: number) => `₦${amount}`,
    rpc: { purchaseShopItem: actions.purchase, sellInventoryItem: actions.sale },
    useGameAction: (action: typeof actions.purchase) => ({ mutateAsync: action }),
  };
});
vi.mock("@/hooks/use-world-clock", () => ({
  useWorldClock: () => ({ data: { hour: 12 } }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: string }) => <a href="/map">{children}</a>,
}));

const local = {
  id: "local",
  slug: "food-mart",
  name: "Food Mart",
  location_id: "town",
  is_open: true,
  opening_hour: 8,
  closing_hour: 21,
};
const item = {
  id: "rice",
  slug: "rice",
  name: "Rice",
  description: "Local rice",
  buy_price: 400,
  sell_price: 100,
  stackable: true,
  max_stack: 10,
  sellable: true,
};
const offer = {
  id: "rice-offer",
  item_id: item.id,
  item,
  minimum_quantity: 2,
  stock: 6,
  shop_id: local.id,
  shop: local,
};

function renderCatalogue({
  location = "town",
  quantity = 6,
  shopOffers = [offer],
  equipment = [],
  cash = 3000,
}: {
  location?: string | null;
  quantity?: number;
  shopOffers?: (typeof offer)[];
  equipment?: { item_id: string }[];
  cash?: number;
} = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  client.setQueryData(["character"], { current_location_id: location });
  client.setQueryData(["wallet"], { balance: cash });
  client.setQueryData(["shopItems"], shopOffers);
  client.setQueryData(
    ["inventory"],
    quantity ? [{ item, item_id: item.id, quantity, id: "bag-rice" }] : [],
  );
  client.setQueryData(["equipment"], equipment);
  client.setQueryData(["locations"], [{ id: "town", name: "Osogbo" }]);
  render(
    <QueryClientProvider client={client}>
      <ShopCatalogue compact />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  actions.purchase.mockResolvedValue({});
  actions.sale.mockResolvedValue({});
});

describe("shared shop catalogue", () => {
  it("uses the remaining bag capacity and holds the purchase button through the request", async () => {
    let release: () => void = () => {};
    actions.purchase.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );
    renderCatalogue();
    const quantity = screen.getByRole("spinbutton", { name: "Quantity for Rice" });
    expect(quantity).toHaveAttribute("max", "4");
    fireEvent.change(quantity, { target: { value: "5" } });
    expect(screen.getByRole("button", { name: "Buy Rice" })).toBeDisabled();
    fireEvent.change(quantity, { target: { value: "4" } });
    fireEvent.click(screen.getByRole("button", { name: "Buy Rice" }));
    expect(screen.getByRole("button", { name: "Buying Rice" })).toBeDisabled();
    expect(actions.purchase).toHaveBeenCalledTimes(1);
    expect(actions.purchase).toHaveBeenCalledWith({
      shopItemId: "rice-offer",
      quantity: 4,
      requestId: expect.any(String),
    });
    release();
    await waitFor(() => expect(screen.getByRole("button", { name: "Buy Rice" })).toBeEnabled());
  });

  it("shows closed offers and hides shops outside the saved location", () => {
    renderCatalogue({
      shopOffers: [
        { ...offer, shop: { ...local, opening_hour: 19, closing_hour: 22 } },
        {
          ...offer,
          id: "remote",
          shop: { ...local, location_id: "elsewhere", name: "Remote Shop" },
        },
      ],
    });
    expect(screen.getByText("Shop closed · opens at 19:00.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Buy Rice" })).toBeDisabled();
    expect(screen.queryByText("Remote Shop")).not.toBeInTheDocument();
  });

  it("routes sales to a matching local shop and blocks equipped items", async () => {
    const unrelated = {
      ...offer,
      id: "salt-offer",
      item_id: "salt",
      shop_id: "salt",
      item: { ...item, name: "Salt" },
      shop: { ...local, id: "salt", name: "Salt Shop" },
    };
    renderCatalogue({ shopOffers: [unrelated, offer] });
    const sell = screen.getByRole("region", { name: "Sell from your bag" });
    fireEvent.click(within(sell).getByRole("button", { name: "Sell one Rice" }));
    await waitFor(() =>
      expect(actions.sale).toHaveBeenCalledWith({
        shopId: local.id,
        inventoryId: "bag-rice",
        quantity: 1,
      }),
    );
  });

  it("gives equipped items a clear sale restriction", () => {
    renderCatalogue({ equipment: [{ item_id: "rice" }] });
    expect(screen.getByText("Unequip to sell")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sell one Rice" })).not.toBeInTheDocument();
  });

  it("explains insufficient cash and preserves the quantity if the server rejects a purchase", async () => {
    renderCatalogue({ cash: 900, quantity: 0 });
    const quantity = screen.getByRole("spinbutton", { name: "Quantity for Rice" });
    fireEvent.change(quantity, { target: { value: "3" } });
    expect(screen.getByText("You do not have enough cash.")).toBeInTheDocument();
    fireEvent.change(quantity, { target: { value: "2" } });
    actions.purchase.mockRejectedValueOnce(Error("Stock changed. Try again."));
    fireEvent.click(screen.getByRole("button", { name: "Buy Rice" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Stock changed. Try again.");
    expect(quantity).toHaveValue(2);
  });

  it("keeps cached offers visible and blocks transactions while offline", () => {
    renderCatalogue();
    try {
      act(() => onlineManager.setOnline(false));
      expect(screen.getByRole("heading", { name: "Rice" })).toBeInTheDocument();
      expect(screen.getByText("Offline. Reconnect to buy or sell.")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Buy Rice" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Sell one Rice" })).toBeDisabled();
    } finally {
      act(() => onlineManager.setOnline(true));
    }
  });

  it("offers a map link instead of listing every shop when location is missing", () => {
    renderCatalogue({ location: null });
    expect(screen.getByRole("link", { name: "Open map" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Buy Rice" })).not.toBeInTheDocument();
  });
});
