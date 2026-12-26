import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { StickVector } from "@/hooks/use-clinic-walkthrough";

const BASE_RADIUS = 56;
const KNOB_TRAVEL = 40;

/** On-screen thumb stick for steering the player. Reports null when released. */
export function ClinicJoystick({ onChange }: { onChange: (vector: StickVector | null) => void }) {
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const latest = useRef(onChange);
  latest.current = onChange;

  // If the stick is unmounted mid-drag (for example a sheet opens), stop steering.
  useEffect(() => () => latest.current(null), []);

  const move = (event: PointerEvent<HTMLDivElement>) => {
    const rect = base.current?.getBoundingClientRect();
    if (!rect) return;
    let x = event.clientX - (rect.left + rect.width / 2);
    let y = event.clientY - (rect.top + rect.height / 2);
    const distance = Math.hypot(x, y);
    const scale = distance > KNOB_TRAVEL ? KNOB_TRAVEL / distance : 1;
    x *= scale;
    y *= scale;
    setKnob({ x, y });
    onChange({ x: x / KNOB_TRAVEL, y: y / KNOB_TRAVEL });
  };

  const release = (event: PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture?.(event.pointerId);
    }
    setKnob({ x: 0, y: 0 });
    onChange(null);
  };

  return (
    <div
      ref={base}
      role="application"
      aria-label="Move joystick"
      className="clinic-joystick"
      data-active={knob.x !== 0 || knob.y !== 0 ? "true" : undefined}
      style={{ width: BASE_RADIUS * 2, height: BASE_RADIUS * 2 }}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture?.(event.pointerId);
        move(event);
      }}
      onPointerMove={(event) => {
        // Environments without pointer capture (such as jsdom) fall through to a plain move.
        const captured = event.currentTarget.hasPointerCapture?.(event.pointerId) ?? true;
        if (captured) move(event);
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <span
        className="clinic-joystick-knob"
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
      />
    </div>
  );
}
