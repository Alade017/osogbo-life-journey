/** Internal facilities retain their authored IDs and local interactions, but share a city destination. */
const facilityParents: ReadonlyMap<string, string> = new Map([
  ["olaiya-fuel-pumps", "fuel-and-go"],
  ["olaiya-mini-mart", "fuel-and-go"],
]);

export function resolveMapDestination(id: string): string {
  return facilityParents.get(id) ?? id;
}

export function isIndependentMapDestination(id: string): boolean {
  return !facilityParents.has(id);
}
