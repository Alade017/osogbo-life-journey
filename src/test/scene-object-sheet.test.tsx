import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SceneObjectSheet } from "@/components/game/SceneObjectSheet";
import { sceneObjectActions } from "@/lib/scene-object-actions";

afterEach(() => {
  document.body.innerHTML = "";
});

const receptionActions = sceneObjectActions({
  venueSlug: "community-clinic",
  fixtureId: "clinic-reception",
  kind: "counter",
  seated: false,
});

describe("SceneObjectSheet", () => {
  it("lists each action as a card with its label and description", () => {
    render(
      <SceneObjectSheet
        title="Front desk"
        subtitle="Reception desk"
        actions={receptionActions}
        receipt=""
        onAction={() => undefined}
        onClose={() => undefined}
      />,
    );

    expect(screen.getByRole("region", { name: "Front desk actions" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Register/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Check in/ })).toBeTruthy();
    expect(screen.getByText("Register as a patient at the front desk.")).toBeTruthy();
  });

  it("passes the chosen action to onAction", () => {
    const onAction = vi.fn();
    render(
      <SceneObjectSheet
        title="Front desk"
        subtitle="Reception desk"
        actions={receptionActions}
        receipt=""
        onAction={onAction}
        onClose={() => undefined}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Check in/ }));

    expect(onAction).toHaveBeenCalledWith(expect.objectContaining({ id: "check-in" }));
  });

  it("shows the local receipt as a status message", () => {
    render(
      <SceneObjectSheet
        title="Front desk"
        subtitle="Reception desk"
        actions={receptionActions}
        receipt="You are checked in."
        onAction={() => undefined}
        onClose={() => undefined}
      />,
    );

    expect(screen.getByRole("status").textContent).toBe("You are checked in.");
  });

  it("closes on the close button and on Escape", () => {
    const onClose = vi.fn();
    render(
      <SceneObjectSheet
        title="Front desk"
        subtitle="Reception desk"
        actions={receptionActions}
        receipt=""
        onAction={() => undefined}
        onClose={onClose}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Close actions" }));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
