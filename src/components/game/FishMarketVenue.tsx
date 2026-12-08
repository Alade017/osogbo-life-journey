import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { PerspectiveCamera } from "three";
import { useQuery } from "@tanstack/react-query";
import { FishMarketScene, FishMarketCamera } from "@/components/3d/FishMarketScene";
import { FishDepotScene } from "@/components/3d/FishDepotScene";
import { GroceryPopulationActor } from "@/components/3d/GroceryPopulationActor";
import {
  FISH_DEPOT_NAME,
  FISH_DEPOT_SLUG,
  fishDepot,
  fishDepotRoute,
  fishDepotStops,
  type FishDepotDoor,
  type FishDepotStop,
} from "@/game/fish-depot";
import { StallSupplyPanel } from "./phone/StallSupplyPanel";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { WorldSceneReady } from "@/components/3d/WorldSceneReady";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  FISH_MARKET,
  fishMarketFixtures,
  fishMarketRoute,
  type FishMarketFixture,
} from "@/game/fish-market-lot";
import { useOptionalGameTime } from "@/components/game/GameTimeProvider";
import { getLocationVenueDesign, isTradingOpen } from "@/lib/location-venue-designs";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { Button } from "@/components/ui/button";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

type MarketArea = "courtyard" | "hall" | "depot";

const trading = getLocationVenueDesign("fish-market", "Fish Market").environment?.trading;

const worldPoint = ([x, z]: WalkPoint): [number, number, number] => [x, 0.025, z];

export function FishMarketVenue({
  locationName,
  locationId,
}: {
  locationName: string;
  locationId?: string | undefined;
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
  const camera = useMemo(() => new PerspectiveCamera(43, 1, 0.1, 180), []);
  const walker = useVenueMovement("fish-market", worldPoint(FISH_MARKET.spawn));
  const [area, setArea] = useState<MarketArea>("courtyard");
  const [openDepotDoor, setOpenDepotDoor] = useState<FishDepotDoor | null>(null);
  const [atCounter, setAtCounter] = useState(false);
  const inside = area === "hall";
  const inDepot = area === "depot";
  const [crossing, setCrossing] = useState(false);
  const time = useOptionalGameTime();
  const open = isTradingOpen(time?.simulation.gameTime.hour ?? 12, trading);
  const openRef = useRef(open);
  useLayoutEffect(() => {
    openRef.current = open;
  }, [open]);
  const [establishing, setEstablishing] = useState(true);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState("");
  const request = useRef(0);
  const doorBusy = useRef(false);
  const markReady = useCallback(() => setReady(true), []);
  const markFailed = useCallback(() => {
    if (!doorBusy.current) ++request.current;
    walker.cancel();
    setFailed(true);
  }, [walker.cancel]);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => setEstablishing(false), 1200);
    return () => window.clearTimeout(timer);
  }, [ready]);

  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );

  function routeTo(from: WalkPoint, to: WalkPoint) {
    return inDepot ? fishDepotRoute(from, to) : fishMarketRoute(from, to, inside);
  }

  async function walkTo(destination: WalkPoint, label?: string, orders = false) {
    if (doorBusy.current || failed) return;
    const ticket = ++request.current;
    walker.cancel();
    const [x, , z] = walker.positionRef.current;
    const route = routeTo([x, z], destination);
    if (!route) {
      setStatus("Choose a clear spot.");
      return;
    }
    setEstablishing(false);
    setStatus("");
    setAtCounter(false);
    const arrived = await walker.walk(route.map(worldPoint));
    if (arrived && request.current === ticket) {
      if (label) setStatus(label);
      setAtCounter(orders);
    }
  }

  async function crossDoor(depotDoor?: FishDepotDoor) {
    if (doorBusy.current || failed) return;
    const fromCourtyard = area === "courtyard";
    if (fromCourtyard && !openRef.current) {
      setStatus("Trading resumes at 7:00 AM.");
      return;
    }
    const depotPassage = depotDoor ? fishDepot.doors[depotDoor] : undefined;
    const passage = depotPassage ?? { outside: FISH_MARKET.porch, inside: FISH_MARKET.hall };
    const approach = fromCourtyard ? passage.outside : passage.inside;
    const destination = fromCourtyard ? passage.inside : passage.outside;
    const ticket = ++request.current;
    walker.cancel();
    const [x, , z] = walker.positionRef.current;
    const route = routeTo([x, z], approach);
    if (!route) {
      setStatus("The path to the door is blocked.");
      return;
    }
    doorBusy.current = true;
    setCrossing(true);
    setAtCounter(false);
    setEstablishing(false);
    setStatus("");
    try {
      if (!(await walker.walk(route.map(worldPoint))) || request.current !== ticket) return;
      if (fromCourtyard && !openRef.current) {
        setStatus("Trading resumes at 7:00 AM.");
        return;
      }
      setOpenDepotDoor(depotDoor ?? null);
      if (await walker.walk([worldPoint(destination)])) {
        if (request.current === ticket)
          setArea(fromCourtyard ? (depotDoor ? "depot" : "hall") : "courtyard");
      } else if (request.current === ticket) {
        walker.place(worldPoint(approach));
      }
    } finally {
      if (request.current === ticket) {
        setOpenDepotDoor(null);
        doorBusy.current = false;
        setCrossing(false);
      }
    }
  }

  function visitDepot(id: FishDepotStop) {
    const stop = fishDepotStops.find((item) => item.id === id);
    if (stop && inDepot) void walkTo(stop.point, stop.label, id === "orders");
  }

  function visit(fixture: FishMarketFixture) {
    void walkTo(fixture.approach, fixture.label);
  }

  return (
    <section className="destination-venue-root" aria-label={locationName}>
      <header>
        <h2 className="font-bold">{inDepot ? FISH_DEPOT_NAME : locationName}</h2>
        <span className="text-xs text-muted-foreground">
          {inDepot
            ? "Wholesale and dispatch"
            : inside
              ? "Trading hall"
              : open
                ? "Courtyard · Open 7 AM–7 PM"
                : "Courtyard · Trading closed"}
        </span>
      </header>
      <div data-venue-viewport>
        <VenueSceneBoundary onError={markFailed}>
          <WorldCanvas
            frameloop="demand"
            dpr={[1, 1.5]}
            camera={camera}
            gl={{ antialias: false, powerPreference: "low-power" }}
            onSceneError={markFailed}
            fallback={<p>The 3D market scene is unavailable.</p>}
            aria-label={
              inDepot ? FISH_DEPOT_NAME : inside ? "Trading hall" : "Fish Market courtyard"
            }
          >
            <WorldSceneReady onReady={markReady} />
            <FishMarketCamera
              inDepot={inDepot}
              inHall={inside}
              wide={establishing}
              player={walker.position}
            />
            {inDepot ? (
              <>
                <color attach="background" args={["#e4e4df"]} />
                <hemisphereLight args={["#fff4e5", "#8f9ca1", 2.15]} />
                <directionalLight position={[4, 16, 15]} intensity={1.6} color="#fff4e2" />
              </>
            ) : (
              <FishMarketScene
                inHall={inside}
                closed={!open}
                onDoor={() => void crossDoor()}
                onWalk={(point) => void walkTo(point)}
                onVisit={visit}
              />
            )}
            {!inside && (
              <FishDepotScene
                inside={inDepot}
                openDoor={openDepotDoor}
                onDoor={(door) => void crossDoor(door)}
                onWalk={(point) => void walkTo(point)}
                onVisit={visitDepot}
              />
            )}
            {ready &&
              !failed &&
              !inDepot &&
              locationId &&
              character?.current_location_id === locationId && (
                <GroceryPopulationActor
                  kind="fish"
                  locationId={locationId}
                  player={() => [walker.positionRef.current[0], walker.positionRef.current[2]]}
                  inside={inside}
                  doorAvailable={open && !crossing}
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
        {failed && (
          <p role="alert">
            The 3D market scene could not load. The location activities are still available.
          </p>
        )}
        {!inDepot && (
          <Button
            type="button"
            size="sm"
            className="rounded-full"
            disabled={crossing || failed || (!inside && !open)}
            onClick={() => void crossDoor()}
          >
            {inside ? "Return to courtyard" : "Enter trading hall"}
          </Button>
        )}
        {!inside && (
          <Button
            type="button"
            size="sm"
            className="rounded-full"
            disabled={crossing || failed || (!inDepot && !open)}
            onClick={() => void crossDoor("market")}
          >
            {inDepot ? "Return to market courtyard" : "Enter wholesale depot"}
          </Button>
        )}
        {inDepot && (
          <nav aria-label="Wholesale depot destinations" className="venue-waypoints">
            {fishDepotStops.map((stop) => (
              <Button
                key={stop.id}
                type="button"
                variant="ghost"
                size="sm"
                disabled={crossing || failed}
                onClick={() => visitDepot(stop.id)}
              >
                {stop.label}
              </Button>
            ))}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={crossing || failed}
              onClick={() => void crossDoor("dispatch")}
            >
              Exit to loading bay
            </Button>
          </nav>
        )}
        {inDepot && atCounter && <StallSupplyPanel supplierSlug={FISH_DEPOT_SLUG} />}
        {inside && (
          <nav aria-label="Trading hall destinations" className="venue-waypoints">
            {fishMarketFixtures.map((fixture) => (
              <Button
                key={fixture.id}
                type="button"
                variant="ghost"
                size="sm"
                className="rounded-full"
                disabled={crossing || failed}
                onClick={() => visit(fixture)}
              >
                {fixture.label}
              </Button>
            ))}
          </nav>
        )}
        <span role="status">{status}</span>
      </div>
    </section>
  );
}
