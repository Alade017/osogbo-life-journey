import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PerspectiveCamera } from "three";
import {
  CommunitySportsGroundScene,
  SportsGroundCamera,
} from "@/components/3d/CommunitySportsGroundScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { Button } from "@/components/ui/button";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  SPORTS_GROUND,
  insideSportsGym,
  sportsDestinations,
  sportsGroundRoute,
  type SportsDestination,
} from "@/game/sports-ground-lot";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

const worldPoint = ([x, z]: WalkPoint): [number, number, number] => [x, 0.037, z];

export function CommunitySportsGroundVenue({
  locationName,
  onOpenActivities,
}: {
  locationName: string;
  onOpenActivities?: (() => void) | undefined;
}) {
  const { data: character } = useQuery(q.character());
  const { data: equipment } = useQuery(q.equipment());
  const raw = character?.appearance;
  const appearance = useMemo(
    () =>
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as Appearance)
        : parseSavedAppearance(raw),
    [raw],
  );
  const outfit = useMemo(() => normalizeEquippedItems(equipment), [equipment]);
  const camera = useMemo(() => new PerspectiveCamera(45, 1, 0.1, 245), []);
  const walker = useVenueMovement("sports-ground", worldPoint(SPORTS_GROUND.spawn));
  const [overview, setOverview] = useState(true);
  const [status, setStatus] = useState("");
  const [failed, setFailed] = useState(false);
  const request = useRef(0);
  const cancelActivity = useCallback(() => {
    ++request.current;
    walker.cancel();
  }, [walker.cancel]);
  useEffect(
    () => () => {
      ++request.current;
    },
    [],
  );
  const markFailed = useCallback(() => {
    cancelActivity();
    setFailed(true);
  }, [cancelActivity]);
  const [x, , z] = walker.position;
  const inGym = insideSportsGym([x, z]);

  async function walkTo(point: WalkPoint, label?: string) {
    if (failed) return;
    const ticket = ++request.current;
    walker.cancel();
    const [currentX, , currentZ] = walker.positionRef.current;
    const route = sportsGroundRoute([currentX, currentZ], point);
    if (!route) {
      setStatus("Choose a clear spot or use a facility entrance.");
      return;
    }
    setOverview(false);
    setStatus("");
    if ((await walker.walk(route.map(worldPoint))) && request.current === ticket && label)
      setStatus(label);
  }
  function visit(id: SportsDestination) {
    const destination = sportsDestinations.find((item) => item.id === id);
    if (destination) void walkTo(destination.point, destination.label);
  }

  return (
    <section className="destination-venue-root" aria-label={locationName}>
      <header>
        <h2 className="font-bold">{locationName}</h2>
        <span className="text-xs text-muted-foreground">
          {inGym ? "Gym centre" : "Sports compound"}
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
            fallback={<p>The sports ground scene is unavailable.</p>}
            aria-label="Sports compound"
          >
            <SportsGroundCamera player={walker.position} overview={overview} inGym={inGym} />
            <CommunitySportsGroundScene
              inGym={inGym}
              onWalk={(point) => void walkTo(point)}
              onDestination={visit}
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
        {failed && <p role="alert">The 3D sports ground could not load.</p>}
        <div className="flex! flex-wrap gap-2! pt-0!">
          <Button
            size="sm"
            variant="outline"
            className="rounded-full"
            disabled={failed}
            onClick={() => void walkTo(SPORTS_GROUND.spawn, "At the entrance")}
          >
            Return to entrance
          </Button>
          {sportsDestinations.slice(0, 3).map(({ id, label }) => (
            <Button
              key={id}
              size="sm"
              variant="outline"
              className="rounded-full"
              disabled={failed}
              onClick={() => visit(id)}
            >
              {label}
            </Button>
          ))}
        </div>
        <nav aria-label="More at the sports ground" className="venue-waypoints">
          {sportsDestinations.slice(3).map(({ id, label }) => (
            <Button
              key={id}
              size="sm"
              variant="ghost"
              className="rounded-full"
              disabled={failed}
              onClick={() => visit(id)}
            >
              {label}
            </Button>
          ))}
          <Button
            size="sm"
            variant="ghost"
            className="rounded-full"
            disabled={failed}
            aria-pressed={overview}
            onClick={() => setOverview((value) => !value)}
          >
            Compound overview
          </Button>
          {onOpenActivities && (
            <Button
              size="sm"
              variant="ghost"
              className="rounded-full"
              onClick={() => {
                cancelActivity();
                onOpenActivities();
              }}
            >
              Training and events
            </Button>
          )}
        </nav>
        <span role="status" className="text-xs">
          {status}
        </span>
      </div>
    </section>
  );
}
