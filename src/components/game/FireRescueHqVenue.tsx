import { useCallback, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PerspectiveCamera } from "three";
import { FireRescueHqCamera, FireRescueHqScene } from "@/components/3d/FireRescueHqScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { Button } from "@/components/ui/button";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import {
  FIRE_RESCUE_HQ_SLUG,
  fireHq,
  fireHqRoute,
  fireHqStops,
  fireHqTransition,
  fireHqWorldPoint,
  type FireHqArea,
  type FireHqPassage,
} from "@/game/fire-rescue-hq";
import type { WalkPoint } from "@/game/grid-walk-path";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import type { LocationVenueDesign } from "@/lib/location-venue-designs";
import { SpecializedVenueFallback } from "./SpecializedVenueFallback";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

const labels: Record<FireHqArea, string> = {
  forecourt: "Forecourt and appliance bays",
  ground: "Ground floor · Reception and watchroom",
  upper: "First floor · Briefing room and training tower",
};

export function FireRescueHqVenue({
  locationName,
  venue,
  immersive,
}: {
  locationName: string;
  venue: LocationVenueDesign;
  immersive: boolean;
}) {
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
  const camera = useMemo(() => new PerspectiveCamera(43, 1, 0.1, 240), []);
  const walker = useVenueMovement(
    FIRE_RESCUE_HQ_SLUG,
    fireHqWorldPoint("forecourt", fireHq.spawn),
    4.2,
  );
  const [area, setArea] = useState<FireHqArea>("forecourt");
  const [crossing, setCrossing] = useState<FireHqPassage | null>(null);
  const [doorOpen, setDoorOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState("");
  const busy = useRef(false);
  const markFailed = useCallback(() => setFailed(true), []);

  function pathTo(point: WalkPoint) {
    const [x, , z] = walker.positionRef.current;
    return fireHqRoute(area, [x, z], point)?.map((step) => fireHqWorldPoint(area, step));
  }

  async function walkTo(point: WalkPoint, detail = "") {
    if (busy.current) return;
    const path = pathTo(point);
    if (!path) {
      setStatus("Choose a clear spot in the public area.");
      return;
    }
    setStatus("");
    if ((await walker.walk(path)) && detail && !busy.current) setStatus(detail);
  }

  function visit(id: string) {
    const stop = fireHqStops[area].find((item) => item.id === id);
    if (!stop) return;
    const fixture = venue.fixtures.find((item) => item.id === id);
    void walkTo(stop.approach, stop.detail ?? fixture?.detail ?? stop.label);
  }

  async function cross(passage: FireHqPassage) {
    if (busy.current) return;
    const transition = fireHqTransition(area, passage);
    if (!transition) return;
    const path = pathTo(transition.approach);
    if (!path) {
      setStatus("The path to the passage is blocked.");
      return;
    }
    busy.current = true;
    setStatus("");
    setCrossing(passage);
    try {
      if (!(await walker.walk(path))) return;
      if (passage === "entrance") setDoorOpen(true);
      if (await walker.walk([...transition.path])) {
        setArea(transition.destination);
      } else {
        walker.place(fireHqWorldPoint(area, transition.approach));
      }
    } finally {
      setDoorOpen(false);
      setCrossing(null);
      busy.current = false;
    }
  }

  if (failed) return <SpecializedVenueFallback locationName={locationName} venue={venue} />;

  return (
    <section
      className={immersive ? "destination-venue-root" : "game-panel space-y-3 p-4"}
      aria-label={locationName}
    >
      <header>
        <h2 className="font-bold">{locationName}</h2>
        <span className="text-xs text-muted-foreground">{labels[area]}</span>
      </header>
      <div data-venue-viewport className="relative h-72 overflow-hidden rounded-lg sm:h-96">
        <VenueSceneBoundary onError={markFailed}>
          <WorldCanvas
            camera={camera}
            frameloop="demand"
            dpr={[1, 1.25]}
            gl={{ antialias: false, powerPreference: "low-power" }}
            onSceneError={markFailed}
            fallback={<p role="note">The 3D station is unavailable on this device.</p>}
            aria-label={labels[area]}
          >
            <color attach="background" args={["#dad7ca"]} />
            <hemisphereLight args={["#fff5dd", "#80786a", 1.85]} />
            <directionalLight position={[6, 15, 9]} intensity={2.15} color="#fff0d4" />
            <FireRescueHqCamera area={area} player={walker.position} />
            <FireRescueHqScene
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
        <nav className="venue-waypoints" aria-label="Station passages">
          {area !== "upper" && (
            <Button
              size="sm"
              className="rounded-full"
              disabled={crossing !== null}
              onClick={() => void cross("entrance")}
            >
              {area === "forecourt" ? "Enter reception" : "Return to forecourt"}
            </Button>
          )}
          {area !== "forecourt" && (
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              disabled={crossing !== null}
              onClick={() => void cross("stairs")}
            >
              {area === "upper" ? "Down to reception" : "Up to briefing room"}
            </Button>
          )}
        </nav>
        <nav className="venue-waypoints" aria-label="Nearby destinations">
          {fireHqStops[area].map(({ id, label }) => (
            <Button
              key={id}
              size="sm"
              variant="ghost"
              className="rounded-full"
              disabled={crossing !== null}
              onClick={() => visit(id)}
            >
              {label}
            </Button>
          ))}
        </nav>
        <p role="status" className={status ? "text-xs text-muted-foreground" : "sr-only"}>
          {status}
        </p>
      </div>
    </section>
  );
}
