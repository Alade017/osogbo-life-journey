import { describe, expect, it } from "vitest";
import town from "@/data/osogbo-town.json";
import { districtContainsCell } from "@/lib/osogbo-districts";
import { estateHomes } from "@/components/map/atlas-parcels";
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
