import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";
import { createShowroomLayout, type ShowroomLayout } from "./showroom-navigation";

type Fixture = { x: number; z: number; width: number; depth: number };
export const PRIMERIDE_UPPER_Y = 4.1;
export const PRIMERIDE_FORECOURT_DEPTH = 11;

export function createPrimeRideLayout(count: number) {
  const layout = createShowroomLayout(count);
  const width = layout.width + 16;
  return {
    ...layout,
    width,
    reception: { ...layout.reception, x: 3 - width / 2, z: layout.depth / 2 - 4 },
    exteriorSpawn: [0, layout.depth / 2 + 9] as WalkPoint,
  };
}

export function primeRideSpaces(layout: ShowroomLayout) {
  const front = layout.depth / 2;
  const side = layout.width / 2;
  const galleryEdge = -front + 15;
  const stairX = -side + 2;
  const stairBase = galleryEdge + 9.5;
  const corridorWall = galleryEdge - 4.6;
  const salesPods = [front - 7, front - 14].map((z) => ({
    x: side - 3.55,
    z,
    width: 5.65,
    depth: 4.65,
  }));
  const service = { x: side - 4.25, z: -front + 4.25, width: 8.1, depth: 7.6 };
  const sales = salesPods[0]!;
  return {
    front,
    side,
    galleryEdge,
    corridorWall,
    frontPlanters: [-1, 1].map((sign) => ({
      x: sign * (side / 2 + 1),
      z: front + 1.35,
      width: side - 5,
      depth: 1.5,
    })),
    parking: [-1, 1].flatMap((sign) =>
      [7, 11, 15].map((x) => ({
        x: x * sign,
        z: front + 6.7,
        width: 2.6,
        depth: 4.7,
        occupied: x !== 11,
      })),
    ),
    staircase: {
      x: stairX,
      z: (stairBase + galleryEdge) / 2,
      width: 2.1,
      depth: stairBase - galleryEdge,
    },
    groundStairs: [stairX, stairBase + 0.5] as WalkPoint,
    stairFoot: [stairX, stairBase] as WalkPoint,
    stairHead: [stairX, galleryEdge] as WalkPoint,
    upperStairs: [stairX, galleryEdge - 0.5] as WalkPoint,
    salesPods,
    service,
    groundStops: [
      {
        id: "sales",
        label: "Sales desks",
        detail: "Glass-fronted desks for vehicle consultations.",
        point: [sales.x - sales.width / 2 - 1.125, sales.z] as WalkPoint,
      },
      {
        id: "service",
        label: "Service bays",
        detail: "Two service bays for inspection and handover.",
        point: [service.x - service.width / 2 - 0.7, Math.round(service.z * 2) / 2] as WalkPoint,
      },
    ],
    upperStops: [
      {
        id: "finance",
        label: "Finance suites",
        detail: "Consultation desks and a meeting suite.",
        x: -side * 0.65,
        furnishingsZ: galleryEdge - 11.45,
        furniture: { width: 11.8, depth: 4.3 },
      },
      {
        id: "lounge",
        label: "VIP lounge",
        detail: "A private lounge beside the showroom balcony.",
        x: 0,
        furnishingsZ: galleryEdge - 11.05,
        furniture: { width: 7.8, depth: 5.1 },
      },
      {
        id: "parts",
        label: "Parts mezzanine",
        detail: "Parts counter and workshop stock displays.",
        x: side * 0.65,
        furnishingsZ: galleryEdge - 11.4,
        furniture: { width: 10.1, depth: 6.6 },
      },
    ].map((room) => ({
      ...room,
      point: [Math.round(room.x * 2) / 2, galleryEdge - 6.5] as WalkPoint,
    })),
  };
}

function keepsClear([x, z]: WalkPoint, fixture: Fixture, clearance = 0.34) {
  return (
    Math.abs(x - fixture.x) > fixture.width / 2 + clearance ||
    Math.abs(z - fixture.z) > fixture.depth / 2 + clearance
  );
}

export function primeRideGroundObstacles(layout: ShowroomLayout) {
  const spaces = primeRideSpaces(layout);
  return [...spaces.salesPods, spaces.service, spaces.staircase];
}

export function primeRideForecourt(layout: ShowroomLayout) {
  const { front, side, frontPlanters, parking } = primeRideSpaces(layout);
  const obstacles = [...frontPlanters, ...parking.filter(({ occupied }) => occupied)];
  const canWalk = (point: WalkPoint) => {
    const [x, z] = point;
    return (
      Math.abs(x) <= side &&
      z >= front + 0.5 &&
      z <= front + PRIMERIDE_FORECOURT_DEPTH - 0.5 &&
      obstacles.every((fixture) => keepsClear(point, fixture))
    );
  };
  return {
    canWalk,
    route: (from: WalkPoint, to: WalkPoint) => findGridWalkPath(from, to, canWalk),
  };
}

export function primeRideUpperFloor(layout: ShowroomLayout) {
  const { side, galleryEdge, corridorWall, upperStops } = primeRideSpaces(layout);
  const split = side / 3;
  const canWalk = ([x, z]: WalkPoint) => {
    if (
      !Number.isFinite(x) ||
      !Number.isFinite(z) ||
      Math.abs(x) > side - 0.45 ||
      z < galleryEdge - 14.5 ||
      z > galleryEdge - 0.5
    )
      return false;
    if (z > corridorWall + 0.45) return true;
    if (Math.abs(z - corridorWall) <= 0.45)
      return upperStops.some((room) => Math.abs(x - room.x) <= 0.83);
    return (
      Math.abs(Math.abs(x) - split) > 0.45 &&
      upperStops.every((room) =>
        keepsClear([x, z], { ...room.furniture, x: room.x, z: room.furnishingsZ }),
      )
    );
  };
  return {
    canWalk,
    route: (from: WalkPoint, to: WalkPoint) => findGridWalkPath(from, to, canWalk),
  };
}
