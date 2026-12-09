import type { GameTime } from "../lib/game-time";
import { WORLD_CONFIG } from "../lib/world-simulation";

export function neighborhoodLighting(time?: Pick<GameTime, "hour" | "minute">) {
  if (!time) return { daylight: 1, lamps: 0 };
  const hour = time.hour + time.minute / 60;
  const daylight = Math.max(0, Math.min(1, hour - (WORLD_CONFIG.sunriseHour - 1), WORLD_CONFIG.sunsetHour - hour));
  return { daylight, lamps: 1 - daylight };
}
