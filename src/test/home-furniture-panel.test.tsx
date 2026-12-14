import { cleanup, fireEvent, render as baseRender, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { HomeFurniturePanel } from "@/components/game/housing/HomeFurniturePanel";
import { ACTION_CATALOG } from "@/lib/life-simulation";
import { type ReactElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const fridge = vi.hoisted(() => ({ rows: [] as unknown[] }));

vi.mock("@/lib/game", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/game")>()),
  fetchFoodRecipes: vi.fn(async () => []),
  fetchKitchenStock: vi.fn(async () => ({})),
  fetchFridgeMeals: vi.fn(async () => fridge.rows),
}));

const render = (ui: ReactElement) =>
  baseRender(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

afterEach(cleanup);

const television = {
  id: "tv-1",
  item_id: "television",
  slot: "living-room",
  slot_type: "entertainment",
  art_key: "television",
  category: "furniture",
  floor: 0,
  rotation_deg: 90,
};

const stove = { ...television, id: "stove-1", item_id: "stove", slot: "kitchen" };

const diningChair = { ...television, id: "chair-1", item_id: "dining-chair", slot: "dining" };

const jollofRow = {
  id: "d1",
  quantity: 2,
  expires_at: null,
  item: { name: "Jollof rice", slug: "jollof_rice", effects: { stat_changes: { hunger: 35 } } },
};

const props = (placement = television) => ({
  placement,
  roomLabel: "Living room",
  diningTable: false,
  disabledReason: null as string | null,
  pending: false,
  error: "",
  onClose: vi.fn(),
  onUse: vi.fn(async () => true),
});

it("lists every action for the furniture at once, without Inspect, Move or Store", () => {
  render(<HomeFurniturePanel {...props()} />);
  expect(
    screen.getByRole("button", { name: new RegExp(ACTION_CATALOG.watch_tv.name) }),
  ).toBeVisible();
  expect(
    screen.getByRole("button", { name: new RegExp(ACTION_CATALOG.educational_tv.name) }),
  ).toBeVisible();
  expect(screen.queryByRole("button", { name: /inspect/i })).toBeNull();
  expect(screen.queryByRole("button", { name: /^move$/i })).toBeNull();
  expect(screen.queryByRole("button", { name: /^store$/i })).toBeNull();
  expect(screen.queryByText(/Choose an activity/i)).toBeNull();
});

it("starts the chosen action directly with a single argument", async () => {
  const p = props();
  render(<HomeFurniturePanel {...p} />);
  fireEvent.click(screen.getByRole("button", { name: new RegExp(ACTION_CATALOG.watch_tv.name) }));
  await waitFor(() => expect(p.onUse).toHaveBeenCalledWith("watch_tv"));
});

it("disables every action when the player cannot use the furniture", () => {
  render(<HomeFurniturePanel {...props()} disabledReason="Finish your current task first." />);
  expect(
    screen.getByRole("button", { name: new RegExp(ACTION_CATALOG.watch_tv.name) }),
  ).toBeDisabled();
  expect(screen.getByText("Finish your current task first.")).toBeVisible();
});

it("opens the recipe list from Cook and returns to all actions", async () => {
  render(<HomeFurniturePanel {...props(stove)} />);
  fireEvent.click(screen.getByRole("button", { name: new RegExp(ACTION_CATALOG.cook.name) }));
  expect(await screen.findByText("Choose a recipe")).toBeVisible();
  expect(screen.queryByText("Available actions")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /All actions/i }));
  expect(screen.getByText("Available actions")).toBeVisible();
});

it("does not expose Eat on the stove", () => {
  render(<HomeFurniturePanel {...props(stove)} />);
  expect(screen.queryByRole("button", { name: new RegExp(ACTION_CATALOG.eat.name) })).toBeNull();
  expect(screen.getByRole("button", { name: new RegExp(ACTION_CATALOG.cook.name) })).toBeVisible();
});

it("disables eat until a ready meal is in the fridge", async () => {
  fridge.rows = [];
  render(<HomeFurniturePanel {...props(diningChair)} />);
  const eat = await screen.findByRole("button", { name: new RegExp(ACTION_CATALOG.eat.name) });
  expect(eat).toBeDisabled();
  expect(screen.getByText("Cook or buy a ready meal first.")).toBeVisible();
});

it("eats a chosen ready meal from the fridge at the dining chair", async () => {
  fridge.rows = [jollofRow];
  const onUse = vi.fn(async () => true);
  render(<HomeFurniturePanel {...props(diningChair)} onUse={onUse} />);
  const eat = await screen.findByRole("button", { name: new RegExp(ACTION_CATALOG.eat.name) });
  await waitFor(() => expect(eat).toBeEnabled());
  fireEvent.click(eat);
  expect(screen.getByText("Buy a dining table for +5 fun.")).toBeVisible();
  fireEvent.click(await screen.findByRole("button", { name: "Eat" }));
  expect(onUse).toHaveBeenCalledWith("eat", "jollof_rice");
});
