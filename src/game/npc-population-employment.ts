import town from "@/data/osogbo-town.json";
import { populationSeed, type PopulationIdentity } from "./npc-population";
import { careerPathForJob } from "@/lib/career-rules";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";
import { venueWorkFixtureKinds } from "./npc-population-venue";

/**
 * Normalized read-only view of an ordinary job catalogue row.
 * The caller must source these values from the existing job catalogue; this module
 * does not duplicate job prices, workplaces, or shift windows.
 */
export type PopulationEmployment = Readonly<{
  jobId: string;
  jobSlug: string;
  jobTitle: string;
  salary: number;
  locationId: string;
  locationSlug: string;
  placeSlug: string;
  districtId: string;
  landmarkId: string;
  shiftStartHour: number;
  shiftEndHour: number;
  durationMinutes: number;
}>;

export type NpcEmploymentJobDefinition = Readonly<{
  id: string;
  slug: string;
  name: string;
  category: string | null;
  locationId: string | null;
  landmarkId: string | null;
  districtId: string | null;
  locationSlug: string | null;
  placeSlug: string | null;
  salary: number;
  shiftStartHour: number;
  shiftEndHour: number;
  durationMinutes: number;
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
 * Assignment is deterministic and category-compatible; salary and workplace always come from live catalogue rows.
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

function jobMatchesPopulationCategory(npc: PopulationIdentity, category: string | null): boolean {
  if (!category) return false;
  if (npc.category === "transport") return category === "transportation" || category === "transport";
  if (npc.category === "public-service") return category === "services" || category === "public-service";
  if (npc.category === "worker") return category !== "transportation" && category !== "transport" &&
    category !== "public-service" && category !== "services" && category !== "healthcare";
  return false;
}

/** Assigns generated workers from the current ordinary jobs catalogue.
 * Career-path jobs, inactive jobs, incomplete workplace links and invalid salaries are excluded.
 */
export function assignPopulationEmployment(
  population: readonly PopulationIdentity[],
  jobs: readonly NpcEmploymentJobDefinition[],
): readonly PopulationIdentity[] {
  const landmarks = new Map(town.landmarks.flatMap((landmark) =>
    landmark.locationSlug && landmark.grid && landmark.districtId
      ? [[landmark.locationSlug, landmark] as const]
      : [],
  ));
  const workplaceSupport = new Map<string, boolean>();
  const hasMountedWorkplace = (locationSlug: string) => {
    const cached = workplaceSupport.get(locationSlug);
    if (cached !== undefined) return cached;
    const design = getLocationVenueDesign(locationSlug, locationSlug);
    const sceneKind = resolveVenueScene(locationSlug, design);
    const fixtureKinds = venueWorkFixtureKinds(sceneKind);
    const mountedByCurrentVenueScene = sceneKind === "market" ||
      sceneKind === "workplace" || sceneKind === "retail";
    const supported = mountedByCurrentVenueScene && fixtureKinds.length > 0 &&
      design.fixtures.some((fixture) => fixtureKinds.includes(fixture.kind));
    workplaceSupport.set(locationSlug, supported);
    return supported;
  };
  const eligible = jobs.filter((job) =>
    job.isAvailable && !job.careerPathSlug &&
    Number.isSafeInteger(job.salary) && job.salary > 0 &&
    job.id.trim() && job.slug.trim() && job.name.trim() &&
    job.locationId && job.locationSlug && job.placeSlug && job.districtId &&
    hasMountedWorkplace(job.locationSlug) &&
    landmarks.get(job.locationSlug)?.id === job.landmarkId &&
    landmarks.get(job.locationSlug)?.districtId === job.districtId &&
    Number.isInteger(job.shiftStartHour) && job.shiftStartHour >= 0 && job.shiftStartHour <= 23 &&
    Number.isInteger(job.shiftEndHour) && job.shiftEndHour >= 1 && job.shiftEndHour <= 24 &&
    job.shiftStartHour < job.shiftEndHour &&
    Number.isInteger(job.durationMinutes) && job.durationMinutes > 0 &&
    job.shiftStartHour * 60 + job.durationMinutes <= 1440,
  ).sort((a, b) => a.slug.localeCompare(b.slug));

  return population.map((npc) => {
    if (npc.source !== "generated" || !["worker", "transport", "public-service"].includes(npc.category)) return npc;
    const candidates = eligible.filter((job) => jobMatchesPopulationCategory(npc, job.category));
    const local = candidates.filter((job) => job.districtId === npc.homeDistrictId);
    const pool = local.length ? local : candidates;
    if (!pool.length) return npc;
    const job = pool[populationSeed(npc.id + ":employment") % pool.length]!;
    return {
      ...npc,
      employment: {
        jobId: job.id,
        jobSlug: job.slug,
        jobTitle: job.name,
        salary: job.salary,
        locationId: job.locationId!,
        locationSlug: job.locationSlug!,
        placeSlug: job.placeSlug!,
        districtId: job.districtId!,
        landmarkId: job.landmarkId!,
        shiftStartHour: job.shiftStartHour,
        shiftEndHour: job.shiftEndHour,
      durationMinutes: job.durationMinutes,
      },
    };
  });
}

/** Converts existing Supabase catalogue snapshots into the normalized employment contract. */
export function populationEmploymentJobsFromCatalog(
  jobRows: readonly unknown[],
  locationRows: readonly unknown[],
  placeRows: readonly unknown[],
): readonly NpcEmploymentJobDefinition[] {
  const locations = new Map<string, { slug: string }>();
  for (const raw of locationRows) {
    if (!raw || typeof raw !== "object") continue;
    const row = raw as Record<string, unknown>;
    if (typeof row.id === "string" && typeof row.slug === "string") locations.set(row.id, { slug: row.slug });
  }
  const places = new Map<string, { slug: string; locationId: string | null }>();
  const placeCountsByLocation = new Map<string, number>();
  for (const raw of placeRows) {
    if (!raw || typeof raw !== "object") continue;
    const row = raw as Record<string, unknown>;
    if (typeof row.id === "string" && typeof row.slug === "string") {
      const locationId = typeof row.location_id === "string" ? row.location_id : null;
      places.set(row.id, { slug: row.slug, locationId });
      if (locationId) placeCountsByLocation.set(locationId, (placeCountsByLocation.get(locationId) ?? 0) + 1);
    }
  }
  const landmarks = new Map(town.landmarks.flatMap((landmark) =>
    landmark.locationSlug && landmark.grid && landmark.districtId
      ? [[landmark.locationSlug, landmark] as const]
      : [],
  ));
  return jobRows.flatMap((raw) => {
    if (!raw || typeof raw !== "object") return [];
    const row = raw as Record<string, unknown>;
    const id = typeof row.id === "string" ? row.id : "";
    const slug = typeof row.slug === "string" ? row.slug : "";
    const locationId = typeof row.location_id === "string" ? row.location_id : null;
    const placeId = typeof row.place_id === "string" ? row.place_id : null;
    const location = locationId ? locations.get(locationId) : undefined;
    const place = placeId ? places.get(placeId) : undefined;
    const landmark = location ? landmarks.get(location.slug) : undefined;
    if (!id || !slug || !locationId || !location || !place || place.locationId !== locationId ||
        placeCountsByLocation.get(locationId) !== 1 || !landmark) return [];
    return [{
      id,
      slug,
      name: typeof row.name === "string" ? row.name : "",
      category: typeof row.category === "string" ? row.category : null,
      locationId,
      landmarkId: landmark.id,
      locationSlug: location.slug,
      placeSlug: place.slug,
      districtId: landmark.districtId,
      salary: typeof row.salary === "number" ? row.salary : 0,
      shiftStartHour: typeof row.shift_start_hour === "number" ? row.shift_start_hour : -1,
      shiftEndHour: typeof row.shift_end_hour === "number" ? row.shift_end_hour : -1,
      durationMinutes: typeof row.duration_minutes === "number" ? row.duration_minutes : 0,
      isAvailable: row.is_available === true,
      careerPathSlug: careerPathForJob(slug),
    } satisfies NpcEmploymentJobDefinition];
  });
}
