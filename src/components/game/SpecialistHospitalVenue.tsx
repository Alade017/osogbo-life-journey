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
import { SceneInteractionOverlay } from "@/components/3d/SceneInteractionOverlay";
import { InteractionMarker } from "@/components/3d/InteractionMarker";
import { nearestSceneInteraction } from "@/game/scene-interaction-proximity";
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

const areaNames = { grounds: "Hospital grounds", 0: "Ground floor", 1: "First floor" };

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
  const [selected, setSelected] = useState<string | null>(null);
  const [destinationsOpen, setDestinationsOpen] = useState(false);
  const [dismissedNearby, setDismissedNearby] = useState<string | null>(null);
  const dismiss = useCallback(() => setSelected(null), []);

  useEffect(
    () => () => {
      ticket.current++;
    },
    [],
  );
  const markFailed = useCallback(() => setFailed(true), []);

  function routeTo(point: WalkPoint) {
    const [x, , z] = walker.positionRef.current;
    return hospitalRoute(area, [x, z], point);
  }

  function openDoors(path: WalkPoint[]) {
    if (area === "grounds") return;
    setDoors(
      hospitalRooms[area]
        .filter((room) =>
          path.some(
            ([x, z]) => Math.abs(z - hospitalDoorZ(room)) < 0.39 && Math.abs(x - room.doorX) < 0.91,
          ),
        )
        .map(({ id }) => id),
    );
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
    dismiss();
    setDestinationsOpen(false);
    const path = routeTo(point);
    if (!path) {
      setStatus("Choose a clear walkway or tap a door.");
      return;
    }
    const request = ++ticket.current;
    setStatus("");
    openDoors(path);
    if (
      !(await walker.walk(path.map((step) => hospitalPoint(step, area)))) ||
      ticket.current !== request
    )
      return;
    const arrived = room ?? roomAt(point);
    setStatus(arrived ? `${arrived.label}. ${hospitalRoomNotes[arrived.use]}` : (label ?? ""));
  }

  async function transfer(kind: NonNullable<typeof busy>) {
    if (locked.current || failed || (kind === "entrance" ? area === 1 : area === "grounds")) return;
    dismiss();
    setDestinationsOpen(false);
    const target: HospitalArea =
      kind === "entrance" ? (area === "grounds" ? 0 : "grounds") : area === 0 ? 1 : 0;
    const approach =
      kind === "entrance"
        ? area === "grounds"
          ? hospital.porch
          : hospital.lobby
        : kind === "lift"
          ? hospital.liftApproach
          : area === 0
            ? hospital.lowerApproach
            : hospital.upperApproach;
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
      if (!(await step(path.map((point) => hospitalPoint(point, area))))) return;
      leftApproach = true;
      if (kind === "entrance") {
        setEntranceOpen(true);
        if (target === 0) setVisibleArea(0);
        arrived = await step([
          hospitalPoint(target === "grounds" ? hospital.porch : hospital.lobby, target),
        ]);
      } else if (kind === "stairs" && area !== "grounds") {
        setVisibleArea(1);
        arrived = await step(hospitalStairPath(area));
      } else {
        setLiftOpen(true);
        if (!(await step([hospitalPoint(hospital.liftCabin, area)]))) return;
        setLiftOpen(false);
        if (!(await step([hospitalPoint(hospital.liftCabin, target)]))) return;
        setVisibleArea(target);
        setLiftOpen(true);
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
  const destinations = [
    ...(area !== 1 ? [{
      id: "entrance",
      label: area === "grounds" ? "Enter hospital" : "Go outside",
      point: area === "grounds" ? hospital.porch : hospital.lobby,
      run: () => void transfer("entrance"),
    }] : []),
    ...(area === "grounds" ? [{
      id: "ambulance",
      label: "Ambulance bay",
      point: hospital.ambulanceStop,
      run: () => void walkTo(hospital.ambulanceStop, undefined, "Ambulance bay"),
    }] : [
      {
        id: "stairs",
        label: area === 0 ? "Stairs up" : "Stairs down",
        point: area === 0 ? hospital.lowerApproach : hospital.upperApproach,
        run: () => void transfer("stairs"),
      },
      {
        id: "lift",
        label: area === 0 ? "Lift to first floor" : "Lift to ground floor",
        point: hospital.liftApproach,
        run: () => void transfer("lift"),
      },
      ...hospitalRooms[area].map((room) => ({
        id: room.id, label: room.label, point: [room.doorX, hospitalDoorZ(room)] as WalkPoint,
        run: () => void walkTo(room.point, room),
      })),
    ]),
  ];
  // Use the existing movement state, not a new frame subscription.
  const nearby = !disabled && !walker.walking && !destinationsOpen
    ? nearestSceneInteraction(destinations, [walker.position[0], walker.position[2]])
    : null;
  const nearbyKey = nearby ? String(area) + ":" + nearby.id : null;
  useEffect(() => {
    if (nearbyKey !== dismissedNearby && dismissedNearby !== null) setDismissedNearby(null);
  }, [nearbyKey, dismissedNearby]);
  const manualTarget = destinations.find((target) => target.id === selected);
  const activeTarget = destinationsOpen ? undefined :
    manualTarget ?? (nearbyKey && nearbyKey !== dismissedNearby ? nearby ?? undefined : undefined);
  function dismissPrompt() {
    dismiss();
    setDismissedNearby(nearbyKey);
  }
  function selectTarget(id: string) {
    if (!disabled && !walker.walking) {
      setDestinationsOpen(false);
      setStatus("");
      setDismissedNearby(null);
      setSelected(id);
    }
  }
  return (
    <section
      className={immersive ? "destination-venue-root" : "game-panel space-y-3 p-3"}
      aria-label={specialistHospital.name}
    >
      <header>
        <h2 className="font-bold">{specialistHospital.name}</h2>
        <span className="text-xs text-muted-foreground">{areaNames[area]}</span>
      </header>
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
            <SpecialistHospitalCamera area={sceneArea} player={walker.position}
              focusPoint={manualTarget && !destinationsOpen && !disabled && !walker.walking ? manualTarget.point : undefined} />
            <SpecialistHospitalScene
              area={sceneArea}
              entranceOpen={entranceOpen}
              liftOpen={liftOpen}
              doors={doors}
              onWalk={(point) => void walkTo(point)}
              onEntry={() => selectTarget("entrance")}
              onRoom={(room) => selectTarget(room.id)}
              onLift={() => selectTarget("lift")}
              onStairs={() => selectTarget("stairs")}
            />
            {activeTarget && !disabled && !walker.walking && (
              <>
              <InteractionMarker color="#43845c" selected radius={0.55}
                position={[activeTarget.point[0], hospitalPoint(activeTarget.point, area)[1] + 0.035, activeTarget.point[1]]} />
              <SceneInteractionOverlay
                position={[activeTarget.point[0], hospitalPoint(activeTarget.point, area)[1] + 2, activeTarget.point[1]]}
                targetId={activeTarget.id}
                targetLabel={activeTarget.label}
                actions={[{ id: activeTarget.id, label: activeTarget.label, onSelect: activeTarget.run }]}
                onDismiss={dismissPrompt}
              />
              </>
            )}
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
      <div className="hospital-context-controls">
        {failed && <p role="alert">The 3D hospital could not load.</p>}
        <details className="hospital-destination-menu" open={destinationsOpen}
          onToggle={(event) => {
            setDestinationsOpen(event.currentTarget.open);
            if (event.currentTarget.open) dismiss();
          }}>
          <summary className="scene-interaction-pill">Destinations</summary>
          <nav aria-label="Hospital destinations" className="hospital-destination-list">
            {destinations.map((target) => (
              <Button key={target.id} size="sm" variant="outline" className="rounded-full"
                disabled={disabled} onClick={target.run}>
                {target.label}
              </Button>
            ))}
          </nav>
        </details>
      </div>
      <div role="status" className="hospital-context-status">
          {busy === "lift" ? "Taking the lift" : status}
      </div>
    </section>
  );
}
