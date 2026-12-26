import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { HousePlacementBar } from "@/components/game/housing/HousePlacementBar";

afterEach(cleanup);

const base = () => ({
  itemName: "starter bed",
  occupied: false,
  disabled: false,
  onRotate: vi.fn(),
  onCancel: vi.fn(),
  onPlace: vi.fn(),
  onStore: vi.fn(),
});

it("turns, cancels and places through the bar", () => {
  const p = base();
  render(<HousePlacementBar {...p} />);
  fireEvent.click(screen.getByRole("button", { name: "Turn 45 degrees" }));
  fireEvent.click(screen.getByRole("button", { name: /Cancel/ }));
  fireEvent.click(screen.getByRole("button", { name: /Place/ }));
  expect(p.onRotate).toHaveBeenCalledOnce();
  expect(p.onCancel).toHaveBeenCalledOnce();
  expect(p.onPlace).toHaveBeenCalledOnce();
});

it("stores the item only after confirming", () => {
  const p = base();
  render(<HousePlacementBar {...p} />);
  fireEvent.click(screen.getByRole("button", { name: /Store/ }));
  expect(p.onStore).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: /Keep it/ }));
  expect(screen.getByRole("toolbar", { name: "Placing item" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: /Store/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Store$/ }));
  expect(p.onStore).toHaveBeenCalledOnce();
});

it("hides Store when no store handler is given", () => {
  const { onStore: _unused, ...rest } = base();
  render(<HousePlacementBar {...rest} />);
  expect(screen.queryByRole("button", { name: /Store/ })).toBeNull();
});
