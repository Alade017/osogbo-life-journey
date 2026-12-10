import type { NeighborhoodArea } from "./neighborhood-model";
import type { NpcPoint } from "./neighborhood-npc-layout";
import { populationLocationOwner } from "./npc-population-location";
import type { PopulationRuntime } from "./npc-population-runtime";

const neighborhoodDistrictId = (sceneSlug: string) =>
  sceneSlug === "city-centre" ? "olaiya" : sceneSlug;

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
  if (agent.reaction === "safety" || agent.reaction === "closure" || agent.bukaVisit) return false;
  const districtId = neighborhoodDistrictId(sceneSlug);
  if (agent.identity.homeDistrictId !== districtId) return false;
  if (agent.neighborhoodPosition && agent.neighborhoodPosition.sceneSlug !== sceneSlug) return false;
  const decision = agent.effectiveDecision ?? agent.decision;
  // Without a confirmed destination, only an explicit street activity can authorize wandering.
  return decision?.place === "street";
}

/** True only when a registered resident has a local home intention in its authored district. */
export function populationNeighborhoodHomeIntent(
  runtime: PopulationRuntime | null,
  npcId: string,
  sceneSlug: string,
): boolean {
  const agent = runtime?.agents.find((item) => item.identity.id === npcId);
  if (!runtime || !agent || agent.bukaVisit || agent.reaction === "safety" || agent.reaction === "closure")
    return false;
  const districtId = neighborhoodDistrictId(sceneSlug);
  if (agent.identity.homeDistrictId !== districtId || agent.location?.journey) return false;
  if (agent.neighborhoodPosition && agent.neighborhoodPosition.sceneSlug !== sceneSlug) return false;
  if (agent.location) {
    const owner = populationLocationOwner(agent.location, runtime.time);
    if (owner?.kind !== "district" || owner.districtId !== districtId) return false;
  }
  const decision = agent.effectiveDecision ?? agent.decision;
  return decision?.place === "home";
}

/** A registered actor with confirmed ownership may only appear in its owning district.
 * Before a travel endpoint is confirmed, the authored home district is its sole owner.
 */
export function populationNeighborhoodOwnsActor(
  runtime: PopulationRuntime | null,
  npcId: string,
  sceneSlug: string,
): boolean {
  const agent = runtime?.agents.find((item) => item.identity.id === npcId);
  if (!runtime || !agent) return true;
  if (agent.bukaVisit) return false;
  const districtId = neighborhoodDistrictId(sceneSlug);
  if (!agent.location) {
    if (agent.neighborhoodPosition) return agent.neighborhoodPosition.sceneSlug === sceneSlug;
    return agent.identity.homeDistrictId === districtId;
  }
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
): { start: NpcPoint; target: NpcPoint } | null {
  const market = area.objects.find((object) => object.kind === "market");
  const home = area.objects.find((object) => object.kind === "home");
  if (!market || !home || !area.paths?.length) return null;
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
  for (const start of approaches(market))
    for (const target of approaches(home)) {
      if (distance(start, target) > 0 && canRoute(start, target)) return { start, target };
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


/** Store only a position reported by the mounted actor itself. Coordinates are
 * authored neighborhood-scene units, not road-grid cells or world-space metres.
 */
export function confirmPopulationNeighborhoodPosition(
  state: PopulationRuntime,
  npcId: string,
  sceneSlug: string,
  position: NpcPoint,
  bounds: Readonly<{ left: number; top: number; width: number; height: number }>,
): PopulationRuntime {
  const agent = state.agents.find((item) => item.identity.id === npcId);
  const districtId = neighborhoodDistrictId(sceneSlug);
  const inside =
    [bounds.left, bounds.top, bounds.width, bounds.height].every(Number.isFinite) &&
    bounds.width > 0 &&
    bounds.height > 0 &&
    Number.isFinite(position.x) &&
    Number.isFinite(position.y) &&
    position.x >= bounds.left &&
    position.x <= bounds.left + bounds.width &&
    position.y >= bounds.top &&
    position.y <= bounds.top + bounds.height;
  if (!agent || agent.identity.homeDistrictId !== districtId || !inside) return state;
  const previous = agent.neighborhoodPosition;
  if (
    previous?.sceneSlug === sceneSlug &&
    previous.x === position.x &&
    previous.y === position.y
  ) return state;
  return {
    ...state,
    agents: state.agents.map((item) =>
      item === agent
        ? { ...item, neighborhoodPosition: { sceneSlug, x: position.x, y: position.y } }
        : item,
    ),
  };
}
