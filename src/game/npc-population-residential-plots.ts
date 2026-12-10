import type { DistrictLayout, DistrictLot } from "@/game/districts/district-layout";
import type { NpcHouseholdState } from "@/game/npc-population-households";

/** A district's authored residential lots, paired with its canonical population district ID.
 * The explicit ID avoids assuming that scene slugs and population district IDs are identical.
 */
export type NpcResidentialDistrictSource = Readonly<{
  districtId: string;
  layout: DistrictLayout;
}>;

export type NpcResidentialLotAssignment = Readonly<{
  ownerType: "npc-household";
  districtId: string;
  householdId: string;
  residenceId: string;
  /** Stable coordinate-derived identity; DistrictLot itself has no persisted ID. */
  lotId: string;
  lot: DistrictLot;
}>;

export type NpcResidentialLotAllocation = Readonly<{
  assignments: readonly NpcResidentialLotAssignment[];
  unassignedHouseholdIds: readonly string[];
}>;

function compareLots(a: DistrictLot, b: DistrictLot): number {
  return a.z - b.z || a.x - b.x || a.w - b.w || a.d - b.d;
}

export function npcResidentialLotIdentity(districtId: string, lot: DistrictLot): string {
  return [
    "residential-lot",
    districtId,
    lot.x.toString(),
    lot.z.toString(),
    lot.w.toString(),
    lot.d.toString(),
  ].join(":");
}

/**
 * Assigns each generated household to one existing compound lot in its home district.
 *
 * This is allocation metadata only: it does not create a map landmark, mark a residence
 * physically placed, authorize entry, or enable rest. A district is omitted unless its
 * authored layout is explicitly supplied and contains enough compound lots.
 */
export function allocateNpcHouseholdsToDistrictLots(
  state: NpcHouseholdState,
  districtSources: readonly NpcResidentialDistrictSource[],
): NpcResidentialLotAllocation {
  const sourceByDistrict = new Map<string, DistrictLayout>();
  for (const source of districtSources) {
    if (!source.districtId || sourceByDistrict.has(source.districtId)) {
      return {
        assignments: [],
        unassignedHouseholdIds: state.households.map((household) => household.id).sort(),
      };
    }
    sourceByDistrict.set(source.districtId, source.layout);
  }

  const assignments: NpcResidentialLotAssignment[] = [];
  const unassignedHouseholdIds: string[] = [];
  const householdsByDistrict = new Map<string, typeof state.households[number][]>();
  for (const household of state.households) {
    const list = householdsByDistrict.get(household.districtId) ?? [];
    list.push(household);
    householdsByDistrict.set(household.districtId, list);
  }

  for (const [districtId, households] of [...householdsByDistrict].sort(([a], [b]) => a.localeCompare(b))) {
    const layout = sourceByDistrict.get(districtId);
    const lots = layout?.lots
      .filter((lot) => lot.archetype === "compound")
      .slice()
      .sort(compareLots) ?? [];
    const orderedHouseholds = households.slice().sort((a, b) => a.id.localeCompare(b.id));
    if (lots.length < orderedHouseholds.length) {
      unassignedHouseholdIds.push(...orderedHouseholds.map((household) => household.id));
      continue;
    }

    orderedHouseholds.forEach((household, index) => {
      const lot = lots[index]!;
      assignments.push({
        ownerType: "npc-household",
        districtId,
        householdId: household.id,
        residenceId: household.residenceId,
        lotId: npcResidentialLotIdentity(districtId, lot),
        lot,
      });
    });
  }

  return {
    assignments,
    unassignedHouseholdIds: unassignedHouseholdIds.sort(),
  };
}
