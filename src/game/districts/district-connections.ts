import type { DistrictExit, DistrictLayout, DistrictRoad } from "./district-layout";

const opposite: Record<DistrictExit["edge"], DistrictExit["edge"]> = {
  north: "south", south: "north", east: "west", west: "east",
};

export function exitRoad(layout: DistrictLayout, exit: DistrictExit): DistrictRoad | null {
  const axis = exit.edge === "north" || exit.edge === "south" ? "vertical" : "horizontal";
  const matches = layout.roads.filter((road) => road.axis === axis &&
    Number.isFinite(road.widthM) && road.widthM > 0 &&
    Math.abs(exit.offsetM - road.offsetM) < road.widthM / 2);
  return matches.length === 1 ? matches[0]! : null;
}

/** Checks local portal contracts, not geographic adjacency or global road alignment. */
export function resolveDistrictConnection(source: DistrictLayout, exit: DistrictExit, target: DistrictLayout, requiredWidthM: number) {
  if (!Number.isFinite(requiredWidthM) || requiredWidthM <= 0 ||
      source.slug === target.slug || exit.toDistrict !== target.slug ||
      !source.exits.some((entry) => entry === exit)) return null;
  const returns = target.exits.filter((entry) => entry.toDistrict === source.slug &&
    entry.edge === opposite[exit.edge]);
  if (returns.length !== 1) return null;
  const arrival = returns[0]!;
  const fromRoad = exitRoad(source, exit);
  const toRoad = exitRoad(target, arrival);
  if (!fromRoad || !toRoad) return null;
  const widthM = Math.min(
    fromRoad.widthM - 2 * Math.abs(exit.offsetM - fromRoad.offsetM),
    toRoad.widthM - 2 * Math.abs(arrival.offsetM - toRoad.offsetM),
  );
  if (widthM < requiredWidthM) return null;
  return { exit, arrival, fromRoad, toRoad, widthM };
}
