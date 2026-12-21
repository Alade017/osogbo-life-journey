import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PerspectiveCamera } from "three";
import { useQuery } from "@tanstack/react-query";
import { FuelAndGoScene, FuelAndGoCamera } from "@/components/3d/FuelAndGoScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { WorldSceneReady } from "@/components/3d/WorldSceneReady";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  FUEL_AND_GO,
  fuelIslands,
  martFixtures,
  fuelRoute,
  type MartFixture,
} from "@/game/fuel-and-go-lot";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { Button } from "@/components/ui/button";
import { VenueSceneBoundary } from "./VenueSceneBoundary";
import { FuelMartPopulationActor } from "@/components/3d/FuelMartPopulationActor";
import { useNpcPopulation } from "./NpcPopulationProvider";
import { populationFoodFacilities } from "@/game/npc-population-food";
import { fuelMartPopulationShopAccess } from "@/game/npc-population-food-local-access";
import { initializeFuelMartPopulation } from "@/game/npc-population-fuel-mart";

const MiniMartCatalog = lazy(() =>
  import("@/routes/_authenticated/_game/market").then((module) => ({ default: module.MarketPage })),
);
const checkout = martFixtures.find((item) => item.id === "checkout")!;

const worldPoint = ([x, z]: WalkPoint): [number, number, number] => [x, 0.025, z];

export function FuelAndGoVenue({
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
  const walker = useVenueMovement("fuel-and-go", worldPoint(FUEL_AND_GO.spawn));
  const [inside, setInside] = useState(false);
  const [crossing, setCrossing] = useState(false);
  const [doorOpen, setDoorOpen] = useState(false);
  const [establishing, setEstablishing] = useState(true);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [npcDoorOpen, setNpcDoorOpen] = useState(false);
  const population = useNpcPopulation();
  const activePopulation = population?.isActive;
  const catalogue = population?.foodCatalogue;
  const npcAccess = useMemo(() => {
    if (!activePopulation || !locationId || !catalogue) return null;
    const matches = populationFoodFacilities(activePopulation).filter(
      (item) => item.destination.locationSlug === "fuel-and-go",
    );
    return matches.length === 1
      ? fuelMartPopulationShopAccess(matches[0]!, locationId, catalogue)
      : null;
  }, [activePopulation, locationId, catalogue]);
  const npc = population?.runtime?.agents.find(
    (item) =>
      item.fuelMartVisit && item.location?.endpoint.destination.locationSlug === "fuel-and-go",
  );
  const populationDispatch = population?.dispatch;
  const roadAccess = population?.roadAccess;
  const request = useRef(0);
  const doorBusy = useRef(false);
  const markReady = useCallback(() => setReady(true), []);
  const markFailed = useCallback(() => {
    if (!doorBusy.current) ++request.current;
    walker.cancel();
    setFailed(true);
  }, [walker.cancel]);

  useEffect(() => {
    if (
      !ready ||
      failed ||
      !npcAccess ||
      !activePopulation ||
      !populationDispatch ||
      !roadAccess ||
      npc
    )
      return;
    const attempt = () => {
      const [x, , z] = walker.positionRef.current;
      populationDispatch((current) =>
        initializeFuelMartPopulation(current, npcAccess, roadAccess, activePopulation, [x, z], catalogue ?? []),
      );
    };
    attempt();
    const timer = window.setInterval(attempt, 1000);
    return () => window.clearInterval(timer);
  }, [
    ready,
    failed,
    npcAccess,
    activePopulation,
    populationDispatch,
    roadAccess,
    npc,
    walker.positionRef,
  ]);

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

  async function walkTo(destination: WalkPoint, label: string | undefined, onArrival?: () => void) {
    if (doorBusy.current || failed || catalogOpen) return;
    const ticket = ++request.current;
    walker.cancel();
    const [x, , z] = walker.positionRef.current;
    const route = fuelRoute([x, z], destination, inside);
    if (!route) {
      setStatus("Choose a clear spot.");
      return;
    }
    setEstablishing(false);
    setStatus("");
    const arrived = await walker.walk(route.map(worldPoint));
    if (arrived && request.current === ticket) {
      if (label) setStatus(label);
      onArrival?.();
    }
  }

  async function crossDoor() {
    if (doorBusy.current || failed || catalogOpen || npcDoorOpen) return;
    const ticket = ++request.current;
    walker.cancel();
    const [x, , z] = walker.positionRef.current;
    const approach = inside ? FUEL_AND_GO.shop : FUEL_AND_GO.porch;
    const route = fuelRoute([x, z], approach, inside);
    if (!route) {
      setStatus("The path to the door is blocked.");
      return;
    }
    doorBusy.current = true;
    setCrossing(true);
    setEstablishing(false);
    setStatus("");
    try {
      if (!(await walker.walk(route.map(worldPoint))) || request.current !== ticket) return;
      setDoorOpen(true);
      const destination = inside ? FUEL_AND_GO.porch : FUEL_AND_GO.shop;
      if (await walker.walk([worldPoint(destination)])) {
        if (request.current === ticket) setInside(!inside);
      } else if (request.current === ticket) {
        walker.place(worldPoint(approach));
      }
    } finally {
      if (request.current === ticket) {
        doorBusy.current = false;
        setDoorOpen(false);
        setCrossing(false);
      }
    }
  }

  function visit(fixture: MartFixture) {
    void walkTo(
      fixture.approach,
      fixture.label,
      fixture.id === "checkout" ? () => setCatalogOpen(true) : undefined,
    );
  }
  function visitPump(index: number) {
    const pump = fuelIslands[index];
    if (pump) void walkTo(pump.approach, pump.label);
  }

  return (
    <section className="destination-venue-root" aria-label={locationName}>
      <header>
        <h2 className="font-bold">{locationName}</h2>
        <span className="text-xs text-muted-foreground">{inside ? "Mini-mart" : "Forecourt"}</span>
      </header>
      <div data-venue-viewport>
        <VenueSceneBoundary onError={markFailed}>
          <WorldCanvas
            frameloop="demand"
            dpr={[1, 1.5]}
            camera={camera}
            gl={{ antialias: false, powerPreference: "low-power" }}
            onSceneError={markFailed}
            fallback={<p>The 3D station scene is unavailable.</p>}
            aria-label={inside ? "Mini-mart" : "Fuel & Go forecourt"}
          >
            <WorldSceneReady onReady={markReady} />
            <FuelAndGoCamera inMart={inside} wide={establishing} player={walker.position} />
            <FuelAndGoScene
              inMart={inside}
              doorOpen={doorOpen || npcDoorOpen}
              onDoor={() => void crossDoor()}
              onWalk={(point) => void walkTo(point, undefined)}
              onVisit={visit}
              onPump={visitPump}
            />
            {npc && ready && !failed && npcAccess && (
              <FuelMartPopulationActor
                key={npc.identity.id + ":" + npc.fuelMartVisit?.decisionMinute}
                agent={npc}
                access={npcAccess}
                playerPosition={walker.positionRef}
                playerInside={inside}
                playerCrossing={crossing}
                onDoor={setNpcDoorOpen}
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
            The 3D station scene could not load. The location activities are still available.
          </p>
        )}
        <div className="flex! flex-wrap gap-2! pt-0!">
          <Button
            size="sm"
            className="rounded-full"
            disabled={crossing || failed}
            onClick={() => void crossDoor()}
          >
            {inside ? "Return to forecourt" : "Enter mini-mart"}
          </Button>
          {!inside && (
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              disabled={crossing || failed}
              onClick={() => void walkTo(FUEL_AND_GO.spawn, "At the entrance")}
            >
              Return to entrance
            </Button>
          )}
          {inside && (
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              disabled={crossing || failed}
              onClick={() => visit(checkout)}
            >
              Browse goods
            </Button>
          )}
        </div>
        <nav
          key={inside ? "mini-mart" : "forecourt"}
          aria-label={inside ? "Mini-mart destinations" : "Forecourt destinations"}
          className="venue-waypoints"
        >
          {inside
            ? martFixtures.map((item) => (
                <Button
                  key={item.id}
                  variant="ghost"
                  size="sm"
                  className="rounded-full"
                  disabled={crossing || failed}
                  onClick={() => visit(item)}
                >
                  {item.label}
                </Button>
              ))
            : fuelIslands.map((pump, index) => (
                <Button
                  key={pump.id}
                  variant="ghost"
                  size="sm"
                  className="rounded-full"
                  disabled={crossing || failed}
                  onClick={() => visitPump(index)}
                >
                  {pump.label}
                </Button>
              ))}
        </nav>
        <span role="status">{status}</span>
      </div>
      <Dialog
        open={catalogOpen}
        onOpenChange={(open) => {
          if (!open) {
            ++request.current;
            walker.cancel();
          }
          setCatalogOpen(open);
        }}
      >
        <DialogContent className="max-h-[82dvh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Fuel &amp; Go Mini-mart</DialogTitle>
            <DialogDescription>Available goods and prices for this shop.</DialogDescription>
          </DialogHeader>
          <Suspense fallback={<p role="status">Loading shop offers…</p>}>
            <MiniMartCatalog embedded shopSlug={FUEL_AND_GO.shopSlug} />
          </Suspense>
        </DialogContent>
      </Dialog>
    </section>
  );
}
