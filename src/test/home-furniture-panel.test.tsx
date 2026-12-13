import { cleanup, fireEvent, render as baseRender, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { HomeFurniturePanel } from "@/components/game/housing/HomeFurniturePanel";
import { ACTION_CATALOG } from "@/lib/life-simulation";
import { type ReactElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@/lib/game", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/game")>()),
  fetchFoodRecipes: vi.fn(async () => []),
  fetchKitchenStock: vi.fn(async () => ({})),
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

const props = (placement = television) => ({
  placement,
  roomLabel: "Living room",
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
