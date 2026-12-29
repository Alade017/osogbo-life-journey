import type { NeighborhoodArea, WorldPoint } from "./neighborhood-model";
import {
  matchNpcResidentialSceneRecordsToArea,
  toNpcResidentialPortal,
  toNpcResidentialRestStations,
  type NpcResidentialSceneRecord,
} from "./npc-population-residential-data";
import {
  residentialCompoundAccessGeometry,
  type ResidentialCompoundAccessGeometry,
} from "./npc-population-residences";
import type { NpcResidentialPortal } from "./npc-population-residential-visit";
import type { ResidentialRestStation } from "./npc-population-residential-rest";

export type NpcResidentialSceneAdapter = Readonly<{
  record: NpcResidentialSceneRecord;
  compoundId: string;
  access: ResidentialCompoundAccessGeometry;
  /** Path from the authored roadside approach to the compound courtyard approach. */
  roadsideRoute: readonly WorldPoint[];
  /** Path through the existing compound gate; frontage alone is never treated as a doorway. */
  gateRoute: readonly WorldPoint[];
  portal: NpcResidentialPortal;
  restStations: readonly ResidentialRestStation[];
}>;

function hasVerifiedRoute(
  route: readonly WorldPoint[] | null,
  origin: WorldPoint,
  destination: WorldPoint,
): route is readonly WorldPoint[] {
  if (!route?.length || !route.every((point) =>
    Number.isFinite(point.x) && Number.isFinite(point.y)
  )) return false;
  const start = route[0]!;
  const end = route[route.length - 1]!;
  return Math.hypot(start.x - origin.x, start.y - origin.y) <= 0.15 &&
    Math.hypot(end.x - destination.x, end.y - destination.y) <= 0.15;
}

/**
 * Resolves only database-authored residences whose compound identity matches the
 * current authored neighbourhood. Both exterior path segments must be accepted by
 * the scene pathfinder, and the interior threshold uses the caller's scene transform.
 *
 * This is the scene-adapter boundary. The caller still owns mounting, actor movement,
 * portal transition confirmation, furniture reservation, and rest observations.
 */
export function resolveNpcResidentialSceneAdapters(args: {
  records: readonly NpcResidentialSceneRecord[];
  area: NeighborhoodArea;
  sceneUnit: number;
  route: (from: WorldPoint, to: WorldPoint) => readonly WorldPoint[] | null;
  toWorldPoint: (x: number, y: number) => readonly [number, number, number];
}): readonly NpcResidentialSceneAdapter[] {
  if (
    !Number.isFinite(args.sceneUnit) ||
    args.sceneUnit <= 0 ||
    typeof args.route !== "function" ||
    typeof args.toWorldPoint !== "function"
  ) return [];

  const matches = matchNpcResidentialSceneRecordsToArea(args.records, args.area);
  return matches.flatMap(({ record, compound }) => {
    const access = residentialCompoundAccessGeometry(compound, args.sceneUnit);
    if (!access || !compound.roadsideApproach) return [];

    const roadsideRoute = args.route(compound.roadsideApproach, access.courtyardApproach);
    if (!hasVerifiedRoute(roadsideRoute, compound.roadsideApproach, access.courtyardApproach)) return [];

    const gateRoute = args.route(access.courtyardApproach, access.gate);
    if (!hasVerifiedRoute(gateRoute, access.courtyardApproach, access.gate)) return [];

    const interiorThreshold = args.toWorldPoint(access.entrance.x, access.entrance.y);
    if (!interiorThreshold.every(Number.isFinite)) return [];

    const portal = toNpcResidentialPortal(record, {
      gate: access.gate,
      courtyardApproach: access.courtyardApproach,
      interiorThreshold,
    });
    if (!portal) return [];

    const restStations = toNpcResidentialRestStations(record);
    if (
      restStations.length === 0 ||
      restStations.some((station) =>
        station.residenceId !== record.residenceId ||
        station.authorizedNpcIds.some((npcId) => !record.authorizedNpcIds.includes(npcId))
      )
    ) return [];

    return [{
      record,
      compoundId: compound.id,
      access,
      roadsideRoute,
      gateRoute,
      portal,
      restStations,
    }];
  });
}
