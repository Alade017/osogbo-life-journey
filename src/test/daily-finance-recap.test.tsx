import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import {
  financeGroup,
  lagosDayStart,
  previousLagosDay,
  summarizeDay,
  type FinanceRow,
} from "@/lib/daily-finance";

const { fetchToday } = vi.hoisted(() => ({ fetchToday: vi.fn() }));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, onClick }: { children: ReactNode; to: string; onClick: () => void }) => (
    <a href={to} onClick={onClick}>
      {children}
    </a>
  ),
}));
vi.mock("@/lib/game", () => ({
  formatNaira: (value: number) => `₦${value.toLocaleString("en-NG")}`,
}));
vi.mock("@/lib/daily-finance", async () => {
  const actual = await vi.importActual<typeof import("@/lib/daily-finance")>("@/lib/daily-finance");
  return { ...actual, fetchFinanceForWindow: fetchToday };
});

import { DailyFinanceRecap } from "@/components/game/DailyFinanceRecap";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("daily finance grouping", () => {
  it("reports the Lagos day before the one in progress", () => {
    const window = previousLagosDay(new Date("2026-12-07T10:30:00Z"));
    expect(window.from.toISOString()).toBe("2026-12-05T23:00:00.000Z");
    expect(window.to.toISOString()).toBe("2026-12-06T23:00:00.000Z");
  });

  it("sorts transactions into the four recap groups and ignores bank transfers", () => {
    const rows: FinanceRow[] = [
      { kind: "income", category: "job", amount: 5000 },
      { kind: "income", category: "dividends", amount: 2000 },
      { kind: "expense", category: "rent", amount: 3000 },
      { kind: "expense", category: "social", amount: 1000 },
      { kind: "expense", category: "deposit", amount: 9999 },
    ];
    expect(financeGroup(rows[0]!)).toBe("active");
    expect(financeGroup(rows[1]!)).toBe("passive");
    expect(financeGroup(rows[4]!)).toBeNull();
    const summary = summarizeDay(rows);
    expect(summary.totals).toEqual({ active: 5000, passive: 2000, living: 3000, lifestyle: 1000 });
    expect(summary.income).toBe(7000);
    expect(summary.expenses).toBe(4000);
    expect(summary.net).toBe(3000);
  });

  it("starts the day at Lagos midnight, which is 23:00 UTC the day before", () => {
    const start = lagosDayStart(new Date("2026-12-07T10:30:00Z"));
    expect(start.toISOString()).toBe("2026-12-06T23:00:00.000Z");
    const late = lagosDayStart(new Date("2026-12-07T22:30:00Z"));
    expect(late.toISOString()).toBe("2026-12-06T23:00:00.000Z");
  });
});

describe("DailyFinanceRecap popup", () => {
  it("opens once per Lagos day and stays closed for the rest of that day", async () => {
    window.localStorage.clear();
    fetchToday.mockResolvedValue([
      { kind: "income", category: "job", amount: 5000 },
      { kind: "expense", category: "food", amount: 1500 },
    ]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    const view = render(
      <QueryClientProvider client={client}>
        <DailyFinanceRecap />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("Yesterday's money")).toBeInTheDocument();
    expect(await screen.findByText("Active income")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(screen.queryByText("Yesterday's money")).toBeNull());
    view.unmount();

    const again = render(
      <QueryClientProvider client={client}>
        <DailyFinanceRecap />
      </QueryClientProvider>,
    );
    expect(screen.queryByText("Yesterday's money")).toBeNull();
    again.unmount();
    client.clear();
    window.localStorage.clear();
  });

  it("opens again on a new Lagos day", async () => {
    window.localStorage.setItem("osogbo:daily-finance-recap-day", "2000-01-01");
    fetchToday.mockResolvedValue([{ kind: "income", category: "job", amount: 5000 }]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    render(
      <QueryClientProvider client={client}>
        <DailyFinanceRecap />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("Yesterday's money")).toBeInTheDocument();
    client.clear();
    window.localStorage.clear();
  });
});
