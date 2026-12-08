import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PerspectiveCamera } from "three";
import { OsunMallComplexCamera, OsunMallComplexScene } from "@/components/3d/OsunMallComplexScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { GroceryPopulationActor } from "@/components/3d/GroceryPopulationActor";
import { MallShopkeepers } from "@/components/3d/MallShopkeepers";
import { MallCrowd } from "@/components/3d/MallCrowd";
import { Button } from "@/components/ui/button";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import type { RoomPoint } from "@/game/house-navigation";
import {
  MALL_COMPLEX,
  MALL_LEVELS,
  mallEscalatorBetween,
  mallEscalatorLanding,
  mallStops,
  mallStopById,
  routeInMallComplex,
  type MallEscalator,
  type MallLevel,
  type MallStop,
} from "@/game/osun-mall-complex";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

function worldPoint(level: MallLevel, [x, z]: WalkPoint): RoomPoint {
  return [x, MALL_LEVELS[level].y + 0.045, z];
}

export function OsunMallComplex({
  name,
  locationId,
}: {
  name: string;
  locationId?: string | undefined;
}) {
  const { data: character } = useQuery(q.character());
  const { data: equipment } = useQuery(q.equipment());
  const appearance = useMemo(() => {
    const value = character?.appearance;
    return value && typeof value === "object" && !Array.isArray(value)
      ? (value as Appearance)
      : parseSavedAppearance(value);
  }, [character?.appearance]);
  const outfit = useMemo(() => normalizeEquippedItems(equipment), [equipment]);
  const camera = useMemo(() => new PerspectiveCamera(43, 1, 0.95, 300), []);
  const { walk, position, positionRef, place, facing, walking, cancel } = useVenueMovement(
    "osun-mall-atrium",
    worldPoint(0, MALL_COMPLEX.spawn),
    4.35,
  );
  const [level, setLevel] = useState<MallLevel>(0);
  const [targetLevel, setTargetLevel] = useState<MallLevel | null>(null);
  const [status, setStatus] = useState("");
  const [failed, setFailed] = useState(false);
  const request = useRef(0);
  const riding = useRef(false);
  const exterior = level === 0 && position[2] >= 11.7 && targetLevel === null;

  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );
  const markFailed = useCallback(() => {
    // Preserve the active escalator ticket so its rollback and finally block run.
    if (!riding.current) request.current++;
    cancel();
    setFailed(true);
  }, [cancel]);

  const walkTo = useCallback(
    async (destination: WalkPoint, stopId?: MallStop) => {
      if (riding.current || failed) return;
      const ticket = ++request.current;
      cancel();
      const [x, , z] = positionRef.current;
      const path = routeInMallComplex(level, [x, z], destination);
      if (!path) {
        setStatus("Choose an open walkway or an escalator.");
        return;
      }
      setStatus("");
      if (
        !(await walk(path.map((point) => worldPoint(level, point)))) ||
        request.current !== ticket ||
        !stopId
      )
        return;
      setStatus(mallStopById[stopId].label);
    },
    [level, positionRef, walk, cancel, failed],
  );

  const onWalk = useCallback((point: WalkPoint) => void walkTo(point), [walkTo]);
  const visit = useCallback(
    (id: MallStop) => {
      const stop = mallStopById[id];
      if (stop.level === level) void walkTo(stop.point, id);
    },
    [level, walkTo],
  );

  const onRide = useCallback(
    async (flight: MallEscalator) => {
      if (riding.current || failed || (flight.from !== level && flight.to !== level)) return;
      const ticket = ++request.current;
      cancel();
      const [x, , z] = positionRef.current;
      const landing = mallEscalatorLanding(flight, level);
      const approach = routeInMallComplex(level, [x, z], landing);
      if (!approach) {
        setStatus("The escalator landing is out of reach.");
        return;
      }
      const upward = level === flight.from;
      const next = upward ? flight.to : flight.from;
      riding.current = true;
      setStatus("");
      try {
        if (
          !(await walk(approach.map((point) => worldPoint(level, point)))) ||
          request.current !== ticket
        )
          return;
        setTargetLevel(next);
        const fromZ = upward ? flight.lowerZ : flight.upperZ;
        const toZ = upward ? flight.upperZ : flight.lowerZ;
        const steps: RoomPoint[] = [
          worldPoint(level, [flight.x, fromZ]),
          worldPoint(next, [flight.x, toZ]),
          worldPoint(next, mallEscalatorLanding(flight, next)),
        ];
        if (await walk(steps)) {
          if (request.current === ticket) {
            setLevel(next);
            setStatus(MALL_LEVELS[next].name);
          }
        } else if (request.current === ticket) {
          place(worldPoint(level, landing));
        }
      } finally {
        if (request.current === ticket) {
          riding.current = false;
          setTargetLevel(null);
        }
      }
    },
    [level, place, positionRef, walk, cancel, failed],
  );

  const up = mallEscalatorBetween(level, 1);
  const down = mallEscalatorBetween(level, -1);

  return (
    <section className="destination-venue-root" aria-label={name}>
      <header>
        <h2 className="font-bold">{name}</h2>
        <span className="text-xs text-muted-foreground">
          {targetLevel === null
            ? exterior
              ? "Forecourt"
              : MALL_LEVELS[level].name
            : "On the escalator"}
        </span>
      </header>
      <div data-venue-viewport>
        <VenueSceneBoundary onError={markFailed}>
          <WorldCanvas
            camera={camera}
            frameloop="demand"
            dpr={[1, 1.25]}
            gl={{ antialias: false, powerPreference: "low-power" }}
            onSceneError={markFailed}
            fallback={<p>The 3D mall could not load.</p>}
            aria-label="Walkable Osun Mall atrium"
          >
            <OsunMallComplexCamera player={position} exterior={exterior} />
            <OsunMallComplexScene
              level={level}
              exterior={exterior}
              transitionLevel={targetLevel}
              onRide={onRide}
              onVisit={visit}
              onWalk={onWalk}
            />
            <MallShopkeepers level={level} />
            <MallCrowd level={level} />
            {locationId && character?.current_location_id === locationId && (
              <GroceryPopulationActor
                kind="mall"
                locationId={locationId}
                floor={level}
                player={() => [positionRef.current[0], positionRef.current[2]]}
              />
            )}
            {character && (
              <WorldCharacter
                name={character.name}
                gender={character.gender}
                appearance={appearance}
                equipment={outfit}
                position={position}
                facing={facing}
                animation={walking && targetLevel === null ? "walk" : "idle"}
              />
            )}
          </WorldCanvas>
        </VenueSceneBoundary>
      </div>
      <div data-venue-controls>
        {failed && <p role="alert">The 3D mall could not load.</p>}
        <nav className="flex flex-wrap gap-1" aria-label="Mall destinations">
          {mallStops
            .filter((stop) => stop.level === level)
            .map(({ id, label }) => (
              <Button
                key={id}
                type="button"
                size="sm"
                variant="outline"
                className="rounded-full"
                disabled={failed || targetLevel !== null}
                onClick={() => visit(id)}
              >
                {label}
              </Button>
            ))}
          {up && (
            <Button
              type="button"
              size="sm"
              className="rounded-full"
              disabled={failed || targetLevel !== null}
              onClick={() => void onRide(up)}
            >
              Escalator up
            </Button>
          )}
          {down && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="rounded-full"
              disabled={failed || targetLevel !== null}
              onClick={() => void onRide(down)}
            >
              Escalator down
            </Button>
          )}
        </nav>
        <span role="status">{status}</span>
      </div>
    </section>
  );
}
