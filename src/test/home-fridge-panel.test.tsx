import { render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import type { FridgeRow } from "@/lib/game";
import { HomeFridgePanel } from "@/components/game/housing/HomeFridgePanel";
import {
  expiryLabel,
  isExpiringSoon,
  isReadyFood,
  splitFridgeRows,
} from "@/components/game/housing/fridge-sheet-data";

let rows: FridgeRow[] = [];

vi.mock("@/lib/game", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/game")>();
  return { ...actual, fetchFridgeMeals: vi.fn(async () => rows) };
});

const HOUR = 60 * 60 * 1000;
const NOW = Date.parse("2026-12-13T12:00:00Z");

function row(
  id: string,
  name: string,
  expiresInMs: number | null,
  dish = false,
  base = NOW,
): FridgeRow {
  return {
    id,
    quantity: 1,
    expires_at: expiresInMs === null ? null : new Date(base + expiresInMs).toISOString(),
    item: {
      name,
      slug: name.toLowerCase().replaceAll(" ", "-"),
      effects: dish ? { stat_changes: { hunger: 20 } } : { note: "ingredient" },
    },
  };
}

describe("fridge sheet data", () => {
  it("treats only items with stat changes as ready food", () => {
    expect(isReadyFood(row("1", "Jollof", null, true))).toBe(true);
    expect(isReadyFood(row("2", "Bread", null, false))).toBe(false);
    expect(isReadyFood({ ...row("3", "Mystery", null), item: null })).toBe(false);
  });

  it("splits ready food from food stuffs and sorts food stuffs by expiry", () => {
    const { readyFood, foodStuffs } = splitFridgeRows([
      row("a", "Bread", 3 * HOUR),
      row("b", "Jollof", 40 * HOUR, true),
      row("c", "Tea", null),
      row("d", "Milk", HOUR),
    ]);
    expect(readyFood.map((r) => r.id)).toEqual(["b"]);
    expect(foodStuffs.map((r) => r.id)).toEqual(["d", "a", "c"]);
  });

  it("highlights only items expiring within 24 hours", () => {
    expect(isExpiringSoon(row("a", "Bread", 23 * HOUR), NOW)).toBe(true);
    expect(isExpiringSoon(row("b", "Bread", 25 * HOUR), NOW)).toBe(false);
    expect(isExpiringSoon(row("c", "Bread", null), NOW)).toBe(false);
  });

  it("labels expiry in plain words", () => {
    expect(expiryLabel(row("a", "Bread", null), NOW)).toBe("No expiry");
    expect(expiryLabel(row("b", "Bread", -1), NOW)).toBe("Expired");
    expect(expiryLabel(row("c", "Bread", 30 * 60 * 1000), NOW)).toBe("Expires within the hour");
    expect(expiryLabel(row("d", "Bread", 3 * HOUR), NOW)).toBe("Expires in 3 h");
    expect(expiryLabel(row("e", "Bread", 2 * 24 * HOUR), NOW)).toBe("Expires in 2 days");
  });
});

describe("HomeFridgePanel", () => {
  function renderPanel() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={client}>
        <HomeFridgePanel roomLabel="Kitchen" onClose={() => {}} />
      </QueryClientProvider>,
    );
  }

  it("shows ready food above food stuffs and marks soon-expiring items", async () => {
    const now = Date.now();
    rows = [
      row("1", "Bread", 2 * HOUR, false, now),
      row("2", "Jollof rice", 40 * HOUR, true, now),
      row("3", "Tea", 5 * 24 * HOUR, false, now),
    ];
    renderPanel();

    const ready = await screen.findByRole("region", { name: "Ready food" });
    expect(within(ready).getByText("Jollof rice")).toBeVisible();
    const stuffs = screen.getByRole("region", { name: "Food stuffs" });
    expect(within(stuffs).getByText("Bread")).toBeVisible();
    expect(within(stuffs).getByText("Tea")).toBeVisible();

    const soon = within(stuffs).getByText("Bread").closest("li");
    expect(soon).toHaveClass("home-fridge-soon");
    expect(within(stuffs).getByText("Tea").closest("li")).not.toHaveClass("home-fridge-soon");
  });

  it("shows an empty message when the fridge has nothing in it", async () => {
    rows = [];
    renderPanel();
    expect(await screen.findByText(/Your fridge is empty/)).toBeVisible();
  });
});
