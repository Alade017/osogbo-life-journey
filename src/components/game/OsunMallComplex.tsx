import { useCallback, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { PerspectiveCamera } from "three";
import { OsunMallComplexCamera, OsunMallComplexScene } from "@/components/3d/OsunMallComplexScene";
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
  const request = useRef(0);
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

  const current = arrived ? mallStopById[arrived] : null;
  const counterPrices = mallFoodCounters.map((c) => places_.get(c.place)?.meal_price ?? null);
  const counter = current && mallFoodCounters.find((c) => c.stop === current.id);
  const counterPlace = counter ? places_.get(counter.place) : undefined;
  const cabinet = current && mallArcadeCabinets.find((c) => c.stop === current.id);
  const seated = seat !== null || watching;
  const seatDirection =
    seat === null ? undefined : seat.facing < 0 ? "west" : seat.facing > 0 ? "east" : "north";

  return (
    <section className="destination-venue-root" aria-label={name}>
      <header>
        <h2 className="font-bold">{name}</h2>
        <span className="text-xs text-muted-foreground">
          {exterior ? "Forecourt" : MALL_LEVELS[level].name}
        </span>
      </header>
      <div data-venue-viewport>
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
            />
            <MallShopkeepers level={level} />
            <MallCrowd level={level} />
            {(level === 1 || exterior) && <MallDiners counterPrices={counterPrices} />}
            {locationId && character?.current_location_id === locationId && (
              <GroceryPopulationActor
                kind="mall"
                locationId={locationId}
                player={() => [positionRef.current[0], positionRef.current[2]]}
              />
            )}
            {character && (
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
            )}
          </WorldCanvas>
        </VenueSceneBoundary>
      </div>
      <div data-venue-controls className="space-y-3">
        {failed && <p role="alert">The 3D mall could not load.</p>}
        <nav className="flex flex-wrap gap-1" aria-label="Mall destinations">
          {mallStops.map(({ id, label }) => (
            <Button
              key={id}
              type="button"
              size="sm"
              variant="outline"
              className="rounded-full"
              disabled={failed}
              onClick={() => visit(id)}
            >
              {label}
            </Button>
          ))}
        </nav>

        {counter && current && (
          <section aria-label={`${current.label} menu`} className="space-y-2 rounded-lg border p-3">
            <h3 className="font-semibold">{current.label} menu</h3>
            {counterPlace ? (
              <p className="text-sm">
                Meal {formatNaira(counterPlace.meal_price ?? 0)} · hunger −
                {counterPlace.hunger_restore} · happiness +{counterPlace.happiness_gain}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">Menu unavailable right now.</p>
            )}
            {!seated ? (
              <Button type="button" size="sm" onClick={findSeat} disabled={failed}>
                Find a table to sit and eat
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                disabled={!counterPlace || eat.isPending}
                onClick={() => counterPlace && eat.mutate(counterPlace.id)}
              >
                Buy and eat here
              </Button>
            )}
          </section>
        )}

        {cabinet && current && (
          <section aria-label={cabinet.label} className="space-y-2 rounded-lg border p-3">
            <h3 className="font-semibold">{cabinet.label}</h3>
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
          </section>
        )}

        {current?.id === "cinema-box-office" && (
          <section aria-label="Cinema" className="space-y-2 rounded-lg border p-3">
            <h3 className="font-semibold">Cinema</h3>
            <p className="text-sm">Ticket {formatNaira(2500)} · 2 h 30 min · happiness +8</p>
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
          </section>
        )}

        {(current?.id === "supermarket" || current?.id === "pharmacy") && (
          <MarketPage
            embedded
            shopSlug={current.id === "supermarket" ? "osun-mall-wholesale" : "osun-mall-pharmacy"}
          />
        )}

        {seated && !watching && (
          <p className="text-sm">Seated at a table. Pick a counter to buy and eat.</p>
        )}
        <span role="status">{status}</span>
      </div>
    </section>
  );
}
