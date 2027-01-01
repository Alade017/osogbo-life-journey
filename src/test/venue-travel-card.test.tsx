import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { VenueTravelCard } from "@/components/game/trip/VenueTravelCard";

const destinations = [{ id: "clinic", name: "Clinic", travelFare: 500, travelMinutes: 10 }];

describe("VenueTravelCard", () => {
  it("sends the chosen destination and mode when Go is pressed", () => {
    const onGo = vi.fn();
    render(<VenueTravelCard destinations={destinations} modes={["walking", "keke"]} onGo={onGo} />);
    fireEvent.click(screen.getByRole("radio", { name: /Keke/ }));
    fireEvent.click(screen.getByRole("button", { name: "Go" }));
    expect(onGo).toHaveBeenCalledWith("clinic", "keke");
  });

  it("shows the estimated fare for each mode", () => {
    render(
      <VenueTravelCard destinations={destinations} modes={["walking", "keke"]} onGo={vi.fn()} />,
    );
    // Walking has no fare; keke is 500 × 1.15 = ₦575 over 10 × 0.95 + 2 = 12 minutes.
    expect(screen.getByRole("radio", { name: /Keke/ })).toHaveTextContent("₦575 · 12 min");
  });

  it("explains when there are no destinations", () => {
    render(<VenueTravelCard destinations={[]} modes={["walking"]} onGo={vi.fn()} />);
    expect(screen.getByText("No destinations are open right now.")).toBeInTheDocument();
  });
});
