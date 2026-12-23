import type { PopulationScenePortal } from "./npc-population-portal";
import town from "@/data/osogbo-town.json";
import { districtContainsCell } from "@/lib/osogbo-districts";
import { findTownRoute, type RouteCell } from "./town-route";
import { OJA_OBA_MARKET, ojaObaStalls, findOjaObaRoute, isOjaObaWalkable } from "./oja-oba-market";
import { OJA_OBA_AREA } from "./neighborhood-model";
import type { PopulationRuntime } from "./npc-population-runtime";
import type { VenueFixture } from "@/lib/location-venue-designs";
import type { WalkPoint } from "./grid-walk-path";

/** Actual compound stalls, not the unrelated shared trading hall fixtures. */
export const ojaObaPopulationFixtures: readonly VenueFixture[] = ojaObaStalls.map((stall) => ({
  id: stall.id,
  label: stall.sector,
  detail: "Market stall",
  kind: "counter",
  position: [stall.x, stall.z],
}));

export const ojaObaPopulationNavigation = {
  canWalk: isOjaObaWalkable,
  route: findOjaObaRoute,
  approach(from: WalkPoint, fixture: VenueFixture) {
    const stall = ojaObaStalls.find((item) => item.id === fixture.id);
    return stall ? findOjaObaRoute(from, stall.approach) : null;
  },
};

const OJA_OBA_APPROACH_PATH_ID = "stalls-approach";

function ojaObaNeighborhoodConnector() {
  const path = OJA_OBA_AREA.paths?.find((item) => item.id === OJA_OBA_APPROACH_PATH_ID);
  if (!path || path.width <= 0) return null;
  const road = OJA_OBA_AREA.roads?.find(
    (item) => item.axis === "horizontal" && item.offset === path.to.y,
  );
  if (!road || path.to.x < (road.start ?? 0) || path.to.x > (road.end ?? Number.POSITIVE_INFINITY))
    return null;
  if (![path.from.x, path.from.y, path.to.x, path.to.y].every(Number.isFinite)) return null;
  return { pathId: path.id, from: path.from, to: path.to };
}

/** Audit the district road leg, the authored Oja-Oba neighborhood approach and the market gate separately. */
export function auditOjaObaPopulationAccess() {
  const landmark = town.landmarks.find((item) => item.id === "oja-oba-market");
  const district = town.districts.find((item) => item.id === landmark?.districtId);
  const localConnector = ojaObaNeighborhoodConnector();
  if (!landmark?.grid || !district || !localConnector) return null;
  const { x, z } = landmark.grid;
  const rows = town.grid.rows;
  const frontage: RouteCell[] = [
    [x - 1, z],
    [x + 1, z],
    [x, z - 1],
    [x, z + 1],
  ];
  const roads = frontage.filter(([cx, cz]) => rows[cz]?.[cx] === "r");
  const origins: RouteCell[] = [];
  rows.forEach((row, cz) =>
    Array.from(row).forEach((tile, cx) => {
      if (
        tile === "r" &&
        districtContainsCell(district, cx, cz) &&
        !roads.some((p) => p[0] === cx && p[1] === cz)
      )
        origins.push([cx, cz]);
    }),
  );
  for (const start of origins)
    for (const end of roads) {
      const route = findTownRoute(rows, start, end);
      if (!route || route.cells.length < 2) continue;
      const entry = OJA_OBA_MARKET.spawn;
      const reachableStalls = ojaObaPopulationFixtures.filter(
        (fixture) => ojaObaPopulationNavigation.approach(entry, fixture)?.length,
      );
      if (!isOjaObaWalkable(entry) || !reachableStalls.length) continue;
      return {
        roadRoute: route.cells,
        entry,
        reachableStalls: reachableStalls.map((f) => f.id),
        neighborhoodApproach: localConnector.to,
        neighborhoodPath: localConnector,
        // The road grid and hand-built neighborhood use different coordinate systems.
        // The local portal is explicit; this flag intentionally does not claim one continuous metric path.
        continuousEntranceVerified: false as const,
      };
    }
  return null;
}

let cachedOjaObaPopulationPortal: PopulationScenePortal | null | undefined;

/** Register the Oja-Oba scene boundary using its real neighborhood path and compound gate spawn. */
export function createOjaObaPopulationPortal(): PopulationScenePortal | null {
  if (cachedOjaObaPopulationPortal !== undefined) return cachedOjaObaPopulationPortal;
  const audit = auditOjaObaPopulationAccess();
  const landmark = town.landmarks.find((item) => item.id === "oja-oba-market");
  const accessCell = audit?.roadRoute.at(-1);
  const exteriorRoadCell = audit?.roadRoute[0];
  if (
    !landmark?.locationSlug ||
    !accessCell ||
    !exteriorRoadCell ||
    !audit?.neighborhoodApproach ||
    !audit.neighborhoodPath ||
    !audit.reachableStalls.length
  ) {
    cachedOjaObaPopulationPortal = null;
    return null;
  }
  cachedOjaObaPopulationPortal = {
    exterior: {
      destination: {
        kind: "district",
        districtId: landmark.districtId,
        locationSlug: null,
        landmarkId: null,
      },
      accessCell,
    },
    exteriorApproach: {
      approachPoint: audit.neighborhoodApproach,
      approachCell: accessCell,
      exteriorRoadCell,
      pedestrianRoute: audit.roadRoute,
      localConnector: {
        sceneSlug: OJA_OBA_AREA.slug,
        pathId: audit.neighborhoodPath.pathId,
        from: audit.neighborhoodPath.from,
        to: audit.neighborhoodPath.to,
      },
    },
    interior: {
      kind: "venue",
      districtId: landmark.districtId,
      locationSlug: landmark.locationSlug,
      landmarkId: landmark.id,
    },
    entry: audit.entry,
    exit: audit.entry,
  };
  return cachedOjaObaPopulationPortal;
}

export type PopulationNeighborhoodOjaObaApproach = Readonly<{
  npcId: string;
  sceneSlug: typeof OJA_OBA_AREA.slug;
  landmarkId: "oja-oba-market";
  decisionMinute: number;
  target: Readonly<{ x: number; y: number }>;
  arrived: boolean;
}>;

/** Route Oja-Oba residents to the road-side endpoint of the authored stalls approach. */
export function populationNeighborhoodOjaObaApproaches(
  runtime: PopulationRuntime | null,
  sceneSlug: string,
): readonly PopulationNeighborhoodOjaObaApproach[] {
  if (!runtime || sceneSlug !== OJA_OBA_AREA.slug) return [];
  const portal = createOjaObaPopulationPortal();
  const point = portal?.exteriorApproach?.approachPoint;
  const scene = portal?.interior;
  if (!portal || !point || !scene) return [];
  return runtime.agents.flatMap((agent) => {
    const decision = agent.effectiveDecision;
    const destination = agent.destination;
    if (
      agent.identity.source !== "generated" ||
      agent.identity.homeDistrictId !== scene.districtId ||
      agent.reaction !== "routine" ||
      !decision ||
      !["shop", "work"].includes(decision.activity) ||
      destination?.kind !== "venue" ||
      destination.districtId !== scene.districtId ||
      destination.locationSlug !== scene.locationSlug ||
      destination.landmarkId !== scene.landmarkId ||
      (agent.location &&
        (agent.location.journey ||
          agent.location.endpoint.destination.kind !== "district" ||
          agent.location.endpoint.destination.districtId !== scene.districtId ||
          agent.location.endpoint.destination.locationSlug !== null ||
          agent.location.endpoint.destination.landmarkId !== null ||
          agent.location.endpoint.accessCell[0] !== portal.exterior.accessCell[0] ||
          agent.location.endpoint.accessCell[1] !== portal.exterior.accessCell[1])) ||
      agent.venueExecution ||
      agent.bukaVisit ||
      agent.fuelMartVisit ||
      agent.neighborhoodReturn?.status === "walking"
    ) return [];
    const previous = agent.venueApproach;
    const arrived =
      previous?.sceneSlug === sceneSlug &&
      previous.landmarkId === scene.landmarkId &&
      previous.decisionMinute === decision.startedAt &&
      previous.status === "arrived";
    return [{
      npcId: agent.identity.id,
      sceneSlug,
      landmarkId: "oja-oba-market",
      decisionMinute: decision.startedAt,
      target: { x: point.x, y: point.y },
      arrived,
    }];
  });
}

/** Record the local district endpoint only after the neighborhood actor reaches the authored approach. */
export function confirmPopulationOjaObaApproach(
  state: PopulationRuntime,
  assignment: PopulationNeighborhoodOjaObaApproach,
  position: Readonly<{ x: number; y: number }>,
  tolerance: number,
): PopulationRuntime {
  const agent = state.agents.find((item) => item.identity.id === assignment.npcId);
  const decision = agent?.effectiveDecision;
  const portal = createOjaObaPopulationPortal();
  const approach = portal?.exteriorApproach;
  const scene = portal?.interior;
  if (
    !agent ||
    !portal ||
    !approach ||
    !scene ||
    agent.identity.source !== "generated" ||
    agent.identity.homeDistrictId !== scene.districtId ||
    agent.reaction !== "routine" ||
    !decision ||
    !["shop", "work"].includes(decision.activity) ||
    decision.startedAt !== assignment.decisionMinute ||
    !agent.destination ||
    agent.destination.kind !== "venue" ||
    agent.destination.districtId !== scene.districtId ||
    agent.destination.locationSlug !== scene.locationSlug ||
    agent.destination.landmarkId !== scene.landmarkId ||
    (agent.location &&
      (agent.location.journey ||
        agent.location.endpoint.destination.kind !== "district" ||
        agent.location.endpoint.destination.districtId !== scene.districtId ||
        agent.location.endpoint.destination.locationSlug !== null ||
        agent.location.endpoint.destination.landmarkId !== null ||
        agent.location.endpoint.accessCell[0] !== portal.exterior.accessCell[0] ||
        agent.location.endpoint.accessCell[1] !== portal.exterior.accessCell[1])) ||
    agent.venueExecution ||
    agent.bukaVisit ||
    agent.fuelMartVisit ||
    agent.neighborhoodReturn?.status === "walking" ||
    assignment.sceneSlug !== OJA_OBA_AREA.slug ||
    assignment.landmarkId !== scene.landmarkId ||
    ![position.x, position.y, assignment.target.x, assignment.target.y, tolerance].every(Number.isFinite) ||
    tolerance <= 0 ||
    Math.hypot(position.x - assignment.target.x, position.y - assignment.target.y) > tolerance ||
    Math.hypot(assignment.target.x - approach.approachPoint.x, assignment.target.y - approach.approachPoint.y) > 0.001
  ) return state;

  const confirmedPosition = { x: position.x, y: position.y };
  if (
    agent.venueApproach?.sceneSlug === assignment.sceneSlug &&
    agent.venueApproach.landmarkId === assignment.landmarkId &&
    agent.venueApproach.decisionMinute === assignment.decisionMinute &&
    agent.venueApproach.status === "arrived" &&
    !agent.neighborhoodReturn &&
    agent.neighborhoodPosition?.sceneSlug === assignment.sceneSlug &&
    agent.neighborhoodPosition.x === confirmedPosition.x &&
    agent.neighborhoodPosition.y === confirmedPosition.y &&
    agent.location?.endpoint.accessCell[0] === portal.exterior.accessCell[0] &&
    agent.location?.endpoint.accessCell[1] === portal.exterior.accessCell[1]
  ) return state;

  return {
    ...state,
    agents: state.agents.map((item) => item === agent
      ? {
          ...item,
          location: { endpoint: portal.exterior, journey: null },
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
