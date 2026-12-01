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
import { SceneInteractionOverlay } from "@/components/3d/SceneInteractionOverlay";
import { ContextualVenueControls, useContextualVenueTarget, type ContextualVenueTarget } from "./ContextualVenueControls";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

const trading = getLocationVenueDesign("fish-market", "Fish Market").environment?.trading;

const worldPoint = ([x, z]: WalkPoint): [number, number, number] => [x, 0.025, z];

export function FishMarketVenue({ locationName }: { locationName: string }) {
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
  const interaction = useContextualVenueTarget();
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
    if (doorBusy.current || failed) return;
    interaction.clear();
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
    if (doorBusy.current || failed) return;
    interaction.clear();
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

  const targets: ContextualVenueTarget[] = [
    { id: "door", label: inside ? "Return to courtyard" : "Enter trading hall",
      point: inside ? FISH_MARKET.hall : FISH_MARKET.porch,
      run: () => void crossDoor(),
      ...(!inside && !open ? { disabledReason: "Trading resumes at 7:00 AM" } : {}) },
    ...(inside ? fishMarketFixtures.map((fixture) => ({
      id: fixture.id, label: fixture.label, point: fixture.approach, run: () => visit(fixture),
    })) : []),
  ];
  const active = interaction.resolve(targets, [walker.position[0], walker.position[2]],
    failed || crossing || walker.walking || !ready);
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
              onDoor={() => interaction.select("door")}
              onWalk={(point) => void walkTo(point)}
              onVisit={(fixture) => interaction.select(fixture.id)}
            />
            {active && (
              <SceneInteractionOverlay position={[active.point[0], 2, active.point[1]]}
                targetId={active.id} targetLabel={active.label}
                actions={[{ id: active.id, label: active.label, onSelect: active.run,
                  ...(active.disabledReason ? { disabledReason: active.disabledReason } : {}) }]}
                onDismiss={() => interaction.dismiss(active.id)} />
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
      <ContextualVenueControls targets={targets} interaction={interaction}
        disabled={failed || crossing} status={status} failed={failed} />
    </section>
  );
}
