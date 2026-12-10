import geography from "@/data/osogbo-atlas-geography.json";
import town from "@/data/osogbo-town.json";
import type { TownInfillHome } from "./town-residential-layout";

type Coordinate = { x: number; z: number };
type DistrictShape = Coordinate & { width: number; depth: number; anchor?: string; mapIndex: number; subtitle: string; mapName: string };
const shapes: Record<string, DistrictShape> = geography.districts;

// Illustration coordinates are separate from the authored travel and neighbourhood grids.
// Relative positions follow the 2019 built-up area map and the UNESCO grove town map.
// District spreads and the simplified river line are compressed for the game's overview.
export const atlasDistricts = town.districts.map((district) => ({
  ...district,
  ...shapes[district.id]!,
}));

export const atlasRiverLabel = geography.riverLabel as [number, number];

export function atlasRiverDistance({ x, z }: Coordinate) {
  return Math.min(
    ...geography.river.slice(1).map(([nextX, nextZ], index) => {
      const [startX, startZ] = geography.river[index]!;
      const dx = nextX! - startX!;
      const dz = nextZ! - startZ!;
      const progress = Math.max(
        0,
        Math.min(1, ((x - startX!) * dx + (z - startZ!) * dz) / (dx * dx + dz * dz)),
      );
      return Math.hypot(x - startX! - dx * progress, z - startZ! - dz * progress);
    }),
  );
}

export function atlasDistrictContains(district: DistrictShape, site: Coordinate, scale = 1) {
  return (
    Math.hypot(
      (site.x - district.x) / (district.width * 0.5),
      (site.z - district.z) / (district.depth * 0.5),
    ) <= scale
  );
}

const positions = new Map<string, Coordinate>();
const boardSites: { districtId: string; name: string; x: number; z: number }[] = [];
const homes: TownInfillHome[] = [];

for (const district of atlasDistricts) {
  const places = town.landmarks.filter((place) => place.districtId === district.id);
  const primary = places.find((place) => place.id === district.anchor);
  const otherPlaces = places.filter((place) => place !== primary);
  const candidates: Coordinate[] = [];
  for (let row = -3; row <= 3; row++) {
    for (let column = -4; column <= 4; column++) {
      const site = {
        x: district.x + (column + (Math.abs(row) % 2) * 0.5) * 1.12,
        z: district.z + row * 0.95,
      };
      if (atlasDistrictContains(district, site, 0.96) && atlasRiverDistance(site) >= 0.72) {
        candidates.push(site);
      }
    }
  }
  const distance = (site: Coordinate, x: number, z: number) => Math.hypot(site.x - x, site.z - z);
  const reserveNearest = (x: number, z: number) => {
    candidates.sort((a, b) => distance(a, x, z) - distance(b, x, z));
    const site = candidates.shift();
    if (!site) throw new Error("Missing illustrated atlas position in " + district.id);
    return site;
  };
  if (primary) positions.set(primary.id, reserveNearest(district.x, district.z - 0.95));
  const board = reserveNearest(
    district.x + district.width * 0.28,
    district.z + district.depth * 0.26,
  );
  boardSites.push({ districtId: district.id, name: district.name, ...board });
  for (const place of otherPlaces)
    positions.set(place.id, reserveNearest(district.x, district.z - 0.35));

  candidates
    .filter((site) => distance(site, district.x, district.z) >= 1.3)
    .slice(0, district.theme === "residential" ? 4 : 2)
    .forEach((site, index) => {
      homes.push({
        ...site,
        districtId: district.id,
        style: district.theme === "residential" && index % 2 ? "terrace" : "compound",
        floors: 1,
        rotation: Math.PI / 2,
      });
    });
}

export function atlasLandmarkPosition(id: string, grid: Coordinate) {
  return positions.get(id) ?? grid;
}

export function districtBillboards() {
  return boardSites;
}

export const atlasHomes: readonly TownInfillHome[] = homes;
