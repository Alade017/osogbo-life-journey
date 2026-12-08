import { canWalkInMallComplex, type MallLevel } from "./osun-mall-complex";
import { nearestWalkPoint, type WalkPoint } from "./grid-walk-path";
import { populationSeed, type PopulationIdentity } from "./npc-population";

/** One staff member per shop, standing at the counter and staying there while the mall is open. */
export const MALL_SHOPKEEPERS = [
  { id: "food-court-1", level: 0, shop: "Food court", at: [-16.2, -23.7], facing: 0 },
  { id: "food-court-2", level: 0, shop: "Food court", at: [-13.8, -23.7], facing: 0 },
  { id: "food-court-3", level: 0, shop: "Food court", at: [-11.4, -23.7], facing: 0 },
  { id: "fashion", level: 0, shop: "Fashion", at: [12.5, -23.2], facing: 0 },
  { id: "arcade", level: 0, shop: "Arcade", at: [14.1, -6.2], facing: 0 },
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
