import { QueryClient, QueryClientProvider, onlineManager } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, act } from "@testing-library/react";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
const { getPublicStalls, getPublicStallStock, purchasePlayerStallItem } = vi.hoisted(() => ({
  getPublicStalls: vi.fn(),
  getPublicStallStock: vi.fn(),
  purchasePlayerStallItem: vi.fn(),
}));
vi.mock("@/lib/public-stall-service", () => ({
  getPublicStalls,
  publicStallKey: (id: string, category: string | null = null) => [
    "publicPlayerStalls",
    id,
    category,
  ],
}));
vi.mock("@/lib/market-stall-service", () => ({
  getPublicStallStock,
  purchasePlayerStallItem,
  STALL_CATEGORY_OPTIONS: [
    { id: "groceries", label: "Foodstuff & Agricultural Produce" },
    { id: "fish", label: "Fresh Fish, Meat & Protein" },
    { id: "hospitality", label: "Street Food & Quick-Bite Vendors" },
    { id: "fabrics", label: "Fabrics, Fashion & Cultural Attire" },
    { id: "phones", label: "Electronics, Phone Accessories & Repairs" },
    { id: "household", label: "Household Goods, Plastics & Hardware" },
  ],
}));
import { PublicStallDirectory } from "@/components/game/phone/PublicStallDirectory";
const a = "11111111-1111-4111-8111-111111111111",
  b = "22222222-2222-4222-8222-222222222222";
const row = {
  id: a,
  ownerName: "Bisi",
  name: "Bisi's beads",
  goods: "Handmade beads",
  category: "household",
};
const client = () => {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: Infinity } },
  });
  qc.setQueryData(["wallet"], { balance: 10000 });
  return qc;
};
const wrap = (id = a, c = client()) => (
  <QueryClientProvider client={c}>
    <PublicStallDirectory key={id} accountId={id} />
  </QueryClientProvider>
);
beforeEach(() => {
  getPublicStalls.mockReset().mockResolvedValue({ items: [row], nextCursor: null });
  getPublicStallStock.mockReset().mockResolvedValue([
    {
      id: b,
      itemId: b,
      name: "Beaded bracelet",
      description: "Handmade",
      priceMinor: 500,
      quantity: 3,
    },
  ]);
  purchasePlayerStallItem.mockReset().mockResolvedValue({
    stallItemId: b,
    itemId: b,
    itemName: "Beaded bracelet",
    quantity: 1,
    totalMinor: 500,
    buyerBalance: 9500,
    sellerBalance: 10500,
    remainingStock: 2,
    duplicate: false,
  });
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  onlineManager.setOnline(true);
});
afterEach(() => {
  vi.restoreAllMocks();
  onlineManager.setOnline(true);
});
it("renders read-only signs and loads another page without owner actions", async () => {
  getPublicStalls
    .mockResolvedValueOnce({ items: [row], nextCursor: a })
    .mockResolvedValue({ items: [{ ...row, id: b, name: "Craft corner" }], nextCursor: null });
  render(wrap());
  expect(await screen.findByText("Bisi's beads")).toBeInTheDocument();
  expect(screen.getByText("Owner: Bisi")).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: /save|claim|buy|open|close/i }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Load more stalls" }));
  expect(await screen.findByText("Craft corner")).toBeInTheDocument();
  expect(getPublicStalls).toHaveBeenLastCalledWith(a, a, null);
});
it("shows empty listings and error/retry states", async () => {
  getPublicStalls
    .mockRejectedValueOnce(new Error("Unavailable"))
    .mockResolvedValue({ items: [], nextCursor: null });
  render(wrap());
  expect(await screen.findByRole("alert")).toHaveTextContent("Unavailable");
  fireEvent.click(screen.getByRole("button", { name: "Retry stalls" }));
  expect(await screen.findByText("No other player stalls are open right now")).toBeInTheDocument();
});
it("retains cached listings offline and disables requests", async () => {
  render(wrap());
  await screen.findByText("Bisi's beads");
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  act(() => window.dispatchEvent(new Event("offline")));
  expect(screen.getByRole("status")).toHaveTextContent("cached listings");
  expect(getPublicStalls).toHaveBeenCalledTimes(1);
});
it("does not show another account's cached page while the new query loads", async () => {
  const c = client();
  const view = render(wrap(a, c));
  await screen.findByText("Bisi's beads");
  getPublicStalls.mockImplementation(() => new Promise(() => {}));
  view.rerender(wrap(b, c));
  expect(screen.queryByText("Bisi's beads")).not.toBeInTheDocument();
  await waitFor(() => expect(getPublicStalls).toHaveBeenLastCalledWith(b, null, null));
});
it("does not poll while hidden and refreshes after becoming visible", async () => {
  const visible = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  render(wrap());
  expect(getPublicStalls).not.toHaveBeenCalled();
  visible.mockReturnValue("visible");
  act(() => document.dispatchEvent(new Event("visibilitychange")));
  expect(await screen.findByText("Bisi's beads")).toBeInTheDocument();
});

it("searches stalls by name, owner or goods and lists town vendors with them", async () => {
  render(
    <QueryClientProvider client={client()}>
      <PublicStallDirectory
        accountId={a}
        townVendors={[
          {
            id: "v1",
            name: "Aunty Bisi Fabrics",
            goods: "Adire and Ankara",
            status: "open",
            visitor_count: 14,
          },
        ]}
      />
    </QueryClientProvider>,
  );
  expect(await screen.findByText("Bisi's beads")).toBeInTheDocument();
  expect(screen.getByText("Aunty Bisi Fabrics")).toBeInTheDocument();
  const search = screen.getByRole("searchbox", { name: "Search stalls" });
  fireEvent.change(search, { target: { value: "handmade" } });
  expect(screen.getByText("Bisi's beads")).toBeInTheDocument();
  expect(screen.queryByText("Aunty Bisi Fabrics")).not.toBeInTheDocument();
  fireEvent.change(search, { target: { value: "zzz" } });
  expect(screen.getByText("No stalls match your search.")).toBeInTheDocument();
  expect(screen.queryByText("Bisi's beads")).not.toBeInTheDocument();
});
it("loads public stock and purchases without exposing owner controls", async () => {
  render(wrap());
  await screen.findByText("Bisi's beads");
  fireEvent.click(screen.getByRole("button", { name: "View stock" }));
  expect(await screen.findByText("Beaded bracelet")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Buy" })).toBeEnabled();
  expect(
    screen.queryByRole("button", { name: /price|stock quantity|remove/i }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Buy" }));
  await waitFor(() => {
    const [input] = purchasePlayerStallItem.mock.calls[0] ?? [];
    expect(input).toMatchObject({
      stallItemId: b,
      quantity: 1,
      requestId: expect.any(String),
    });
  });
});

it("shows the total and blocks fractional quantities and orders above the wallet balance", async () => {
  const c = client();
  c.setQueryData(["wallet"], { balance: 800 });
  render(wrap(a, c));
  await screen.findByText("Bisi's beads");
  fireEvent.click(screen.getByRole("button", { name: "View stock" }));
  const quantity = await screen.findByRole("spinbutton", { name: "Quantity of Beaded bracelet" });
  fireEvent.change(quantity, { target: { value: "1.5" } });
  expect(screen.getByRole("button", { name: "Buy" })).toBeDisabled();
  fireEvent.change(quantity, { target: { value: "2" } });
  expect(screen.getByText("₦1,000", { exact: true })).toBeInTheDocument();
  expect(screen.getByText("You do not have enough cash.")).toBeInTheDocument();
  expect(purchasePlayerStallItem).not.toHaveBeenCalled();
});
