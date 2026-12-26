import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NearbyActionPills } from "@/components/game/NearbyActionPills";

describe("NearbyActionPills", () => {
  it("names each pill by its label and reports which action was chosen", () => {
    const onAction = vi.fn();
    render(
      <NearbyActionPills
        onAction={onAction}
        actions={[
          { id: "primary", label: "Browse the market", disabled: false },
          { id: "bag", label: "Bag", disabled: false },
        ]}
      />,
    );
    expect(screen.getByRole("group", { name: "Nearby actions" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Browse the market" }));
    fireEvent.click(screen.getByRole("button", { name: "Bag" }));
    expect(onAction.mock.calls).toEqual([["primary"], ["bag"]]);
  });

  it("keeps the E key hint out of the primary pill's name and disables a pill when asked", () => {
    render(
      <NearbyActionPills
        onAction={vi.fn()}
        actions={[{ id: "primary", label: "Opening your home...", disabled: true }]}
      />,
    );
    const button = screen.getByRole("button", { name: "Opening your home..." });
    expect(button).toBeDisabled();
  });
});
