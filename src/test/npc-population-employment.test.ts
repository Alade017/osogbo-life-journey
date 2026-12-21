import { describe, expect, it } from "vitest";
import { NPC_POPULATION } from "@/game/npc-population";
import {
  assignPopulationEmployment,
  populationEmploymentJobsFromCatalog,
  type NpcEmploymentJobDefinition,
} from "@/game/npc-population-employment";

const jobs: readonly NpcEmploymentJobDefinition[] = [
  {
    id: "job-market", slug: "market-sales-assistant", name: "Market Sales Assistant",
    category: "retail", locationId: "market-location", locationSlug: "oja-oba",
    placeSlug: "market-stall", districtId: "oja-oba", landmarkId: "oja-oba-market",
    salary: 3500, shiftStartHour: 8, shiftEndHour: 17, durationMinutes: 240, isAvailable: true, careerPathSlug: null,
  },
  {
    id: "job-transport", slug: "transport-worker", name: "Transport Worker",
    category: "transportation", locationId: "terminal-location", locationSlug: "transit-park",
    placeSlug: "transit-terminal", districtId: "old-garage", landmarkId: "transit-park",
    salary: 5000, shiftStartHour: 6, shiftEndHour: 18, durationMinutes: 240, isAvailable: true, careerPathSlug: null,
  },
  {
    id: "job-public", slug: "public-officer", name: "Public Service Officer",
    category: "services", locationId: "civic-location", locationSlug: "civic-court",
    placeSlug: "civic-court-place", districtId: "abere-ring-road", landmarkId: "civic-court",
    salary: 7000, shiftStartHour: 8, shiftEndHour: 16, durationMinutes: 240, isAvailable: true, careerPathSlug: null,
  },
  {
    id: "job-closed", slug: "closed-job", name: "Closed", category: "retail",
    locationId: "market-location", locationSlug: "oja-oba", placeSlug: "market-stall",
    districtId: "oja-oba", landmarkId: "oja-oba-market", salary: 9000,
    shiftStartHour: 8, shiftEndHour: 17, durationMinutes: 240, isAvailable: false, careerPathSlug: null,
  },
  {
    id: "job-invalid", slug: "invalid-job", name: "Invalid", category: "retail",
    locationId: "market-location", locationSlug: "oja-oba", placeSlug: "market-stall",
    districtId: "oja-oba", landmarkId: "oja-oba-market", salary: 0,
    shiftStartHour: 8, shiftEndHour: 17, durationMinutes: 240, isAvailable: true, careerPathSlug: null,
  },
];

describe("NPC employment assignments", () => {
  it("assigns stable jobs only from available salary-backed catalogue rows", () => {
    const first = assignPopulationEmployment(NPC_POPULATION, jobs);
    const second = assignPopulationEmployment(NPC_POPULATION, jobs);
    expect(first).toEqual(second);
    for (const npc of first.filter((item) => item.source === "generated" &&
      ["worker", "transport", "public-service"].includes(item.category))) {
      if (!npc.employment) continue;
      expect(npc.employment.salary).toBeGreaterThan(0);
      expect(jobs.some((job) => job.id === npc.employment!.jobId &&
        job.salary === npc.employment!.salary && job.isAvailable)).toBe(true);
    }
    expect(first.some((npc) => npc.category === "worker" && npc.employment?.jobSlug === "market-sales-assistant")).toBe(true);
    expect(first.some((npc) => npc.category === "transport" && npc.employment?.jobSlug === "transport-worker")).toBe(false);
    expect(first.some((npc) => npc.category === "public-service" && npc.employment?.jobSlug === "public-officer")).toBe(false);
  });

  it("normalizes live job, location and place rows without inventing workplace data", () => {
    const normalized = populationEmploymentJobsFromCatalog(
      [{
        id: "job-live", slug: "live-market-job", name: "Market Worker", category: "retail",
        location_id: "market-location", place_id: "market-place", salary: 3600,
        shift_start_hour: 8, shift_end_hour: 17, duration_minutes: 240, is_available: true,
      }],
      [{ id: "market-location", slug: "oja-oba" }],
      [{ id: "market-place", slug: "market-stall", location_id: "market-location" }],
    );
    expect(normalized).toHaveLength(1);
    expect(normalized[0]).toMatchObject({
      id: "job-live", locationSlug: "oja-oba", placeSlug: "market-stall",
      landmarkId: "oja-oba-market", districtId: "oja-oba", durationMinutes: 240,
    });
    expect(populationEmploymentJobsFromCatalog(
      [{ id: "ambiguous", slug: "ambiguous", name: "Ambiguous", location_id: "market-location",
        place_id: "market-place", salary: 3600, shift_start_hour: 8, shift_end_hour: 17,
        duration_minutes: 240, is_available: true }],
      [{ id: "market-location", slug: "oja-oba" }],
      [
        { id: "market-place", slug: "market-stall", location_id: "market-location" },
        { id: "other-place", slug: "other-stall", location_id: "market-location" },
      ],
    )).toEqual([]);
    expect(populationEmploymentJobsFromCatalog(
      [{ id: "bad", slug: "bad", name: "Bad", location_id: "market-location",
        place_id: "wrong-place", salary: 3600, shift_start_hour: 8, shift_end_hour: 17,
        duration_minutes: 240, is_available: true }],
      [{ id: "market-location", slug: "oja-oba" }],
      [{ id: "market-place", slug: "market-stall", location_id: "market-location" }],
    )).toEqual([]);
  });

  it("does not assign authored NPCs, residents, career jobs or incomplete workplace rows", () => {
    const invalid = jobs.map((job) => ({ ...job, careerPathSlug: job.slug === "market-sales-assistant" ? "retail" : job.careerPathSlug }));
    const result = assignPopulationEmployment(NPC_POPULATION, invalid);
    expect(result.filter((npc) => npc.source !== "generated").every((npc) => !npc.employment)).toBe(true);
    expect(result.filter((npc) => npc.category === "resident").every((npc) => !npc.employment)).toBe(true);
    expect(result.filter((npc) => npc.category === "worker").every((npc) => !npc.employment)).toBe(true);
  });
});
