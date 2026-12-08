import { useCallback, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { SalonTailorCamera, SalonTailorScene } from "@/components/3d/SalonTailorScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { Button } from "@/components/ui/button";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  SALON_TAILOR_SLUG,
  salonTailor,
  salonTailorPoint,
  salonTailorRoute,
  salonTailorStops,
  type SalonTailorArea,
} from "@/game/salon-tailor";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import type { LocationVenueDesign } from "@/lib/location-venue-designs";
import { SpecializedVenueFallback } from "./SpecializedVenueFallback";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

const areaLabels = {
  forecourt: "Shared forecourt and entrance",
  studio: "Salon and tailoring studio",
};

export function SalonTailorVenue({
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
  const walker = useVenueMovement(SALON_TAILOR_SLUG, salonTailorPoint(salonTailor.spawn), 4);
  const [area, setArea] = useState<SalonTailorArea>("forecourt");
  const [crossing, setCrossing] = useState(false);
  const [doorOpen, setDoorOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState("");
  const [reached, setReached] = useState<string | null>(null);
  const traversing = useRef(false);
  const outside = area === "forecourt";
  const stops = salonTailorStops[area];
  const markFailed = useCallback(() => setFailed(true), []);

  function pathTo(point: WalkPoint) {
    const [x, , z] = walker.positionRef.current;
    return salonTailorRoute(area, [x, z], point)?.map(salonTailorPoint);
  }

  async function walkTo(point: WalkPoint, id?: string) {
    if (traversing.current) return;
    const path = pathTo(point);
    if (!path) {
      setMessage("Choose a clear spot on the forecourt or studio floor.");
      return;
    }
    setReached(null);
    setMessage("");
    if ((await walker.walk(path)) && id && !traversing.current) setReached(id);
  }

  function visit(id: string) {
    const stop = stops.find((item) => item.id === id);
    if (stop) void walkTo(stop.point, id);
  }

  async function crossDoor() {
    if (traversing.current) return;
    const approach = outside ? salonTailor.outsideDoor : salonTailor.insideDoor;
    const destination = outside ? salonTailor.insideDoor : salonTailor.outsideDoor;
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
      if (await walker.walk([salonTailorPoint(destination)]))
        setArea(outside ? "studio" : "forecourt");
      else walker.place(salonTailorPoint(approach));
    } finally {
      setDoorOpen(false);
      setCrossing(false);
      traversing.current = false;
    }
  }

  if (failed) return <SpecializedVenueFallback locationName={venue.name} venue={venue} />;
  const notice = message || stops.find((stop) => stop.id === reached)?.detail;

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
            fallback={<p role="note">The salon and tailoring scene could not load.</p>}
            aria-label={areaLabels[area]}
          >
            <color attach="background" args={["#e3e3db"]} />
            <hemisphereLight args={["#faf6ed", "#7b7168", 1.6]} />
            <directionalLight position={[9, 14, 8]} intensity={1.91} color="#fff4de" />
            <SalonTailorCamera area={area} player={walker.position} />
            <SalonTailorScene
              area={area}
              doorOpen={doorOpen}
              onDoor={() => void crossDoor()}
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
        <nav className="venue-waypoints" aria-label="Venue destinations">
          <Button
            type="button"
            size="sm"
            className="rounded-full"
            disabled={crossing}
            onClick={() => void crossDoor()}
          >
            {outside ? "Enter studio" : "Return to forecourt"}
          </Button>
          {stops.map(({ id, label }) => (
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
        </nav>
        {reached === "reception" && (
          <nav className="venue-waypoints" aria-label="Reception choices">
            <Button type="button" size="sm" variant="outline" onClick={() => visit("styling")}>
              Visit salon
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => visit("fabrics")}>
              Visit tailoring
            </Button>
            {onOpenActivities && (
              <Button type="button" size="sm" variant="outline" onClick={onOpenActivities}>
                View available services
              </Button>
            )}
          </nav>
        )}
        <p role="status" className={notice ? "text-xs text-muted-foreground" : "sr-only"}>
          {notice}
        </p>
      </div>
    </section>
  );
}
