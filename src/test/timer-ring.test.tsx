import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TimerRing } from "@/components/game/TimerRing";

describe("TimerRing", () => {
  it("shows the icon and time as a read-only timer when cancelling is not offered", () => {
    render(<TimerRing icon="🛏️" label="Asleep" time="42s" progress={0.5} />);

    expect(screen.getByRole("timer", { name: "Asleep, 42s left" })).toBeTruthy();
    expect(screen.getByText("42s")).toBeTruthy();
  });

  it("asks once, then cancels on a second tap", () => {
    const onCancel = vi.fn();
    render(<TimerRing icon="🍳" label="Cook" time="01:00" progress={0.25} onCancel={onCancel} />);

    const ring = screen.getByRole("button", { name: "Cook, 01:00 left. Tap to cancel." });
    fireEvent.click(ring);
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByText("Cancel?")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Tap again to cancel Cook" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("disables cancelling while a request is in progress", () => {
    render(
      <TimerRing
        icon="🛏️"
        label="Asleep"
        time="10s"
        progress={0.9}
        onCancel={() => undefined}
        cancelling
      />,
    );

    expect((screen.getByRole("button") as HTMLButtonElement).disabled).toBe(true);
  });
});
