import { FUEL_AND_GO_AREA, type NeighborhoodArea } from "./neighborhood-model";
import type { NpcPoint } from "./neighborhood-npc-layout";
import { populationLocationOwner } from "./npc-population-location";
import type { PopulationRuntime } from "./npc-population-runtime";
import { samePopulationScene } from "./npc-population-scene";
import type { PopulationRoadAccess } from "./npc-population-road-access";
import { NEIGHBORHOOD_INTERACTABLE_ZONES } from "./neighborhood-interactions";
import { BUKA_POPULATION_DESTINATION, BUKA_POPULATION_ZONE } from "./npc-population-buka";

const neighborhoodDistrictId = (sceneSlug: string) =>
  sceneSlug === "city-centre" ? "olaiya" :
    sceneSlug === FUEL_MART_POPULATION_ZONE.neighborhoodSlug
      ? FUEL_MART_POPULATION_ZONE.districtId
      : sceneSlug;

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
  // Fuel & Go is a separate hand-built location area inside Oke-Fia. Do not
  // duplicate every Oke-Fia resident into that scene; only its current visitors own it.
  if (
    sceneSlug === FUEL_MART_POPULATION_ZONE.neighborhoodSlug &&
    (agent.destination?.kind !== "venue" ||
      agent.destination.districtId !== districtId ||
      agent.destination.locationSlug !== sceneSlug)
  ) return false;
  if (!agent.location) {
    if (agent.neighborhoodPosition) {
      return agent.neighborhoodPosition.sceneSlug === sceneSlug ||
        sceneSlug === FUEL_MART_POPULATION_ZONE.neighborhoodSlug;
    }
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
  if (!market || !home) return null;
  const distance = (a: NpcPoint, b: NpcPoint) => Math.hypot(a.x - b.x, a.y - b.y);
  // Town-generated areas intentionally have no authored path list; use their authored
  // market/home access objects and require the rendered neighborhood pathfinder to connect them.
  if (!area.paths?.length) {
    const start = { x: market.x, y: market.y };
    const target = { x: home.x, y: home.y };
    return distance(start, target) > 0 && canRoute(start, target) ? { start, target } : null;
  }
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


export type PopulationNeighborhoodVenueApproach = Readonly<{
  npcId: string;
  sceneSlug: string;
  landmarkId: string;
  decisionMinute: number;
  target: NpcPoint;
  access: PopulationRoadAccess;
  arrived: boolean;
}>;

/** Local same-district venue approaches only. Cross-district movement still needs a
 * confirmed town journey and is deliberately not inferred from neighborhood coordinates.
 */
export function populationNeighborhoodVenueApproaches(
  runtime: PopulationRuntime | null,
  sceneSlug: string,
  roadAccess: readonly PopulationRoadAccess[],
): readonly PopulationNeighborhoodVenueApproach[] {
  if (!runtime) return [];
  const districtId = neighborhoodDistrictId(sceneSlug);
  return runtime.agents.flatMap((agent) => {
    const destination = agent.destination;
    const decision = agent.effectiveDecision;
    if (
      agent.identity.source !== "generated" ||
      agent.identity.homeDistrictId !== districtId ||
      !destination ||
      destination.kind !== "venue" ||
      destination.districtId !== districtId ||
      destination.locationSlug !== sceneSlug ||
      !destination.landmarkId ||
      !decision ||
      !["work", "shop", "eat"].includes(decision.activity) ||
      agent.reaction === "safety" ||
      agent.reaction === "closure" ||
      agent.bukaVisit ||
      agent.location?.journey ||
      agent.neighborhoodReturn?.status === "walking" ||
      (agent.location &&
        (agent.location.endpoint.destination.kind !== "district" ||
          agent.location.endpoint.destination.districtId !== districtId))
    ) return [];

    const matches = roadAccess.filter((row) =>
      row.landmarkId === destination.landmarkId &&
      row.locationSlug === sceneSlug &&
      row.districtId === districtId &&
      row.neighborhoodApproachVerified &&
      row.neighborhoodApproach !== null,
    );
    if (matches.length !== 1) return [];
    const access = matches[0]!;
    const target = access.neighborhoodApproach!.approachPoint;
    const previous = agent.venueApproach;
    const arrived =
      previous?.sceneSlug === sceneSlug &&
      previous.landmarkId === destination.landmarkId &&
      previous.decisionMinute === decision.startedAt &&
      previous.status === "arrived";
    return [{
      npcId: agent.identity.id,
      sceneSlug,
      landmarkId: destination.landmarkId,
      decisionMinute: decision.startedAt,
      target: { x: target.x, y: target.y },
      access,
      arrived,
    }];
  });
}

/** Record an exterior arrival only when the mounted neighborhood actor reaches the
 * exact access point for its current venue intention. This does not enter the venue.
 */
export function confirmPopulationVenueApproach(
  state: PopulationRuntime,
  assignment: PopulationNeighborhoodVenueApproach,
  position: NpcPoint,
  tolerance: number,
): PopulationRuntime {
  const agent = state.agents.find((item) => item.identity.id === assignment.npcId);
  const decision = agent?.effectiveDecision;
  const access = assignment.access;
  const approach = access.neighborhoodApproach;
  if (
    !agent ||
    agent.identity.source !== "generated" ||
    !approach ||
    !access.neighborhoodApproachVerified ||
    !access.roadCells.some((cell) =>
      cell[0] === approach.exteriorRoadCell[0] &&
      cell[1] === approach.exteriorRoadCell[1],
    ) ||
    !approach.pedestrianRoute.length ||
    approach.pedestrianRoute[0]![0] !== approach.exteriorRoadCell[0] ||
    approach.pedestrianRoute[0]![1] !== approach.exteriorRoadCell[1] ||
    approach.pedestrianRoute[approach.pedestrianRoute.length - 1]![0] !== approach.approachCell[0] ||
    approach.pedestrianRoute[approach.pedestrianRoute.length - 1]![1] !== approach.approachCell[1] ||
    !approach.pedestrianRoute.every((cell, index) =>
      Number.isInteger(cell[0]) &&
      Number.isInteger(cell[1]) &&
      (index === 0 ||
        Math.abs(cell[0] - approach.pedestrianRoute[index - 1]![0]) +
          Math.abs(cell[1] - approach.pedestrianRoute[index - 1]![1]) === 1),
    ) ||
    access.locationSlug !== assignment.sceneSlug ||
    access.landmarkId !== assignment.landmarkId ||
    access.districtId !== neighborhoodDistrictId(assignment.sceneSlug) ||
    agent.identity.homeDistrictId !== access.districtId ||
    !agent.destination ||
    agent.destination.kind !== "venue" ||
    agent.destination.locationSlug !== assignment.sceneSlug ||
    agent.destination.landmarkId !== assignment.landmarkId ||
    agent.destination.districtId !== access.districtId ||
    !decision ||
    decision.startedAt !== assignment.decisionMinute ||
    !["work", "shop", "eat"].includes(decision.activity) ||
    agent.reaction === "safety" ||
    agent.reaction === "closure" ||
    agent.bukaVisit ||
    agent.neighborhoodReturn?.status === "walking" ||
    agent.location?.journey ||
    (agent.location &&
      (agent.location.endpoint.destination.kind !== "district" ||
        agent.location.endpoint.destination.districtId !== access.districtId)) ||
    ![position.x, position.y, assignment.target.x, assignment.target.y, tolerance].every(Number.isFinite) ||
    tolerance <= 0 ||
    Math.hypot(position.x - assignment.target.x, position.y - assignment.target.y) > tolerance ||
    Math.abs(assignment.target.x - approach.approachPoint.x) > 0.001 ||
    Math.abs(assignment.target.y - approach.approachPoint.y) > 0.001
  ) return state;

  const confirmedPosition = { x: position.x, y: position.y };
  if (
    !agent.neighborhoodReturn &&
    agent.venueApproach?.sceneSlug === assignment.sceneSlug &&
    agent.venueApproach.landmarkId === assignment.landmarkId &&
    agent.venueApproach.decisionMinute === assignment.decisionMinute &&
    agent.venueApproach.status === "arrived" &&
    agent.neighborhoodPosition?.sceneSlug === assignment.sceneSlug &&
    agent.neighborhoodPosition.x === confirmedPosition.x &&
    agent.neighborhoodPosition.y === confirmedPosition.y
  ) return state;
  return {
    ...state,
    agents: state.agents.map((item) => item === agent
      ? {
          ...item,
          venueApproach: {
            sceneSlug: assignment.sceneSlug,
            landmarkId: assignment.landmarkId,
            decisionMinute: assignment.decisionMinute,
            status: "arrived" as const,
            position: confirmedPosition,
          },
          neighborhoodPosition: {
            sceneSlug: assignment.sceneSlug,
            ...confirmedPosition,
          },
          neighborhoodReturn: undefined,
          location: {
            endpoint: {
              destination: {
                kind: "district" as const,
                districtId: access.districtId,
                locationSlug: null,
                landmarkId: null,
              },
              accessCell: approach.approachCell,
            },
            journey: null,
          },
        }
      : item),
  };
}


export const FUEL_MART_POPULATION_ZONE = Object.freeze({
  landmarkId: "fuel-and-go",
  neighborhoodSlug: FUEL_AND_GO_AREA.slug,
  districtId: "oke-fia",
  venueSlug: "fuel-and-go",
  entrancePathId: "fuel-forecourt-walkway",
});

export type PopulationNeighborhoodFuelMartApproach = Readonly<{
  npcId: string;
  sceneSlug: typeof FUEL_MART_POPULATION_ZONE.neighborhoodSlug;
  landmarkId: typeof FUEL_MART_POPULATION_ZONE.landmarkId;
  decisionMinute: number;
  target: NpcPoint;
  arrived: boolean;
}>;

/** Fuel & Go is a hand-built location area; use the entrance of its authored forecourt walkway. */
export function populationNeighborhoodFuelMartApproaches(
  runtime: PopulationRuntime | null,
  sceneSlug: string,
): readonly PopulationNeighborhoodFuelMartApproach[] {
  if (!runtime || sceneSlug !== FUEL_MART_POPULATION_ZONE.neighborhoodSlug) return [];
  const entrance = FUEL_AND_GO_AREA.paths?.find(
    (path) => path.id === FUEL_MART_POPULATION_ZONE.entrancePathId,
  )?.from;
  if (!entrance || ![entrance.x, entrance.y].every(Number.isFinite)) return [];
  return runtime.agents.flatMap((agent) => {
    const decision = agent.effectiveDecision;
    const destination = agent.destination;
    if (
      agent.identity.source !== "generated" ||
      agent.identity.homeDistrictId !== FUEL_MART_POPULATION_ZONE.districtId ||
      agent.reaction !== "routine" ||
      !decision ||
      !["shop", "eat"].includes(decision.activity) ||
      destination?.kind !== "venue" ||
      destination.districtId !== FUEL_MART_POPULATION_ZONE.districtId ||
      destination.locationSlug !== FUEL_MART_POPULATION_ZONE.venueSlug ||
      destination.landmarkId !== FUEL_MART_POPULATION_ZONE.landmarkId ||
      agent.location ||
      agent.venueExecution ||
      agent.fuelMartVisit ||
      agent.bukaVisit ||
      agent.neighborhoodReturn?.status === "walking"
    ) return [];
    const previous = agent.venueApproach;
    const arrived =
      previous?.sceneSlug === sceneSlug &&
      previous.landmarkId === FUEL_MART_POPULATION_ZONE.landmarkId &&
      previous.decisionMinute === decision.startedAt &&
      previous.status === "arrived";
    return [{
      npcId: agent.identity.id,
      sceneSlug,
      landmarkId: FUEL_MART_POPULATION_ZONE.landmarkId,
      decisionMinute: decision.startedAt,
      target: { x: entrance.x, y: entrance.y },
      arrived,
    }];
  });
}

/** Confirm arrival at Fuel & Go's authored forecourt entrance before venue entry can start. */
export function confirmPopulationFuelMartApproach(
  state: PopulationRuntime,
  assignment: PopulationNeighborhoodFuelMartApproach,
  position: NpcPoint,
  tolerance: number,
): PopulationRuntime {
  const agent = state.agents.find((item) => item.identity.id === assignment.npcId);
  const decision = agent?.effectiveDecision;
  const entrance = FUEL_AND_GO_AREA.paths?.find(
    (path) => path.id === FUEL_MART_POPULATION_ZONE.entrancePathId,
  )?.from;
  const destination = agent?.destination;
  if (
    !agent ||
    !entrance ||
    agent.identity.source !== "generated" ||
    agent.identity.homeDistrictId !== FUEL_MART_POPULATION_ZONE.districtId ||
    agent.reaction !== "routine" ||
    !decision ||
    !["shop", "eat"].includes(decision.activity) ||
    decision.startedAt !== assignment.decisionMinute ||
    destination?.kind !== "venue" ||
    destination.districtId !== FUEL_MART_POPULATION_ZONE.districtId ||
    destination.locationSlug !== FUEL_MART_POPULATION_ZONE.venueSlug ||
    destination.landmarkId !== FUEL_MART_POPULATION_ZONE.landmarkId ||
    agent.location ||
    agent.venueExecution ||
    agent.fuelMartVisit ||
    agent.bukaVisit ||
    agent.neighborhoodReturn?.status === "walking" ||
    assignment.sceneSlug !== FUEL_MART_POPULATION_ZONE.neighborhoodSlug ||
    assignment.landmarkId !== FUEL_MART_POPULATION_ZONE.landmarkId ||
    ![entrance.x, entrance.y, position.x, position.y, assignment.target.x, assignment.target.y, tolerance].every(Number.isFinite) ||
    tolerance <= 0 ||
    Math.hypot(position.x - assignment.target.x, position.y - assignment.target.y) > tolerance ||
    Math.hypot(assignment.target.x - entrance.x, assignment.target.y - entrance.y) > 0.001
  ) return state;

  const confirmedPosition = { x: position.x, y: position.y };
  if (
    !agent.neighborhoodReturn &&
    agent.venueApproach?.sceneSlug === assignment.sceneSlug &&
    agent.venueApproach.landmarkId === assignment.landmarkId &&
    agent.venueApproach.decisionMinute === assignment.decisionMinute &&
    agent.venueApproach.status === "arrived" &&
    agent.neighborhoodPosition?.sceneSlug === assignment.sceneSlug &&
    agent.neighborhoodPosition.x === confirmedPosition.x &&
    agent.neighborhoodPosition.y === confirmedPosition.y
  ) return state;
  return {
    ...state,
    agents: state.agents.map((item) => item === agent
      ? {
          ...item,
          venueApproach: {
            sceneSlug: assignment.sceneSlug,
            landmarkId: assignment.landmarkId,
            decisionMinute: assignment.decisionMinute,
            status: "arrived" as const,
            position: confirmedPosition,
          },
          neighborhoodPosition: { sceneSlug: assignment.sceneSlug, ...confirmedPosition },
          neighborhoodReturn: undefined,
        }
      : item),
  };
}

export type PopulationNeighborhoodBukaApproach = Readonly<{
  npcId: string;
  sceneSlug: typeof BUKA_POPULATION_ZONE.neighborhoodSlug;
  landmarkId: typeof BUKA_POPULATION_ZONE.landmarkId;
  decisionMinute: number;
  target: NpcPoint;
  arrived: boolean;
}>;

/** Hand-built Olaiya uses its existing authored Buka zone access point, not the town-grid transform. */
export function populationNeighborhoodBukaApproaches(
  runtime: PopulationRuntime | null,
  sceneSlug: string,
): readonly PopulationNeighborhoodBukaApproach[] {
  if (!runtime || sceneSlug !== BUKA_POPULATION_ZONE.neighborhoodSlug) return [];
  const zone = NEIGHBORHOOD_INTERACTABLE_ZONES.find(
    (item) => item.id === BUKA_POPULATION_ZONE.zoneId && item.landmarkId === BUKA_POPULATION_ZONE.landmarkId,
  );
  if (!zone) return [];
  return runtime.agents.flatMap((agent) => {
    const decision = agent.effectiveDecision;
    if (
      agent.identity.source !== "generated" ||
      agent.identity.homeDistrictId !== BUKA_POPULATION_ZONE.districtId ||
      agent.reaction !== "routine" ||
      decision?.activity !== "eat" ||
      !agent.destination ||
      agent.destination.kind !== BUKA_POPULATION_DESTINATION.kind ||
      agent.destination.districtId !== BUKA_POPULATION_DESTINATION.districtId ||
      agent.destination.locationSlug !== null ||
      agent.destination.landmarkId !== null ||
      agent.location ||
      agent.venueExecution ||
      agent.neighborhoodReturn?.status === "walking" ||
      agent.bukaVisit
    ) return [];
    const previous = agent.venueApproach;
    const arrived =
      previous?.sceneSlug === sceneSlug &&
      previous.landmarkId === zone.landmarkId &&
      previous.decisionMinute === decision.startedAt &&
      previous.status === "arrived";
    return [{
      npcId: agent.identity.id,
      sceneSlug,
      landmarkId: BUKA_POPULATION_ZONE.landmarkId,
      decisionMinute: decision.startedAt,
      target: { x: zone.accessPoint.x, y: zone.accessPoint.y },
      arrived,
    }];
  });
}

/** Confirm the exact authored Olaiya Buka zone approach before its separate door actor can start. */
export function confirmPopulationBukaApproach(
  state: PopulationRuntime,
  assignment: PopulationNeighborhoodBukaApproach,
  position: NpcPoint,
  tolerance: number,
): PopulationRuntime {
  const agent = state.agents.find((item) => item.identity.id === assignment.npcId);
  const decision = agent?.effectiveDecision;
  const zone = NEIGHBORHOOD_INTERACTABLE_ZONES.find(
    (item) => item.id === BUKA_POPULATION_ZONE.zoneId && item.landmarkId === BUKA_POPULATION_ZONE.landmarkId,
  );
  if (
    !agent ||
    !zone ||
    agent.identity.source !== "generated" ||
    agent.identity.homeDistrictId !== BUKA_POPULATION_ZONE.districtId ||
    agent.reaction !== "routine" ||
    decision?.activity !== "eat" ||
    decision.startedAt !== assignment.decisionMinute ||
    !agent.destination ||
    agent.destination.kind !== BUKA_POPULATION_DESTINATION.kind ||
    agent.destination.districtId !== BUKA_POPULATION_DESTINATION.districtId ||
    agent.destination.locationSlug !== null ||
    agent.destination.landmarkId !== null ||
    agent.location ||
    agent.venueExecution ||
    agent.neighborhoodReturn?.status === "walking" ||
    agent.bukaVisit ||
    assignment.sceneSlug !== BUKA_POPULATION_ZONE.neighborhoodSlug ||
    assignment.landmarkId !== zone.landmarkId ||
    ![position.x, position.y, assignment.target.x, assignment.target.y, tolerance].every(Number.isFinite) ||
    tolerance <= 0 ||
    Math.hypot(position.x - assignment.target.x, position.y - assignment.target.y) > tolerance ||
    Math.abs(assignment.target.x - zone.accessPoint.x) > 0.001 ||
    Math.abs(assignment.target.y - zone.accessPoint.y) > 0.001
  ) return state;

  if (
    !agent.neighborhoodReturn &&
    agent.venueApproach?.sceneSlug === assignment.sceneSlug &&
    agent.venueApproach.landmarkId === assignment.landmarkId &&
    agent.venueApproach.decisionMinute === assignment.decisionMinute &&
    agent.venueApproach.status === "arrived" &&
    agent.neighborhoodPosition?.sceneSlug === assignment.sceneSlug &&
    agent.neighborhoodPosition.x === position.x &&
    agent.neighborhoodPosition.y === position.y
  ) return state;

  const confirmedPosition = { x: position.x, y: position.y };
  return {
    ...state,
    agents: state.agents.map((item) => item === agent
      ? {
          ...item,
          venueApproach: {
            sceneSlug: assignment.sceneSlug,
            landmarkId: assignment.landmarkId,
            decisionMinute: assignment.decisionMinute,
            status: "arrived" as const,
            position: confirmedPosition,
          },
          neighborhoodPosition: {
            sceneSlug: assignment.sceneSlug,
            ...confirmedPosition,
          },
          neighborhoodReturn: undefined,
        }
      : item),
  };
}


export type PopulationNeighborhoodConversationApproach = Readonly<{
  npcId: string;
  partnerId: string;
  sceneSlug: string;
  decisionMinute: number;
  session: string;
  target: NpcPoint;
}>;

/** Pair only generated residents whose current social intentions resolve to the
 * same mounted neighborhood scene. Both paths must be routable before either
 * actor is assigned a rendezvous point.
 */
export function populationNeighborhoodConversationApproaches(
  runtime: PopulationRuntime | null,
  sceneSlug: string,
  residents: readonly Readonly<{ id: string; position: NpcPoint }>[],
  canRoute: (from: NpcPoint, to: NpcPoint) => boolean,
): readonly PopulationNeighborhoodConversationApproach[] {
  if (!runtime || !sceneSlug || typeof canRoute !== "function") return [];
  const districtId = neighborhoodDistrictId(sceneSlug);
  const positions = new Map(residents.map((resident) => [resident.id, resident.position]));
  const candidates = runtime.agents.flatMap((agent) => {
    const decision = agent.effectiveDecision;
    const position = positions.get(agent.identity.id);
    const destination = agent.destination;
    if (
      !position ||
      ![position.x, position.y].every(Number.isFinite) ||
      agent.identity.source !== "generated" ||
      agent.identity.homeDistrictId !== districtId ||
      decision?.activity !== "socialize" ||
      !destination ||
      destination.kind !== "venue" ||
      destination.districtId !== districtId ||
      destination.locationSlug !== sceneSlug ||
      !agent.location ||
      agent.location.journey ||
      !samePopulationScene(agent.location.endpoint.destination, destination) ||
      agent.reaction !== "routine" ||
      agent.bukaVisit ||
      agent.neighborhoodReturn?.status === "walking" ||
      agent.residentialVisit
    ) return [];
    return [{ id: agent.identity.id, position, decisionMinute: decision.startedAt }];
  }).sort((a, b) => a.id.localeCompare(b.id));

  const remaining = [...candidates];
  const assignments: PopulationNeighborhoodConversationApproach[] = [];
  while (remaining.length >= 2) {
    let best: { first: typeof candidates[number]; second: typeof candidates[number]; distance: number } | null = null;
    for (let i = 0; i < remaining.length; i += 1) {
      for (let j = i + 1; j < remaining.length; j += 1) {
        const first = remaining[i]!;
        const second = remaining[j]!;
        if (first.decisionMinute !== second.decisionMinute) continue;
        const distance = Math.hypot(
          first.position.x - second.position.x,
          first.position.y - second.position.y,
        );
        if (!best || distance < best.distance ||
          (distance === best.distance && `${first.id}:${second.id}` < `${best.first.id}:${best.second.id}`)) {
          best = { first, second, distance };
        }
      }
    }
    if (!best) break;
    const { first, second } = best;
    const dx = second.position.x - first.position.x;
    const dy = second.position.y - first.position.y;
    const length = Math.hypot(dx, dy);
    const perpendicular = length > 0.001
      ? { x: -dy / length, y: dx / length }
      : { x: 1, y: 0 };
    const midpoint = {
      x: (first.position.x + second.position.x) / 2,
      y: (first.position.y + second.position.y) / 2,
    };
    const firstTarget = { x: midpoint.x - perpendicular.x * 0.42, y: midpoint.y - perpendicular.y * 0.42 };
    const secondTarget = { x: midpoint.x + perpendicular.x * 0.42, y: midpoint.y + perpendicular.y * 0.42 };
    if (canRoute(first.position, firstTarget) && canRoute(second.position, secondTarget)) {
      const session = `conversation:${sceneSlug}:${first.id}:${second.id}:${first.decisionMinute}`;
      assignments.push(
        { npcId: first.id, partnerId: second.id, sceneSlug, decisionMinute: first.decisionMinute, session, target: firstTarget },
        { npcId: second.id, partnerId: first.id, sceneSlug, decisionMinute: second.decisionMinute, session, target: secondTarget },
      );
      remaining.splice(remaining.indexOf(second), 1);
      remaining.splice(remaining.indexOf(first), 1);
    } else {
      // A blocked closest pair is not silently assigned. Remove the less routable
      // candidate only after trying the other deterministic pairings.
      const alternatives = remaining.filter((item) => item !== first && item !== second);
      let replacement: typeof best | null = null;
      for (const candidate of alternatives) {
        for (const partner of [first, second]) {
          if (candidate.decisionMinute !== partner.decisionMinute) continue;
          const d = Math.hypot(candidate.position.x - partner.position.x, candidate.position.y - partner.position.y);
          if (!replacement || d < replacement.distance) replacement = { first: candidate, second: partner, distance: d };
        }
      }
      if (!replacement) break;
      // Reorder the candidate list so the next iteration evaluates the viable alternative first.
      const chosen = [replacement.first, replacement.second];
      remaining.splice(0, remaining.length, ...chosen, ...remaining.filter((item) => !chosen.includes(item)));
      const attempted = remaining.splice(0, 2);
      // Do not loop forever on an unroutable pair.
      if (attempted.length !== 2) break;
      const a = attempted[0]!, b = attempted[1]!;
      const vx = b.position.x - a.position.x, vy = b.position.y - a.position.y;
      const n = Math.hypot(vx, vy) || 1;
      const mx = (a.position.x + b.position.x) / 2, my = (a.position.y + b.position.y) / 2;
      const ta = { x: mx + (n === 1 && vx === 0 && vy === 0 ? -0.42 : vy / n * 0.42), y: my - vx / n * 0.42 };
      const tb = { x: mx - (n === 1 && vx === 0 && vy === 0 ? -0.42 : vy / n * 0.42), y: my + vx / n * 0.42 };
      if (canRoute(a.position, ta) && canRoute(b.position, tb)) {
        const session = `conversation:${sceneSlug}:${a.id}:${b.id}:${a.decisionMinute}`;
        assignments.push(
          { npcId: a.id, partnerId: b.id, sceneSlug, decisionMinute: a.decisionMinute, session, target: ta },
          { npcId: b.id, partnerId: a.id, sceneSlug, decisionMinute: b.decisionMinute, session, target: tb },
        );
      }
      // Each candidate is considered at most once in this planning pass.
    }
  }
  return assignments;
}
