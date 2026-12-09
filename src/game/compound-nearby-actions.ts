import { COMPOUND_FEATURES, compoundFeatures, type CompoundFeatureId } from "./residential-compound";
import { residentialCompoundNavigation, RESIDENTIAL_COMPOUND_SPAWN } from "./residential-compound-navigation";
import { compoundPoint, type CompoundPlacement } from "./residential-compound-placement";
import type { WorldPoint } from "./neighborhood-model";

const actions: Record<CompoundFeatureId, string> = {
  "home-entry": "Enter home",
  gate: "Go to street",
  courtyard: "Sit on bench",
  garage: "View garage",
  water: "Collect water",
  drying: "Reach toward drying line",
  wash: "Wash at basin",
};

export function compoundActionTargets(placement: CompoundPlacement, sharedFacilities: boolean) {
  const navigation = residentialCompoundNavigation();
  return compoundFeatures(sharedFacilities).flatMap((feature) => {
    const route = navigation.approach(RESIDENTIAL_COMPOUND_SPAWN, feature.id);
    const end = route?.[route.length - 1];
    if (!end) return [];
    return [{
      id: feature.id,
      label: actions[feature.id],
      detail: feature.detail,
      point: compoundPoint(placement, end[0], end[1]),
    }];
  });
}

export function nearestCompoundAction(
  point: WorldPoint,
  targets: ReturnType<typeof compoundActionTargets>,
  range: number,
) {
  if (!Number.isFinite(range) || range <= 0) return null;
  let closest: (typeof targets)[number] | null = null;
  let distance = range;
  for (const target of targets) {
    const next = Math.hypot(target.point.x - point.x, target.point.y - point.y);
    if (next < distance) {
      closest = target;
      distance = next;
    }
  }
  return closest;
}

/** Local presentation only: no inventory or need effects are applied. */
export const compoundActivityPoses = {
  courtyard: "sit",
  water: "collect",
  wash: "wash",
  drying: "stretch",
} as const;
export type CompoundActivityId = keyof typeof compoundActivityPoses;
export function isCompoundActivity(id: CompoundFeatureId): id is CompoundActivityId {
  return Object.prototype.hasOwnProperty.call(compoundActivityPoses, id);
}

export type CompoundActivity = {
  id: CompoundActivityId;
  locationId: string;
  anchor: WorldPoint;
};

export function activeCompoundActivity(
  activity: CompoundActivity | null,
  locationId: string | undefined,
  position: WorldPoint | null,
  blocked: boolean,
  tolerance: number,
): CompoundActivity | null {
  if (!activity || blocked || !position || activity.locationId !== locationId ||
      !Number.isFinite(tolerance) || tolerance < 0 ||
      ![position.x, position.y, activity.anchor.x, activity.anchor.y].every(Number.isFinite)) return null;
  if (Math.hypot(position.x - activity.anchor.x, position.y - activity.anchor.y) > tolerance) return null;
  return activity;
}

/** Visual anchor only. Network position stays at the walkable bench approach. */
export function compoundSeat(placement: CompoundPlacement) {
  const bench = COMPOUND_FEATURES.find((feature) => feature.id === "courtyard")!;
  return { point: compoundPoint(placement, bench.x, bench.z), facing: placement.halfTurn ? "north" : "south" };
}
