import { bukaLocation } from "@/game/buka-compound";
import parcels from "@/data/osogbo-atlas-parcels.json";
import town from "@/data/osogbo-town.json";
import { districtContainsCell } from "@/lib/osogbo-districts";
import { residentialStreetFrontage, type TownInfillHome } from "./town-residential-layout";

const reservedEstateCells = new Set(
  [
    ...town.grid.plotCells,
    ...town.grid.waterCells,
    ...town.grid.treeCells,
    ...town.grid.carCells,
  ].map(([x, z]) => `${x}:${z}`),
);

/** Resolve estate scenery against the current district grid, not historical parcel labels. */
export function estateHomes(): TownInfillHome[] {
  const occupied = new Set<string>();
  return parcels.estates.flatMap((estate) =>
    Array.from({ length: estate.columns * estate.rows }, (_, i) => {
      const x = estate.x + (i % estate.columns);
      const z = estate.z + Math.floor(i / estate.columns);
      const gridX = Math.round(x);
      const gridZ = Math.round(z);
      const key = `${gridX}:${gridZ}`;
      const front = residentialStreetFrontage(town.grid.rows, gridX, gridZ);
      const district = town.districts.find((item) => districtContainsCell(item, gridX, gridZ));
      if (
        !district ||
        !front ||
        town.grid.rows[gridZ]?.[gridX] !== "g" ||
        reservedEstateCells.has(key) ||
        occupied.has(key)
      )
        return [];
      occupied.add(key);
      return [
        {
          x: gridX,
          z: gridZ,
          districtId: district.id,
          style: estate.style as TownInfillHome["style"],
          rotation: front.rotation,
          floors: estate.style === "apartment" ? 3 : 1,
        },
      ];
    }).flat(),
  );
}

export const atlasMarkets = new Set(["oja-oba-market"]);
const transit = new Set(["east-transit-terminal", "transit-park"]);
export const hasSignatureLandmark = (id: string) =>
  id === bukaLocation.id ||
  atlasMarkets.has(id) ||
  transit.has(id) ||
  id === "osogbo-township-stadium" ||
  id === "osun-mall" ||
  id === "olaiya-central";
