import { describe, expect, it } from "vitest";
import { buildNpcPopulation } from "@/game/npc-population";
import {
  validateNpcEmploymentAssignments,
  type NpcEmploymentAssignment,
  type NpcEmploymentJobDefinition,
} from "@/game/npc-population-employment";

const population = buildNpcPopulation();
const worker = population.find((npc) => npc.source === "generated" && npc.category === "worker")!;
const job: NpcEmploymentJobDefinition = {
  slug: "market_sales_assistant",
  locationSlug: "oja-oba",
  placeSlug: "market-sales-stall",
  salary: 3500,
  shiftStartHour: 8,
  shiftEndHour: 17,
  isAvailable: true,
  careerPathSlug: null,
};
const assignment: NpcEmploymentAssignment = {
  npcId: worker.id,
  jobSlug: job.slug,
  workplaceLocationSlug: job.locationSlug!,
  workplacePlaceSlug: job.placeSlug!,
  compensationBasis: "per_verified_work_completion",
};

describe("NPC employment assignment contract", () => {
  it("accepts an explicit generated-NPC assignment matching an ordinary job catalogue row", () => {
    expect(validateNpcEmploymentAssignments(population, [job], [assignment])).toEqual({
      valid: true,
      errors: [],
    });
  });

  it("rejects role-based or unknown NPC references", () => {
    expect(
      validateNpcEmploymentAssignments(population, [job], [{ ...assignment, npcId: "authored-social-npc" }])
        .valid,
    ).toBe(false);
  });

  it("rejects workplaces that do not match the selected job", () => {
    const result = validateNpcEmploymentAssignments(population, [job], [
      { ...assignment, workplacePlaceSlug: "another-venue" },
    ]);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain(
      "Employment workplace does not match the job catalogue: market_sales_assistant.",
    );
  });

  it("rejects unavailable, unpriced, and career-path jobs", () => {
    const invalidJobs = [
      { ...job, isAvailable: false },
      { ...job, salary: 0 },
      { ...job, careerPathSlug: "retail" },
    ];
    for (const invalidJob of invalidJobs) {
      expect(validateNpcEmploymentAssignments(population, [invalidJob], [assignment]).valid).toBe(false);
    }
  });

  it("rejects duplicate assignments and duplicate job definitions", () => {
    expect(
      validateNpcEmploymentAssignments(population, [job], [assignment, assignment]).valid,
    ).toBe(false);
    expect(validateNpcEmploymentAssignments(population, [job, job], [assignment]).valid).toBe(false);
  });

  it("does not infer or require assignments for residents based on broad occupational labels", () => {
    expect(validateNpcEmploymentAssignments(population, [job], []).valid).toBe(true);
  });
});
