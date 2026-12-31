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
import { HOUSE_ROOM_SIZE, houseDoorThreshold } from "@/components/game/housing/house-room-contract";

export type NpcResidentialInteriorTransform = Readonly<{
  /** Position of the room group in the neighbourhood's world coordinate system. */
  position: readonly [number, number, number];
  /** Rotation aligns the room's local rear doorway with the authored compound facade. */
  rotationY: 0 | Math.PI;
}>;

/**
 * Align the actual HouseRoom3D doorway threshold with the authored NPC entrance.
 * The exterior compound model faces its gate along local +Z; HouseRoom3D's threshold
 * is on local -Z. The neighbourhood renderer rotates compounds by PI only for
 * frontage.side === -1, so the room must use that same orientation rule.
 */
export function npcResidentialInteriorTransform(args: {
  houseTypeId: string;
  frontageSide: -1 | 1;
  worldThreshold: readonly [number, number, number];
}): NpcResidentialInteriorTransform | null {
  const size = HOUSE_ROOM_SIZE[args.houseTypeId];
  if (!size || (args.frontageSide !== -1 && args.frontageSide !== 1) ||
      !args.worldThreshold.every(Number.isFinite)) return null;
  const [width, depth] = size;
  const localThreshold = houseDoorThreshold(args.houseTypeId, width, depth);
  const rotationY = args.frontageSide === -1 ? Math.PI : 0;
  const rotatedX = rotationY === Math.PI ? -localThreshold[0] : localThreshold[0];
  const rotatedZ = rotationY === Math.PI ? -localThreshold[2] : localThreshold[2];
  return {
    position: [
      args.worldThreshold[0] - rotatedX,
      args.worldThreshold[1] - localThreshold[1],
      args.worldThreshold[2] - rotatedZ,
    ],
    rotationY,
  };
}

/** Convert a point authored in HouseRoom3D local metres into neighbourhood world space. */
export function npcResidentialInteriorWorldPoint(
  transform: NpcResidentialInteriorTransform,
  localPoint: readonly [number, number, number],
): readonly [number, number, number] {
  const rotatedX = transform.rotationY === Math.PI ? -localPoint[0] : localPoint[0];
  const rotatedZ = transform.rotationY === Math.PI ? -localPoint[2] : localPoint[2];
  return [
    transform.position[0] + rotatedX,
    transform.position[1] + localPoint[1],
    transform.position[2] + rotatedZ,
  ];
}

export type NpcResidentialSceneAdapter = Readonly<{
  record: NpcResidentialSceneRecord;
  compoundId: string;
  access: ResidentialCompoundAccessGeometry;
  /** Path from the authored roadside approach to the compound courtyard approach. */
  roadsideRoute: readonly WorldPoint[];
  /** Path through the existing compound gate; frontage alone is never treated as a doorway. */
  gateRoute: readonly WorldPoint[];
  portal: NpcResidentialPortal;
  /** Exact transform that places the room doorway on the compound NPC doorway. */
  interiorTransform: NpcResidentialInteriorTransform;
  restStations: readonly ResidentialRestStation[];\n  /** Fixture anchors and approach points transformed into the neighbourhood world. */\n  worldRestStations: readonly ResidentialRestStation[];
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
    const interiorTransform = npcResidentialInteriorTransform({
      houseTypeId: record.houseTypeId,
      frontageSide: compound.frontage!.side,
      worldThreshold: interiorThreshold,
    });
    if (!interiorTransform) return [];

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
    const worldRestStations = restStations.map((station) => {
      const anchor = npcResidentialInteriorWorldPoint(interiorTransform, station.anchor);
      const approach = npcResidentialInteriorWorldPoint(interiorTransform, [
        station.approach[0], station.anchor[1], station.approach[1],
      ]);
      return {
        ...station,
        anchor,
        approach: [approach[0], approach[2]] as const,
        facing: station.facing + interiorTransform.rotationY,
      };
    });

    return [{
      record,
      compoundId: compound.id,
      access,
      roadsideRoute,
      gateRoute,
      portal,
      interiorTransform,
      restStations,
      worldRestStations,
    }];
  });
}
