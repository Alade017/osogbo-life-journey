import type { NeighborhoodArea } from "./neighborhood-model";
import { npcResidentialPlotRequirements } from "./npc-population-residential-interior";
import {
  NPC_PURCHASABLE_HOUSE_TYPES,
  NPC_STANDARD_RESIDENCE_TYPE,
  type NpcHousePurchaseOffer,
  type NpcResidenceHouseType,
} from "./npc-population-housing";

/**
 * Explicit residential inventory supplied by authored game-world data.
 * Geometry is deliberately absent: a generic compound footprint cannot establish
 * its building type, availability or purchase price.
 */
export type NpcResidentialInventoryRecord = Readonly<{
  lotId: string;
  districtId: string;
  houseTypeId: NpcResidenceHouseType;
  purchasePriceMinor: number | null;
  available: boolean;
}>;

const HOUSE_TYPES = new Set<string>([...NPC_PURCHASABLE_HOUSE_TYPES, NPC_STANDARD_RESIDENCE_TYPE]);

/** Reject malformed records rather than silently repairing authored property data. */
export function isNpcResidentialInventoryRecord(
  value: unknown,
): value is NpcResidentialInventoryRecord {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return typeof record.lotId === "string" && record.lotId.trim().length > 0 &&
    typeof record.districtId === "string" && record.districtId.trim().length > 0 &&
    typeof record.houseTypeId === "string" && HOUSE_TYPES.has(record.houseTypeId) &&
    (record.purchasePriceMinor === null ||
      (Number.isSafeInteger(record.purchasePriceMinor) && (record.purchasePriceMinor as number) > 0)) &&
    typeof record.available === "boolean";
}

/**
 * Read only explicitly typed NPC residential lots from live neighborhood areas.
 * Generic generated compounds and protected/player-managed buildings are ignored.
 */
export function npcResidentialInventoryFromNeighborhoodAreas(
  sources: readonly { districtId: string; area: NeighborhoodArea }[],
  neighborhoodUnit: number,
): readonly NpcResidentialInventoryRecord[] {
  if (!Number.isFinite(neighborhoodUnit) || neighborhoodUnit <= 0) return [];
  const records: NpcResidentialInventoryRecord[] = [];
  for (const source of sources) {
    if (!source.districtId || !source.area.slug) continue;
    for (const obstacle of source.area.obstacles ?? []) {
      const property = obstacle.npcResidentialProperty;
      if (obstacle.kind !== "compound" || obstacle.residentialOwnership !== "assignable" ||
          obstacle.visualManaged || !property ||
          typeof property.houseTypeId !== "string" ||
          !(NPC_PURCHASABLE_HOUSE_TYPES as readonly string[]).includes(property.houseTypeId)) continue;
      // NPCs use one compact generic residence; the authored legacy house type is not
      // used to size or render an NPC home. Its metadata still supplies lot price/availability.
      const requiredPlot = npcResidentialPlotRequirements(NPC_STANDARD_RESIDENCE_TYPE);
      if (
        !requiredPlot ||
        obstacle.width * neighborhoodUnit < requiredPlot.width ||
        obstacle.height * neighborhoodUnit < requiredPlot.depth
      ) continue;
      records.push({
        lotId: `neighborhood-residence:${source.area.slug}:${obstacle.id}`,
        districtId: source.districtId,
        houseTypeId: NPC_STANDARD_RESIDENCE_TYPE,
        purchasePriceMinor: property.purchasePriceMinor,
        available: property.available,
      });
    }
  }
  return records;
}

/**
 * Convert authored NPC-only inventory into purchase offers.
 * Missing or invalid metadata is excluded; no player listings, rents or footprint
 * dimensions are used as fallback values.
 */
export function npcHousePurchaseOffers(
  records: readonly unknown[],
): readonly NpcHousePurchaseOffer[] {
  const seenLotIds = new Set<string>();
  const offers: NpcHousePurchaseOffer[] = [];
  for (const record of records) {
    if (!isNpcResidentialInventoryRecord(record) || seenLotIds.has(record.lotId)) continue;
    seenLotIds.add(record.lotId);
    offers.push({
      lotId: record.lotId,
      districtId: record.districtId,
      houseTypeId: record.houseTypeId,
      purchasePriceMinor: record.purchasePriceMinor,
      available: record.available,
    });
  }
  return offers.sort((a, b) => a.districtId.localeCompare(b.districtId) ||
    a.lotId.localeCompare(b.lotId));
}
