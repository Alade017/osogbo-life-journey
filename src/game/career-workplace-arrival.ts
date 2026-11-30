import { COMMUTE_ARRIVAL_PX } from "./commute-route";
import type { WorldPoint } from "./neighborhood-model";
import { playableDistrictForLocation } from "./playable-district";

export type WorkplaceArrival = { locationId: string; atEntrance: boolean };
type LocationRecord = NonNullable<Parameters<typeof playableDistrictForLocation>[0]>;

/**
 * Only require a physical approach when an authored/generated work entrance exists.
 * This is a client-side gameplay rule. The server (start_career_shift, perform_job) checks that
 * the character is at the job's location, not at its entrance, because it has no position model.
 */
export function requiresWorkplaceApproach(location: LocationRecord | undefined): boolean {
  return !!playableDistrictForLocation(location)?.area.objects.some(
    (object) => object.kind === "work",
  );
}

export function canUseWorkplaceEntrance(
  locationId: string | null | undefined,
  requiresApproach: boolean,
  arrival?: WorkplaceArrival,
): boolean {
  return (
    !requiresApproach || (!!locationId && arrival?.locationId === locationId && arrival.atEntrance)
  );
}

export function workplaceApproachHref(slug: string): string {
  return "/neighborhood?" + new URLSearchParams({ workplace: slug }).toString();
}

/** Match the collision-aware route planner's arrival radius, in scene coordinates. */
export function atCareerEntrance(
  position: WorldPoint | null,
  entrance: WorldPoint | null,
): boolean {
  return (
    !!position &&
    !!entrance &&
    Math.hypot(position.x - entrance.x, position.y - entrance.y) <= COMMUTE_ARRIVAL_PX
  );
}
