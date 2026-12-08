import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PerspectiveCamera } from "three";
import { StadiumCamera, StadiumScene } from "@/components/3d/StadiumScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { Button } from "@/components/ui/button";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  STADIUM,
  stadiumRoute,
  stadiumStops,
  stadiumWorldPoint,
  type StadiumStop,
} from "@/game/stadium-lot";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

export function StadiumVenue() {
  const { data: character } = useQuery(q.character());
  const { data: equipment } = useQuery(q.equipment());
  const rawAppearance = character?.appearance;
  const appearance = useMemo(
    () =>
      rawAppearance && typeof rawAppearance === "object" && !Array.isArray(rawAppearance)
        ? (rawAppearance as Appearance)
        : parseSavedAppearance(rawAppearance),
    [rawAppearance],
  );
  const outfit = useMemo(() => normalizeEquippedItems(equipment), [equipment]);
  const camera = useMemo(() => new PerspectiveCamera(43, 1, 2, 630), []);
  const { cancel, facing, position, positionRef, walk, walking } = useVenueMovement(
    "stadium",
    stadiumWorldPoint(STADIUM.spawn),
    4.8,
  );
  const [overview, setOverview] = useState(true);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState("");
  const attempt = useRef(0);
  useEffect(
    () => () => {
      attempt.current++;
    },
    [],
  );

  const onFailure = useCallback(() => {
    attempt.current++;
    cancel();
    setFailed(true);
  }, [cancel]);

  const walkTo = useCallback(
    async (point: WalkPoint, label?: string) => {
      if (failed) return;
      const request = ++attempt.current;
      cancel();
      const [x, , z] = positionRef.current;
      const route = stadiumRoute([x, z], point);
      if (!route) {
        setStatus("Choose an open path or a stair aisle.");
        return;
      }
      setOverview(false);
      setStatus(label ? `Heading to ${label.toLowerCase()}…` : "");
      const arrived = await walk(route);
      if (request === attempt.current) setStatus(arrived && label ? label : "");
    },
    [positionRef, walk, cancel, failed],
  );

  const onWalk = useCallback((point: WalkPoint) => void walkTo(point), [walkTo]);
  const visit = useCallback(
    (id: StadiumStop) => {
      const stop = stadiumStops.find((entry) => entry.id === id);
      if (stop) void walkTo(stop.point, stop.label);
    },
    [walkTo],
  );

  return (
    <section className="destination-venue-root" aria-label="Osogbo Township Stadium">
      <header>
        <h2 className="font-bold">Osogbo Township Stadium</h2>
      </header>
      <div data-venue-viewport>
        <VenueSceneBoundary onError={onFailure}>
          <WorldCanvas
            camera={camera}
            frameloop="demand"
            dpr={[1, 1.25]}
            gl={{ antialias: false, powerPreference: "low-power" }}
            aria-label="Walkable stadium"
            onSceneError={onFailure}
            fallback={<p>The stadium could not render on this device.</p>}
          >
            <StadiumCamera player={position} overview={overview} />
            <StadiumScene
              onWalk={onWalk}
              onVisit={visit}
              cutaway={!overview && position[1] > 0.15}
            />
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
        {failed && <p role="alert">The stadium scene could not load.</p>}
        <nav className="flex flex-wrap gap-1" aria-label="Stadium destinations">
          <Button
            size="sm"
            variant="outline"
            className="rounded-full"
            disabled={failed}
            onClick={() => void walkTo(STADIUM.spawn, "At the entrance")}
          >
            Return to entrance
          </Button>
          {stadiumStops.map(({ id, label }) => (
            <Button
              key={id}
              type="button"
              size="sm"
              variant={id === "pitch" ? "default" : "outline"}
              className="rounded-full"
              disabled={failed}
              onClick={() => visit(id)}
            >
              {label}
            </Button>
          ))}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="rounded-full"
            disabled={failed}
            onClick={() => setOverview((current) => !current)}
          >
            {overview ? "Follow character" : "Stadium overview"}
          </Button>
        </nav>
        <span role="status">{status}</span>
      </div>
    </section>
  );
}
