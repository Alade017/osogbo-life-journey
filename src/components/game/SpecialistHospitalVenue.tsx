import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PerspectiveCamera } from "three";
import {
  SpecialistHospitalCamera,
  SpecialistHospitalScene,
} from "@/components/3d/SpecialistHospitalScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { Button } from "@/components/ui/button";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  hospital,
  hospitalDoorZ,
  hospitalPoint,
  hospitalRooms,
  hospitalRoomNotes,
  hospitalRoute,
  hospitalStairPath,
  type HospitalArea,
  type HospitalRoom,
} from "@/game/specialist-hospital";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import { specialistHospital } from "@/lib/specialist-hospital-location";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

export function SpecialistHospitalVenue({ immersive }: { immersive?: boolean | undefined }) {
  const { data: character } = useQuery(q.character());
  const { data: equipment } = useQuery(q.equipment());
  const appearance = useMemo(() => {
    const raw = character?.appearance;
    return raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Appearance)
      : parseSavedAppearance(raw);
  }, [character?.appearance]);
  const outfit = useMemo(() => normalizeEquippedItems(equipment), [equipment]);
  const camera = useMemo(() => new PerspectiveCamera(43, 1, 0.12, 240), []);
  const walker = useVenueMovement(
    specialistHospital.slug,
    hospitalPoint(hospital.spawn, "grounds"),
    5,
  );
  const [area, setArea] = useState<HospitalArea>("grounds");
  const [visibleArea, setVisibleArea] = useState<HospitalArea | null>(null);
  const [entranceOpen, setEntranceOpen] = useState(false);
  const [liftOpen, setLiftOpen] = useState(false);
  const [busy, setBusy] = useState<"entrance" | "stairs" | "lift" | null>(null);
  const [doors, setDoors] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const [failed, setFailed] = useState(false);
  const locked = useRef(false);
  const ticket = useRef(0);
  const sceneArea = visibleArea ?? area;

  useEffect(
    () => () => {
      ticket.current++;
    },
    [],
  );
  const markFailed = useCallback(() => {
    if (!locked.current) ++ticket.current;
    walker.cancel();
    setFailed(true);
    setDoors([]);
  }, [walker.cancel]);

  function routeTo(point: WalkPoint) {
    const [x, , z] = walker.positionRef.current;
    return hospitalRoute(area, [x, z], point);
  }

  function openDoors(path: WalkPoint[], destination?: HospitalRoom) {
    if (area === "grounds") return;
    const crossed = hospitalRooms[area].filter((room) => {
      const halfWidth = room.id === "reception" ? 1.48 : 0.85;
      return path.some(([x, z]) =>
        Math.abs(z - hospitalDoorZ(room)) < 0.82 &&
        Math.abs(x - room.doorX) < halfWidth + 0.35,
      );
    });
    setDoors([...new Set([...crossed.map(({ id }) => id), ...(destination ? [destination.id] : [])])]);
  }

  async function waitForDoors() {
    // Commit the open state before movement, then allow the hinged leaf to clear the doorway.
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await new Promise<void>((resolve) => window.setTimeout(resolve, 360));
  }

  function roomAt(point: WalkPoint) {
    if (area === "grounds") return;
    return hospitalRooms[area].find(
      ({ rect }) =>
        Math.abs(point[0] - rect.x) < rect.w / 2 && Math.abs(point[1] - rect.z) < rect.d / 2,
    );
  }

  async function walkTo(point: WalkPoint, room?: HospitalRoom, label?: string) {
    if (locked.current || failed) return;
    const request = ++ticket.current;
    walker.cancel();
    setDoors([]);
    const path = routeTo(point);
    if (!path) {
      setStatus("Choose a clear walkway or tap a door.");
      return;
    }
    setStatus("");
    openDoors(path, room ?? roomAt(point));
    try {
      await waitForDoors();
      if (
        !(await walker.walk(path.map((step) => hospitalPoint(step, area)))) ||
        ticket.current !== request
      )
        return;
      const arrived = room ?? roomAt(point);
      setStatus(arrived ? `${arrived.label}. ${hospitalRoomNotes[arrived.use]}` : (label ?? ""));
    } finally {
      if (ticket.current === request) setDoors([]);
    }
  }

  async function transfer(kind: NonNullable<typeof busy>) {
    if (locked.current || failed || (kind === "entrance" && area !== "grounds" && area !== 0) || (kind !== "entrance" && area === "grounds")) return;
    const stairUp = kind === "stairs" && area === 0;
    const target: HospitalArea =
      kind === "entrance"
        ? area === "grounds" ? 0 : "grounds"
        : kind === "lift"
          ? area === 0 ? 1 : area === 1 ? 2 : 1
          : stairUp ? 1 : 0;
    const approach =
      kind === "entrance"
        ? area === "grounds"
          ? hospital.porch
          : hospital.lobby
        : kind === "lift"
          ? hospital.liftApproach
          : area === 0
            ? hospital.lowerApproach
            : area === 1
              ? hospital.upperApproach
              : hospital.topApproach;
    walker.cancel();
    setDoors([]);
    const path = routeTo(approach);
    if (!path) {
      setStatus("The passage is blocked.");
      return;
    }
    const request = ++ticket.current;
    locked.current = true;
    setBusy(kind);
    setStatus("");
    openDoors(path);
    const current = () => ticket.current === request;
    const step = async (points: Parameters<typeof walker.walk>[0]) =>
      (await walker.walk(points)) && current();
    let arrived = false;
    let leftApproach = false;
    try {
      await waitForDoors();
      if (!(await step(path.map((point) => hospitalPoint(point, area))))) return;
      leftApproach = true;
      if (kind === "entrance") {
        setEntranceOpen(true);
        if (target === 0) setVisibleArea(0);
        arrived = await step([
          hospitalPoint(target === "grounds" ? hospital.porch : hospital.lobby, target),
        ]);
      } else if (kind === "stairs" && area !== "grounds" && area < 2) {
        setVisibleArea(target);
        arrived = await step(hospitalStairPath(area, stairUp ? "up" : "down"));
      } else {
        setStatus("Lift doors opening");
        setLiftOpen(true);
        await new Promise<void>((resolve) => window.setTimeout(resolve, 340));
        if (!(await step([hospitalPoint(hospital.liftCabin, area)]))) return;
        setLiftOpen(false);
        setStatus("Lift travelling");
        await new Promise<void>((resolve) => window.setTimeout(resolve, 260));
        if (!(await step([hospitalPoint(hospital.liftCabin, target)]))) return;
        setVisibleArea(target);
        setLiftOpen(true);
        setStatus("Lift doors opening");
        await new Promise<void>((resolve) => window.setTimeout(resolve, 340));
        arrived = await step([hospitalPoint(hospital.liftApproach, target)]);
      }
    } finally {
      if (current()) {
        if (arrived) setArea(target);
        else if (leftApproach) walker.place(hospitalPoint(approach, area));
        setVisibleArea(null);
        setEntranceOpen(false);
        setLiftOpen(false);
        setDoors([]);
        setBusy(null);
        locked.current = false;
      }
    }
  }

  const disabled = busy !== null || failed;
  return (
    <section
      className={immersive ? "destination-venue-root" : "game-panel space-y-3 p-3"}
      aria-label={specialistHospital.name}
    >
      <div data-venue-viewport className="relative h-[64svh] min-h-72 overflow-hidden rounded-lg">
        <VenueSceneBoundary onError={markFailed}>
          <WorldCanvas
            camera={camera}
            frameloop="demand"
            dpr={[1, 1.25]}
            gl={{ antialias: false, powerPreference: "low-power" }}
            onSceneError={markFailed}
            aria-label="Walkable Osun Specialist Hospital"
            fallback={<p>The 3D hospital is unavailable on this device.</p>}
          >
            <SpecialistHospitalCamera area={sceneArea} player={walker.position} />
            <SpecialistHospitalScene
              area={sceneArea}
              entranceOpen={entranceOpen}
              liftOpen={liftOpen}
              doors={doors}
              onWalk={(point) => void walkTo(point)}
              onEntry={() => void transfer("entrance")}
              onRoom={(room) => void walkTo(room.point, room)}
              onLift={() => void transfer("lift")}
              onStairs={() => void transfer("stairs")}
              liftY={walker.position[1]}
            />
            {character && (
              <WorldCharacter
                position={walker.position}
                facing={walker.facing}
                animation={walker.walking ? "walk" : "idle"}
                name={character.name}
                gender={character.gender}
                appearance={appearance}
                equipment={outfit}
              />
            )}
          </WorldCanvas>
        </VenueSceneBoundary>
      </div>
      <div data-venue-controls>
        {failed && <p role="alert">The 3D hospital could not load.</p>}
        <nav className="flex flex-wrap gap-1" aria-label="Hospital destinations">
          {(area === "grounds" || area === 0) && (
            <Button
              size="sm"
              className="rounded-full"
              disabled={disabled}
              onClick={() => void transfer("entrance")}
            >
              {area === "grounds" ? "Enter hospital" : "Go outside"}
            </Button>
          )}
          {area === "grounds" ? (
            <>
              <Button
                size="sm"
                variant="outline"
                className="rounded-full"
                disabled={disabled}
                onClick={() => void walkTo(hospital.spawn, undefined, "Hospital entrance")}
              >
                Return to entrance
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="rounded-full"
                disabled={disabled}
                onClick={() => void walkTo(hospital.ambulanceStop, undefined, "Ambulance bay")}
              >
                Ambulance bay
              </Button>
            </>
          ) : (
            <>
              {area === 0 && (
                <Button size="sm" variant="outline" className="rounded-full" disabled={disabled}
                  onClick={() => void transfer("stairs")}>
                  Stairs up to first floor
                </Button>
              )}
              {area === 1 && (
                <Button size="sm" variant="outline" className="rounded-full" disabled={disabled}
                  onClick={() => void transfer("stairs")}>
                  Stairs down to ground floor
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                className="rounded-full"
                disabled={disabled}
                onClick={() => void transfer("lift")}
              >
                Lift to {area === 0 ? "first floor" : area === 1 ? "second floor" : "ground floor"}
              </Button>
              {hospitalRooms[area].map((room) => (
                <Button
                  key={room.id}
                  size="sm"
                  variant="ghost"
                  className="rounded-full"
                  disabled={disabled}
                  onClick={() => void walkTo(room.point, room)}
                >
                  {room.label}
                </Button>
              ))}
            </>
          )}
        </nav>
        <span role="status" className="text-xs">
          {busy === "lift" ? "Taking the lift" : busy === "stairs" ? "Using stairs" : status}
        </span>
      </div>
    </section>
  );
}
