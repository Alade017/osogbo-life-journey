import { artCraftGallery } from "@/game/art-craft-gallery";
import { useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { PerspectiveCamera } from "three";
import { UniosunCampusCamera, UniosunCampusScene } from "@/components/3d/UniosunCampusScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { Button } from "@/components/ui/button";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  campusAreas,
  campusFloorHeight,
  campusPassages,
  campusStops,
  routeOnCampus,
  uniosunCampus,
  type CampusArea,
  type CampusPassage,
  type CampusStop,
} from "@/game/uniosun-campus";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

const position = ([x, z]: WalkPoint, height: number): [number, number, number] => [
  x,
  height + 0.04,
  z,
];

export function UniosunCampusVenue() {
  const { data: character } = useQuery(q.character());
  const { data: equipment } = useQuery(q.equipment());
  const appearance = useMemo(
    () => parseSavedAppearance(character?.appearance),
    [character?.appearance],
  );
  const outfit = useMemo(() => normalizeEquippedItems(equipment), [equipment]);
  const camera = useMemo(() => new PerspectiveCamera(43, 1, 0.1, 230), []);
  const walker = useVenueMovement(uniosunCampus.slug, position(uniosunCampus.spawn, 0), 5);
  const [area, setArea] = useState<CampusArea>("grounds");
  const [stop, setStop] = useState<CampusStop>();
  const [failure, setFailure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const crossing = useRef(false);
  const height = campusFloorHeight(area);

  function route(destination: WalkPoint) {
    const [x, , z] = walker.positionRef.current;
    const path = routeOnCampus(area, [x, z], destination);
    if (!path) setMessage("Choose a clear path.");
    return path?.map((point) => position(point, height));
  }

  async function walk(destination: WalkPoint, nextStop?: CampusStop) {
    if (crossing.current || failure) return;
    const path = route(destination);
    if (!path) return;
    setStop(undefined);
    setMessage("");
    if (await walker.walk(path)) setStop(nextStop);
  }

  async function pass(passage: CampusPassage) {
    if (crossing.current || failure) return;
    const path = route(passage.from);
    if (!path) return;
    crossing.current = true;
    setBusy(true);
    setStop(undefined);
    setMessage("");
    try {
      if (!(await walker.walk(path))) return;
      const destination = position(passage.arrival, campusFloorHeight(passage.to));
      if (passage.stairs && !(await walker.walk([destination]))) {
        walker.place(position(passage.from, height));
        return;
      }
      walker.place(destination);
      setArea(passage.to);
    } finally {
      crossing.current = false;
      setBusy(false);
    }
  }

  const visit = (station: CampusStop) => void walk(station.point, station);
  return (
    <section className="destination-venue-root" aria-label={uniosunCampus.name}>
      <header>
        <h2 className="font-bold">{uniosunCampus.name}</h2>
        <span className="text-xs text-muted-foreground">{campusAreas[area]}</span>
      </header>
      <div data-venue-viewport>
        <VenueSceneBoundary onError={() => setFailure(true)}>
          <WorldCanvas
            camera={camera}
            frameloop="demand"
            dpr={[1, 1.5]}
            gl={{ antialias: false, powerPreference: "low-power" }}
            aria-label={campusAreas[area]}
            onSceneError={() => setFailure(true)}
            fallback={<p>The 3D campus is unavailable on this device.</p>}
          >
            <color attach="background" args={[area === "grounds" ? "#dedecb" : "#dddcd0"]} />
            <hemisphereLight args={["#ffefdb", "#7d8d80", 2.1]} />
            <directionalLight position={[7, 18, 10]} intensity={2} color="#ffe6c5" />
            <UniosunCampusCamera area={area} />
            <UniosunCampusScene
              area={area}
              {...(stop && { activeStop: stop.id })}
              onWalk={(point) => void walk(point)}
              onStop={visit}
              onPassage={(passage) => void pass(passage)}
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
        {failure && <p role="alert">The 3D campus could not load. Education is still available.</p>}
        <nav className="venue-waypoints" aria-label="Campus entrances and stairs">
          {campusPassages[area].map((passage) => (
            <Button
              key={passage.to}
              size="sm"
              variant="secondary"
              className="rounded-full"
              disabled={busy || failure}
              onClick={() => void pass(passage)}
            >
              {passage.name}
            </Button>
          ))}
        </nav>
        <details>
          <summary className="mt-2 text-sm">Find a campus destination</summary>
          <nav className="venue-waypoints" aria-label="Campus rooms">
            {campusStops[area].map((station) => (
              <Button
                key={station.id}
                size="sm"
                variant="ghost"
                className="rounded-full"
                disabled={busy || failure}
                onClick={() => visit(station)}
              >
                {station.name}
              </Button>
            ))}
          </nav>
        </details>
        {stop && (
          <div>
            <h3 className="text-sm font-bold">{stop.name}</h3>
            <p className="text-xs">{stop.detail}</p>
            {stop.id === "e-library" && (
              <Link
                to="/location/$slug"
                params={{ slug: artCraftGallery.slug }}
                className="block text-xs font-semibold underline"
              >
                Riverside gallery field visit
              </Link>
            )}
            {stop.education && (
              <Link to="/education" className="text-xs font-semibold underline">
                Open education
              </Link>
            )}
          </div>
        )}
        {failure && (
          <Link to="/education" className="text-xs font-semibold underline">
            Open education
          </Link>
        )}
        <p role="status" className={message ? "text-xs" : "sr-only"}>
          {message}
        </p>
      </div>
    </section>
  );
}
