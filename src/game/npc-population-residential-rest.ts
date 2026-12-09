import type { PopulationAgent } from "./npc-population-runtime";
import type { PopulationDestination } from "./npc-population-movement";
import type { WalkPoint } from "./grid-walk-path";
import { samePopulationScene } from "./npc-population-scene";
import { populationSeed } from "./npc-population";

/** A mounted residential adapter supplies real fixture geometry and explicit access.
 * Neither decorative town homes nor a matching district imply tenancy.
 */
export type ResidentialRestStation = Readonly<{
  id: string;
  residenceId: string;
  scene: PopulationDestination;
  kind: "bed" | "seat";
  access: "private" | "shared";
  authorizedNpcIds: readonly string[];
  approach: WalkPoint;
  anchor: readonly [number, number, number];
  facing: number;
}>;
export type ResidentialRestAssignment = Readonly<{
  npcId: string;
  station: ResidentialRestStation;
  activity: "sleep" | "rest";
  route: readonly WalkPoint[];
  decisionMinute: number;
}>;

/** Only mounted, explicitly authorized stations may be selected. Bed/seat anchor
 * coordinates belong to the scene adapter, not to the town map or district planner.
 */
export function planResidentialRest(args: {
  agent: PopulationAgent;
  scene: PopulationDestination;
  stations: readonly ResidentialRestStation[];
  position: WalkPoint;
  reservedStationIds: ReadonlySet<string>;
  canWalk: (point: WalkPoint) => boolean;
  route: (from: WalkPoint, to: WalkPoint) => readonly WalkPoint[] | null;
}): ResidentialRestAssignment | null {
  const { agent, scene } = args;
  const decision = agent.effectiveDecision;
  if (agent.identity.source !== "generated" || !agent.location || agent.location.journey ||
      !agent.destination || !samePopulationScene(agent.destination, scene) ||
      !samePopulationScene(agent.location.endpoint.destination, scene) ||
      !decision || (decision.activity !== "sleep" && decision.activity !== "rest") ||
      agent.reaction === "safety" || agent.reaction === "closure" ||
      !args.position.every(Number.isFinite) || !args.canWalk(args.position)) return null;
  const activity = decision.activity;
  const eligible = args.stations.filter(station =>
    station.id.trim() && station.residenceId.trim() &&
    args.stations.filter(other => other.id === station.id).length === 1 &&
    samePopulationScene(station.scene, scene) &&
    station.authorizedNpcIds.includes(agent.identity.id) &&
    (activity === "sleep" ? station.kind === "bed" && station.access === "private" : station.kind === "seat") &&
    !args.reservedStationIds.has(station.id) &&
    station.anchor.every(Number.isFinite) && Number.isFinite(station.facing) &&
    station.approach.every(Number.isFinite) && args.canWalk(station.approach));
  // Stable tie-breaking; route length is the primary preference.
  const choices = eligible.flatMap(station => {
    const route = args.route(args.position, station.approach);
    const end = route?.at(-1);
    if (!route?.length || !end || !route.every(p => p.every(Number.isFinite) && args.canWalk(p)) ||
        Math.hypot(end[0]-station.approach[0],end[1]-station.approach[1]) > 0.15) return [];
    const distance = route.reduce((length, p, i) => {
      const prev = i ? route[i-1]! : args.position;
      return length + Math.hypot(p[0]-prev[0],p[1]-prev[1]);
    },0);
    return [{ station, route, distance }];
  }).sort((a,b) => a.distance-b.distance ||
    populationSeed(agent.identity.id+a.station.id)-populationSeed(agent.identity.id+b.station.id) ||
    a.station.id.localeCompare(b.station.id));
  const selected = choices[0];
  return selected ? { npcId: agent.identity.id, station: selected.station, route: selected.route,
    activity, decisionMinute: decision.startedAt } : null;
}
