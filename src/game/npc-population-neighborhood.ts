import type { NeighborhoodArea } from "./neighborhood-model";
import type { NpcPoint } from "./neighborhood-npc-layout";
import { populationLocationOwner } from "./npc-population-location";
import type { PopulationRuntime } from "./npc-population-runtime";

/** During the planning-only rollout, registered residents keep their existing outdoor
 * representation. Only confirmed local street intentions authorize wandering.
 * Other activities remain idle visual stand-ins until venue and home execution exist.
 * Anonymous crowd actors keep their original behavior.
 */
export function populationNeighborhoodPresence(
  runtime: PopulationRuntime | null,
  npcId: string,
  sceneSlug: string,
): boolean {
  if (!runtime) return true;
  const agent = runtime.agents.find((item) => item.identity.id === npcId);
  if (!agent) return true;
  if (agent.reaction === "safety" || agent.reaction === "closure") return false;
  if (!agent.location) return true;
  const districtId = sceneSlug === "city-centre" ? "olaiya" : sceneSlug;
  if (agent.identity.homeDistrictId !== districtId) return false;
  const decision = agent.effectiveDecision ?? agent.decision;
  return decision?.place === "street";
}

/** A registered actor with confirmed ownership may only appear in its owning district.
 * Unlocated actors retain the existing planning-mode stand-in until access is established.
 */
export function populationNeighborhoodOwnsActor(
  runtime: PopulationRuntime | null,
  npcId: string,
  sceneSlug: string,
): boolean {
  const agent = runtime?.agents.find((item) => item.identity.id === npcId);
  if (!runtime || !agent?.location) return true;
  const districtId = sceneSlug === "city-centre" ? "olaiya" : sceneSlug;
  const owner = populationLocationOwner(agent.location, runtime.time);
  return owner?.kind === "district" && owner.districtId === districtId;
}

/** Resolve the local approach endpoints from authored paths. The road-grid coordinates
 * and neighborhood coordinates are deliberately not equated: hand-built areas
 * have their own geometry. Every candidate pair must pass the renderer's pathfinder.
 */
export function populationNeighborhoodReturnRoute(
  area: NeighborhoodArea,
  canRoute: (from: NpcPoint, to: NpcPoint) => boolean,
  residentialApproach?: NpcPoint,
): { start: NpcPoint; target: NpcPoint } | null {
  const market = area.objects.find((object) => object.kind === "market");
  const home = area.objects.find((object) => object.kind === "home");
  if (!market || (!home && !residentialApproach) || !area.paths?.length) return null;
  const distance = (a: NpcPoint, b: NpcPoint) => Math.hypot(a.x - b.x, a.y - b.y);
  const approaches = (object: NpcPoint) =>
    [...area.paths!]
      .sort(
        (a, b) =>
          Math.min(distance(a.from, object), distance(a.to, object)) -
          Math.min(distance(b.from, object), distance(b.to, object)),
      )
      .flatMap((path) =>
        distance(path.from, object) <= distance(path.to, object)
          ? [path.from, path.to]
          : [path.to, path.from],
      );
  // Use the nearest reachable pair, never fall back to arbitrary points or a different scene.
  const targets = residentialApproach
    ? [residentialApproach]
    : home
      ? approaches(home)
      : [];
  for (const start of approaches(market))
    for (const target of targets) {
      if (
        [target.x, target.y].every(Number.isFinite) &&
        distance(start, target) > 0 &&
        canRoute(start, target)
      ) return { start, target };
    }
  return null;
}

export function confirmPopulationNeighborhoodReturn(
  state: PopulationRuntime,
  npcId: string,
  sceneSlug: string,
  position: NpcPoint,
  target: NpcPoint,
  tolerance: number,
): PopulationRuntime {
  const agent = state.agents.find((item) => item.identity.id === npcId);
  if (
    agent?.residentialHome?.sceneSlug === sceneSlug &&
    Math.hypot(target.x - agent.residentialHome.approach.x, target.y - agent.residentialHome.approach.y) > tolerance
  ) return state;
  if (
    !agent?.neighborhoodReturn ||
    agent.neighborhoodReturn.status !== "walking" ||
    agent.neighborhoodReturn.sceneSlug !== sceneSlug ||
    !agent.location ||
    agent.location.journey ||
    agent.location.endpoint.destination.kind !== "district" ||
    agent.location.endpoint.destination.districtId !== agent.identity.homeDistrictId ||
    ![position.x, position.y, target.x, target.y].every(Number.isFinite) ||
    !Number.isFinite(tolerance) ||
    tolerance <= 0 ||
    Math.hypot(position.x - target.x, position.y - target.y) > tolerance
  )
    return state;
  return {
    ...state,
    agents: state.agents.map((item) =>
      item === agent
        ? { ...item, neighborhoodReturn: { sceneSlug, status: "arrived" as const, position } }
        : item,
    ),
  };
}

/** Confirm the second, local leg from the shared gate to the assigned NPC doorway. */
export function confirmPopulationResidentialDoorArrival(
  state: PopulationRuntime,
  npcId: string,
  sceneSlug: string,
  position: NpcPoint,
  tolerance: number,
): PopulationRuntime {
  const agent = state.agents.find((item) => item.identity.id === npcId);
  const home = agent?.residentialHome;
  if (
    !agent ||
    agent.identity.source !== "generated" ||
    !home ||
    home.sceneSlug !== sceneSlug ||
    agent.neighborhoodReturn?.sceneSlug !== sceneSlug ||
    agent.neighborhoodReturn.status !== "arrived" ||
    !agent.neighborhoodReturn.position ||
    Math.hypot(
      agent.neighborhoodReturn.position.x - home.approach.x,
      agent.neighborhoodReturn.position.y - home.approach.y,
    ) > tolerance ||
    !agent.location ||
    agent.location.journey ||
    agent.location.endpoint.destination.kind !== "district" ||
    agent.location.endpoint.destination.districtId !== home.districtId ||
    ![position.x, position.y, home.entrance.x, home.entrance.y].every(Number.isFinite) ||
    !Number.isFinite(tolerance) ||
    tolerance <= 0 ||
    Math.hypot(position.x - home.entrance.x, position.y - home.entrance.y) > tolerance
  ) return state;
  return {
    ...state,
    agents: state.agents.map((item) =>
      item === agent
        ? {
            ...item,
            neighborhoodReturn: {
              sceneSlug,
              status: "arrived" as const,
              position,
            },
          }
        : item,
    ),
  };
}
