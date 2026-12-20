import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FoodStorageRow, FridgeRow } from "@/lib/game";
import { HomeFridgePanel } from "@/components/game/housing/HomeFridgePanel";
import {
  expiryLabel,
  isExpiringSoon,
  isReadyFood,
  splitFridgeRows,
} from "@/components/game/housing/fridge-sheet-data";

const { transferFoodStock } = vi.hoisted(() => ({ transferFoodStock: vi.fn() }));
beforeEach(() => transferFoodStock.mockReset());
let rows: FridgeRow[] = [];
let storageRows: FoodStorageRow[] = [];

vi.mock("@/lib/game", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/game")>();
  return {
    ...actual,
    fetchFridgeMeals: vi.fn(async () => rows),
    fetchHomeFoodStorage: vi.fn(async () => storageRows),
    rpc: { ...actual.rpc, transferFoodStock },
  };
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
        <HomeFridgePanel roomLabel="Kitchen" disabledReason={null} hasFreezer={true} hasFridge={true} onClose={() => {}} />
      </QueryClientProvider>,
    );
  }

  function storageRow(
    id: string,
    name: string,
    location: "fridge" | "kitchen" | "freezer",
    expiresInMs: number | null = 24 * HOUR,
    base = Date.now(),
  ): FoodStorageRow {
    return {
      ...row(id, name, expiresInMs, false, base),
      storage_location: location,
      frozen_remaining_seconds: location === "freezer" ? (expiresInMs === null ? null : Math.ceil(expiresInMs / 1000)) : null,
    };
  }

  it("shows fridge and kitchen batches with expiry information", async () => {
    const now = Date.now();
    storageRows = [
      storageRow("1", "Bread", "fridge", 2 * HOUR, now),
      storageRow("2", "Rice", "kitchen", null, now),
    ];
    renderPanel();

    const fridge = await screen.findByRole("region", { name: "In the fridge" });
    const kitchen = screen.getByRole("region", { name: "Kitchen storage" });
    expect(within(fridge).getByText("Bread")).toBeVisible();
    expect(within(kitchen).getByText("Rice")).toBeVisible();
    expect(within(fridge).getByRole("button", { name: "Move 1 Bread to kitchen" })).toBeEnabled();
    expect(within(kitchen).getByRole("button", { name: "Move 1 Rice to fridge" })).toBeEnabled();
    expect(within(fridge).getByText("Expires in 2 h")).toBeVisible();
  });

  it("moves one unit to the fridge through the server RPC", async () => {
    storageRows = [storageRow("rice-stock", "Rice", "kitchen", null)];
    transferFoodStock.mockResolvedValue({ item: "Rice", quantity: 1, from: "kitchen", to: "fridge" });
    renderPanel();

    fireEvent.click(await screen.findByRole("button", { name: "Move 1 Rice to fridge" }));
    await waitFor(() =>
      expect(transferFoodStock).toHaveBeenCalledWith(
        expect.objectContaining({
          stockId: "rice-stock",
          targetLocation: "fridge",
          quantity: 1,
          requestId: expect.any(String),
        }),
      ),
    );
  });

  it("reuses the same request ID when a transfer is retried after an ambiguous failure", async () => {
    storageRows = [storageRow("retry-stock", "Beans", "kitchen", null)];
    transferFoodStock.mockRejectedValueOnce(new Error("Network response was interrupted"));
    renderPanel();

    const move = await screen.findByRole("button", { name: "Move 1 Beans to fridge" });
    fireEvent.click(move);
    await screen.findByRole("alert");
    const firstCall = transferFoodStock.mock.calls[0]?.[0] as { requestId: string } | undefined;
    expect(firstCall?.requestId).toEqual(expect.any(String));
    const firstRequestId = firstCall!.requestId;

    transferFoodStock.mockResolvedValueOnce({
      item: "Beans",
      quantity: 1,
      from: "kitchen",
      to: "fridge",
    });
    fireEvent.click(move);
    await waitFor(() => expect(transferFoodStock).toHaveBeenCalledTimes(2));
    const retryCall = transferFoodStock.mock.calls[1]?.[0] as { requestId: string } | undefined;
    expect(retryCall?.requestId).toBe(firstRequestId);
  });

  it("prevents expired food from being moved", async () => {
    storageRows = [storageRow("expired", "Milk", "fridge", -HOUR)];
    renderPanel();

    expect(
      await screen.findByRole("button", { name: "Move 1 Milk to kitchen" }),
    ).toBeDisabled();
    expect(screen.getByText("Expired")).toBeVisible();
  });

  it("disables storage transfers when home access is restricted", async () => {
    storageRows = [storageRow("rice", "Rice", "kitchen", null)];
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <HomeFridgePanel
          roomLabel="Kitchen"
          disabledReason="Pay overdue rent before managing food storage."
          hasFreezer={true}
          hasFridge={true}
          onClose={() => {}}
        />
      </QueryClientProvider>,
    );

    expect(await screen.findByRole("button", { name: "Move 1 Rice to fridge" })).toBeDisabled();
    expect(screen.getByText("Pay overdue rent before managing food storage.")).toBeVisible();
  });

  it("shows an empty message when both home storage locations are empty", async () => {
    storageRows = [];
    renderPanel();
    expect(await screen.findByText(/Your food storage is empty/)).toBeVisible();
  });

  it("freezes eligible food through the existing transfer RPC", async () => {
    storageRows = [storageRow("milk", "Milk", "kitchen", 2 * HOUR)];
    transferFoodStock.mockResolvedValue({ item: "Milk", quantity: 1, from: "kitchen", to: "freezer" });
    renderPanel();
    fireEvent.click(await screen.findByRole("button", { name: "Freeze 1 Milk" }));
    await waitFor(() => expect(transferFoodStock).toHaveBeenCalledWith(expect.objectContaining({
      stockId: "milk", targetLocation: "freezer", quantity: 1, requestId: expect.any(String),
    })));
  });

  it("shows frozen remaining shelf life and offers thawing", async () => {
    storageRows = [storageRow("frozen-milk", "Milk", "freezer", 2 * HOUR)];
    renderPanel();
    expect(await screen.findByText("Frozen · 2h left")).toBeVisible();
    expect(screen.getByRole("button", { name: "Thaw 1 Milk to fridge" })).toBeEnabled();
  });

  it("never offers freezing for expired food", async () => {
    storageRows = [storageRow("old-milk", "Milk", "kitchen", -HOUR)];
    renderPanel();
    expect(await screen.findByRole("button", { name: "Freeze 1 Milk" })).toBeDisabled();
  });
});
