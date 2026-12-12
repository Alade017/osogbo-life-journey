import type { PopulationIdentity } from "./npc-population";

/**
 * Normalized read-only view of an ordinary job catalogue row.
 * The caller must source these values from the existing job catalogue; this module
 * does not duplicate job prices, workplaces, or shift windows.
 */
export type NpcEmploymentJobDefinition = Readonly<{
  slug: string;
  locationSlug: string | null;
  placeSlug: string | null;
  salary: number;
  shiftStartHour: number;
  shiftEndHour: number;
  isAvailable: boolean;
  /** Career-path jobs use a separate rank/shift payment model and are not eligible here. */
  careerPathSlug: string | null;
}>;

export type NpcEmploymentAssignment = Readonly<{
  npcId: string;
  jobSlug: string;
  workplaceLocationSlug: string;
  workplacePlaceSlug: string;
  /** One ordinary job-catalogue salary per independently verified work completion. */
  compensationBasis: "per_verified_work_completion";
}>;

export type NpcEmploymentValidation = Readonly<{
  valid: boolean;
  errors: readonly string[];
}>;

/**
 * Validates authored generated-NPC assignments against the live job catalogue.
 * It intentionally does not infer a job from PopulationIdentity.role/category.
 */
export function validateNpcEmploymentAssignments(
  population: readonly PopulationIdentity[],
  jobs: readonly NpcEmploymentJobDefinition[],
  assignments: readonly NpcEmploymentAssignment[],
): NpcEmploymentValidation {
  const errors: string[] = [];
  const generatedIds = new Set(
    population.filter((npc) => npc.source === "generated").map((npc) => npc.id),
  );
  const jobsBySlug = new Map<string, NpcEmploymentJobDefinition>();

  for (const job of jobs) {
    if (!job.slug.trim() || jobsBySlug.has(job.slug)) {
      errors.push(`Duplicate or invalid job slug: ${job.slug || "(empty)"}.`);
      continue;
    }
    jobsBySlug.set(job.slug, job);
  }

  const assignedNpcIds = new Set<string>();
  for (const assignment of assignments) {
    if (!generatedIds.has(assignment.npcId)) {
      errors.push(`Employment assignment references an unknown or non-generated NPC: ${assignment.npcId}.`);
      continue;
    }
    if (assignedNpcIds.has(assignment.npcId)) {
      errors.push(`NPC has more than one employment assignment: ${assignment.npcId}.`);
      continue;
    }
    assignedNpcIds.add(assignment.npcId);

    if (assignment.compensationBasis !== "per_verified_work_completion") {
      errors.push(`Unsupported compensation basis for NPC: ${assignment.npcId}.`);
    }

    const job = jobsBySlug.get(assignment.jobSlug);
    if (!job) {
      errors.push(`Unknown job slug for NPC ${assignment.npcId}: ${assignment.jobSlug}.`);
      continue;
    }
    if (!job.isAvailable) {
      errors.push(`Assigned job is unavailable: ${assignment.jobSlug}.`);
    }
    if (job.careerPathSlug) {
      errors.push(`Career-path jobs cannot use ordinary NPC work compensation: ${assignment.jobSlug}.`);
    }
    if (!Number.isSafeInteger(job.salary) || job.salary <= 0) {
      errors.push(`Job has no valid configured salary: ${assignment.jobSlug}.`);
    }
    if (
      !Number.isInteger(job.shiftStartHour) ||
      !Number.isInteger(job.shiftEndHour) ||
      job.shiftStartHour < 0 ||
      job.shiftStartHour > 23 ||
      job.shiftEndHour < 1 ||
      job.shiftEndHour > 24 ||
      job.shiftStartHour === job.shiftEndHour
    ) {
      errors.push(`Job has an invalid configured shift window: ${assignment.jobSlug}.`);
    }
    if (
      !job.locationSlug ||
      !job.placeSlug ||
      assignment.workplaceLocationSlug !== job.locationSlug ||
      assignment.workplacePlaceSlug !== job.placeSlug
    ) {
      errors.push(`Employment workplace does not match the job catalogue: ${assignment.jobSlug}.`);
    }
  }

  return { valid: errors.length === 0, errors };
}
