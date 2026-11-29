import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { buy, listSuppliers, marketStock } = vi.hoisted(() => ({
  buy: vi.fn(),
  listSuppliers: vi.fn(),
  marketStock: vi.fn(),
}));

vi.mock("@/lib/game", () => ({
  formatNaira: (n: number) => `₦${n.toLocaleString("en-NG")}`,
  q: {
    wallet: () => ({ queryKey: ["wallet"] }),
    inventory: () => ({ queryKey: ["inventory"] }),
  },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/stall-supply-service", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/stall-supply-service")>();
  return {
    ...actual,
    buyStallSupply: buy,
    listStallSuppliers: listSuppliers,
    getMyMarketStock: marketStock,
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

function supplier(overrides: Partial<{ atLocation: boolean; isOpen: boolean }> = {}) {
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
function setup() {
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <StallSupplyPanel />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  marketStock.mockResolvedValue({ stock: [], inTransit: [] });
  buy.mockResolvedValue({ mode: "bulk", item: "Phone", quantity: 30, duplicate: false });
});

afterEach(() => {
  cleanup();
  client?.clear();
});

describe("stock supplier panel", () => {
  it("keeps the bulk button disabled below the 30-piece minimum", async () => {
    listSuppliers.mockResolvedValue([supplier()]);
    setup();
    fireEvent.change(await screen.findByLabelText("Buying mode for Phone"), {
      target: { value: "bulk" },
    });
    fireEvent.change(screen.getByLabelText("Quantity of Phone"), { target: { value: "29" } });
    expect(screen.getByRole("button", { name: "Buy in bulk" })).toBeDisabled();
  });

  it("sends a 30-piece bulk order and shows the fee in the total", async () => {
    listSuppliers.mockResolvedValue([supplier()]);
    setup();
    fireEvent.change(await screen.findByLabelText("Buying mode for Phone"), {
      target: { value: "bulk" },
    });
    fireEvent.change(screen.getByLabelText("Quantity of Phone"), { target: { value: "30" } });
    expect(screen.getByText(/includes ₦40,500 delivery/)).toBeInTheDocument();
    const button = screen.getByRole("button", { name: "Buy in bulk" });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(() => expect(buy).toHaveBeenCalled());
    expect(buy.mock.calls[0]?.[0]).toMatchObject({
      supplierId: "sup-1",
      itemId: "phone-1",
      mode: "bulk",
      quantity: 30,
    });
  });

  it("keeps a cleared quantity empty and never shows a leading zero", async () => {
    listSuppliers.mockResolvedValue([supplier()]);
    setup();
    fireEvent.change(await screen.findByLabelText("Buying mode for Phone"), {
      target: { value: "bulk" },
    });
    const quantity = screen.getByLabelText("Quantity of Phone") as HTMLInputElement;
    fireEvent.change(quantity, { target: { value: "" } });
    expect(quantity.value).toBe("");
    expect(screen.getByRole("button", { name: "Buy in bulk" })).toBeDisabled();
    fireEvent.change(quantity, { target: { value: "0100" } });
    expect(quantity.value).toBe("100");
  });

  it("blocks buying when the player is not at the supplier", async () => {
    listSuppliers.mockResolvedValue([supplier({ atLocation: false })]);
    setup();
    expect(await screen.findByText(/Travel here to buy/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Buy individually" })).toBeDisabled();
  });
});
