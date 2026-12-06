import { useCallback, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AtaojaStationCamera, AtaojaStationScene } from "@/components/3d/AtaojaStationScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { Button } from "@/components/ui/button";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  ATAOJA_STATION_LANDMARK,
  ATAOJA_STATION_NAME,
  ataojaStation,
  ataojaStops,
  ataojaPoint,
  ataojaRoute,
  type AtaojaPublicArea,
  type AtaojaArea,
} from "@/game/ataoja-station";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import type { LocationVenueDesign } from "@/lib/location-venue-designs";
import { SpecializedVenueFallback } from "./SpecializedVenueFallback";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

const areaLabels: Record<AtaojaArea, string> = {
  compound: "Precinct compound and patrol bays",
  intake: "Charge office and public intake",
  operations: "Investigations and custody cutaway",
};
const serviceCounters = new Set(["complaints", "reports", "clearances"]);

export function AtaojaStationVenue({
  venue,
  immersive,
  onOpenActivities,
}: {
  venue: LocationVenueDesign;
  immersive: boolean;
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
  const walker = useVenueMovement(ATAOJA_STATION_LANDMARK, ataojaPoint(ataojaStation.spawn), 4.2);
  const [area, setArea] = useState<AtaojaPublicArea>("compound");
  const [cutaway, setCutaway] = useState(false);
  const [crossing, setCrossing] = useState(false);
  const [doorOpen, setDoorOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState("");
  const [reached, setReached] = useState<string | null>(null);
  const traversing = useRef(false);
  const showArea = cutaway ? "operations" : area;
  const outside = area === "compound";
  const nearby = ataojaStops[area];
  const markFailed = useCallback(() => setFailed(true), []);

  function pathTo(point: WalkPoint) {
    const [x, , z] = walker.positionRef.current;
    return ataojaRoute(area, [x, z], point)?.map(ataojaPoint);
  }

  async function walkTo(point: WalkPoint, id?: string) {
    if (traversing.current || cutaway) return;
    const path = pathTo(point);
    if (!path) {
      setMessage("Choose an open walkway in the public area.");
      return;
    }
    setReached(null);
    setMessage("");
    if ((await walker.walk(path)) && !traversing.current && id) setReached(id);
  }

  function visit(id: string) {
    const stop = nearby.find((item) => item.id === id);
    if (stop) void walkTo(stop.point, id);
  }

  async function crossDoor() {
    if (traversing.current || cutaway) return;
    const approach = outside ? ataojaStation.outerApproach : ataojaStation.innerApproach;
    const destination = outside ? ataojaStation.innerApproach : ataojaStation.outerApproach;
    const path = pathTo(approach);
    if (!path) {
      setMessage("The entrance is out of reach.");
      return;
    }
    traversing.current = true;
    setCrossing(true);
    setReached(null);
    setMessage("");
    try {
      if (!(await walker.walk(path))) return;
      setDoorOpen(true);
      if (await walker.walk([ataojaPoint(ataojaStation.entrance), ataojaPoint(destination)])) {
        setArea(outside ? "intake" : "compound");
      } else {
        walker.place(ataojaPoint(approach));
      }
    } finally {
      setDoorOpen(false);
      setCrossing(false);
      traversing.current = false;
    }
  }

  if (failed) return <SpecializedVenueFallback locationName={ATAOJA_STATION_NAME} venue={venue} />;
  const status = message || nearby.find((stop) => stop.id === reached)?.detail;

  return (
    <section
      className={immersive ? "destination-venue-root" : "game-panel space-y-3 p-4"}
      aria-label={ATAOJA_STATION_NAME}
    >
      <header>
        <h2 className="font-bold">{ATAOJA_STATION_NAME}</h2>
        <span className="text-xs text-muted-foreground">{areaLabels[showArea]}</span>
      </header>
      <div data-venue-viewport className="relative h-72 overflow-hidden rounded-lg sm:h-96">
        <VenueSceneBoundary onError={markFailed}>
          <WorldCanvas
            frameloop="demand"
            dpr={[1, 1.25]}
            gl={{ antialias: false, powerPreference: "low-power" }}
            onSceneError={markFailed}
            fallback={<p role="note">The station scene could not load.</p>}
            aria-label={areaLabels[showArea]}
          >
            <color attach="background" args={["#dae3e8"]} />
            <hemisphereLight args={["#edf7ff", "#7e8790", 1.7]} />
            <directionalLight position={[7, 18, 12]} intensity={2.02} color="#fff4df" />
            <AtaojaStationCamera area={showArea} player={walker.position} />
            <AtaojaStationScene
              area={showArea}
              doorOpen={doorOpen}
              onDoor={() => void crossDoor()}
              onWalk={(point) => void walkTo(point)}
              onVisit={visit}
            />
            {character && !cutaway && (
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
        <nav className="venue-waypoints" aria-label="Station destinations">
          {cutaway ? (
            <Button type="button" size="sm" onClick={() => setCutaway(false)}>
              Return to public intake
            </Button>
          ) : (
            <>
              <Button
                type="button"
                size="sm"
                className="rounded-full"
                disabled={crossing}
                onClick={() => void crossDoor()}
              >
                {outside ? "Enter charge office" : "Return to forecourt"}
              </Button>
              {nearby.map(({ id, label }) => (
                <Button
                  key={id}
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="rounded-full"
                  disabled={crossing}
                  onClick={() => visit(id)}
                >
                  {label}
                </Button>
              ))}
              {reached && serviceCounters.has(reached) && onOpenActivities && (
                <Button type="button" size="sm" variant="outline" onClick={onOpenActivities}>
                  View available services
                </Button>
              )}
              {reached === "staff" && (
                <Button type="button" size="sm" variant="outline" onClick={() => setCutaway(true)}>
                  View staff wing
                </Button>
              )}
            </>
          )}
        </nav>
        <p role="status" className="text-xs text-muted-foreground">
          {cutaway ? "Scene view only. Your character is still in public intake." : status}
        </p>
      </div>
    </section>
  );
}
