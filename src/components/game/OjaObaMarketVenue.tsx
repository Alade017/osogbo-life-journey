import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PerspectiveCamera } from "three";
import { OjaObaCamera, OjaObaMarketScene, OjaObaShoppers } from "@/components/3d/OjaObaMarketScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  findOjaObaRoute,
  OJA_OBA_MARKET,
  ojaObaSectors,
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
const legacyMarketShop = { slug: "market-sales-stall", label: "Market Sales Stall" } as const;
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
  const [catalog, setCatalog] = useState<OjaObaSector | "market-sales-stall" | null>(null);
  const [status, setStatus] = useState("");
  const [failed, setFailed] = useState(false);
  const request = useRef(0);
  const catalogTrigger = useRef<HTMLElement | null>(null);
  const primaryAction = useRef<HTMLButtonElement>(null);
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
    async (destination: WalkPoint, sector?: OjaObaSector | typeof legacyMarketShop.slug) => {
      const [x, , z] = positionRef.current;
      const route = findOjaObaRoute([x, z], destination);
      if (!route) {
        setStatus("Choose an open aisle.");
        return;
      }
      const ticket = ++request.current;
      setOverview(false);
      setStatus(sector ? `Walking to ${ (sector === legacyMarketShop.slug ? legacyMarketShop.label : ojaObaSectors[sector].label).toLowerCase()}…` : "");
      if ((await walk(route.map(worldPoint))) && request.current === ticket && sector) {
        setStatus("");
        setCatalog(sector);
      }
    },
    [positionRef, walk],
  );

  const walkOnFloor = useCallback((point: WalkPoint) => void walkTo(point), [walkTo]);
  const visitStall = useCallback(
    ({ approach, sector }: { approach: WalkPoint; sector: OjaObaSector }) =>
      void walkTo(approach, sector),
    [walkTo],
  );

  function openSector(sector: OjaObaSector) {
    catalogTrigger.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (failed) setCatalog(sector);
    else void walkTo(ojaObaSectors[sector].approach, sector);
  }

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
      <div data-venue-controls>
        {failed && <p role="alert">The 3D market could not load. The shops are still available.</p>}
        <nav aria-label="Market stalls" className="flex flex-wrap gap-1">
          {sectorKeys.map((sector) => (
            <Button
              key={sector}
              ref={sector === "produce" ? primaryAction : undefined}
              type="button"
              size="sm"
              variant={sector === "produce" ? "default" : "outline"}
              className="rounded-full"
              onClick={() => openSector(sector)}
            >
              {ojaObaSectors[sector].label}
            </Button>
          ))}
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="rounded-full"
            onClick={() => {
              catalogTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
              if (failed) setCatalog(legacyMarketShop.slug);
              else void walkTo(ojaObaSectors.produce.approach, legacyMarketShop.slug);
            }}
          >
            {legacyMarketShop.label}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="rounded-full"
            disabled={failed}
            onClick={() => setOverview((current) => !current)}
          >
            {overview ? "Follow character" : "Market overview"}
          </Button>
        </nav>
        <span role="status">{status}</span>
      </div>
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
              <DialogTitle>{catalog === legacyMarketShop.slug ? legacyMarketShop.label : ojaObaSectors[catalog].label}</DialogTitle>
              <DialogDescription>
                Check the current stock. Purchases go into your bag.
              </DialogDescription>
              <Suspense fallback={<p role="status">Loading shop offers…</p>}>
                <Catalog embedded shopSlug={catalog === legacyMarketShop.slug ? legacyMarketShop.slug : ojaObaSectors[catalog].shopSlug} />
              </Suspense>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
