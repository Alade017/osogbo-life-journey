/** Internal facilities retain their authored IDs and local interactions, but share a city destination. */
const facilityParents: ReadonlyMap<string, string> = new Map([
  ["olaiya-fuel-pumps", "fuel-and-go"],
  ["olaiya-mini-mart", "fuel-and-go"],
  ["olaiya-atm", "meridian-bank"],
  ["olaiya-bank-lobby", "meridian-bank"],
  ["olaiya-adire-racks", "olaiya-adire-vats"],
  ["olaiya-market-stalls", "oja-oba-market"],
]);

export function resolveMapDestination(id: string): string {
  return facilityParents.get(id) ?? id;
}

const infrastructureIds: ReadonlySet<string> = new Set(["oke-fia-flyover"]);

export function isMapInfrastructure(id: string): boolean {
  return infrastructureIds.has(id);
}

export function isIndependentMapDestination(id: string): boolean {
  return !facilityParents.has(id) && !isMapInfrastructure(id);
}
