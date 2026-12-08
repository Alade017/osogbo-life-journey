import { compoundFeatures, type CompoundFeatureId } from "./residential-compound";
import { residentialCompoundNavigation, RESIDENTIAL_COMPOUND_SPAWN } from "./residential-compound-navigation";
import { compoundPoint, type CompoundPlacement } from "./residential-compound-placement";
import type { WorldPoint } from "./neighborhood-model";

const actions: Record<CompoundFeatureId, string> = {
  "home-entry": "Enter home",
  gate: "Go to street",
  courtyard: "Inspect seating",
  garage: "Inspect garage",
  water: "Inspect water point",
  drying: "Inspect drying area",
  wash: "Inspect wash area",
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
