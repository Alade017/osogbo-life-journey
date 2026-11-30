import { playableDistrictForLocation } from "./playable-district";

export type WorkplaceArrival = { locationId: string; atEntrance: boolean };
type LocationRecord = NonNullable<Parameters<typeof playableDistrictForLocation>[0]>;

/** Only require a physical approach when an authored/generated work entrance exists. */
export function requiresWorkplaceApproach(location: LocationRecord | undefined): boolean {
  return !!playableDistrictForLocation(location)?.area.objects.some((object) => object.kind === "work");
}

export function canUseWorkplaceEntrance(
  locationId: string | null | undefined,
  requiresApproach: boolean,
  arrival?: WorkplaceArrival,
): boolean {
  return !requiresApproach || (!!locationId && arrival?.locationId === locationId && arrival.atEntrance);
}

export function workplaceApproachHref(slug: string): string {
  return "/neighborhood?" + new URLSearchParams({ workplace: slug }).toString();
}
