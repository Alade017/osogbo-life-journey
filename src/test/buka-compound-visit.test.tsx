import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { BukaCompoundVenue } from "@/components/game/BukaCompoundVenue";
import { bukaSpawn } from "@/game/buka-compound";

const walker = vi.hoisted(() => ({
  positionRef: { current: [0, 0.035, 0] },
  position: [0, 0.035, 0],
  cancel: vi.fn(),
  walk: vi.fn(),
  place: vi.fn(),
}));
vi.mock("@/hooks/use-house-movement", () => ({ useVenueMovement: () => walker }));
vi.mock("@/components/3d/WorldCanvas", () => ({ WorldCanvas: () => null }));
vi.mock("@/lib/game", () => ({ q: { character: () => ({}), equipment: () => ({}) } }));
vi.mock("@tanstack/react-query", () => ({ useQuery: () => ({}) }));
vi.mock("@/components/game/FoodVenueServices", () => ({
  FoodVenueServices: () => <div>Server food offers</div>,
}));

it("opens the existing food services after walking to the buffet or suya grill", async () => {
  walker.positionRef.current = [bukaSpawn[0], 0.035, bukaSpawn[1]];
  walker.walk.mockImplementation(async (points: number[][]) => {
    walker.positionRef.current = points.at(-1)!;
    return true;
  });
  render(<BukaCompoundVenue />);
  expect(screen.queryByRole("button", { name: "View food offers" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Buffet hall" }));
  fireEvent.click(await screen.findByRole("button", { name: "Buffet counter" }));
  fireEvent.click(await screen.findByRole("button", { name: "View food offers" }));
  expect(screen.getByText("Server food offers")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Suya patio" }));
  const grill = await screen.findByRole("button", { name: "Suya grill" });
  expect(screen.queryByText("Server food offers")).toBeNull();
  fireEvent.click(grill);
  fireEvent.click(await screen.findByRole("button", { name: "View food offers" }));
  expect(screen.getByText("Server food offers")).toBeVisible();
});
