import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BusinessInvestmentApp } from "@/components/game/BusinessInvestmentApp";
const mock = vi.hoisted(() => ({ action: vi.fn(), market: vi.fn() }));
vi.mock("@/lib/game", () => ({
  formatNaira: (value: number) => `₦${value}`,
  q: {
    businessMarket: () => ({
      queryKey: ["businessInvestmentMarket"],
      queryFn: mock.market,
      retry: false,
    }),
  },
  rpc: { businessAction: mock.action },
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const empty = {
  businesses: [],
  companies: [],
  products: [],
  myCompanies: [],
  myInvestments: [],
  myCompanyInvestments: [],
};
function mount(mode: "company" | "invest") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <BusinessInvestmentApp mode={mode} />
    </QueryClientProvider>,
  );
}
describe("business and investment interface", () => {
  beforeEach(() => {
    mock.action.mockReset();
    mock.market.mockReset();
  });
  it("purchases through the service and retries with the identical command", async () => {
    mock.market.mockResolvedValue({
      ...empty,
      businesses: [
        {
          slug: "studio",
          name: "Studio",
          description: "Creative work",
          location: "oke-fia",
          price: 500000,
          dailyCustomers: 28,
          services: [],
        },
      ],
    });
    mock.action.mockRejectedValueOnce(new Error("Response lost")).mockResolvedValue({ ok: true });
    mount("company");
    fireEvent.click(await screen.findByRole("tab", { name: "Business" }));
    fireEvent.click(await screen.findByRole("button", { name: "Buy company" }));
    fireEvent.click(await screen.findByRole("button", { name: "Retry last action" }));
    await waitFor(() => expect(mock.action).toHaveBeenCalledTimes(2));
    expect(mock.action.mock.calls[0]![0]).toEqual(mock.action.mock.calls[1]![0]);
    expect(mock.action.mock.calls[0]![0]).toMatchObject({ kind: "buy", slug: "studio" });
  });
  it("labels fixed vault savings, disables invalid amounts, and hides own-company share offers", async () => {
    mock.market.mockResolvedValue({
      ...empty,
      products: [
        {
          slug: "susu-7-day",
          name: "7-day Fixed Vault",
          description: "Savings",
          termDays: 7,
          yieldBps: 200,
          minAmount: 10000,
          maxAmount: 1000000,
        },
      ],
      companies: [
        {
          id: "mine",
          name: "My studio",
          owner: "Me",
          location: "oke-fia",
          sharesForSale: 1000,
          pricePerShare: 50,
          isOwner: true,
        },
      ],
    });
    mount("invest");
    expect(await screen.findByText("Fixed Vault / Term Savings")).toBeInTheDocument();
    expect(await screen.findByText("7-day Fixed Vault")).toBeInTheDocument();
    const invest = await screen.findByRole("button", { name: "Invest" });
    expect(invest).toBeEnabled();
    fireEvent.change(screen.getByLabelText("Investment amount in Naira"), {
      target: { value: "1" },
    });
    expect(invest).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Buy shares" })).not.toBeInTheDocument();
  });
  it("opens on the overview without the fictional-money notice and lists earnings records", async () => {
    mock.market.mockResolvedValue({
      ...empty,
      myCompanies: [
        {
          id: "company-1",
          slug: "studio",
          name: "Studio",
          location: "oke-fia",
          purchasePrice: 500000,
          dailyCustomers: 140,
          services: [],
          prices: {},
          accruedAt: "2026-12-04T06:00:00+00:00",
          sharesForSale: 0,
          tier: 2,
          staffCap: 2,
          staffCount: 1,
          weeklyRent: 14000,
          staffDailyWage: 3000,
          visitSalesPending: 500,
          stock: { provisions: 0 },
          autoRestock: false,
          takings: 0,
          recentSettlements: [
            {
              settledAt: "2026-12-04T07:00:00+00:00",
              sales: 9000,
              rent: 2000,
              wages: 1000,
              dividends: 0,
              ownerNet: 6000,
              visitSales: 500,
              stockCost: 1200,
            },
          ],
        },
      ],
    });
    mount("company");
    expect(await screen.findByRole("tab", { name: "Overview" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.queryByText(/Virtual in-game Naira/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Earnings" }));
    expect(await screen.findByText("Added to takings ₦6000")).toBeInTheDocument();
    expect(screen.getByText(/incl. ₦500 from visits/)).toBeInTheDocument();
    expect(screen.getByText("Stock bought ₦1200")).toBeInTheDocument();
  });
  it("shows stock, flags sold-out services and sends a restock from the wallet", async () => {
    mock.market.mockResolvedValue({
      ...empty,
      myCompanies: [
        {
          id: "company-2",
          slug: "oja-oba-grocery",
          name: "Grocer",
          location: "oja-oba",
          purchasePrice: 1800000,
          services: [
            {
              id: "provisions",
              name: "Household provisions",
              defaultPrice: 409,
              minPrice: 153,
              maxPrice: 1150,
              unitCost: 315,
              visitorsPerDay: 102,
            },
          ],
          prices: {},
          accruedAt: "2026-12-04T06:00:00+00:00",
          sharesForSale: 0,
          tier: 2,
          staffCap: 3,
          staffCount: 0,
          weeklyRent: 28000,
          staffDailyWage: 3000,
          visitSalesPending: 0,
          stock: { provisions: 0 },
          autoRestock: true,
          takings: 4200,
          recentSettlements: [],
        },
      ],
    });
    mount("company");
    fireEvent.click(await screen.findByRole("tab", { name: "Companies" }));
    expect(screen.getByText(/0 in stock · costs ₦315 a unit/)).toBeInTheDocument();
    expect(screen.getByText("Sold out")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Auto-restock for Grocer" })).toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "Restock" }));
    await waitFor(() => expect(mock.action).toHaveBeenCalledTimes(1));
    expect(mock.action.mock.calls[0]![0]).toMatchObject({
      kind: "restock",
      id: "company-2",
      serviceId: "provisions",
      units: 30,
    });
  });
  it("shows loading failures with a retry control", async () => {
    mock.market.mockRejectedValue(new Error("Finance market unavailable"));
    mount("company");
    expect(await screen.findByRole("alert")).toHaveTextContent("Finance market unavailable");
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });
});
