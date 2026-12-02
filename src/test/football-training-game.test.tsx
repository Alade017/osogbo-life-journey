import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FootballTrainingGame } from "@/components/game/FootballTrainingGame";

describe("FootballTrainingGame", () => {
  it("requires a successful penalty drill before recording training", () => {
    const onComplete = vi.fn();
    render(
      <FootballTrainingGame
        disabledReason={null}
        onComplete={onComplete}
        initialKeeperSequence={["left", "left", "left", "left", "left"]}
      />,
    );

    for (let shot = 0; shot < 5; shot += 1) {
      fireEvent.click(screen.getByRole("button", { name: "Centre" }));
    }

    expect(screen.getByRole("status")).toHaveTextContent(/drill passed/i);
    fireEvent.click(screen.getByRole("button", { name: "Complete training" }));
    expect(onComplete).toHaveBeenCalledOnce();
  });

  it("does not record a failed drill and allows a retry", () => {
    const onComplete = vi.fn();
    render(
      <FootballTrainingGame
        disabledReason={null}
        onComplete={onComplete}
        initialKeeperSequence={["left", "left", "left", "left", "left"]}
      />,
    );

    for (let shot = 0; shot < 5; shot += 1) {
      fireEvent.click(screen.getByRole("button", { name: "Left" }));
    }

    expect(screen.getByRole("status")).toHaveTextContent(/drill not passed/i);
    expect(screen.queryByRole("button", { name: "Complete training" })).not.toBeInTheDocument();
    expect(onComplete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.getByRole("status")).toHaveTextContent(/shot 1 of 5/i);
  });

  it("locks the drill until the player reaches the configured location", () => {
    render(
      <FootballTrainingGame
        disabledReason="Travel to the activity location first"
        onComplete={vi.fn()}
        initialKeeperSequence={["left", "centre", "right", "left", "centre"]}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent(/travel to the activity location/i);
    expect(screen.queryByRole("button", { name: "Centre" })).not.toBeInTheDocument();
  });

  it("prevents recording if the player leaves the sports ground after passing", () => {
    const onComplete = vi.fn();
    const { rerender } = render(
      <FootballTrainingGame
        disabledReason={null}
        onComplete={onComplete}
        initialKeeperSequence={["left", "left", "left", "left", "left"]}
      />,
    );

    for (let shot = 0; shot < 5; shot += 1) {
      fireEvent.click(screen.getByRole("button", { name: "Centre" }));
    }

    const completeButton = screen.getByRole("button", { name: "Complete training" });
    expect(completeButton).toBeEnabled();

    rerender(
      <FootballTrainingGame
        disabledReason="Travel to the Community Sports Ground first."
        onComplete={onComplete}
        initialKeeperSequence={["left", "left", "left", "left", "left"]}
      />,
    );

    expect(screen.getByRole("button", { name: "Complete training" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Complete training" }));
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("prevents additional shots after the final shot", () => {
    const onComplete = vi.fn();
    render(
      <FootballTrainingGame
        disabledReason={null}
        onComplete={onComplete}
        initialKeeperSequence={["left", "left", "left", "left", "left"]}
      />,
    );

    for (let shot = 0; shot < 5; shot += 1) {
      fireEvent.click(screen.getByRole("button", { name: "Centre" }));
    }
    expect(screen.queryByRole("button", { name: "Centre" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Complete training" })).toBeInTheDocument();
  });
});
