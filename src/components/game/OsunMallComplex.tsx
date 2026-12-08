import { useCallback, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { PerspectiveCamera } from "three";
import {
  OsunMallComplexCamera,
  OsunMallComplexScene,
  SceneIsolate,
  type MallHotspot,
} from "@/components/3d/OsunMallComplexScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { GroceryPopulationActor } from "@/components/3d/GroceryPopulationActor";
import { MallCrowd } from "@/components/3d/MallCrowd";
import { MallDiners } from "@/components/3d/MallDiners";
import { MallShopkeepers } from "@/components/3d/MallShopkeepers";
import { Button } from "@/components/ui/button";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import type { RoomPoint } from "@/game/house-navigation";
import {
  MALL_COMPLEX,
  MALL_LEVELS,
  mallArcadeCabinets,
  mallCinemaSeats,
  mallDiningSeats,
  mallEscalatorBetween,
  mallEscalatorLanding,
  mallFoodCounters,
  mallStopById,
  mallStops,
  routeInMallComplex,
  type MallLevel,
  type MallSeat,
  type MallStop,
} from "@/game/osun-mall-complex";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { formatNaira, q, rpc, useGameAction } from "@/lib/game";
import { MarketPage } from "@/routes/_authenticated/_game/market";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

function roomPoint([x, z]: WalkPoint, level: MallLevel): RoomPoint {
  return [x, MALL_LEVELS[level].y + 0.045, z];
}

function nearest<T extends { point: WalkPoint }>(items: readonly T[], from: WalkPoint) {
  return items.reduce<T | null>((best, item) => {
    if (!best) return item;
    const d = (p: WalkPoint) => Math.hypot(p[0] - from[0], p[1] - from[1]);
    return d(item.point) < d(best.point) ? item : best;
  }, null);
}

type Panel = { kind: "menu" | "arcade" | "cinema" | "shop" | "info"; stop: MallStop };
type Radial = { target: MallHotspot; x: number; y: number };
type RadialAction = { label: string; run: () => void };

/** Distance of the touch buttons from the tap point, in CSS pixels. */
const RADIAL_RADIUS = 72;
const RADIAL_MARGIN = RADIAL_RADIUS + 28;

export function OsunMallComplex({
  name,
  locationId,
}: {
  name: string;
  locationId?: string | undefined;
}) {
  const { data: character } = useQuery(q.character());
  const { data: equipment } = useQuery(q.equipment());
  const { data: places } = useQuery(q.places());
  const appearance = useMemo(() => {
    const value = character?.appearance;
    return value && typeof value === "object" && !Array.isArray(value)
      ? (value as Appearance)
      : parseSavedAppearance(value);
  }, [character?.appearance]);
  const outfit = useMemo(() => normalizeEquippedItems(equipment), [equipment]);
  const camera = useMemo(() => new PerspectiveCamera(43, 1, 0.95, 300), []);
  const { walk, position, positionRef, facing, walking, cancel } = useVenueMovement(
    "osun-mall-atrium",
    roomPoint(MALL_COMPLEX.spawn, 0),
    4.35,
  );
  const [level, setLevel] = useState<MallLevel>(0);
  const [status, setStatus] = useState("");
  const [failed, setFailed] = useState(false);
  const [arrived, setArrived] = useState<MallStop | null>(null);
  const [seat, setSeat] = useState<MallSeat | null>(null);
  const [watching, setWatching] = useState(false);
  const [ticketed, setTicketed] = useState(false);
  const [radial, setRadial] = useState<Radial | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const request = useRef(0);
  const viewport = useRef<HTMLDivElement>(null);
  const exterior = level === 0 && position[2] >= MALL_COMPLEX.frontEdge - 0.3;

  const places_ = useMemo(
    () =>
      new Map((places ?? []).filter((p) => p.location_id === locationId).map((p) => [p.slug, p])),
    [places, locationId],
  );
  const eat = useGameAction(rpc.eatAtPlace, {
    onSuccess: (result) =>
      toast.success(
        `${result.venue} · −${formatNaira(result.cost)} · Hunger −${result.hunger_restored} · Happiness +${result.happiness_gained}`,
      ),
  });
  const leisure = useGameAction(rpc.mallLeisureActivity, {
    onSuccess: (result) => {
      toast.success(
        `${result.activity} · −${formatNaira(result.cost)} · Happiness +${result.happiness_gained} · ${result.minutes} min`,
      );
      if (result.activity === "Cinema ticket") setTicketed(true);
      setStatus(`${result.activity} paid.`);
    },
  });

  /** Walk on the current floor, riding the escalator when the destination is on the other floor. */
  const travel = useCallback(
    async (destLevel: MallLevel, destination: WalkPoint, stop?: MallStop, seatTo?: MallSeat) => {
      if (failed) return;
      const ticket = ++request.current;
      cancel();
      setRadial(null);
      setPanel(null);
      setSeat(null);
      setWatching(false);
      setArrived(null);
      const current = level;
      const [x, , z] = positionRef.current;
      const from: WalkPoint = [x, z];
      const escalator = mallEscalatorBetween(current, destLevel > current ? 1 : -1);
      const path: RoomPoint[] = [];
      if (destLevel !== current && escalator) {
        const lower = mallEscalatorLanding(escalator, current);
        const upper = mallEscalatorLanding(escalator, destLevel);
        const first = routeInMallComplex(current, from, lower);
        const last = routeInMallComplex(destLevel, upper, destination);
        if (!first || !last) {
          setStatus("Choose an open walkway.");
          return;
        }
        path.push(...first.map((p) => roomPoint(p, current)));
        path.push(roomPoint(lower, current), roomPoint(upper, destLevel));
        path.push(...last.map((p) => roomPoint(p, destLevel)));
      } else {
        const route = routeInMallComplex(current, from, destination);
        if (!route) {
          setStatus("Choose an open walkway.");
          return;
        }
        path.push(...route.map((p) => roomPoint(p, current)));
      }
      setStatus("");
      const done = await walk(path);
      if (request.current !== ticket || !done) return;
      setLevel(destLevel);
      if (stop) setArrived(stop);
      if (seatTo) {
        setSeat(seatTo);
        if (mallCinemaSeats.includes(seatTo)) {
          setWatching(true);
          setSeat(null);
          setStatus("Enjoying the film.");
        } else {
          setStatus("Seated. Choose something to eat.");
        }
      }
    },
    [failed, cancel, level, positionRef, walk],
  );

  const visit = useCallback(
    (id: MallStop) => {
      const stop = mallStopById[id];
      void travel(stop.level, stop.point, id);
    },
    [travel],
  );
  const onWalk = useCallback(
    (point: WalkPoint) => {
      void travel(level, point);
    },
    [travel, level],
  );
  const findSeat = useCallback(() => {
    const target = nearest(mallDiningSeats, [position[0], position[2]]);
    if (target) void travel(1, target.point, undefined, target);
  }, [position, travel]);
  const findFilmSeat = useCallback(() => {
    const target = nearest(mallCinemaSeats, [position[0], position[2]]);
    if (target) void travel(1, target.point, undefined, target);
  }, [position, travel]);

  /** A tap on a counter, cabinet, desk or the escalator opens touch buttons at the tap point. */
  const onHotspot = useCallback((target: MallHotspot, event: { nativeEvent: MouseEvent }) => {
    const box = viewport.current?.getBoundingClientRect();
    const native = event.nativeEvent;
    const clamp = (value: number, size: number) =>
      size > 2 * RADIAL_MARGIN
        ? Math.min(Math.max(value, RADIAL_MARGIN), size - RADIAL_MARGIN)
        : value;
    const x = box ? clamp(native.clientX - box.left, box.width) : 0;
    const y = box ? clamp(native.clientY - box.top, box.height) : 0;
    setRadial({ target, x, y });
  }, []);

  const current = arrived ? mallStopById[arrived] : null;
  const shown = panel && arrived === panel.stop ? panel : null;
  const shownStop = shown ? mallStopById[shown.stop] : null;
  const counterPrices = mallFoodCounters.map((c) => places_.get(c.place)?.meal_price ?? null);
  const seated = seat !== null || watching;
  const seatDirection =
    seat === null ? undefined : seat.facing < 0 ? "west" : seat.facing > 0 ? "east" : "north";

  const openPanel = (kind: Panel["kind"], stop: MallStop) => {
    visit(stop);
    setPanel({ kind, stop });
  };

  /** Touch buttons for the tapped hotspot. Each one walks or opens the compact sheet. */
  const radialActions = (target: MallHotspot): RadialAction[] => {
    if (target.kind === "floor") {
      const label = target.level === 1 ? "Upstairs" : "Downstairs";
      return [{ label, run: () => void travel(target.level, target.point) }];
    }
    const id = target.id;
    const walkHere: RadialAction = { label: "Walk", run: () => visit(id) };
    const counter = mallFoodCounters.find((c) => c.stop === id);
    if (counter) {
      const place = places_.get(counter.place);
      const actions: RadialAction[] = [{ label: "Menu", run: () => openPanel("menu", id) }];
      if (!seated) actions.push({ label: "Sit", run: findSeat });
      else if (place) actions.push({ label: "Buy & eat", run: () => eat.mutate(place.id) });
      return [...actions, walkHere];
    }
    if (mallArcadeCabinets.some((c) => c.stop === id))
      return [{ label: "Play", run: () => openPanel("arcade", id) }, walkHere];
    if (id === "cinema-box-office") {
      const actions: RadialAction[] = [{ label: "Ticket", run: () => openPanel("cinema", id) }];
      if (ticketed) actions.push({ label: "Film seat", run: findFilmSeat });
      return [...actions, walkHere];
    }
    if (id === "supermarket" || id === "pharmacy")
      return [{ label: "Shop", run: () => openPanel("shop", id) }, walkHere];
    if (id === "directory") return [{ label: "Info", run: () => openPanel("info", id) }, walkHere];
    return [walkHere];
  };

  const radialItems = radial ? radialActions(radial.target) : [];
  const shownCounter = shownStop && mallFoodCounters.find((c) => c.stop === shownStop.id);
  const counterPlace = shownCounter ? places_.get(shownCounter.place) : undefined;
  const cabinet = shownStop && mallArcadeCabinets.find((c) => c.stop === shownStop.id);

  return (
    <section className="destination-venue-root" aria-label={name}>
      <header>
        <h2 className="font-bold">{name}</h2>
        <span className="text-xs text-muted-foreground">
          {exterior ? "Forecourt" : MALL_LEVELS[level].name}
        </span>
      </header>
      <div
        data-venue-viewport
        ref={viewport}
        className="relative h-72 overflow-hidden rounded-lg sm:h-96"
      >
        <VenueSceneBoundary onError={() => setFailed(true)}>
          <WorldCanvas
            camera={camera}
            frameloop="demand"
            dpr={[1, 1.25]}
            gl={{ antialias: false, powerPreference: "low-power" }}
            onSceneError={() => setFailed(true)}
            fallback={<p>The 3D mall could not load.</p>}
            aria-label="Walkable Osun Mall"
          >
            <OsunMallComplexCamera player={position} exterior={exterior} level={level} />
            <OsunMallComplexScene
              level={level}
              exterior={exterior}
              onVisit={visit}
              onWalk={onWalk}
              onHotspot={onHotspot}
            />
            <SceneIsolate label="shopkeepers">
              <MallShopkeepers level={level} />
            </SceneIsolate>
            <SceneIsolate label="shoppers">
              <MallCrowd level={level} />
            </SceneIsolate>
            {(level === 1 || exterior) && (
              <SceneIsolate label="diners">
                <MallDiners counterPrices={counterPrices} />
              </SceneIsolate>
            )}
            {locationId && character?.current_location_id === locationId && (
              <SceneIsolate label="grocery shoppers">
                <GroceryPopulationActor
                  kind="mall"
                  locationId={locationId}
                  player={() => [positionRef.current[0], positionRef.current[2]]}
                />
              </SceneIsolate>
            )}
            {character && (
              <SceneIsolate label="player">
                <WorldCharacter
                  name={character.name}
                  gender={character.gender}
                  appearance={appearance}
                  equipment={outfit}
                  position={position}
                  facing={seatDirection ?? facing}
                  animation={walking ? "walk" : "idle"}
                  {...(seated && !walking && { taskPose: "sit" as const })}
                />
              </SceneIsolate>
            )}
          </WorldCanvas>
        </VenueSceneBoundary>

        {radial && (
          <>
            <button
              type="button"
              aria-label="Close options"
              className="absolute z-10 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border bg-card text-sm font-bold shadow-md"
              style={{ left: radial.x, top: radial.y }}
              onClick={() => setRadial(null)}
            >
              ×
            </button>
            {radialItems.map((action, index) => {
              const angle = -Math.PI / 2 + (2 * Math.PI * index) / radialItems.length;
              return (
                <Button
                  key={action.label}
                  type="button"
                  size="sm"
                  disabled={failed}
                  className="absolute z-10 h-11 min-w-11 -translate-x-1/2 -translate-y-1/2 rounded-full px-3 text-xs shadow-md"
                  style={{
                    left: radial.x + RADIAL_RADIUS * Math.cos(angle),
                    top: radial.y + RADIAL_RADIUS * Math.sin(angle),
                  }}
                  onClick={() => {
                    setRadial(null);
                    action.run();
                  }}
                >
                  {action.label}
                </Button>
              );
            })}
          </>
        )}
      </div>

      <div data-venue-controls className="space-y-3">
        {failed && <p role="alert">The 3D mall could not load.</p>}
        {shown && shownStop && (
          <section
            aria-label={`${shownStop.label} options`}
            className="space-y-2 rounded-lg border p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold">
                {shown.kind === "menu" && `${shownStop.label} menu`}
                {shown.kind === "arcade" && (cabinet ? cabinet.label : shownStop.label)}
                {shown.kind === "cinema" && "Cinema"}
                {shown.kind === "shop" && shownStop.label}
                {shown.kind === "info" && "Mall directory"}
              </h3>
              <Button type="button" size="sm" variant="ghost" onClick={() => setPanel(null)}>
                Close
              </Button>
            </div>

            {shown.kind === "menu" &&
              (counterPlace ? (
                <>
                  <p className="text-sm">
                    Meal {formatNaira(counterPlace.meal_price ?? 0)} · hunger −
                    {counterPlace.hunger_restore} · happiness +{counterPlace.happiness_gain}
                  </p>
                  {seated ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled={eat.isPending}
                      onClick={() => eat.mutate(counterPlace.id)}
                    >
                      Buy and eat here
                    </Button>
                  ) : (
                    <Button type="button" size="sm" onClick={findSeat} disabled={failed}>
                      Find a table to sit and eat
                    </Button>
                  )}
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Menu unavailable right now.</p>
              ))}

            {shown.kind === "arcade" && (
              <>
                <p className="text-sm">Play for {formatNaira(500)} · 20 minutes · happiness +4</p>
                <Button
                  type="button"
                  size="sm"
                  disabled={leisure.isPending}
                  onClick={() =>
                    leisure.mutate({ activity: "arcade_play", requestId: crypto.randomUUID() })
                  }
                >
                  Play now
                </Button>
              </>
            )}

            {shown.kind === "cinema" && (
              <>
                <p className="text-sm">Ticket {formatNaira(2500)} · 2 h 30 min · happiness +8</p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={leisure.isPending || ticketed}
                    onClick={() =>
                      leisure.mutate({ activity: "cinema_ticket", requestId: crypto.randomUUID() })
                    }
                  >
                    {ticketed ? "Ticket bought" : "Buy ticket"}
                  </Button>
                  {ticketed && (
                    <Button type="button" size="sm" variant="outline" onClick={findFilmSeat}>
                      Take a seat for the film
                    </Button>
                  )}
                </div>
              </>
            )}

            {shown.kind === "shop" && (
              <MarketPage
                embedded
                shopSlug={
                  shownStop.id === "supermarket" ? "osun-mall-wholesale" : "osun-mall-pharmacy"
                }
              />
            )}

            {shown.kind === "info" && (
              <ul className="space-y-1 text-sm">
                {mallStops
                  .filter((stop) => stop.id !== "directory")
                  .map((stop) => (
                    <li key={stop.id}>
                      {stop.label} · {MALL_LEVELS[stop.level].name}
                    </li>
                  ))}
              </ul>
            )}
          </section>
        )}
        {!shown && !radial && (
          <p className="text-xs text-muted-foreground">
            Tap a counter, cabinet or desk for options. Tap the floor to walk.
          </p>
        )}
        {seated && !watching && (
          <p className="text-sm">Seated at a table. Pick a counter to buy and eat.</p>
        )}
        <span role="status">{status}</span>
      </div>
    </section>
  );
}
