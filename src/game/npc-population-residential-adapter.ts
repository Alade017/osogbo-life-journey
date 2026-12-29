import type { NeighborhoodArea } from "./neighborhood-model";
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
  portal: NpcResidentialPortal;
  restStations: readonly ResidentialRestStation[];
}>;

/**
 * Resolves only database-authored residences whose compound identity matches the
 * current authored neighbourhood. Doorway coordinates are converted by the caller's
 * actual scene transform; no guessed world origin or fallback house geometry is used.
 *
 * This is the scene-adapter boundary. The caller still owns mounting, actor movement,
 * portal transition confirmation, furniture reservation, and rest observations.
 */
export function resolveNpcResidentialSceneAdapters(args: {
  records: readonly NpcResidentialSceneRecord[];
  area: NeighborhoodArea;
  sceneUnit: number;
  toWorldPoint: (x: number, y: number) => readonly [number, number, number];
}): readonly NpcResidentialSceneAdapter[] {
  if (
    !Number.isFinite(args.sceneUnit) ||
    args.sceneUnit <= 0 ||
    typeof args.toWorldPoint !== "function"
  ) return [];

  const matches = matchNpcResidentialSceneRecordsToArea(args.records, args.area);
  return matches.flatMap(({ record, compound }) => {
    const access = residentialCompoundAccessGeometry(compound, args.sceneUnit);
    if (!access) return [];

    const interiorThreshold = args.toWorldPoint(access.entrance.x, access.entrance.y);
    if (!Array.isArray(interiorThreshold) || interiorThreshold.length !== 3 ||
        !interiorThreshold.every(Number.isFinite)) return [];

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

    return [{ record, compoundId: compound.id, access, portal, restStations }];
  });
}
