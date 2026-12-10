import type { PopulationDestination } from "./npc-population-movement";
import type { ResidentialRestStation } from "./npc-population-residential-rest";
import type { NpcHouseholdState } from "./npc-population-households";
import { findGridWalkPath, type WalkPoint } from "./grid-walk-path";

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
        center[1] + (tier === 0 ? 1.15 : 2.7),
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
  const seatAnchor: readonly [number, number, number] = [0, 0.45, depth / 2 - 1.8];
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

type Obstacle = Readonly<{ x: number; z: number; width: number; depth: number }>;

/** Local pedestrian navigation respects compound boundaries, walls and private-house door gaps. */
export function npcResidentialCompoundNavigation(layout: NpcResidentialCompoundLayout) {
  const halfWidth = layout.width / 2;
  const halfDepth = layout.depth / 2;
  const obstacles: Obstacle[] = [
    { x: 0, z: -halfDepth, width: layout.width, depth: 0.18 },
    { x: -halfWidth, z: 0, width: 0.18, depth: layout.depth },
    { x: halfWidth, z: 0, width: 0.18, depth: layout.depth },
    { x: -(halfWidth + 2.1) / 2, z: halfDepth, width: halfWidth - 2.1, depth: 0.18 },
    { x: (halfWidth + 2.1) / 2, z: halfDepth, width: halfWidth - 2.1, depth: 0.18 },
  ];
  for (const plot of layout.households) {
    const [x, z] = plot.center;
    obstacles.push(
      { x, z: z - 3.5, width: 7.4, depth: 0.18 },
      { x: x - 3.6, z, width: 0.18, depth: 7.2 },
      { x: x + 3.6, z, width: 0.18, depth: 7.2 },
      { x: x - 2.25, z: z + 3.5, width: 2.9, depth: 0.18 },
      { x: x + 2.25, z: z + 3.5, width: 2.9, depth: 0.18 },
    );
  }
  const clearance = 0.32;
  const canWalk = ([x, z]: WalkPoint) =>
    Number.isFinite(x) && Number.isFinite(z) &&
    x > -halfWidth + clearance && x < halfWidth - clearance &&
    z > -halfDepth + clearance && z < halfDepth - clearance &&
    obstacles.every((obstacle) =>
      Math.abs(x - obstacle.x) > obstacle.width / 2 + clearance ||
      Math.abs(z - obstacle.z) > obstacle.depth / 2 + clearance,
    );
  const route = (from: WalkPoint, to: WalkPoint) =>
    findGridWalkPath(from, to, canWalk);
  return {
    canWalk,
    route,
    spawn: [0, halfDepth - 1] as const,
  };
}
