import { GroceryPopulationActor } from "@/components/3d/GroceryPopulationActor";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { PerspectiveCamera } from "three";
import { useQuery } from "@tanstack/react-query";
import { FishMarketScene, FishMarketCamera } from "@/components/3d/FishMarketScene";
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

const trading = getLocationVenueDesign("fish-market", "Fish Market").environment?.trading;

const worldPoint = ([x, z]: WalkPoint): [number, number, number] => [x, 0.025, z];

export function FishMarketVenue({ locationName, locationId }: { locationName: string; locationId?: string | undefined }) {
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
  const [inside, setInside] = useState(false);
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
  const markFailed = useCallback(() => setFailed(true), []);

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

  async function walkTo(destination: WalkPoint, label?: string) {
    if (doorBusy.current) return;
    const [x, , z] = walker.positionRef.current;
    const route = fishMarketRoute([x, z], destination, inside);
    if (!route) {
      setStatus("Choose a clear spot.");
      return;
    }
    const ticket = ++request.current;
    setEstablishing(false);
    setStatus("");
    const arrived = await walker.walk(route.map(worldPoint));
    if (arrived && request.current === ticket && label) setStatus(label);
  }

  async function crossDoor() {
    if (doorBusy.current) return;
    if (!inside && !openRef.current) {
      setStatus("Trading resumes at 7:00 AM.");
      return;
    }
    const [x, , z] = walker.positionRef.current;
    const approach = inside ? FISH_MARKET.hall : FISH_MARKET.porch;
    const route = fishMarketRoute([x, z], approach, inside);
    if (!route) {
      setStatus("The path to the door is blocked.");
      return;
    }
    doorBusy.current = true;
    const ticket = ++request.current;
    setCrossing(true);
    setEstablishing(false);
    setStatus("");
    try {
      if (!(await walker.walk(route.map(worldPoint))) || request.current !== ticket) return;
      if (!inside && !openRef.current) {
        setStatus("Trading resumes at 7:00 AM.");
        return;
      }
      const destination = inside ? FISH_MARKET.porch : FISH_MARKET.hall;
      if (await walker.walk([worldPoint(destination)])) {
        if (request.current === ticket) setInside(!inside);
      } else if (request.current === ticket) {
        walker.place(worldPoint(approach));
      }
    } finally {
      if (request.current === ticket) {
        doorBusy.current = false;
        setCrossing(false);
      }
    }
  }

  function visit(fixture: FishMarketFixture) {
    void walkTo(fixture.approach, fixture.label);
  }

  return (
    <section className="destination-venue-root" aria-label={locationName}>
      <header>
        <h2 className="font-bold">{locationName}</h2>
        <span className="text-xs text-muted-foreground">
          {inside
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
            aria-label={inside ? "Trading hall" : "Fish Market courtyard"}
          >
            <WorldSceneReady onReady={markReady} />
            <FishMarketCamera inHall={inside} wide={establishing} player={walker.position} />
            <FishMarketScene
              inHall={inside}
              closed={!open}
              onDoor={() => void crossDoor()}
              onWalk={(point) => void walkTo(point)}
              onVisit={visit}
            />
            {ready && !failed && locationId && character?.current_location_id === locationId && (
              <GroceryPopulationActor kind="fish" locationId={locationId}
                player={()=>[walker.positionRef.current[0],walker.positionRef.current[2]]}
                inside={inside} doorAvailable={open&&!crossing} />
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
        <Button
          type="button"
          size="sm"
          className="rounded-full"
          disabled={crossing || failed || (!inside && !open)}
          onClick={() => void crossDoor()}
        >
          {inside ? "Return to courtyard" : "Enter trading hall"}
        </Button>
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
