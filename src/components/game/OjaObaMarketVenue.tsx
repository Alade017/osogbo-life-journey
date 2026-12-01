import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PerspectiveCamera } from "three";
import { OjaObaCamera, OjaObaMarketScene, OjaObaShoppers } from "@/components/3d/OjaObaMarketScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { SceneInteractionOverlay } from "@/components/3d/SceneInteractionOverlay";
import { useContextualVenueTarget, type ContextualVenueTarget } from "./ContextualVenueControls";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  findOjaObaRoute,
  OJA_OBA_MARKET,
  ojaObaSectors,
  ojaObaStalls,
  type OjaObaSector,
} from "@/game/oja-oba-market";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { useOjaObaPresence } from "@/hooks/use-oja-oba-presence";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

const Catalog = lazy(() =>
  import("@/routes/_authenticated/_game/market").then((module) => ({ default: module.MarketPage })),
);

const worldPoint = ([x, z]: WalkPoint): [number, number, number] => [x, 0.03, z];
const sectorKeys = Object.keys(ojaObaSectors) as OjaObaSector[];
const vendors = ["Alhaja Sade", "Baba Tayo", "Iya Bisi", "Aunty Morenike"];

export function OjaObaMarketVenue({ locationId }: { locationId?: string | undefined }) {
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
  const camera = useMemo(() => new PerspectiveCamera(43, 1, 0.1, 180), []);
  const { facing, position, positionRef, walk, walking, cancel } = useVenueMovement(
    locationId ?? "oja-oba",
    worldPoint(OJA_OBA_MARKET.spawn),
  );
  const presence = useOjaObaPresence(
    locationId && character?.current_location_id === locationId ? locationId : undefined,
    character?.id,
    character?.name,
    character?.gender,
    { x: position[0], z: position[2], facing, walking },
  );
  const [overview, setOverview] = useState(true);
  const interaction = useContextualVenueTarget();
  const clearInteraction = interaction.clear;
  const [catalog, setCatalog] = useState<OjaObaSector | null>(null);
  const [status, setStatus] = useState("");
  const [failed, setFailed] = useState(false);
  const request = useRef(0);
  const catalogTrigger = useRef<HTMLElement | null>(null);
  const primaryAction = useRef<HTMLElement>(null);
  const markFailed = useCallback(() => {
    setFailed(true);
    cancel();
  }, [cancel]);

  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );

  const walkTo = useCallback(
    async (destination: WalkPoint, sector?: OjaObaSector) => {
      clearInteraction();
      const [x, , z] = positionRef.current;
      const route = findOjaObaRoute([x, z], destination);
      if (!route) {
        setStatus("Choose an open aisle.");
        return;
      }
      const ticket = ++request.current;
      setOverview(false);
      setStatus(sector ? `Walking to ${ojaObaSectors[sector].label.toLowerCase()}…` : "");
      if ((await walk(route.map(worldPoint))) && request.current === ticket && sector) {
        setStatus("");
        setCatalog(sector);
      }
    },
    [positionRef, walk, clearInteraction],
  );

  const walkOnFloor = useCallback((point: WalkPoint) => void walkTo(point), [walkTo]);
  function visitStall({ approach, sector }: { approach: WalkPoint; sector: OjaObaSector }) {
    const stall = ojaObaStalls.find((item) => item.sector === sector && item.approach[0] === approach[0] && item.approach[1] === approach[1]);
    if (stall) interaction.select(stall.id);
  }

  function openSector(sector: OjaObaSector) {
    catalogTrigger.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    clearInteraction();
    if (failed) setCatalog(sector);
    else void walkTo(ojaObaSectors[sector].approach, sector);
  }

  const targets: ContextualVenueTarget[] = ojaObaStalls.map((stall) => ({
    id: stall.id, label: "Browse " + ojaObaSectors[stall.sector].label.toLowerCase(),
    point: stall.approach,
    run: () => {
      catalogTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      void walkTo(stall.approach, stall.sector);
    },
  }));
  const active = interaction.resolve(targets, [position[0], position[2]], failed || walking || catalog !== null);

  const visibleVisitors = [...presence.visitors]
    .sort(
      (a, b) =>
        Math.hypot(a.x - position[0], a.z - position[2]) -
        Math.hypot(b.x - position[0], b.z - position[2]),
    )
    .slice(0, 12);

  return (
    <section className="destination-venue-root" aria-label="Oja-Oba Central Market">
      <header>
        <h2 className="font-bold">Oja-Oba Central Market</h2>
        <span className="text-xs text-muted-foreground">
          {presence.connected
            ? `${presence.visitors.length} other ${presence.visitors.length === 1 ? "player" : "players"} here`
            : "Live visitors unavailable"}
        </span>
      </header>
      <div data-venue-viewport>
        <VenueSceneBoundary onError={markFailed}>
          <WorldCanvas
            frameloop="demand"
            dpr={[1, 1.3]}
            camera={camera}
            gl={{ antialias: false, powerPreference: "low-power" }}
            aria-label="Walkable Oja-Oba market compound"
            onSceneError={markFailed}
            fallback={<p>The 3D market scene is unavailable.</p>}
          >
            <OjaObaCamera player={position} overview={overview} />
            <OjaObaMarketScene onWalk={walkOnFloor} onStall={visitStall} />
            <OjaObaShoppers />
            {active && <SceneInteractionOverlay position={[active.point[0], 2, active.point[1]]}
              targetId={active.id} targetLabel={active.label}
              actions={[{ id: active.id, label: active.label, onSelect: active.run }]}
              onDismiss={() => interaction.dismiss(active.id)} />}
            {sectorKeys.map((sector, index) => {
              const [x, z] = ojaObaSectors[sector].approach;
              return (
                <WorldCharacter
                  key={sector}
                  name={vendors[index]!}
                  gender={index === 1 ? "male" : "female"}
                  position={[x + 0.58, 0.03, z - 3.75]}
                  facing="south"
                  poseUpdateInterval={0.08}
                />
              );
            })}
            {character && (
              <WorldCharacter
                position={position}
                facing={facing}
                animation={walking ? "walk" : "idle"}
                name={character.name}
                gender={character.gender}
                appearance={appearance}
                equipment={outfit}
              />
            )}
            {visibleVisitors.map((visitor) => (
              <WorldCharacter
                key={visitor.id}
                name={visitor.name}
                gender={visitor.gender}
                position={[visitor.x, 0.03, visitor.z]}
                facing={visitor.facing}
                animation={visitor.walking ? "walk" : "idle"}
                poseUpdateInterval={0.06}
              />
            ))}
          </WorldCanvas>
        </VenueSceneBoundary>
      </div>
      <div className="hospital-context-controls">
        {failed && <p role="alert">The 3D market could not load. The shops are still available.</p>}
        <details className="hospital-destination-menu" open={interaction.open}
          onToggle={(event) => interaction.setOpen(event.currentTarget.open)}>
          <summary className="scene-interaction-pill" ref={primaryAction}>Shops</summary>
          <nav aria-label="Market stalls" className="hospital-destination-list">
            {sectorKeys.map((sector) => (
              <button key={sector} type="button" className="scene-interaction-pill"
                onClick={() => openSector(sector)}>{ojaObaSectors[sector].label}</button>
            ))}
          </nav>
        </details>
        <button type="button" className="scene-interaction-pill" disabled={failed}
          onClick={() => setOverview((current) => !current)}>
          {overview ? "Follow character" : "Market overview"}
        </button>
      </div>
      <div role="status" className="hospital-context-status">{status}</div>
      <Dialog
        open={catalog !== null}
        onOpenChange={(open) => {
          if (!open) setCatalog(null);
        }}
      >
        <DialogContent
          className="max-h-[82dvh] max-w-2xl overflow-y-auto"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            (catalogTrigger.current?.isConnected
              ? catalogTrigger.current
              : primaryAction.current
            )?.focus();
          }}
        >
          {catalog && (
            <>
              <DialogTitle>{ojaObaSectors[catalog].label}</DialogTitle>
              <DialogDescription>
                Check the current stock. Purchases go into your bag.
              </DialogDescription>
              <Suspense fallback={<p role="status">Loading shop offers…</p>}>
                <Catalog embedded shopSlug={ojaObaSectors[catalog].shopSlug} />
              </Suspense>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
