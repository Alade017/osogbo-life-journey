import { canWalkInMallComplex, type MallLevel } from "./osun-mall-complex";
import { nearestWalkPoint, type WalkPoint } from "./grid-walk-path";
import { populationSeed, type PopulationIdentity } from "./npc-population";

/** One staff member per shop, standing at the counter and staying there while the mall is open. */
export const MALL_SHOPKEEPERS = [
  { id: "food-1", level: 1, shop: "Jollof Corner", at: [-15, -27.2], facing: 0 },
  { id: "food-2", level: 1, shop: "Amala Bowl", at: [-12, -27.2], facing: 0 },
  { id: "food-3", level: 1, shop: "Small Chops", at: [-9, -27.2], facing: 0 },
  { id: "food-4", level: 1, shop: "Suya Grill", at: [-6, -27.2], facing: 0 },
  { id: "food-5", level: 1, shop: "Juice Bar", at: [-3, -27.2], facing: 0 },
  { id: "food-6", level: 1, shop: "Canopy Cup Cafe", at: [0, -27.2], facing: 0 },
  { id: "cinema", level: 1, shop: "Cinema", at: [6, -14.9], facing: 0 },
  { id: "arcade", level: 1, shop: "Arcade", at: [11.5, -0.8], facing: 0 },
  { id: "supermarket", level: 0, shop: "Supermarket", at: [-11.5, -17.4], facing: 0 },
  { id: "pharmacy", level: 0, shop: "Pharmacy", at: [-13, -5.2], facing: 0 },
  { id: "electronics", level: 0, shop: "Electronics", at: [13.4, 1.5], facing: Math.PI / 2 },
] as const satisfies ReadonlyArray<{
  id: string;
  level: MallLevel;
  shop: string;
  at: WalkPoint;
  facing: number;
}>;

/** Where a shopkeeper actually stands: the authored counter spot, or the nearest walkable floor beside it. */
export function shopkeeperPosition(keeper: (typeof MALL_SHOPKEEPERS)[number]): WalkPoint {
  return (
    nearestWalkPoint(keeper.at, (point) => canWalkInMallComplex(keeper.level, point), 2) ??
    keeper.at
  );
}

export function mallShopkeepersOnLevel(level: MallLevel) {
  return MALL_SHOPKEEPERS.filter((keeper) => keeper.level === level).map((keeper) => ({
    ...keeper,
    at: shopkeeperPosition(keeper),
  }));
}

/** Staff identity: the same appearance pipeline as residents, so staff use the player's rig. */
export function mallStaffIdentity(keeper: { id: string; shop: string }): PopulationIdentity {
  return {
    id: `mall-staff-${keeper.id}`,
    name: `${keeper.shop} staff`,
    role: "Shop assistant",
    category: "worker",
    source: "generated",
    homeDistrictId: null,
    legacyHomeSlug: null,
    legacyWorkSlug: null,
    appearanceSeed: populationSeed(`mall-staff-${keeper.id}`),
  };
}
