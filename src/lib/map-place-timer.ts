import type { PlaceTimer } from "@/components/map/PlaceActionMenu";

/** Reads the running timed activity stored on the character, or null when there is none. */
export function parsePlaceTimer(value: unknown): PlaceTimer | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const timer = value as Record<string, unknown>;
  const landmarkId = timer["landmark_id"];
  const actionId = timer["action_id"];
  const label = timer["label"];
  const endsAt = timer["ends_at"];
  return typeof landmarkId === "string" &&
    typeof actionId === "string" &&
    typeof label === "string" &&
    typeof endsAt === "string"
    ? { landmark_id: landmarkId, action_id: actionId, label, ends_at: endsAt }
    : null;
}
