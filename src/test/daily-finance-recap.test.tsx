import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { financeGroup, lagosDayStart, summarizeDay, type FinanceRow } from "@/lib/daily-finance";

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
  return { ...actual, fetchTodayFinance: fetchToday };
});

import { DailyFinanceRecap } from "@/components/game/DailyFinanceRecap";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("daily finance grouping", () => {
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

describe("DailyFinanceRecap", () => {
  it("shows today's totals in the recap layout once opened", async () => {
    fetchToday.mockResolvedValue([
      { kind: "income", category: "job", amount: 5000 },
      { kind: "expense", category: "food", amount: 1500 },
    ]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    render(
      <QueryClientProvider client={client}>
        <DailyFinanceRecap />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Daily finance recap" }));
    expect(
      await screen.findByRole("columnheader", { name: "Cash flow impact" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Net today:").parentElement).toHaveTextContent("₦3,500");
    expect(screen.getByRole("link", { name: "Open wallet" })).toHaveAttribute("href", "/wallet");
    await waitFor(() => expect(fetchToday).toHaveBeenCalled());
    client.clear();
  });
});
