import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { claim, income, overview } = vi.hoisted(() => ({
  claim: vi.fn(),
  income: vi.fn(),
  overview: vi.fn(),
}));

vi.mock("@/lib/game", () => ({
  formatNaira: (n: number) => `₦${n.toLocaleString("en-NG")}`,
  q: { wallet: () => ({ queryKey: ["wallet"] }) },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/stall-supply-service", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/stall-supply-service")>();
  return {
    ...actual,
    claimStallIncome: claim,
    getMyStallIncome: income,
    getMyStallOverview: overview,
  };
});

import { StallManagerPanel } from "@/components/game/phone/StallManagerPanel";

const stallOverview = {
  hasStall: true,
  name: "Adire Corner",
  category: "fabrics",
  isOpen: true,
  leaseActive: true,
  ownerOpen: true,
  takingsMinor: 0,
  salesToday: { units: 0, amountMinor: 0 },
  salesmen: [],
  stock: [],
  inTransit: [],
};

function incomeFixture(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    hasStall: true,
    enrolled: true,
    isOpen: true,
    claimable: 420,
    todayEarned: 500,
    todayPaid: 80,
    ratePerHour: 10,
    dailyCap: 100,
    lastReceipt: null,
    ...overrides,
  };
}

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <StallManagerPanel />
    </QueryClientProvider>,
  );
}

describe("stall income card", () => {
  beforeEach(() => {
    overview.mockResolvedValue(stallOverview);
    claim.mockReset();
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("shows the claimable amount and pays it into the wallet on claim", async () => {
    income.mockResolvedValue(incomeFixture());
    claim.mockResolvedValue({ requestId: "r", amount: 420, cash: 9000, duplicate: false });
    renderPanel();

    expect(await screen.findByText("₦420")).toBeInTheDocument();
    const button = screen.getByRole("button", { name: "Claim income" });
    expect(button).toBeEnabled();
    fireEvent.click(button);

    await waitFor(() => expect(claim).toHaveBeenCalledTimes(1));
    expect(claim.mock.calls[0]?.[0]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("disables the claim button when nothing is claimable", async () => {
    income.mockResolvedValue(incomeFixture({ claimable: 0, isOpen: false }));
    renderPanel();

    expect(await screen.findByRole("button", { name: "Claim income" })).toBeDisabled();
    expect(screen.getByText(/no income is building up/)).toBeInTheDocument();
  });

  it("shows a retry when income cannot load", async () => {
    income.mockRejectedValue(new Error("offline"));
    renderPanel();

    expect(await screen.findByRole("alert")).toHaveTextContent("Stall income could not load.");
    expect(screen.getByRole("button", { name: "Retry income" })).toBeInTheDocument();
  });
});
