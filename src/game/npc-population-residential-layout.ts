import type { PopulationDestination } from "./npc-population-movement";
import type { ResidentialRestStation } from "./npc-population-residential-rest";
import type { NpcHouseholdState } from "./npc-population-households";

export type NpcResidentialHouseholdPlot = Readonly<{
  householdId: string;
  residenceId: string;
  memberNpcIds: readonly string[];
  center: readonly [number, number];
  beds: readonly Readonly<{
    npcId: string;
    stationId: string;
    anchor: readonly [number, number, number];
    approach: readonly [number, number];
    facing: number;
  }>[];
}>;

export type NpcResidentialCompoundLayout = Readonly<{
  compoundId: string;
  districtId: string;
  scene: PopulationDestination;
  width: number;
  depth: number;
  gate: readonly [number, number];
  households: readonly NpcResidentialHouseholdPlot[];
  restStations: readonly ResidentialRestStation[];
}>;

/** Deterministic local-scene layout. It does not place buildings on the town map. */
export function createNpcResidentialCompoundLayout(
  state: NpcHouseholdState,
  compoundId: string,
): NpcResidentialCompoundLayout | null {
  const compound = state.compounds.find((item) => item.id === compoundId);
  if (!compound || compound.placement !== "unplaced" || compound.scene !== null) return null;
  const households = state.households
    .filter((item) => item.districtId === compound.districtId && compound.residenceIds.includes(item.residenceId))
    .sort((a, b) => a.id.localeCompare(b.id));
  if (!households.length || households.length !== compound.residenceIds.length) return null;

  const columns = 2;
  const rows = Math.ceil(households.length / columns);
  const width = 24;
  const depth = rows * 10 + 12;
  const scene: PopulationDestination = {
    kind: "district",
    districtId: compound.districtId,
    locationSlug: `npc-residential:${compound.districtId}`,
    landmarkId: null,
  };
  const plots: NpcResidentialHouseholdPlot[] = [];
  const restStations: ResidentialRestStation[] = [];

  households.forEach((household, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    const center: readonly [number, number] = [column === 0 ? -6 : 6, -depth / 2 + 7 + row * 10];
    const beds = household.memberNpcIds.map((npcId, memberIndex) => {
      const side = memberIndex % 2 === 0 ? -1 : 1;
      const tier = Math.floor(memberIndex / 2);
      const anchor: readonly [number, number, number] = [
        center[0] + side * 1.45,
        0.48,
        center[1] - 1.3 + tier * 2.2,
      ];
      const approach: readonly [number, number] = [
        center[0] + side * 1.45,
        center[1] + 1.15 + tier * 2.2,
      ];
      const stationId = `${household.residenceId}:bed:${npcId}`;
      restStations.push({
        id: stationId,
        residenceId: household.residenceId,
        scene,
        kind: "bed",
        access: "private",
        authorizedNpcIds: [npcId],
        approach,
        anchor,
        facing: Math.PI,
      });
      return { npcId, stationId, anchor, approach, facing: Math.PI };
    });
    plots.push({
      householdId: household.id,
      residenceId: household.residenceId,
      memberNpcIds: household.memberNpcIds,
      center,
      beds,
    });
  });

  const authorizedNpcIds = households.flatMap((household) => household.memberNpcIds);
  const seatAnchor: readonly [number, number, number] = [0, 0.45, depth / 2 - 5];
  restStations.push({
    id: `${compound.id}:shared-seat`,
    residenceId: compound.id,
    scene,
    kind: "seat",
    access: "shared",
    authorizedNpcIds,
    approach: [0, depth / 2 - 3.5],
    anchor: seatAnchor,
    facing: Math.PI,
  });

  return {
    compoundId: compound.id,
    districtId: compound.districtId,
    scene,
    width,
    depth,
    gate: [0, depth / 2],
    households: plots,
    restStations,
  };
}

export function npcResidentialCompoundLayouts(state: NpcHouseholdState) {
  return state.compounds
    .map((compound) => createNpcResidentialCompoundLayout(state, compound.id))
    .filter((layout): layout is NpcResidentialCompoundLayout => layout !== null);
}
