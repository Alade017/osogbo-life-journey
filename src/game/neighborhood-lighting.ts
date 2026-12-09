import type { GameTime } from "../lib/game-time";

export function neighborhoodLighting(time?: Pick<GameTime, "hour" | "minute">) {
  if (!time) return { daylight: 1, lamps: 0 };
  const hour = time.hour + time.minute / 60;
  const daylight = Math.max(0, Math.min(1, (hour - 5.5) / 1.5, (19 - hour) / 1.5));
  return { daylight, lamps: 1 - daylight };
}
