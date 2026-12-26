import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ClinicJoystick } from "@/components/game/ClinicJoystick";

// jsdom has no PointerEvent; MouseEvent carries the same coordinates for these tests.
if (!("PointerEvent" in globalThis)) {
  (globalThis as unknown as { PointerEvent: typeof MouseEvent }).PointerEvent = MouseEvent;
}

it("reports a direction while dragged and stops when released", () => {
  const onChange = vi.fn();
  render(<ClinicJoystick onChange={onChange} />);
  const stick = screen.getByRole("application", { name: "Move joystick" });

  // jsdom reports a zero-size box, so the centre is the origin and the pointer offset is the vector.
  fireEvent.pointerDown(stick, { clientX: 0, clientY: 0, pointerId: 1 });
  fireEvent.pointerMove(stick, { clientX: 0, clientY: -20, pointerId: 1 });
  const last = onChange.mock.lastCall?.[0];
  expect(last?.x).toBeCloseTo(0);
  expect(last?.y).toBeLessThan(0);

  fireEvent.pointerUp(stick, { clientX: 0, clientY: -20, pointerId: 1 });
  expect(onChange).toHaveBeenLastCalledWith(null);
});

it("stops steering when unmounted mid-drag", () => {
  const onChange = vi.fn();
  const view = render(<ClinicJoystick onChange={onChange} />);
  view.unmount();
  expect(onChange).toHaveBeenLastCalledWith(null);
});
