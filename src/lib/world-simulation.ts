import type { GameTime } from "@/lib/game-time";

export const WORLD_CONFIG = {
  sunriseHour: 6,
  sunsetHour: 18,
  eventSeed: 1107,
  rainMoodPenalty: 2,
} as const;

export type Weather = "sunny" | "cloudy" | "rainy" | "heavy-rain";
export type Traffic = "light" | "moderate" | "heavy";
export type DayPhase = "sunrise" | "day" | "sunset" | "night";

export function weatherForDay(day: number, seed = WORLD_CONFIG.eventSeed): Weather {
  const value = (((Math.trunc(day) + seed) % 17) + 17) % 17;
  if (value === 0) return "heavy-rain";
  if (value <= 3) return "rainy";
  if (value <= 7) return "cloudy";
  return "sunny";
}

export function dayPhaseAt(time: GameTime): DayPhase {
  const hour = time.hour + time.minute / 60;
  if (hour >= 5 && hour < WORLD_CONFIG.sunriseHour) return "sunrise";
  if (hour >= WORLD_CONFIG.sunriseHour && hour < 17) return "day";
  if (hour >= 17 && hour < WORLD_CONFIG.sunsetHour) return "sunset";
  return "night";
}

export function trafficAt(time: GameTime): Traffic {
  const busyHour = (time.hour >= 7 && time.hour < 10) || (time.hour >= 16 && time.hour < 19);
  if (!busyHour) return "light";
  return time.weekday >= 5 ? "moderate" : "heavy";
}

export function travelConditionAdjustment(
  mode: string,
  time: GameTime,
  weather = weatherForDay(time.day),
) {
  const roadMode = mode !== "walking";
  const traffic = roadMode ? trafficAt(time) : "light";
  const trafficPercent = traffic === "heavy" ? 0.25 : traffic === "moderate" ? 0.1 : 0;
  const weatherPercent =
    weather === "heavy-rain" && roadMode ? 0.2 : weather === "rainy" && roadMode ? 0.1 : 0;
  const weatherMinutes =
    mode === "walking" ? (weather === "heavy-rain" ? 4 : weather === "rainy" ? 2 : 0) : 0;
  return {
    traffic,
    weather,
    extraMinutes: weatherMinutes,
    minutesMultiplier: 1 + trafficPercent + weatherPercent,
    explanation:
      traffic === "heavy"
        ? "Heavy traffic is slowing the main roads."
        : traffic === "moderate"
          ? "Roads are moderately busy."
          : weather === "heavy-rain" || weather === "rainy"
            ? "Rain is adding a little time to this trip."
            : null,
  };
}

export function adjustedTripMinutes(baseMinutes: number, mode: string, time: GameTime) {
  const conditions = travelConditionAdjustment(mode, time);
  return Math.max(
    1,
    Math.ceil(baseMinutes * conditions.minutesMultiplier) + conditions.extraMinutes,
  );
}

/**
 * Power cuts rotate through the ten districts every day, one 30-minute cut at a time from
 * 17:00 to 22:00. The slot is `(sortOrder - 1) * 7 + day * 3` modulo 10; 7 is coprime with 10,
 * so each day every district gets a different slot. The database uses the same formula.
 */
export const POWER_OUTAGE = {
  firstStartMinute: 17 * 60,
  slotMinutes: 30,
  slots: 10,
  stride: 7,
  dayDrift: 3,
  /** Electric home items that stop working during a district's cut. */
  electricItems: ["stove", "two-burner-cooker", "computer", "study-computer", "television"],
} as const;

export function districtOutageWindow(sortOrder: number, day: number) {
  const { firstStartMinute, slotMinutes, slots, stride, dayDrift } = POWER_OUTAGE;
  const slot = ((((sortOrder - 1) * stride + day * dayDrift) % slots) + slots) % slots;
  const start = firstStartMinute + slot * slotMinutes;
  return { start, end: start + slotMinutes };
}

export function districtPowerOutageAt(sortOrder: number, time: GameTime) {
  const minute = time.hour * 60 + time.minute;
  const { start, end } = districtOutageWindow(sortOrder, time.day);
  return minute >= start && minute < end;
}

/** "6:30 PM" for a minute of the day, in Lagos time. */
export function clockLabel(minuteOfDay: number) {
  const hour24 = Math.floor(minuteOfDay / 60) % 24;
  const minute = minuteOfDay % 60;
  const period = hour24 < 12 ? "AM" : "PM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${period}`;
}
