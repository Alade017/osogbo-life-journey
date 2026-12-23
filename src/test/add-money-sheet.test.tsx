import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { AddMoneySheet } from "@/components/game/AddMoneySheet";

vi.mock("@/lib/game", () => ({
  formatNaira: (n: number) => `₦${n.toLocaleString("en-NG")}`,
}));

it("shows the balance, the rate, each pack with its game-money amount, and no active purchase", () => {
  render(<AddMoneySheet balance={17500000} onClose={() => {}} />);
  expect(screen.getByRole("dialog", { name: "Add money" })).toBeVisible();
  expect(screen.getByText("Total game balance")).toBeVisible();
  expect(screen.getByText("₦17,500,000")).toBeVisible();
  expect(screen.getByText(/₦1 = ₦100/)).toBeVisible();
  expect(screen.getByText("₦100,000")).toBeVisible();
  expect(screen.getAllByText("Coming soon")).toHaveLength(4);
  expect(screen.getByRole("button", { name: "Payments coming soon" })).toBeDisabled();
});

it("closes on the close button and on Escape", () => {
  const onClose = vi.fn();
  render(<AddMoneySheet balance={0} onClose={onClose} />);
  fireEvent.click(screen.getByRole("button", { name: "Close add money" }));
  fireEvent.keyDown(window, { key: "Escape" });
  expect(onClose).toHaveBeenCalledTimes(2);
});
