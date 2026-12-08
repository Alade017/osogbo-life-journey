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
  mallStops,
  mallStopById,
  routeInMallComplex,
  type MallLevel,
  type MallStop,
} from "@/game/osun-mall-complex";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

const LEVEL: MallLevel = 0;

function worldPoint([x, z]: WalkPoint): RoomPoint {
  return [x, MALL_LEVELS[LEVEL].y + 0.045, z];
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
  const { walk, position, positionRef, facing, walking, cancel } = useVenueMovement(
    "osun-mall-atrium",
    worldPoint(MALL_COMPLEX.spawn),
    4.35,
  );
  const [status, setStatus] = useState("");
  const [failed, setFailed] = useState(false);
  const request = useRef(0);
  const exterior = position[2] >= MALL_COMPLEX.frontEdge - 0.3;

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
    async (destination: WalkPoint, stopId?: MallStop) => {
      if (failed) return;
      const ticket = ++request.current;
      cancel();
      const [x, , z] = positionRef.current;
      const path = routeInMallComplex(LEVEL, [x, z], destination);
      if (!path) {
        setStatus("Choose an open walkway.");
        return;
      }
      setStatus("");
      if (!(await walk(path.map(worldPoint))) || request.current !== ticket || !stopId) return;
      setStatus(mallStopById[stopId].label);
    },
    [positionRef, walk, cancel, failed],
  );

  const onWalk = useCallback((point: WalkPoint) => void walkTo(point), [walkTo]);
  const visit = useCallback((id: MallStop) => void walkTo(mallStopById[id].point, id), [walkTo]);

  return (
    <section className="destination-venue-root" aria-label={name}>
      <header>
        <h2 className="font-bold">{name}</h2>
        <span className="text-xs text-muted-foreground">
          {exterior ? "Forecourt" : MALL_LEVELS[LEVEL].name}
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
            aria-label="Walkable Osun Mall floor"
          >
            <OsunMallComplexCamera player={position} exterior={exterior} />
            <OsunMallComplexScene exterior={exterior} onVisit={visit} onWalk={onWalk} />
            <MallShopkeepers level={LEVEL} />
            <MallCrowd level={LEVEL} />
            {locationId && character?.current_location_id === locationId && (
              <GroceryPopulationActor
                kind="mall"
                locationId={locationId}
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
                animation={walking ? "walk" : "idle"}
              />
            )}
          </WorldCanvas>
        </VenueSceneBoundary>
      </div>
      <div data-venue-controls>
        {failed && <p role="alert">The 3D mall could not load.</p>}
        <nav className="flex flex-wrap gap-1" aria-label="Mall destinations">
          {mallStops.map(({ id, label }) => (
            <Button
              key={id}
              type="button"
              size="sm"
              variant="outline"
              className="rounded-full"
              disabled={failed}
              onClick={() => visit(id)}
            >
              {label}
            </Button>
          ))}
        </nav>
        <span role="status">{status}</span>
      </div>
    </section>
  );
}
