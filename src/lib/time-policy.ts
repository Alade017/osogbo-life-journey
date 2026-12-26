// Which clock a feature uses, and how game time is shown to the player.
//
// Game clock (per character, sped up: 10 game minutes per real minute at x1):
//   tasks and actions such as eating, sleeping, talking and travelling. Shown as a countdown.
//
// World clock (real Africa/Lagos time, from the server's world_clock):
//   events and parties, venue opening and closing, job and shift times, the top-bar clock,
//   and anything else tied to the real date.

/** Formats a countdown as mm:ss, e.g. 10 game minutes is "10:00" and 6 seconds left is "00:06". */
export function formatCountdown(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds) ? Math.max(0, Math.ceil(totalSeconds)) : 0;
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/** Game time runs at 10 game minutes per real minute at normal speed, so 1 game minute is 6 real seconds. */
export const REAL_SECONDS_PER_GAME_MINUTE = 6;

/**
 * The real time a game-minute duration takes at normal speed, as a countdown. A 10-minute activity
 * shows "01:00". A missing duration shows "--:--" rather than a false "00:00".
 */
export function formatGameMinutesWait(gameMinutes: number | null | undefined): string {
  if (gameMinutes === null || gameMinutes === undefined || !Number.isFinite(gameMinutes)) {
    return "--:--";
  }
  return formatCountdown(gameMinutes * REAL_SECONDS_PER_GAME_MINUTE);
}
