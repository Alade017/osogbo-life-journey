import { useCallback, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { WholesaleDepotCamera, type DepotSceneProps } from "@/components/3d/WholesaleDepotScene";
import type { ComponentType } from "react";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { StallSupplyPanel } from "./phone/StallSupplyPanel";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  wholesaleDepot,
  type DepotArea,
  type DepotDoor,
  type DepotPoint,
  type DepotStops,
} from "@/game/wholesale-depot";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import type { LocationVenueDesign } from "@/lib/location-venue-designs";
import { SpecializedVenueFallback } from "./SpecializedVenueFallback";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

export type WholesaleDepotConfig = {
  slug: string;
  interiorLabel: string;
  stops: DepotStops;
  route: (area: DepotArea, from: WalkPoint, to: WalkPoint) => WalkPoint[] | null;
  Scene: ComponentType<DepotSceneProps>;
};

function scenePoint([x, z]: WalkPoint): DepotPoint {
  return [x, 0, z];
}

export function WholesaleDepotVenue({
  venue,
  immersive,
  config,
}: {
  venue: LocationVenueDesign;
  immersive: boolean;
  config: WholesaleDepotConfig;
}) {
  const { slug, stops: depotStops, route, Scene } = config;
  const areaLabels = { compound: "Compound and loading bay", showroom: config.interiorLabel };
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
  const walker = useVenueMovement(slug, scenePoint(wholesaleDepot.spawn), 4);
  const [area, setArea] = useState<DepotArea>("compound");
  const [crossing, setCrossing] = useState(false);
  const [openDoor, setOpenDoor] = useState<DepotDoor | null>(null);
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState("");
  const [reached, setReached] = useState<string | null>(null);
  const traversing = useRef(false);
  const outside = area === "compound";
  const stops = depotStops[area];
  const markFailed = useCallback(() => setFailed(true), []);

  function pathTo(point: WalkPoint) {
    const [x, , z] = walker.positionRef.current;
    return route(area, [x, z], point)?.map(scenePoint);
  }

  async function walkTo(point: WalkPoint, id?: string) {
    if (traversing.current) return;
    const path = pathTo(point);
    if (!path) {
      setMessage("Choose a clear spot on the floor.");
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

  async function crossDoor(door: DepotDoor) {
    if (traversing.current) return;
    const nextArea = outside ? "showroom" : "compound";
    const approach = wholesaleDepot.doors[door][area];
    const destination = wholesaleDepot.doors[door][nextArea];
    const path = pathTo(approach);
    if (!path) {
      setMessage("The door is out of reach.");
      return;
    }
    traversing.current = true;
    setCrossing(true);
    setReached(null);
    setMessage("");
    try {
      if (!(await walker.walk(path))) return;
      setOpenDoor(door);
      if (await walker.walk([scenePoint(destination)])) setArea(nextArea);
      else walker.place(scenePoint(approach));
    } finally {
      setOpenDoor(null);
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
            fallback={<p role="note">The depot scene could not load.</p>}
            aria-label={areaLabels[area]}
          >
            <color attach="background" args={["#e3e3db"]} />
            <hemisphereLight args={["#faf6ed", "#7b7168", 1.6]} />
            <directionalLight position={[9, 14, 8]} intensity={1.91} color="#fff4de" />
            <WholesaleDepotCamera area={area} />
            <Scene
              area={area}
              openDoor={openDoor}
              onDoor={(door) => void crossDoor(door)}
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
            onClick={() => void crossDoor("entrance")}
          >
            {outside ? "Enter showroom" : "Use front entrance"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={crossing}
            onClick={() => void crossDoor("dispatch")}
          >
            {outside ? "Enter through dispatch" : "Exit to loading bay"}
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
        {reached === "orders" && (
          <Dialog>
            <DialogTrigger asChild>
              <Button type="button" size="sm" variant="outline" className="mt-2">
                Browse bulk stock
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[80dvh] overflow-y-auto">
              <DialogTitle>{venue.name} trade orders</DialogTitle>
              <DialogDescription>
                Check the depot’s stock and place a bulk order for your stall.
              </DialogDescription>
              <StallSupplyPanel supplierSlug={slug} />
            </DialogContent>
          </Dialog>
        )}
        <p role="status" className={notice ? "text-xs text-muted-foreground" : "sr-only"}>
          {notice}
        </p>
      </div>
    </section>
  );
}
