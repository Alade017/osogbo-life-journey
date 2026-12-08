import { canWalkInMallComplex, MALL_COMPLEX, type MallLevel } from "./osun-mall-complex";
import type { WalkPoint } from "./grid-walk-path";
import { populationSeed, type PopulationIdentity } from "./npc-population";

/** Shoppers wandering each floor while the mall is open. */
export const MALL_CROWD_COUNT: Readonly<Record<MallLevel, number>> = { 0: 3, 1: 4, 2: 2, 3: 5 };

/** Small deterministic generator so each shopper's wandering is repeatable. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** A walkable spot on this floor, or null when none turns up. */
export function randomMallSpot(level: MallLevel, random: () => number): WalkPoint | null {
  const halfWidth = MALL_COMPLEX.width / 2 - 1;
  for (let attempt = 0; attempt < 200; attempt++) {
    const x = (random() * 2 - 1) * halfWidth;
    const z = -11 + random() * 28;
    if (canWalkInMallComplex(level, [x, z])) return [x, z];
  }
  return null;
}

export function mallCrowdIdentity(level: MallLevel, index: number): PopulationIdentity {
  const id = `mall-shopper-${level}-${index}`;
  return {
    id,
    name: "Shopper",
    role: "Shopper",
    category: "resident",
    source: "generated",
    homeDistrictId: null,
    legacyHomeSlug: null,
    legacyWorkSlug: null,
    appearanceSeed: populationSeed(id),
  };
}
