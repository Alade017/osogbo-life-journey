import { getDayPeriod, type GameTime } from "../lib/game-time.ts";
import type { Weather } from "../lib/world-simulation.ts";
import type { Appearance } from "./avatar-appearance.ts";
import { findGridWalkPath, type WalkPoint } from "./grid-walk-path.ts";
import { shopperLook, type MallGender } from "./mall-appearance.ts";
import { createWalker, stepWalker, isSegmentWalkable, type MallWalker } from "./mall-movement.ts";
import {
  MALL_BODY_RADIUS,
  canWalkInMall,
  MALL_BROWSE_SPOTS,
  MALL_ENTRANCE,
  MALL_TILL_QUEUE,
  MALL_STAFF,
  findMallPath,
} from "./osun-mall-layout.ts";

/** Ambient attendance policy, not authoritative opening hours or named NPC schedules. */
export function mallCrowdTarget(
  time: Pick<GameTime, "hour" | "weekday">,
  weather: Weather = "sunny",
): number {
  const period = getDayPeriod(time.hour);
  const weekend = time.weekday === 5 || time.weekday === 6;
  const fraction =
    period === "night"
      ? 0.15
      : period === "dawn"
        ? 0.3
        : period === "evening"
          ? 0.9
          : weekend
            ? 1
            : 0.7;
  const weatherFactor = weather === "heavy-rain" ? 0.5 : weather === "rainy" ? 0.75 : 1;
  return Math.round(MALL_CROWD_TARGET * fraction * weatherFactor);
}

/** Seconds a shopper spends looking at a shelf before going to a till. */
export const MALL_BROWSE_SECONDS = 4;
/** Seconds a shopper spends at the till paying before leaving. */
export const MALL_PAY_SECONDS = 3;
/** Number of outfit colour sets in the crowd's palette. Shoppers use indices into this set. */
export const MALL_OUTFIT_COUNT = 6;

export type MallShopper = {
  id: string;
  gender: MallGender;
  appearance: Appearance;
  walker: MallWalker;
  /** Most recent nonzero travel heading, retained through idle and browsing. */
  heading?: number;
  /** Runtime shoppers reserve checkout only after browsing. */
  awaitingCheckout?: boolean;
  /** Reserved physical waiting position, if walking to or standing in the queue. */
  queueSlot?: WalkPoint | undefined;
  /** Time spent ready for checkout, including walking to the waiting area. */
  checkoutWait?: number;
  /** Seconds without advancing a route waypoint; used to bound congestion retries. */
  routeStall?: number;
  /** Consecutive failed recovery attempts, bounded to avoid repeated expensive searches. */
  routeRecoveryFailures?: number;
};

const shopperIndexes = new WeakMap<readonly MallShopper[], Map<string, MallShopper>>();

/**
 * Looks up a shopper in an immutable crowd snapshot.
 * A new snapshot receives a new index.
 */
export function getShopperById(
  shoppers: readonly MallShopper[],
  id: string,
): MallShopper | undefined {
  let index = shopperIndexes.get(shoppers);

  if (!index) {
    index = new Map();

    for (const shopper of shoppers) {
      if (!index.has(shopper.id)) {
        index.set(shopper.id, shopper);
      }
    }

    shopperIndexes.set(shoppers, index);
  }

  return index.get(id);
}

/** The route for one shopper: entrance → browse spot → till queue → entrance. */
export function buildShopperRoute(
  seed: number,
  browseIndex = mod(seed, MALL_BROWSE_SPOTS.length),
  checkoutIndex = mod(seed * 3 + 1, MALL_TILL_QUEUE.length),
): { points: WalkPoint[]; dwellAt: Map<number, number> } | null {
  const browse = MALL_BROWSE_SPOTS[browseIndex];
  const queue = MALL_TILL_QUEUE[checkoutIndex];
  if (!browse || !queue) return null;
  const legs = [
    findMallPath(MALL_ENTRANCE, browse),
    findMallPath(browse, queue),
    findMallPath(queue, MALL_ENTRANCE),
  ];
  if (legs.some((leg) => leg === null)) return null;
  const points: WalkPoint[] = [];
  const dwellAt = new Map<number, number>();
  for (const [legIndex, leg] of legs.entries()) {
    for (const point of leg ?? []) {
      points.push(point);
    }
    // Pause at the end of the browse leg and at the end of the queue leg.
    if (legIndex === 0) dwellAt.set(points.length - 1, MALL_BROWSE_SECONDS);
    if (legIndex === 1) dwellAt.set(points.length - 1, MALL_PAY_SECONDS);
  }
  return { points, dwellAt };
}

/** A new shopper entering through the front doors, with a route chosen from their seed. */
export function createShopper(
  seed: number,
  browseIndex?: number,
  checkoutIndex?: number,
): MallShopper | null {
  const route = buildShopperRoute(seed, browseIndex, checkoutIndex);
  if (!route) return null;
  const look = shopperLook(seed);
  return {
    id: `shopper-${seed}`,
    gender: look.gender,
    appearance: look.appearance,
    walker: createWalker(MALL_ENTRANCE, route.points, { dwellAt: route.dwellAt }),
  };
}

/** Presentation-only following distance, derived from the existing body footprint. */
export const MALL_SHOPPER_SPACING = MALL_BODY_RADIUS * 2;
function distance(a: WalkPoint, b: WalkPoint) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

/** A continuous segment check prevents a short movement from jumping across another actor. */
function segmentDistance(from: WalkPoint, to: WalkPoint, point: WalkPoint) {
  const dx = to[0] - from[0],
    dz = to[1] - from[1];
  const lengthSquared = dx * dx + dz * dz;
  const t =
    lengthSquared === 0
      ? 0
      : Math.max(
          0,
          Math.min(1, ((point[0] - from[0]) * dx + (point[1] - from[1]) * dz) / lengthSquared),
        );
  return distance([from[0] + t * dx, from[1] + t * dz], point);
}

/** Allow an already overlapping actor to separate, but never move it closer. */
export function clearsShopperSegment(
  from: WalkPoint,
  to: WalkPoint,
  occupied: readonly WalkPoint[],
) {
  return occupied.every((point) => {
    const initial = distance(from, point);
    return segmentDistance(from, to, point) + 1e-6 >= Math.min(initial, MALL_SHOPPER_SPACING);
  });
}

/** Attempt a bounded sidestep without consuming a browse or payment waypoint.
 * The next original waypoint remains the destination. */
function sidestep(
  walker: MallWalker,
  elapsed: number,
  occupied: readonly WalkPoint[],
): MallWalker | null {
  const target = walker.points[walker.next];
  if (!target || elapsed <= 0) return null;
  const dx = target[0] - walker.pos[0],
    dz = target[1] - walker.pos[1];
  const length = Math.hypot(dx, dz);
  if (length < 1e-6) return null;
  const step = Math.min(walker.speed * elapsed, MALL_SHOPPER_SPACING / 2);
  for (const angle of [Math.PI / 3, -Math.PI / 3, Math.PI / 2, -Math.PI / 2]) {
    const x = dx / length,
      z = dz / length;
    const to: WalkPoint = [
      walker.pos[0] + step * (x * Math.cos(angle) - z * Math.sin(angle)),
      walker.pos[1] + step * (x * Math.sin(angle) + z * Math.cos(angle)),
    ];
    if (
      isSegmentWalkable(walker.pos, to) &&
      isSegmentWalkable(to, target) &&
      clearsShopperSegment(walker.pos, to, occupied)
    ) {
      return { ...walker, pos: to, moving: true };
    }
  }
  return null;
}

function advanceShopper(shopper: MallShopper, occupied: readonly WalkPoint[], elapsed: number) {
  const walker = shopper.walker;
  if (elapsed <= 0) return { ...walker, moving: false };
  const proposed = stepWalker(walker, elapsed);
  if (
    walker.dwellLeft > 0 ||
    walker.done ||
    (walker.next === proposed.next && distance(walker.pos, proposed.pos) === 0)
  )
    return proposed;
  const followsClearSegments = (candidate: MallWalker) => {
    let from = walker.pos;
    for (let index = walker.next; index < candidate.next; index++) {
      const to = walker.points[index]!;
      if (!clearsShopperSegment(from, to, occupied) || !isSegmentWalkable(from, to)) return false;
      from = to;
    }
    return (
      clearsShopperSegment(from, candidate.pos, occupied) && isSegmentWalkable(from, candidate.pos)
    );
  };
  if (followsClearSegments(proposed)) return proposed;
  // Try shorter advances before stepping sideways. Do not change the authored route or its dwell indices.
  for (const fraction of [0.5, 0.25]) {
    const shorter = stepWalker(walker, elapsed * fraction);
    if (followsClearSegments(shorter)) return shorter;
  }
  return sidestep(walker, elapsed, occupied) ?? { ...walker, moving: false };
}

/** Replan only the current activity leg. Preserve all remaining dwell destinations and
 * the original end point; dynamic occupancy is a snapshot, not a permanent obstacle. */
export function recoverShopperRoute(
  walker: MallWalker,
  occupied: readonly WalkPoint[],
): MallWalker {
  if (walker.done || walker.dwellLeft > 0) return walker;
  const stop =
    [...walker.dwellAt.keys()].filter((index) => index >= walker.next).sort((a, b) => a - b)[0] ??
    walker.points.length - 1;
  const destination = walker.points[stop];
  if (!destination) return walker;
  const clear = (point: WalkPoint) =>
    canWalkInMall(point) &&
    occupied.every(
      (other) =>
        distance(point, other) + 1e-6 >=
        Math.min(MALL_SHOPPER_SPACING, distance(walker.pos, other)),
    );
  const route = findGridWalkPath(walker.pos, destination, clear, 1200);
  if (!route?.length) return walker;
  const offset = route.length - stop - 1;
  const dwellAt = new Map<number, number>();
  for (const [index, seconds] of walker.dwellAt) {
    if (index >= stop) dwellAt.set(index + offset, seconds);
  }
  return {
    ...walker,
    points: [...route, ...walker.points.slice(stop + 1)],
    next: 0,
    dwellAt,
    moving: false,
  };
}

const ROUTE_RETRY_SECONDS = 3;

/** Reserve upcoming or active stops, releasing them after the dwell ends. */
export function reservedShopperStops(
  shoppers: readonly MallShopper[],
  dwellSeconds: number,
): WalkPoint[] {
  const stops: WalkPoint[] = [];
  for (const { walker, awaitingCheckout, queueSlot } of shoppers) {
    if (awaitingCheckout && walker.done && !queueSlot && dwellSeconds === MALL_BROWSE_SECONDS) {
      stops.push(walker.pos);
      continue;
    }
    if (walker.done) continue;
    for (const [index, seconds] of walker.dwellAt) {
      if (
        seconds !== dwellSeconds ||
        (index < walker.next && !(index === walker.next - 1 && walker.dwellLeft > 0))
      )
        continue;
      const point = walker.points[index];
      if (point) stops.push(point);
    }
  }
  return stops;
}

function availableStop(
  spots: readonly WalkPoint[],
  reserved: readonly WalkPoint[],
  seed: number,
): number | null {
  for (let offset = 0; offset < spots.length; offset++) {
    const index = mod(seed + offset, spots.length);
    const point = spots[index];
    if (point && reserved.every((stop) => distance(stop, point) >= MALL_SHOPPER_SPACING))
      return index;
  }
  return null;
}

/** Use the closest existing cashier for both the shopper's and cashier's payment animation. */
export function payingCashierId(walker: MallWalker): string | null {
  if (!isPaying(walker)) return null;
  let nearest: string | null = null;
  let best = Infinity;
  for (const member of MALL_STAFF) {
    if (member.role !== "till") continue;
    const gap = distance(walker.pos, member.position);
    if (gap < best) {
      best = gap;
      nearest = member.id;
    }
  }
  return nearest;
}

/** Admit with only the browse leg reserved. Checkout is assigned later. */
function createBrowsingShopper(seed: number, browseIndex: number): MallShopper | null {
  const browse = MALL_BROWSE_SPOTS[browseIndex];
  if (!browse) return null;
  const points = findMallPath(MALL_ENTRANCE, browse);
  if (!points?.length) return null;
  const look = shopperLook(seed);
  return {
    id: `shopper-${seed}`,
    gender: look.gender,
    appearance: look.appearance,
    walker: createWalker(MALL_ENTRANCE, points, {
      dwellAt: new Map([[points.length - 1, MALL_BROWSE_SECONDS]]),
    }),
    awaitingCheckout: true,
  };
}

/** Reuse the checkout layout: a second row behind the tills, filtered against fixtures
 * and staff. Preserve a clear entrance corridor rather than adding a new floor plan. */
export const MALL_WAITING_SPOTS: readonly WalkPoint[] = MALL_TILL_QUEUE.map(([x, z]): WalkPoint => [
  x,
  z + MALL_SHOPPER_SPACING * 1.5,
]).filter(
  (point) =>
    canWalkInMall(point) &&
    distance(point, MALL_ENTRANCE) >= MALL_SHOPPER_SPACING * 2 &&
    MALL_STAFF.every((member) => distance(point, member.position) >= MALL_SHOPPER_SPACING),
);

/** Conservative ambient occupancy budget based on authored activity positions.
 * Real visitors consume the same admission budget, without evicting existing shoppers. */
export const MALL_CROWD_TARGET =
  MALL_BROWSE_SPOTS.length + MALL_TILL_QUEUE.length + MALL_WAITING_SPOTS.length;

export function mallAdmissionLimit(target: number, visitorCount: number): number {
  if (!Number.isFinite(target) || !Number.isFinite(visitorCount)) return 0;
  return Math.max(
    0,
    Math.min(MALL_CROWD_TARGET, Math.floor(target)) - Math.max(0, Math.floor(visitorCount)),
  );
}

/** Oldest ready shopper gets first choice of a reachable, unoccupied checkout.
 * If every checkout is busy, walk to a reserved waiting spot when possible. */
export function assignWaitingCheckouts(
  shoppers: readonly MallShopper[],
  visitors: readonly WalkPoint[] = [],
): MallShopper[] {
  const reserved = reservedShopperStops(shoppers, MALL_PAY_SECONDS);
  const queueReserved = shoppers.flatMap((shopper) =>
    shopper.awaitingCheckout && shopper.queueSlot ? [shopper.queueSlot] : [],
  );
  const result = [...shoppers];
  const ready = shoppers
    .map((shopper, index) => ({ shopper, index }))
    .filter(({ shopper }) => shopper.awaitingCheckout && shopper.walker.done)
    .sort(
      (a, b) => (b.shopper.checkoutWait ?? 0) - (a.shopper.checkoutWait ?? 0) || a.index - b.index,
    );
  for (const { shopper, index } of ready) {
    const occupied = [
      ...visitors,
      ...shoppers.filter((_, other) => other !== index).map((other) => other.walker.pos),
    ];
    let assigned = false;
    for (const checkout of MALL_TILL_QUEUE) {
      if (
        [...reserved, ...occupied].some((point) => distance(point, checkout) < MALL_SHOPPER_SPACING)
      )
        continue;
      const approach = findMallPath(shopper.walker.pos, checkout);
      const exit = findMallPath(checkout, MALL_ENTRANCE);
      if (!approach?.length || !exit?.length) continue;
      reserved.push(checkout);
      result[index] = {
        ...shopper,
        awaitingCheckout: false,
        queueSlot: undefined,
        checkoutWait: 0,
        routeStall: 0,
        routeRecoveryFailures: 0,
        walker: createWalker(shopper.walker.pos, [...approach, ...exit], {
          speed: shopper.walker.speed,
          dwellAt: new Map([[approach.length - 1, MALL_PAY_SECONDS]]),
        }),
      };
      assigned = true;
      break;
    }
    if (assigned || shopper.queueSlot) continue;
    for (const slot of MALL_WAITING_SPOTS) {
      if (
        [...queueReserved, ...occupied].some(
          (point) => distance(point, slot) < MALL_SHOPPER_SPACING,
        )
      )
        continue;
      const path = findMallPath(shopper.walker.pos, slot);
      if (!path?.length) continue;
      queueReserved.push(slot);
      result[index] = {
        ...shopper,
        queueSlot: slot,
        routeStall: 0,
        routeRecoveryFailures: 0,
        walker: createWalker(shopper.walker.pos, path, { speed: shopper.walker.speed }),
      };
      break;
    }
  }
  return result;
}

/** Advance the crowd and admit newcomers only when the entrance has space. */
export function advanceCrowd(
  shoppers: readonly MallShopper[],
  dt: number,
  nextSeed: number,
  target = MALL_CROWD_TARGET,
  visitors: readonly WalkPoint[] = [],
): { shoppers: MallShopper[]; nextSeed: number } {
  // A suspended browser or malformed frame delta must not move actors backwards or teleport them.
  const elapsed = Number.isFinite(dt) ? Math.min(0.5, Math.max(0, dt)) : 0;
  // Reserve each accepted position immediately; later actors see earlier movement.
  const positions = shoppers.map((shopper) => shopper.walker.pos);
  const moved = shoppers.map((shopper, index) => {
    const occupied = [
      ...visitors,
      ...positions.filter(
        (_, other) =>
          other !== index &&
          (!shoppers[other]?.walker.done || shoppers[other]?.awaitingCheckout === true),
      ),
    ];
    let walker = advanceShopper(shopper, occupied, elapsed);
    const nextPoint = shopper.walker.points[shopper.walker.next];
    const progressed =
      walker.next !== shopper.walker.next ||
      (nextPoint !== undefined &&
        distance(shopper.walker.pos, nextPoint) - distance(walker.pos, nextPoint) > 0.001);
    const stalled =
      !walker.done && walker.dwellLeft === 0 && shopper.walker.dwellLeft === 0 && !progressed;
    let routeStall = stalled ? (shopper.routeStall ?? 0) + elapsed : 0;
    let routeRecoveryFailures = stalled ? (shopper.routeRecoveryFailures ?? 0) : 0;
    const retryAfter = ROUTE_RETRY_SECONDS * Math.min(4, 2 ** routeRecoveryFailures);
    if (routeStall >= retryAfter) {
      const recovered = recoverShopperRoute(walker, occupied);
      routeRecoveryFailures = recovered === walker ? Math.min(2, routeRecoveryFailures + 1) : 0;
      walker = recovered;
      routeStall = 0;
    }
    positions[index] = walker.pos;
    const dx = walker.pos[0] - shopper.walker.pos[0];
    const dz = walker.pos[1] - shopper.walker.pos[1];
    const heading = Math.hypot(dx, dz) > 1e-6 ? Math.atan2(dx, dz) : (shopper.heading ?? 0);
    const checkoutWait =
      shopper.awaitingCheckout && (walker.done || shopper.queueSlot)
        ? (shopper.checkoutWait ?? 0) + elapsed
        : (shopper.checkoutWait ?? 0);
    return { ...shopper, walker, heading, checkoutWait, routeStall, routeRecoveryFailures };
  });
  const remaining = assignWaitingCheckouts(
    moved.filter((shopper) => !shopper.walker.done || shopper.awaitingCheckout),
    visitors,
  );
  let seed = nextSeed;
  if (
    remaining.length < mallAdmissionLimit(target, visitors.length) &&
    remaining.every(
      (shopper) => distance(shopper.walker.pos, MALL_ENTRANCE) >= MALL_SHOPPER_SPACING,
    ) &&
    visitors.every((point) => distance(point, MALL_ENTRANCE) >= MALL_SHOPPER_SPACING)
  ) {
    const browse = availableStop(
      MALL_BROWSE_SPOTS,
      [
        ...reservedShopperStops(remaining, MALL_BROWSE_SECONDS),
        ...remaining.map((shopper) => shopper.walker.pos),
        ...visitors,
      ],
      seed,
    );
    if (browse !== null) {
      const fresh = createBrowsingShopper(seed, browse);
      seed += 1;
      if (fresh) remaining.push(fresh);
    }
  }
  return { shoppers: remaining, nextSeed: seed };
}

function mod(value: number, divisor: number) {
  return ((value % divisor) + divisor) % divisor;
}

/** True while a shopper is standing at a till paying, so the cashier and the shopper can react. */
export function isPaying(walker: MallWalker): boolean {
  return walker.dwellLeft > 0 && walker.dwellAt.get(walker.next - 1) === MALL_PAY_SECONDS;
}
