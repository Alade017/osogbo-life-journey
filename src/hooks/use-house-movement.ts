import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RoomPoint } from "@/game/house-navigation";

type HouseFloor = 0 | 1;
type HouseBounds = { width: number; depth: number; upstairs: boolean };
type SavedPosition = { point: RoomPoint; floor: HouseFloor };
type PlacementOptions = { floor?: HouseFloor; temporary?: boolean };

const POSITION_KEY_PREFIX = "osun:house:position:";

/** Last resting spot in a house, kept per house for this browser tab so a refresh resumes there. */
function readSavedPosition(houseKey: string, bounds?: HouseBounds): SavedPosition | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(POSITION_KEY_PREFIX + houseKey);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value) || ![3, 4].includes(value.length)) return null;
    const [x, y, z, level] = value;
    if (![x, y, z].every((part) => typeof part === "number" && Number.isFinite(part))) return null;
    if (level !== undefined && level !== 0 && level !== 1) return null;
    if (
      bounds &&
      (Math.abs(x) > bounds.width / 2 ||
        Math.abs(z) > bounds.depth / 2 ||
        Math.abs(y - 0.06) > 0.01 ||
        (level === 1 && !bounds.upstairs))
    )
      return null;
    return { point: [x, y, z], floor: level ?? 0 };
  } catch {
    return null;
  }
}

function savePosition(houseKey: string, point: RoomPoint, floor: HouseFloor): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      POSITION_KEY_PREFIX + houseKey,
      JSON.stringify([...point, floor]),
    );
  } catch {
    // Storage can be full or disabled; the character then simply starts at the default spot.
  }
}

export function useHouseMovement(resetKey: string, initial: RoomPoint, bounds?: HouseBounds) {
  return useMovement(resetKey, initial, 2.2, true, bounds);
}

export function useVenueMovement(resetKey: string, initial: RoomPoint, metresPerSecond = 2.2) {
  return useMovement(resetKey, initial, metresPerSecond, false);
}

function useMovement(
  resetKey: string,
  initial: RoomPoint,
  metresPerSecond: number,
  persist: boolean,
  bounds?: HouseBounds,
) {
  const [saved] = useState(() => (persist ? readSavedPosition(resetKey, bounds) : null));
  const [position, setPosition] = useState<RoomPoint>(saved?.point ?? initial);
  const [floor, setFloor] = useState<HouseFloor>(saved?.floor ?? 0);
  const floorRef = useRef(floor);
  const [walking, setWalking] = useState(false);
  const [facing, setFacing] = useState<"north" | "south" | "east" | "west">("south");
  const facingRef = useRef(facing);
  // Continuous heading of the current step, so the body can turn through curves.
  const [yaw, setYaw] = useState(0);
  const yawRef = useRef(0);
  const current = useRef(position),
    resting = useRef(position),
    frame = useRef(0),
    resolve = useRef<((arrived: boolean) => void) | null>(null),
    houseKey = useRef(resetKey),
    generation = useRef(0);
  const cancel = useCallback(
    (restore = true) => {
      ++generation.current;
      cancelAnimationFrame(frame.current);
      resolve.current?.(false);
      resolve.current = null;
      if (persist && restore) {
        current.current = resting.current;
      }
      setPosition([...current.current]);
      setWalking(false);
    },
    [persist],
  );
  useLayoutEffect(() => {
    cancel();
    houseKey.current = resetKey;
    const start = persist ? readSavedPosition(resetKey, bounds) : null;
    current.current = start?.point ?? initial;
    resting.current = current.current;
    floorRef.current = start?.floor ?? 0;
    setPosition(current.current);
    setFloor(floorRef.current);
    return cancel;
  }, [resetKey, cancel, persist]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const stop = () => {
      if (document.hidden || !navigator.onLine) cancel();
    };
    document.addEventListener("visibilitychange", stop);
    window.addEventListener("offline", stop);
    return () => {
      document.removeEventListener("visibilitychange", stop);
      window.removeEventListener("offline", stop);
    };
  }, [cancel]);
  const walk = useCallback(
    (path: RoomPoint[], temporary = false) => {
      cancel(false);
      if (
        !Number.isFinite(metresPerSecond) ||
        metresPerSecond <= 0 ||
        path.some((point) => !point.every(Number.isFinite))
      )
        return Promise.resolve(false);
      if (path.length === 0) return Promise.resolve(true);
      const ticket = generation.current;
      const key = houseKey.current;
      resting.current = current.current;
      setWalking(true);
      return new Promise<boolean>((done) => {
        resolve.current = done;
        let segment = 0,
          last = performance.now(),
          paint = 0;
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const tick = (now: number) => {
          if (ticket !== generation.current) return;
          if (!Number.isFinite(now)) {
            cancel(false);
            return;
          }
          // A frame requested by an input event can carry a timestamp older than that event.
          const frameTime = Math.max(last, now);
          // Reduced-motion users still need continuous spatial movement; only shorten the
          // travel duration. Skipping interpolation here made every waypoint look like a teleport.
          const movementSpeed = metresPerSecond * (reduced ? 1.35 : 1);
          let remaining = Math.min(0.08, (frameTime - last) / 1000) * movementSpeed;
          last = frameTime;
          while (segment < path.length) {
            const to = path[segment]!,
              from = current.current,
              dx = to[0] - from[0],
              dz = to[2] - from[2],
              dy = to[1] - from[1],
              distance = Math.hypot(dx, dy, dz);
            if (!Number.isFinite(distance)) {
              cancel(false);
              return;
            }
            if (Math.hypot(dx, dz) > 0.001) {
              const heading = Math.atan2(dx, dz);
              if (
                Math.abs(
                  Math.atan2(
                    Math.sin(heading - yawRef.current),
                    Math.cos(heading - yawRef.current),
                  ),
                ) > 0.01
              ) {
                yawRef.current = heading;
                setYaw(heading);
              }
              const nextFacing =
                Math.abs(dx) > Math.abs(dz)
                  ? dx > 0
                    ? "east"
                    : "west"
                  : dz > 0
                    ? "south"
                    : "north";
              if (nextFacing !== facingRef.current) {
                facingRef.current = nextFacing;
                setFacing(nextFacing);
              }
            }
            if (distance <= remaining) {
              current.current = to;
              resting.current = to;
              remaining -= distance;
              segment++;
              continue;
            }
            current.current = [
              from[0] + (dx / distance) * remaining,
              from[1] + (dy / distance) * remaining,
              from[2] + (dz / distance) * remaining,
            ];
            break;
          }
          if (now - paint >= 33 || segment === path.length) {
            setPosition([...current.current]);
            paint = now;
          }
          if (segment === path.length) {
            setWalking(false);
            resolve.current = null;
            if (persist && !temporary) savePosition(key, resting.current, floorRef.current);
            done(true);
          } else frame.current = requestAnimationFrame(tick);
        };
        frame.current = requestAnimationFrame(tick);
      });
    },
    [cancel, metresPerSecond, persist],
  );
  /** Puts the character at a point without walking, e.g. just inside the door when entering. */
  const place = useCallback(
    (point: RoomPoint, options?: PlacementOptions) => {
      if (!point.every(Number.isFinite)) return;
      cancel(false);
      current.current = point;
      resting.current = point;
      if (options?.floor !== undefined) {
        floorRef.current = options.floor;
        setFloor(options.floor);
      }
      if (persist && !options?.temporary) savePosition(houseKey.current, point, floorRef.current);
      setPosition(point);
    },
    [cancel, persist],
  );
  return { position, floor, positionRef: current, walking, facing, yaw, walk, cancel, place };
}
