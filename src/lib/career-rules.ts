export type CareerRank = {
  path_slug: string;
  level: number;
  title: string;
  salary: number;
  required_shifts: number;
  required_skill_level: number;
  steps: [string, string, string];
};

export function nextCareerStep(completed: number): number | null {
  return Number.isInteger(completed) && completed >= 0 && completed < 3 ? completed + 1 : null;
}

export function canPromoteCareer(
  currentLevel: number,
  completedShifts: number,
  skillLevel: number,
  nextRank: CareerRank | undefined,
): boolean {
  return (
    !!nextRank &&
    nextRank.level === currentLevel + 1 &&
    completedShifts >= nextRank.required_shifts &&
    skillLevel >= nextRank.required_skill_level
  );
}

const CAREER_JOB_PATHS: Readonly<Record<string, string>> = {
  career_cedar_banking: "banking",
  career_meridian_banking: "banking",
  career_osun_mall_retail: "retail",
};

export function isCareerJob(slug: string): boolean {
  return Object.hasOwn(CAREER_JOB_PATHS, slug);
}

/** The career path a career job belongs to, or null for ordinary jobs and workplaces. */
export function careerPathForJob(slug: string): string | null {
  return CAREER_JOB_PATHS[slug] ?? null;
}

/**
 * The server's shift window: start is inclusive, end is exclusive, and the hour is the
 * character's own game clock (characters.game_time_hour), never the shared wall clock.
 */
export function shiftWindowOpen(startHour: number, endHour: number, gameHour: number): boolean {
  return Number.isInteger(gameHour) && gameHour >= startHour && gameHour < endHour;
}

/** Matches the current server's same-day shift window and real-time cooldown. */
export function careerShiftReadiness(
  job: {
    is_available: boolean;
    shift_start_hour: number;
    shift_end_hour: number;
    energy_cost: number;
    cooldown_minutes: number;
  },
  player: { game_time_hour: number; energy: number },
  lastPerformedAt: string | null | undefined,
  now: number,
): { ready: boolean; reason: string | null; readyAt: number | null } {
  const blocked = (reason: string, readyAt: number | null = null) => ({
    ready: false,
    reason,
    readyAt,
  });
  if (!job.is_available) return blocked("Career unavailable.");
  if (
    !Number.isInteger(player.game_time_hour) ||
    player.game_time_hour < 0 ||
    player.game_time_hour > 23
  )
    return blocked("Checking the game clock…");
  if (!shiftWindowOpen(job.shift_start_hour, job.shift_end_hour, player.game_time_hour))
    return blocked(`Shift hours: ${job.shift_start_hour}:00–${job.shift_end_hour}:00.`);
  const readyAt = lastPerformedAt
    ? Date.parse(lastPerformedAt) + job.cooldown_minutes * 60_000
    : null;
  if (readyAt !== null && !Number.isFinite(readyAt)) return blocked("Checking shift history…");
  if (readyAt !== null && readyAt > now) return blocked("Your next shift is on cooldown.", readyAt);
  if (!Number.isFinite(player.energy) || player.energy < job.energy_cost)
    return blocked(`Need ${job.energy_cost} energy to begin.`);
  return { ready: true, reason: null, readyAt: null };
}

export function careerStepWait(nextStepAt: string, now: number): number | null {
  const timestamp = Date.parse(nextStepAt);
  return Number.isFinite(timestamp) ? Math.max(0, Math.ceil((timestamp - now) / 1000)) : null;
}
