import type { FridgeRow } from "@/lib/game";

/** Items within this many milliseconds of expiry are highlighted. */
export const FRIDGE_SOON_MS = 24 * 60 * 60 * 1000;

/** A finished dish is a usable item with stat changes; everything else in the fridge is a food stuff. */
export function isReadyFood(row: FridgeRow): boolean {
  const effects = row.item?.effects;
  if (!effects || typeof effects !== "object" || Array.isArray(effects)) return false;
  const stats = (effects as Record<string, unknown>)["stat_changes"];
  return !!stats && typeof stats === "object" && !Array.isArray(stats);
}

export function splitFridgeRows(rows: FridgeRow[]): {
  readyFood: FridgeRow[];
  foodStuffs: FridgeRow[];
} {
  const readyFood = rows.filter(isReadyFood);
  const foodStuffs = rows
    .filter((row) => !isReadyFood(row))
    .sort((a, b) => expiryTime(a) - expiryTime(b));
  return { readyFood, foodStuffs };
}

/** Rows without an expiry sort last. */
function expiryTime(row: FridgeRow): number {
  return row.expires_at === null ? Number.POSITIVE_INFINITY : Date.parse(row.expires_at);
}

export function isExpiringSoon(row: FridgeRow, now: number): boolean {
  if (row.expires_at === null) return false;
  const remaining = Date.parse(row.expires_at) - now;
  return remaining >= 0 && remaining <= FRIDGE_SOON_MS;
}

export function expiryLabel(row: FridgeRow, now: number): string {
  if (row.expires_at === null) return "No expiry";
  const remaining = Date.parse(row.expires_at) - now;
  if (remaining <= 0) return "Expired";
  const hours = Math.floor(remaining / (60 * 60 * 1000));
  if (hours < 1) return "Expires within the hour";
  if (hours < 24) return `Expires in ${hours} h`;
  const days = Math.floor(hours / 24);
  return `Expires in ${days} ${days === 1 ? "day" : "days"}`;
}
