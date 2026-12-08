import { useCallback, useMemo, useRef, useState } from "react";
import { PopulationVenueActors } from "@/components/3d/PopulationVenueActors";
import { useNpcPopulation } from "@/components/game/NpcPopulationProvider";
import { foodPopulationPortal, foodVenueShopAccess } from "@/game/npc-population-food-execution";
import { populationFoodFacilities } from "@/game/npc-population-food";
import { riversideHallNavigation } from "@/game/riverside-food-court";
import { useQuery } from "@tanstack/react-query";
import { RiversideCamera, RiversideFoodCourtScene } from "@/components/3d/RiversideFoodCourtScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { Button } from "@/components/ui/button";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  RIVERSIDE_FOOD_COURT_SLUG,
  riverside,
  riversidePoint,
  riversideRoute,
  riversideStops,
  type RiversideArea,
} from "@/game/riverside-food-court";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import type { LocationVenueDesign } from "@/lib/location-venue-designs";
import { SpecializedVenueFallback } from "./SpecializedVenueFallback";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

const areaLabels = { deck: "Waterfront deck and promenade", hall: "Vendors and communal dining" };

export function RiversideFoodCourtVenue({
  venue,
  immersive,
  onOpenFoodMenu,
  locationId,
}: {
  venue: LocationVenueDesign;
  immersive: boolean;
  onOpenFoodMenu?: (() => void) | undefined;
  locationId?: string | undefined;
}) {
  const population = useNpcPopulation();
  const dining = useMemo(() => {
    if (!population || !locationId || !immersive) return null;
    const navigation = riversideHallNavigation();
    const facilities = populationFoodFacilities(population.isActive).filter(
      (item) =>
        !item.zoneId &&
        item.destination.locationSlug === RIVERSIDE_FOOD_COURT_SLUG &&
        item.purposes.includes("dine"),
    );
    const facility = facilities.length === 1 ? facilities[0] : undefined;
    if (!facility) return null;
    const initialPortal = foodPopulationPortal(
      facility,
      population.roadAccess,
      [navigation.spawn[0], navigation.spawn[2]],
      navigation.canWalk,
    );
    if (!initialPortal) return null;
    return {
      slug: RIVERSIDE_FOOD_COURT_SLUG,
      initialPortal,
      foodAccess: population.foodCatalogue
        ? foodVenueShopAccess(facility, locationId, population.foodCatalogue)
        : null,
      fixtures: venue.fixtures,
      entry: [navigation.spawn[0], navigation.spawn[2]] as WalkPoint,
      navigation,
    };
  }, [population, locationId, immersive, venue.fixtures]);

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
  const walker = useVenueMovement(RIVERSIDE_FOOD_COURT_SLUG, riversidePoint(riverside.spawn), 4);
  const [area, setArea] = useState<RiversideArea>("deck");
  const [doorOpen, setDoorOpen] = useState(false);
  const [crossing, setCrossing] = useState(false);
  const [arrived, setArrived] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [failed, setFailed] = useState(false);
  const crossingRef = useRef(false);
  const outside = area === "deck";
  const stops = riversideStops[area];
  const counter = stops.find((stop) => stop.id === arrived && stop.counter);

  function pathTo(point: WalkPoint) {
    const [x, , z] = walker.positionRef.current;
    return riversideRoute(area, [x, z], point)?.map(riversidePoint);
  }

  async function walkTo(point: WalkPoint, stopId?: string) {
    if (crossingRef.current) return;
    const path = pathTo(point);
    if (!path) {
      setStatus("Choose a clear spot on the deck or in the dining hall.");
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

  async function crossDoor() {
    if (crossingRef.current) return;
    const approach = outside ? riverside.deckDoor : riverside.hallDoor;
    const destination = outside ? riverside.hallDoor : riverside.deckDoor;
    const path = pathTo(approach);
    if (!path) {
      setStatus("The entrance path is blocked.");
      return;
    }
    crossingRef.current = true;
    setCrossing(true);
    setStatus("");
    setArrived(null);
    try {
      if (!(await walker.walk(path))) return;
      setDoorOpen(true);
      if (await walker.walk([riversidePoint(destination)])) setArea(outside ? "hall" : "deck");
      else walker.place(riversidePoint(approach));
    } finally {
      setDoorOpen(false);
      setCrossing(false);
      crossingRef.current = false;
    }
  }

  const markFailed = useCallback(() => setFailed(true), []);
  if (failed) return <SpecializedVenueFallback locationName={venue.name} venue={venue} />;

  const notice = status || stops.find((stop) => stop.id === arrived)?.label;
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
            fallback={<p role="note">The 3D food court could not load.</p>}
            aria-label={areaLabels[area]}
          >
            <color attach="background" args={["#d2e2e3"]} />
            <hemisphereLight args={["#effaff", "#b0a492", 1.65]} />
            <directionalLight position={[5, 14, 8]} intensity={1.98} color="#fff0dc" />
            <RiversideCamera area={area} player={walker.position} />
            <RiversideFoodCourtScene
              area={area}
              doorOpen={doorOpen}
              onDoor={() => void crossDoor()}
              onWalk={(point) => void walkTo(point)}
              onVisit={visit}
            />
            {dining && (
              <PopulationVenueActors
                {...dining}
                kind="food"
                playerPosition={walker.positionRef}
                reservedFixture=""
              />
            )}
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
          aria-label={outside ? "Waterfront destinations" : "Food court destinations"}
        >
          <Button
            size="sm"
            className="rounded-full"
            disabled={crossing}
            onClick={() => void crossDoor()}
          >
            {outside ? "Enter food court" : "Return to deck"}
          </Button>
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
          {counter && onOpenFoodMenu && (
            <Button size="sm" variant="outline" className="rounded-full" onClick={onOpenFoodMenu}>
              View available meals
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
