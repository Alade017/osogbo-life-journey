import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PerspectiveCamera } from "three";
import {
  VeterinaryClinicCamera,
  VeterinaryClinicScene,
} from "@/components/3d/VeterinaryClinicScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { SceneInteractionOverlay } from "@/components/3d/SceneInteractionOverlay";
import { ContextualVenueControls, useContextualVenueTarget, type ContextualVenueTarget } from "./ContextualVenueControls";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  VET_LOT,
  clinicRoomDoors,
  clinicStops,
  isInsideVetClinic,
  isInPetRun,
  vetClinicRoute,
  type ClinicDoor,
  type ClinicStop,
} from "@/game/veterinary-clinic-lot";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import { veterinaryClinic } from "@/lib/veterinary-clinic-location";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

const point3 = ([x, z]: WalkPoint): [number, number, number] => [x, 0.035, z];
const entrance = clinicRoomDoors[0];

export function VeterinaryClinicVenue() {
  const { data: character } = useQuery(q.character());
  const { data: equipment } = useQuery(q.equipment());
  const savedAppearance = character?.appearance;
  const appearance = useMemo(
    () =>
      savedAppearance && typeof savedAppearance === "object" && !Array.isArray(savedAppearance)
        ? (savedAppearance as Appearance)
        : parseSavedAppearance(savedAppearance),
    [savedAppearance],
  );
  const outfit = useMemo(() => normalizeEquippedItems(equipment), [equipment]);
  const camera = useMemo(() => new PerspectiveCamera(43, 1, 0.55, 220), []);
  const { cancel, facing, position, positionRef, walk, walking } = useVenueMovement(
    veterinaryClinic.slug,
    point3(VET_LOT.spawn),
    3.35,
  );
  const [status, setStatus] = useState("");
  const interaction = useContextualVenueTarget();
  const clearInteraction = interaction.clear;
  const [failed, setFailed] = useState(false);
  const request = useRef(0);
  const current: WalkPoint = [position[0], position[2]];
  const inside = isInsideVetClinic(current);
  const inRun = isInPetRun(current);

  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );

  const markFailed = useCallback(() => {
    request.current++;
    cancel();
    setFailed(true);
  }, [cancel]);

  const walkTo = useCallback(
    async (destination: WalkPoint, label?: string) => {
      clearInteraction();
      const [x, , z] = positionRef.current;
      const waypoints = vetClinicRoute([x, z], destination);
      if (!waypoints) {
        setStatus("Choose an open path or doorway.");
        return;
      }
      const ticket = ++request.current;
      setStatus("");
      const arrived = await walk(waypoints.map(point3));
      if (arrived && request.current === ticket && label) setStatus(label);
    },
    [positionRef, walk, clearInteraction],
  );

  const onWalk = useCallback((target: WalkPoint) => void walkTo(target), [walkTo]);
  const onDoor = useCallback(
    (door: ClinicDoor) => {
      const [x, , z] = positionRef.current;
      const leaving = door.id === "entry" ? isInsideVetClinic([x, z]) : z < door.z;
      const target = leaving
        ? door.id === "entry"
          ? door.outside
          : ([door.x, -0.35] as WalkPoint)
        : door.arrival;
      void walkTo(target);
    },
    [positionRef, walkTo],
  );
  const visit = useCallback(
    (id: ClinicStop) => {
      const stop = clinicStops.find((entry) => entry.id === id);
      if (stop) void walkTo(stop.point, stop.label);
    },
    [walkTo],
  );

  const visibleStops = inside
    ? clinicStops.filter((stop) => stop.id !== "run")
    : clinicStops.slice(-1);

  const targets: ContextualVenueTarget[] = [
    { id: "door-entry", label: inside ? "Courtyard" : "Enter clinic",
      point: [entrance.x, entrance.z], run: () => onDoor(entrance) },
    ...(inside ? clinicRoomDoors.slice(1).map((door) => ({
      id: "door-" + door.id, label: clinicStops.find((stop) => stop.id === door.id)?.label ?? door.id,
      point: [door.x, door.z] as WalkPoint, run: () => onDoor(door),
    })) : []),
    ...visibleStops.map((stop) => ({ ...stop, run: () => visit(stop.id) })),
  ];
  const active = interaction.resolve(targets, current, failed || walking);
  return (
    <section className="destination-venue-root" aria-label={veterinaryClinic.name}>
      <header>
        <h2 className="font-bold">{veterinaryClinic.name}</h2>
        <span className="text-xs text-muted-foreground">
          {inside ? "Clinic interior" : inRun ? "Pet run" : "Courtyard"}
        </span>
      </header>
      <div data-venue-viewport>
        <VenueSceneBoundary onError={markFailed}>
          <WorldCanvas
            camera={camera}
            frameloop="demand"
            dpr={[1, 1.25]}
            gl={{ antialias: false, powerPreference: "low-power" }}
            aria-label="Walkable veterinary clinic"
            onSceneError={markFailed}
            fallback={<p>The 3D clinic scene is unavailable.</p>}
          >
            <VeterinaryClinicCamera player={position} inside={inside} inRun={inRun} />
            <VeterinaryClinicScene
              inside={inside}
              player={position}
              onWalk={onWalk}
              onDoor={(door) => interaction.select("door-" + door.id)}
              onVisit={(id) => interaction.select(id)}
            />
            {active && (
              <SceneInteractionOverlay position={[active.point[0], 2, active.point[1]]}
                targetId={active.id} targetLabel={active.label}
                actions={[{ id: active.id, label: active.label, onSelect: active.run }]}
                onDismiss={() => interaction.dismiss(active.id)} />
            )}
            {character && (
              <WorldCharacter
                name={character.name}
                gender={character.gender}
                appearance={appearance}
                equipment={outfit}
                position={position}
                facing={facing}
                animation={walking ? "walk" : "idle"}
              />
            )}
          </WorldCanvas>
        </VenueSceneBoundary>
      </div>
      <ContextualVenueControls targets={targets} interaction={interaction}
        disabled={failed} status={status}
        failed={failed} />
    </section>
  );
}
