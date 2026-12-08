import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { power } = vi.hoisted(() => ({
  power: {
    current: {
      ready: true,
      outage: false,
      districtName: "Ogo-Oluwa",
      endsAt: "6:30 PM",
    } as { ready: boolean; outage: boolean; districtName: string | null; endsAt: string | null },
  },
}));
vi.mock("@/hooks/use-district-power", () => ({ useDistrictPower: () => power.current }));

import { PowerOutagePopup } from "@/components/game/PowerOutagePopup";

afterEach(() => {
  power.current = { ready: true, outage: false, districtName: "Ogo-Oluwa", endsAt: "6:30 PM" };
  window.sessionStorage.clear();
});

describe("PowerOutagePopup", () => {
  it("announces a district's cut when it starts and power returning when it ends", () => {
    const view = render(<PowerOutagePopup />);
    expect(screen.queryByText("Ogo-Oluwa is in the dark")).toBeNull();

    power.current = { ...power.current, outage: true };
    view.rerender(<PowerOutagePopup />);
    expect(screen.getByText("Ogo-Oluwa is in the dark")).toBeInTheDocument();
    expect(screen.getByText(/until 6:30 PM/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Okay" }));
    expect(screen.queryByText("Ogo-Oluwa is in the dark")).toBeNull();

    power.current = { ...power.current, outage: false };
    view.rerender(<PowerOutagePopup />);
    expect(screen.getByText("Power is back")).toBeInTheDocument();
  });
});
