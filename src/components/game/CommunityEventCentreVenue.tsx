import { useCallback, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  EventCentreCamera,
  CommunityEventCentreScene,
} from "@/components/3d/CommunityEventCentreScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { Button } from "@/components/ui/button";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  COMMUNITY_EVENT_CENTRE_SLUG,
  centre,
  centrePoint,
  centreRoute,
  centreStops,
  centreTransition,
  type CentrePassage,
  type CentreArea,
} from "@/game/community-event-centre";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import type { LocationVenueDesign } from "@/lib/location-venue-designs";
import { SpecializedVenueFallback } from "./SpecializedVenueFallback";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

const areaLabels = {
  plaza: "Arrival plaza",
  hall: "Foyer, performance room and banquet hall",
  upper: "Upper lounge and terrace",
};

export function CommunityEventCentreVenue({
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
  const savedAppearance = character?.appearance;
  const appearance = useMemo(
    () =>
      savedAppearance && typeof savedAppearance === "object" && !Array.isArray(savedAppearance)
        ? (savedAppearance as Appearance)
        : parseSavedAppearance(savedAppearance),
    [savedAppearance],
  );
  const outfit = useMemo(() => normalizeEquippedItems(equipment), [equipment]);
  const walker = useVenueMovement(
    COMMUNITY_EVENT_CENTRE_SLUG,
    centrePoint(centre.spawn, "plaza"),
    4,
  );
  const [area, setArea] = useState<CentreArea>("plaza");
  const [doorOpen, setDoorOpen] = useState(false);
  const [crossing, setCrossing] = useState(false);
  const [arrived, setArrived] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [failed, setFailed] = useState(false);
  const crossingRef = useRef(false);
  const outside = area === "plaza";
  const upstairs = area === "upper";
  const stops = centreStops[area];
  const activeStop = stops.find((stop) => stop.id === arrived);

  function pathTo(point: WalkPoint) {
    const [x, , z] = walker.positionRef.current;
    return centreRoute(area, [x, z], point)?.map((step) => centrePoint(step, area));
  }

  async function walkTo(point: WalkPoint, stopId?: string) {
    if (crossingRef.current) return;
    const path = pathTo(point);
    if (!path) {
      setStatus("Choose a clear spot on the floor.");
      return;
    }
    setStatus("");
    setArrived(null);
    if ((await walker.walk(path)) && !crossingRef.current && stopId) setArrived(stopId);
  }

  function visit(id: string, point?: WalkPoint) {
    const stop = stops.find((item) => item.id === id);
    if (stop) void walkTo(point ?? stop.point, stop.id);
  }

  async function cross(passage: CentrePassage) {
    if (crossingRef.current) return;
    const transition = centreTransition(area, passage);
    if (!transition) return;
    const path = pathTo(transition.approach);
    if (!path) {
      setStatus("The passage is blocked.");
      return;
    }
    crossingRef.current = true;
    setCrossing(true);
    setStatus("");
    setArrived(null);
    try {
      if (!(await walker.walk(path))) return;
      if (passage === "entrance") setDoorOpen(true);
      if (await walker.walk([...transition.path])) setArea(transition.destination);
      else walker.place(centrePoint(transition.approach, area));
    } finally {
      setDoorOpen(false);
      setCrossing(false);
      crossingRef.current = false;
    }
  }

  const markFailed = useCallback(() => setFailed(true), []);
  if (failed) return <SpecializedVenueFallback locationName={venue.name} venue={venue} />;

  const notice = status || activeStop?.detail;
  return (
    <section
      className={immersive ? "destination-venue-root" : "game-panel space-y-3 p-4"}
      aria-label={venue.name}
    >
      <header>
        <h2 className="font-bold">{venue.name}</h2>
        <span className="text-xs text-muted-foreground">{areaLabels[area]}</span>
      </header>
      <div data-venue-viewport className="relative h-72 overflow-hidden rounded-lg sm:h-96">
        <VenueSceneBoundary onError={markFailed}>
          <WorldCanvas
            frameloop="demand"
            dpr={[1, 1.25]}
            gl={{ antialias: false, powerPreference: "low-power" }}
            onSceneError={markFailed}
            fallback={<p role="note">The 3D event centre could not load.</p>}
            aria-label={areaLabels[area]}
          >
            <color attach="background" args={["#e2dad8"]} />
            <hemisphereLight args={["#f4ecec", "#b0a492", outside ? 1.65 : 1.27]} />
            <directionalLight position={[5, 14, 8]} intensity={1.98} color="#fff0dc" />
            <EventCentreCamera area={area} player={walker.position} />
            <CommunityEventCentreScene
              area={area}
              doorOpen={doorOpen}
              onDoor={() => void cross("entrance")}
              onStairs={() => void cross("stairs")}
              onWalk={(point) => void walkTo(point)}
              onVisit={visit}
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
        <nav
          className="venue-waypoints"
          aria-label={outside ? "Plaza destinations" : "Event centre destinations"}
        >
          {!upstairs && (
            <Button
              size="sm"
              className="rounded-full"
              disabled={crossing}
              onClick={() => void cross("entrance")}
            >
              {outside ? "Enter event hall" : "Return to plaza"}
            </Button>
          )}
          {!outside && (
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              disabled={crossing}
              onClick={() => void cross("stairs")}
            >
              {upstairs ? "Down to foyer" : "Up to lounge"}
            </Button>
          )}
          {stops.map(({ id, label }) => (
            <Button
              key={id}
              size="sm"
              variant="ghost"
              className="rounded-full"
              disabled={crossing}
              onClick={() => visit(id)}
            >
              {label}
            </Button>
          ))}
          {activeStop?.id === "check-in" && onOpenActivities && (
            <Button size="sm" variant="outline" className="rounded-full" onClick={onOpenActivities}>
              View venue activities
            </Button>
          )}
        </nav>
        <p role="status" className={notice ? "text-xs text-muted-foreground" : "sr-only"}>
          {notice}
        </p>
      </div>
    </section>
  );
}
