import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { GameTime } from "@/lib/game-time";
import { isPowerOutageAt } from "@/lib/world-simulation";

const { clock } = vi.hoisted(() => ({ clock: { data: undefined as GameTime | undefined } }));
vi.mock("@/hooks/use-world-clock", () => ({ useWorldClock: () => ({ data: clock.data }) }));

import { PowerOutagePopup } from "@/components/game/PowerOutagePopup";

function findTimes(): { outage: GameTime; clear: GameTime } {
  let outage: GameTime | undefined;
  let clear: GameTime | undefined;
  for (let day = 0; day < 30 && !(outage && clear); day++) {
    for (let hour = 0; hour < 24; hour++) {
      const time = { day, hour, minute: 0 } as unknown as GameTime;
      if (isPowerOutageAt(time)) outage ??= time;
      else clear ??= time;
    }
  }
  if (!outage || !clear) throw new Error("no outage window in config");
  return { outage, clear };
}

afterEach(() => {
  clock.data = undefined;
  window.sessionStorage.clear();
});

describe("PowerOutagePopup", () => {
  it("announces an outage when it starts and power returning when it ends", () => {
    const { outage, clear } = findTimes();
    clock.data = clear;
    const view = render(<PowerOutagePopup />);
    expect(screen.queryByText("The lights are out")).toBeNull();

    clock.data = outage;
    view.rerender(<PowerOutagePopup />);
    expect(screen.getByText("The lights are out")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Okay" }));
    expect(screen.queryByText("The lights are out")).toBeNull();

    clock.data = clear;
    act(() => {
      view.rerender(<PowerOutagePopup />);
    });
    expect(screen.getByText("Power is back")).toBeInTheDocument();
  });
});
