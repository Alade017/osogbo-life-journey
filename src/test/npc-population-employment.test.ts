import { describe, expect, it } from "vitest";
import { NPC_POPULATION } from "@/game/npc-population";
import { assignPopulationEmployment } from "@/game/npc-population-employment";

const locations = [
  { id: "market-location", slug: "oja-oba" },
  { id: "terminal-location", slug: "transit-park" },
  { id: "civic-location", slug: "civic-court" },
];
const jobs = [
  { id: "job-market", slug: "market-sales-assistant", name: "Market Sales Assistant", salary: 3500,
    location_id: "market-location", is_available: true, category: "retail" },
  { id: "job-transport", slug: "transport-worker", name: "Transport Worker", salary: 5000,
    location_id: "terminal-location", is_available: true, category: "transportation" },
  { id: "job-public", slug: "public-officer", name: "Public Service Officer", salary: 7000,
    location_id: "civic-location", is_available: true, category: "services" },
  { id: "job-closed", slug: "closed-job", name: "Closed", salary: 9000,
    location_id: "market-location", is_available: false, category: "retail" },
  { id: "job-invalid", slug: "invalid-job", name: "Invalid", salary: 0,
    location_id: "market-location", is_available: true, category: "retail" },
] as const;

describe("NPC employment assignments", () => {
  it("assigns stable jobs only from available salary-backed catalogue rows", () => {
    const first = assignPopulationEmployment(NPC_POPULATION, jobs, locations);
    const second = assignPopulationEmployment(NPC_POPULATION, jobs, locations);
    expect(first).toEqual(second);
    for (const npc of first.filter((item) => item.source === "generated" &&
      ["worker", "transport", "public-service"].includes(item.category))) {
      if (!npc.employment) continue;
      expect(npc.employment.salary).toBeGreaterThan(0);
      expect(jobs.some((job) => job.id === npc.employment!.jobId &&
        job.salary === npc.employment!.salary && job.is_available)).toBe(true);
      expect(locations.some((location) => location.id === npc.employment!.locationId &&
        location.slug === npc.employment!.locationSlug)).toBe(true);
    }
  });
  it("does not assign authored NPCs or residents and rejects missing workplace metadata", () => {
    const noLocation = jobs.map((job) => ({ ...job, location_id: null }));
    const result = assignPopulationEmployment(NPC_POPULATION, noLocation, locations);
    expect(result.filter((npc) => npc.source !== "generated").every((npc) => !npc.employment)).toBe(true);
    expect(result.filter((npc) => npc.category === "resident").every((npc) => !npc.employment)).toBe(true);
  });
});
