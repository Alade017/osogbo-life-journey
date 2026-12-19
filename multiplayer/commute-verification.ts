/** A career_shifts row as the server reads it for a commute request. */
export type CommuteShiftRow = {
  id: string;
  character_id: string;
  location_id: string;
  status: string;
};

export type CommuteVerdict = { ok: true } | { ok: false; reason: string };

/**
 * Decides whether a shift may start a commute. Pure, so the room can call it with the row it read
 * through the service-role client and tests can call it directly.
 */
export function verifyCommuteShift(
  shift: CommuteShiftRow | null,
  expected: { characterId: string; locationId: string },
): CommuteVerdict {
  // The same message covers a missing shift and another character's shift, so ids cannot be probed.
  if (!shift || shift.character_id !== expected.characterId) {
    return { ok: false, reason: "That shift could not be found." };
  }
  if (shift.status !== "active") {
    return { ok: false, reason: "This shift is no longer active." };
  }
  if (shift.location_id !== expected.locationId) {
    return { ok: false, reason: "Your shift is in a different neighbourhood." };
  }
  return { ok: true };
}

/** The current job row the server reads for a Go to work request. */
export type JobCommuteRow = {
  is_current: boolean;
  jobs: {
    location_id: string;
    shift_start_hour: number;
    shift_end_hour: number;
    is_available: boolean;
    career_path_slug: string | null;
  } | null;
};

/**
 * Decides whether the character may walk to their workplace now. Walking needs no shift, but it is
 * only allowed for a current career job in this neighbourhood, during its shift hours.
 */
export function verifyJobCommute(
  row: JobCommuteRow | null,
  worldHour: number,
  neighbourhoodLocationId: string,
): CommuteVerdict {
  const job = row?.jobs;
  if (!row?.is_current || !job || !job.career_path_slug)
    return { ok: false, reason: "You do not have a career job to go to." };
  if (!job.is_available) return { ok: false, reason: "Your workplace is closed." };
  if (job.location_id !== neighbourhoodLocationId)
    return { ok: false, reason: "Your workplace is in a different neighbourhood." };
  if (
    !Number.isInteger(worldHour) ||
    worldHour < job.shift_start_hour ||
    worldHour >= job.shift_end_hour
  )
    return { ok: false, reason: `Work starts at ${job.shift_start_hour}:00.` };
  return { ok: true };
}
