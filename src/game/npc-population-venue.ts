import type { VenueFixture } from "@/lib/location-venue-designs";
import type { VenueSceneKind } from "@/lib/venue-scene-resolver";
import type { WalkPoint } from "./grid-walk-path";
import type { NpcDecision } from "./npc-population-needs";
import type { PopulationIdentity } from "./npc-population";
import type { PoseMotion } from "@/components/3d/humanoid-pose";

export type VenueNpcTask = Readonly<{
  label: string;
  motion: PoseMotion;
  fixtureKinds: readonly VenueFixture["kind"][];
}>;
const task = (
  label: string,
  motion: PoseMotion,
  ...fixtureKinds: VenueFixture["kind"][]
): VenueNpcTask => ({ label, motion, fixtureKinds });
const WORK_TASKS: Partial<Record<VenueSceneKind, VenueNpcTask>> = {
  bank: task("Attend to customers", "Work", "counter"),
  civic: task("Process documents", "Work", "counter", "table"),
  postOffice: task("Sort correspondence", "Work", "counter", "table"),
  workplace: task("Complete office tasks", "Work", "table", "screen"),
  market: task("Arrange goods", "Work", "counter", "shelf"),
  ojaObaMarket: task("Attend to shoppers", "Work", "counter", "table"),
  fishMarket: task("Prepare goods for sale", "Work", "counter", "table"),
  mall: task("Assist shoppers", "Work", "counter", "shelf"),
  retail: task("Restock goods", "Work", "shelf", "counter"),
  food: task("Serve food", "Work", "counter"),
  transport: task("Assist passengers", "Interact", "counter"),
  eastTransitTerminal: task("Assist passengers", "Interact", "counter"),
  artsCentre: task("Prepare craft materials", "Work", "table"),
};
const SHOP_TASKS = new Set<VenueSceneKind>([
  "market",
  "ojaObaMarket",
  "fishMarket",
  "mall",
  "retail",
]);
const HEALTH_TASKS = new Set<VenueSceneKind>(["clinic", "healthcare", "specialistHospital"]);
const RECREATION = new Set<VenueSceneKind>([
  "sportsGround",
  "stadium",
  "pulsePlayPark",
  "cinema",
  "nightclub",
]);

/** Scene kinds that currently mount PopulationVenueActors with matching navigation and observers. */
const MOUNTED_POPULATION_VENUE_SCENES = new Set<VenueSceneKind>([
  "market",
  "workplace",
  "ojaObaMarket",
  "food",
  "retail",
]);

/** Prevent a task definition from being mistaken for a mounted execution adapter. */
export function populationVenueExecutionSupported(scene: VenueSceneKind): boolean {
  return MOUNTED_POPULATION_VENUE_SCENES.has(scene);
}

/** Fixture kinds supported by the mounted NPC work-task adapter for a scene. */
export function venueWorkFixtureKinds(scene: VenueSceneKind): readonly VenueFixture["kind"][] {
  return WORK_TASKS[scene]?.fixtureKinds ?? [];
}

/** Visual activity only. Never invoke a player's service, reward or transaction RPC. */
export function venueNpcTask(
  npc: PopulationIdentity,
  decision: NpcDecision,
  scene: VenueSceneKind,
): VenueNpcTask | null {
  if (npc.source !== "generated") return null;
  switch (decision.activity) {
    case "work":
      return WORK_TASKS[scene] ?? null;
    case "study":
      return scene === "campus" || scene === "library"
        ? task("Study", "Work", "table", "shelf")
        : null;
    case "shop":
      return SHOP_TASKS.has(scene)
        ? task("Browse goods", "Interact", "shelf", "counter", "display", "table")
        : null;
    case "medical-care":
      return HEALTH_TASKS.has(scene) ? task("Register for care", "Interact", "counter") : null;
    case "eat":
      return scene === "food" ? task("Approach dining table", "Idle", "table", "seat") : null;
    case "socialize":
      return RECREATION.has(scene) ? task("Chat", "Talk", "bench", "seat") : null;
    case "recreation":
      return RECREATION.has(scene) ? task("Relax", "Idle", "bench", "seat") : null;
    default:
      return null;
  }
}

export type VenueNpcAssignment = Readonly<{
  npcId: string;
  fixtureId: string;
  task: VenueNpcTask;
  route: readonly WalkPoint[];
  target: WalkPoint;
}>;

/** Caller supplies the actual venue-specific navigation adapter and occupied positions.
 * A fixture is an exclusive task slot until released; no invented chairs or coordinates.
 */
export function assignVenueNpcTask(args: {
  npc: PopulationIdentity;
  task: VenueNpcTask;
  fixtures: readonly VenueFixture[];
  position: WalkPoint;
  reservedFixtureIds: ReadonlySet<string>;
  occupiedTargets: readonly WalkPoint[];
  approach: (from: WalkPoint, fixture: VenueFixture) => readonly WalkPoint[] | null;
}): VenueNpcAssignment | null {
  if (args.npc.source !== "generated") return null;
  let best: VenueNpcAssignment | null = null;
  let bestLength = Infinity;
  for (const fixture of args.fixtures) {
    if (!args.task.fixtureKinds.includes(fixture.kind) || args.reservedFixtureIds.has(fixture.id))
      continue;
    const route = args.approach(args.position, fixture);
    const target = route?.[route.length - 1];
    if (!route?.length || !target || !route.every((point) => point.every(Number.isFinite)))
      continue;
    if (
      args.occupiedTargets.some(
        (point) => Math.hypot(point[0] - target[0], point[1] - target[1]) < 0.8,
      )
    )
      continue;
    const length = route.reduce(
      (total, point, index) =>
        index === 0
          ? Math.hypot(point[0] - args.position[0], point[1] - args.position[1])
          : total + Math.hypot(point[0] - route[index - 1]![0], point[1] - route[index - 1]![1]),
      0,
    );
    if (length >= bestLength) continue;
    bestLength = length;
    best = { npcId: args.npc.id, fixtureId: fixture.id, task: args.task, route, target };
  }
  return best;
}

export function venueNpcTaskMotion(
  assignment: VenueNpcAssignment,
  position: WalkPoint,
  walking: boolean,
): PoseMotion {
  if (walking) return "Walk";
  return Math.hypot(position[0] - assignment.target[0], position[1] - assignment.target[1]) <= 0.15
    ? assignment.task.motion
    : "Idle";
}
