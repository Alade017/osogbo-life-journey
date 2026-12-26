import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { EleganceTechHubVenue } from "@/components/game/EleganceTechHubVenue";
import { eleganceTechHub, hubWorldPoint } from "@/game/elegance-tech-hub";

const movement = vi.hoisted(() => ({
  walk: vi.fn(),
  cancel: vi.fn(),
  place: vi.fn(),
  positionRef: { current: [0, 0.06, 19] },
  position: [0, 0.06, 19],
}));
vi.mock("@/hooks/use-house-movement", () => ({ useVenueMovement: () => movement }));
vi.mock("@/components/3d/WorldCanvas", () => ({ WorldCanvas: () => null }));
vi.mock("@/lib/game", () => ({ q: { character: () => ({}), equipment: () => ({}) } }));
vi.mock("@tanstack/react-query", () => ({ useQuery: () => ({}) }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}));

it("uses the stairs and reveals existing jobs and courses only after arriving at a station", async () => {
  movement.positionRef.current = hubWorldPoint("forecourt", eleganceTechHub.spawn);
  movement.walk.mockImplementation(async (points: number[][]) => {
    movement.positionRef.current = points.at(-1)!;
    return true;
  });
  render(<EleganceTechHubVenue />);
  fireEvent.click(screen.getByRole("button", { name: "Enter showroom" }));
  fireEvent.click(await screen.findByRole("button", { name: "Reception desk" }));
  expect(await screen.findByRole("link", { name: "Jobs & shifts" })).toHaveAttribute(
    "href",
    "/jobs",
  );

  fireEvent.click(screen.getByRole("button", { name: "Go upstairs" }));
  fireEvent.click(await screen.findByRole("button", { name: "Training table" }));
  expect(await screen.findByRole("link", { name: "Courses" })).toHaveAttribute(
    "href",
    "/education",
  );
  expect(screen.queryByRole("link", { name: "Jobs & shifts" })).toBeNull();
  expect(movement.walk).toHaveBeenCalledWith(
    expect.arrayContaining([hubWorldPoint("workplace", [0, eleganceTechHub.stairs.top])]),
  );

  fireEvent.click(screen.getByRole("button", { name: "Go downstairs" }));
  fireEvent.click(await screen.findByRole("button", { name: "Exit to forecourt" }));
  expect(await screen.findByRole("button", { name: "Enter showroom" })).toBeEnabled();
  expect(screen.queryByRole("link", { name: "Courses" })).toBeNull();
});

it("ignores a superseded station arrival", async () => {
  movement.positionRef.current = hubWorldPoint("forecourt", eleganceTechHub.spawn);
  movement.walk.mockImplementation(async (points: number[][]) => {
    movement.positionRef.current = points.at(-1)!;
    return true;
  });
  render(<EleganceTechHubVenue />);
  fireEvent.click(screen.getByRole("button", { name: "Enter showroom" }));
  const reception = await screen.findByRole("button", { name: "Reception desk" });
  const finish: ((arrived: boolean) => void)[] = [];
  movement.walk.mockImplementation(() => new Promise((resolve) => finish.push(resolve)));
  fireEvent.click(reception);
  fireEvent.click(screen.getByRole("button", { name: "Laptop showroom" }));
  await act(async () => finish[0]!(true));
  expect(screen.queryByRole("link", { name: "Jobs & shifts" })).toBeNull();
  await act(async () => finish[1]!(true));
  expect(screen.getByRole("status")).toHaveTextContent("Laptop showroom");
});
