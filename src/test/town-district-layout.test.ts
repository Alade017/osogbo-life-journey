import { describe, expect, it } from "vitest";
import town from "@/data/osogbo-town.json";
import { districtContainsCell } from "@/lib/osogbo-districts";
import { estateHomes } from "@/components/map/atlas-parcels";
import {
  atlasDistrictContains,
  atlasDistricts,
  atlasLandmarkPosition,
  atlasRiverDistance,
  districtBillboards,
} from "@/components/map/atlas-geography";
import {
  residentialStreetFrontage,
  townResidentialLayout,
} from "@/components/map/town-residential-layout";

describe("district housing composition", () => {
  const rows = ["rrrrrrrrr", "ggggggggg", "rrrrrrrrr", "ggggggggg", "rrrrrrrrr"];
  const districts = [
    { id: "market", theme: "market", gridArea: { x: 0, z: 1, width: 4, depth: 1 } },
    { id: "ogo-oluwa", theme: "residential", gridArea: { x: 4, z: 1, width: 5, depth: 1 } },
    { id: "south", theme: "residential", gridArea: { x: 0, z: 3, width: 4, depth: 1 } },
    { id: "garden", theme: "leisure", gridArea: { x: 4, z: 3, width: 5, depth: 1 } },
  ];
  const input = { rows, districts, buildings: [], landmarks: [], cell: 3.6 };
  it("gives each district scenery before filling the remaining budget", () => {
    const homes = townResidentialLayout({ ...input, limit: 4 });
    expect(new Set(homes.map((h) => h.districtId)).size).toBe(4);
    expect(homes.find((h) => h.districtId === "market")?.style).toBe("terrace");
    expect(homes.find((h) => h.districtId === "ogo-oluwa")?.style).toBe("apartment");
    expect(homes.find((h) => h.districtId === "garden")?.style).toBe("compound");
  });
  it("faces each building toward an actual nearby road and preserves garden gaps", () => {
    for (const home of townResidentialLayout(input)) {
      const dx = Math.round(Math.sin(home.rotation)),
        dz = Math.round(Math.cos(home.rotation));
      expect(rows[home.z + dz]?.[home.x + dx] === "r").toBe(true);
      if (home.districtId === "garden") expect((home.x + home.z) % 3).toBe(0);
    }
  });
  it("does not face a road through an intervening building or grass cell", () => {
    expect(residentialStreetFrontage(["ggg", "ggg", "ggg", "grg"], 1, 1)).toBeUndefined();
    expect(residentialStreetFrontage(["ggg", "ggr", "ggg"], 1, 1)?.rotation).toBe(Math.PI / 2);
  });
  it("respects empty budgets and leaves unassigned district margins open", () => {
    expect(townResidentialLayout({ ...input, limit: 0 })).toEqual([]);
    expect(
      townResidentialLayout({ ...input, districts: [districts[0]!] }).every(
        (h) => h.z === 1 && h.x < 4,
      ),
    ).toBe(true);
  });
  it("preserves explicit house plots while distributing scenery", () => {
    const reservedCells = [
      [1, 1],
      [4, 1],
    ];
    const homes = townResidentialLayout({ ...input, reservedCells });
    expect(homes.every((h) => !reservedCells.some(([x, z]) => h.x === x && h.z === z))).toBe(true);
  });
});

describe("authored estate scenery", () => {
  it("uses actual district boundaries and avoids roads and reserved plots", () => {
    const homes = estateHomes();
    expect(homes.length).toBeGreaterThan(0);
    const keys = new Set<string>();
    for (const home of homes) {
      const x = Math.round(home.x),
        z = Math.round(home.z);
      const district = town.districts.find((item) => item.id === home.districtId);
      expect(district && districtContainsCell(district, x, z)).toBe(true);
      expect(town.grid.rows[z]?.[x]).toBe("g");
      expect(home.rotation).toBe(residentialStreetFrontage(town.grid.rows, x, z)?.rotation);
      expect(
        [
          ...town.grid.plotCells,
          ...town.grid.waterCells,
          ...town.grid.treeCells,
          ...town.grid.carCells,
        ].some(([px, pz]) => px === x && pz === z),
      ).toBe(false);
      const key = `${x}:${z}`;
      expect(keys.has(key)).toBe(false);
      keys.add(key);
    }
    expect(homes.filter((home) => home.x >= 33 && home.z >= 9).length).toBeGreaterThan(0);
    expect(
      homes
        .filter((home) => home.x >= 33 && home.z >= 9)
        .every((home) => home.districtId === "isale-aro"),
    ).toBe(true);
  });
});

it("places one billboard and its venues inside each geographic atlas district", () => {
  const boards = districtBillboards();
  expect(boards).toHaveLength(10);
  expect(boards.map(({ districtId }) => districtId)).toEqual(town.districts.map(({ id }) => id));
  for (const district of atlasDistricts) {
    const board = boards.find(({ districtId }) => districtId === district.id)!;
    expect(atlasDistrictContains(district, board)).toBe(true);
    expect(atlasRiverDistance(board)).toBeGreaterThanOrEqual(0.72);
    const locations = town.landmarks.filter(({ districtId }) => districtId === district.id);
    const sites = locations.map(({ id, grid }) => atlasLandmarkPosition(id, grid));
    expect(new Set([...sites, board].map(({ x, z }) => `${x},${z}`)).size).toBe(sites.length + 1);
    for (const site of sites) {
      expect(atlasDistrictContains(district, site)).toBe(true);
      expect(atlasRiverDistance(site)).toBeGreaterThanOrEqual(0.72);
    }
  }
});

it("uses a north-up geographic layout without changing route identities", () => {
  const district = (id: string) => atlasDistricts.find((entry) => entry.id === id)!;
  expect(district("oke-fia").z).toBeLessThan(district("olaiya").z);
  expect(district("old-garage").z).toBeLessThan(district("olaiya").z);
  expect(district("oke-baale").x).toBeGreaterThan(district("oja-oba").x);
  expect(district("riverside").z).toBeGreaterThan(district("oja-oba").z);
  expect(district("abere-ring-road").z).toBeGreaterThan(district("ogo-oluwa").z);
  const mosque = town.landmarks.find(({ id }) => id === "mosque-square")!;
  expect(mosque.locationSlug).toBe("osogbo-central-mosque");
  expect(atlasLandmarkPosition(mosque.id, mosque.grid)).not.toEqual(mosque.grid);
});

it("matches the 10-district masterplan ordering and geographic relationships", () => {
  const districts = [...atlasDistricts].sort((a, b) => a.mapIndex - b.mapIndex);
  expect(districts.map(({ mapIndex }) => mapIndex)).toEqual([1,2,3,4,5,6,7,8,9,10]);
  expect(new Set(districts.map(({ subtitle }) => subtitle)).size).toBe(10);
  const district = (id: string) => atlasDistricts.find((entry) => entry.id === id)!;
  expect(district("isale-aro").x).toBeLessThan(district("olaiya").x);
  expect(district("riverside").x).toBeLessThan(district("abere-ring-road").x);
  expect(district("riverside").x).toBeLessThan(district("oke-baale").x);
  expect(district("abere-ring-road").x).toBeGreaterThan(district("ogo-oluwa").x);
});

it("uses the ten blueprint names for the district overview labels", () => {
  const districts = [...atlasDistricts].sort((a, b) => a.mapIndex - b.mapIndex);
  expect(districts.map(({ mapName }) => mapName)).toEqual([
    "Olaiya",
    "Oja-Oba",
    "Oke-Fia",
    "Old Garage",
    "Isale-Aro",
    "Ogo-Oluwa",
    "Riverside",
    "Ota-Efun & Testing Ground",
    "Oke-Baale",
    "Abere & Ring Road",
  ]);
});
