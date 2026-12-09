import { describe, expect, it } from "vitest";
import { OGO_OLUWA_AREA } from "@/game/ogo-oluwa-neighborhood";
import { neighborhoodAreaForLocation } from "@/game/neighborhood-model";
import { neighborhoodRoadComponents } from "@/game/neighborhood-navigation";

describe("Ogo-Oluwa blueprint", () => {
  it("uses the authored area and preserves one connected street network", () => {
    const area = neighborhoodAreaForLocation({ slug: OGO_OLUWA_AREA.slug });
    expect(area.roads).toBe(OGO_OLUWA_AREA.roads);
    expect(neighborhoodRoadComponents(area)).toHaveLength(1);
    expect(area.roads?.some((road) => road.id === "baruwa-street")).toBe(true);
    expect(area.roads?.some((road) => road.id === "gbongan-osogbo-road")).toBe(true);
  });

  it("provides multiple residential blocks and the existing commercial frontages", () => {
    const obstacles = OGO_OLUWA_AREA.obstacles ?? [];
    expect(obstacles.filter((item) => item.kind === "compound").length).toBeGreaterThan(10);
    for (const id of ["cedar-bank", "osun-mall", "lantern-club", "harvest-tech-hub"]) {
      expect(obstacles.filter((item) => item.id === id)).toHaveLength(1);
    }
    expect(new Set(obstacles.map((item) => item.id)).size).toBe(obstacles.length);
  });

  it("reserves a playable compound and its street access", () => {
    const area = neighborhoodAreaForLocation({ slug: OGO_OLUWA_AREA.slug });
    expect(area.residentialCompound).toBeDefined();
    expect(area.paths?.some((path) => path.id === "residential-gate-access")).toBe(true);
  });
});
