import { useEffect, useRef, useState } from "react";

/** Faster than tap-to-walk so the stick feels responsive in the cramped rooms. */
const JOYSTICK_METRES_PER_SECOND = 3.6;
/** Stand-in run speed multiplier, used only on the grounds outside the clinic. */
const JOYSTICK_RUN_MULTIPLIER = 1.9;
const JOYSTICK_DEADZONE = 0.12;

export type StickVector = { x: number; y: number };
import { useVenueMovement } from "./use-house-movement";
import {
  CLINIC_SPAWN,
  canWalkClinic,
  clinicPath,
  isClinicOutside,
  type ClinicPoint,
} from "@/game/clinic-navigation";
import { clinicRoomAt } from "@/game/community-clinic-layout";
import { smoothClinicPath } from "@/game/clinic-path-smoothing";

export function useClinicWalkthrough(
  resetKey: string,
  /** Camera heading in radians, kept current by the scene so stick directions follow the view. */
  headingRef: { current: number },
) {
  // Tap-to-walk uses the same pace as the stick, so the cramped rooms do not feel sluggish.
  const movement = useVenueMovement(
    resetKey,
    [CLINIC_SPAWN[0], 0.06, CLINIC_SPAWN[1]],
    JOYSTICK_METRES_PER_SECOND,
  );
  const position: ClinicPoint = [movement.position[0], movement.position[2]];
  const [message, setMessage] = useState("Tap a room or clear floor area to walk.");
  const operation = useRef(0);

  useEffect(() => {
    operation.current++;
    return () => {
      operation.current++;
    };
  }, [resetKey]);

  // Yaw the character keeps after arriving beside a piece of furniture, so it faces the piece.
  const [arrivalYaw, setArrivalYaw] = useState<number | null>(null);

  const walkTo = (target: ClinicPoint, faceAt?: ClinicPoint) => {
    const ticket = ++operation.current;
    movement.cancel();
    setArrivalYaw(null);
    const from = movement.positionRef.current;
    const path = clinicPath([from[0], from[2]], target);
    if (!path) {
      setMessage("That spot is blocked. Choose a clear room entrance or corridor.");
      return;
    }

    setMessage("Walking…");
    const smooth = smoothClinicPath(path);
    void movement.walk(smooth.map((point) => [point[0], 0.06, point[1]])).then((arrived) => {
      if (arrived && ticket === operation.current) {
        if (faceAt) {
          // Same yaw convention as joystick steering: atan2(dx, dz) points the body along (dx, dz).
          setArrivalYaw(Math.atan2(faceAt[0] - target[0], faceAt[1] - target[1]));
        }
        setMessage(
          (clinicRoomAt(target[0], target[1])?.name ?? "Clinic corridor") +
            " · Select the room actions or clinic visit controls when available.",
        );
      }
    });
  };

  // Joystick steering: moves relative to the camera, sliding along walls where a direction is blocked.
  const stick = useRef<StickVector | null>(null);
  // Steering state drives the walk pose and the body's facing while the stick is held.
  const [steering, setSteering] = useState(false);
  const [steerYaw, setSteerYaw] = useState(0);
  // Running is a toggle that only takes effect on the grounds outside the clinic.
  const [running, setRunningFlag] = useState(false);
  const runningRef = useRef(false);
  const setRunning = (on: boolean) => {
    const [px, , pz] = movement.positionRef.current;
    runningRef.current = on && isClinicOutside([px, pz]);
    setRunningFlag(runningRef.current);
  };
  const loop = useRef(0);
  const stepStick = (vector: StickVector, dt: number) => {
    const heading = headingRef.current;
    const forward = [-Math.sin(heading), -Math.cos(heading)];
    const right = [-forward[1]!, forward[0]!];
    // Pushing the stick up (negative y) moves away from the camera.
    const dx = right[0]! * vector.x - forward[0]! * vector.y;
    const dz = right[1]! * vector.x - forward[1]! * vector.y;
    const length = Math.hypot(dx, dz);
    if (length === 0) return;
    // Face the way the body is moving: the same yaw convention the character uses for compass facings.
    setSteerYaw(Math.atan2(dx, dz));
    const magnitude = Math.min(1, Math.hypot(vector.x, vector.y));
    const speed = JOYSTICK_METRES_PER_SECOND * (runningRef.current ? JOYSTICK_RUN_MULTIPLIER : 1);
    const distance = (speed * magnitude * dt) / length;
    const [px, , pz] = movement.positionRef.current;
    const candidates: ClinicPoint[] = [
      [px + dx * distance, pz + dz * distance],
      [px + dx * distance, pz],
      [px, pz + dz * distance],
    ];
    const next = candidates.find((point) => canWalkClinic(point));
    if (next) {
      movement.place([next[0], 0.06, next[1]], { temporary: true });
      // Running stops by itself the moment the character crosses back under the clinic roof.
      if (runningRef.current && !isClinicOutside(next)) setRunning(false);
    }
  };
  const runStick = (last: number) => (now: number) => {
    const vector = stick.current;
    if (!vector) {
      loop.current = 0;
      setSteering(false);
      return;
    }
    stepStick(vector, Math.min(0.05, (now - last) / 1000));
    loop.current = requestAnimationFrame(runStick(now));
  };
  const drive = (vector: StickVector | null) => {
    const active = vector && Math.hypot(vector.x, vector.y) > JOYSTICK_DEADZONE ? vector : null;
    stick.current = active;
    if (!active) return;
    setSteering(true);
    setArrivalYaw(null);
    if (!loop.current) {
      movement.cancel();
      setMessage("Walking…");
      loop.current = requestAnimationFrame(runStick(performance.now()));
    }
  };
  useEffect(
    () => () => {
      cancelAnimationFrame(loop.current);
      loop.current = 0;
      stick.current = null;
    },
    [],
  );

  return {
    ...movement,
    position,
    walkTo,
    drive,
    steering,
    steerYaw,
    arrivalYaw,
    running,
    setRunning,
    message,
    room: clinicRoomAt(position[0], position[1])?.id,
  };
}
