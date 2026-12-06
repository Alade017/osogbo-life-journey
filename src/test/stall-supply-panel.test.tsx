import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { buy, listSuppliers, marketStock, overview, travel } = vi.hoisted(() => ({
  buy: vi.fn(),
  listSuppliers: vi.fn(),
  marketStock: vi.fn(),
  overview: vi.fn(),
  travel: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    params,
    children,
  }: {
    to: string;
    params: { slug: string };
    children: React.ReactNode;
  }) => <a href={to.replace("$slug", params.slug)}>{children}</a>,
}));

vi.mock("@/lib/game", () => ({
  formatNaira: (n: number) => `₦${n.toLocaleString("en-NG")}`,
  q: {
    wallet: () => ({ queryKey: ["wallet"] }),
    inventory: () => ({ queryKey: ["inventory"] }),
    character: () => ({ queryKey: ["character"] }),
  },
  rpc: { travelToLocation: travel },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/stall-supply-service", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/stall-supply-service")>();
  return {
    ...actual,
    buyStallSupply: buy,
    listStallSuppliers: listSuppliers,
    getMyMarketStock: marketStock,
    getMyStallOverview: overview,
  };
});

import { StallSupplyPanel } from "@/components/game/phone/StallSupplyPanel";

const phone = {
  itemId: "phone-1",
  name: "Phone",
  retailPrice: 30000,
  bulkPrice: 27000,
  stock: 120,
  stackable: false,
  maxStack: 1,
};

function supplier(
  overrides: Partial<{ atLocation: boolean; isOpen: boolean; goods: never[] }> = {},
) {
  return {
    id: "sup-1",
    slug: "oja-oba-electronics-depot",
    name: "Oja-Oba Electronics Depot",
    category: "phones",
    locationId: "loc-1",
    openHour: 8,
    closeHour: 20,
    isOpen: true,
    atLocation: true,
    goods: [phone],
    ...overrides,
  };
}

let client: QueryClient;
function setup(supplierSlug?: string) {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <StallSupplyPanel {...(supplierSlug && { supplierSlug })} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  marketStock.mockResolvedValue({ stock: [], inTransit: [] });
  overview.mockResolvedValue({ hasStall: false });
  travel.mockResolvedValue({ location: "Oja-Oba", mode: "danfo", fare: 300 });
  buy.mockResolvedValue({ mode: "bulk", item: "Phone", quantity: 30, duplicate: false });
});

afterEach(() => {
  cleanup();
  client?.clear();
});

describe("stock supplier panel", () => {
  it("shows only the mill’s catalogue when opened from the trade counter", async () => {
    listSuppliers.mockResolvedValue([
      supplier(),
      {
        ...supplier(),
        id: "sup-fabric",
        slug: "oja-oba-fabric-mill",
        name: "Oja-Oba Fabric Mill",
        category: "fabrics",
        goods: [{ ...phone, itemId: "adire-cotton", name: "Adire Cotton" }],
      },
    ]);
    setup("oja-oba-fabric-mill");
    expect(await screen.findByText("Oja-Oba Fabric Mill")).toBeInTheDocument();
    expect(screen.queryByText("Oja-Oba Electronics Depot")).not.toBeInTheDocument();
    expect(overview).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Order bulk stock" }));
    await waitFor(() =>
      expect(buy.mock.calls[0]?.[0]).toEqual({
        supplierId: "sup-fabric",
        itemId: "adire-cotton",
        quantity: 30,
      }),
    );
  });

  it("opens the electronics depot from the supplier card after arrival", async () => {
    listSuppliers.mockResolvedValue([supplier()]);
    setup();
    expect(await screen.findByRole("link", { name: "Enter electronics depot" })).toHaveAttribute(
      "href",
      "/location/oja-oba-electronics-depot",
    );
  });

  it("explains when a depot has no stock to order", async () => {
    listSuppliers.mockResolvedValue([supplier({ goods: [] })]);
    setup();
    expect(await screen.findByText("Out of stock")).toBeInTheDocument();
    expect(screen.getByText(/restocks every morning/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Order bulk stock" })).not.toBeInTheDocument();
  });

  it("offers bulk ordering only, with no individual option", async () => {
    listSuppliers.mockResolvedValue([supplier()]);
    setup();
    expect(await screen.findByLabelText("Pieces of Phone to order")).toHaveValue("30");
    expect(screen.queryByLabelText("Buying mode for Phone")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Buy individually" })).not.toBeInTheDocument();
  });

  it("keeps the order button disabled below the 30-piece minimum", async () => {
    listSuppliers.mockResolvedValue([supplier()]);
    setup();
    fireEvent.change(await screen.findByLabelText("Pieces of Phone to order"), {
      target: { value: "29" },
    });
    expect(screen.getByRole("button", { name: "Order bulk stock" })).toBeDisabled();
  });

  it("sends a 30-piece bulk order and shows the fee in the total", async () => {
    listSuppliers.mockResolvedValue([supplier()]);
    setup();
    fireEvent.change(await screen.findByLabelText("Pieces of Phone to order"), {
      target: { value: "30" },
    });
    expect(screen.getByText(/includes ₦40,500 delivery fee/)).toBeInTheDocument();
    const button = screen.getByRole("button", { name: "Order bulk stock" });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(() => expect(buy).toHaveBeenCalled());
    expect(buy.mock.calls[0]?.[0]).toMatchObject({
      supplierId: "sup-1",
      itemId: "phone-1",
      quantity: 30,
    });
    expect(buy.mock.calls[0]?.[0]).not.toHaveProperty("mode");
  });

  it("keeps a cleared quantity empty and never shows a leading zero", async () => {
    listSuppliers.mockResolvedValue([supplier()]);
    setup();
    const quantity = (await screen.findByLabelText("Pieces of Phone to order")) as HTMLInputElement;
    fireEvent.change(quantity, { target: { value: "" } });
    expect(quantity.value).toBe("");
    expect(screen.getByRole("button", { name: "Order bulk stock" })).toBeDisabled();
    fireEvent.change(quantity, { target: { value: "0100" } });
    expect(quantity.value).toBe("100");
  });

  it("asks only for depots that sell the player's stall category", async () => {
    overview.mockResolvedValue({ hasStall: true, category: "phones" });
    listSuppliers.mockResolvedValue([supplier()]);
    setup();
    expect(await screen.findByText(/Depots that sell Electronics/)).toBeInTheDocument();
    expect(listSuppliers).toHaveBeenCalledWith("phones");
  });

  it("travels to a depot the player is not at", async () => {
    listSuppliers.mockResolvedValue([supplier({ atLocation: false })]);
    setup();
    fireEvent.click(
      await screen.findByRole("button", { name: "Travel to Oja-Oba Electronics Depot" }),
    );
    await waitFor(() => expect(travel).toHaveBeenCalled());
    expect(travel.mock.calls[0]?.[0]).toEqual({ locationId: "loc-1", mode: "danfo" });
  });

  it("blocks ordering when the player is not at the depot", async () => {
    listSuppliers.mockResolvedValue([supplier({ atLocation: false })]);
    setup();
    expect(await screen.findByText(/Travel here to order/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Order bulk stock" })).toBeDisabled();
  });
});
