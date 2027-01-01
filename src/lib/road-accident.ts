import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Times are ms since epoch, computed from the server's injury timestamp. */
export type RoadAccidentStatus = {
  id: string;
  injuredAt: number;
  arriveAt: number;
  departAt: number;
  clinicAt: number;
  treated: boolean;
};

/** The server keeps the outcome visible this long after the injury. Matches road_accident_status. */
export const ROAD_ACCIDENT_VISIBLE_MS = 160_000;

export const ROAD_ACCIDENT_POLL_MS = 15_000;

const stamp = (value: unknown): number | null => {
  if (typeof value !== "string") return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
};

/** The player's own accident, or null. The server decides it; the client only reads it. */
export function roadAccidentQuery(characterId: string | undefined) {
  return queryOptions({
    queryKey: ["roadAccident", characterId],
    enabled: !!characterId,
    retry: false,
    refetchInterval: ROAD_ACCIDENT_POLL_MS,
    queryFn: async (): Promise<RoadAccidentStatus | null> => {
      // road_accident_status is new and not yet in the generated Supabase types.
      const { data, error } = await supabase.rpc("road_accident_status" as never);
      if (error) throw new Error(error.message);
      if (data === null || data === undefined) return null;
      const value = data as unknown as Record<string, unknown>;
      const injuredAt = stamp(value["injuredAt"]);
      const arriveAt = stamp(value["arriveAt"]);
      const departAt = stamp(value["departAt"]);
      const clinicAt = stamp(value["clinicAt"]);
      if (
        typeof value["id"] !== "string" ||
        injuredAt === null ||
        arriveAt === null ||
        departAt === null ||
        clinicAt === null
      )
        throw new Error("The road accident status was incomplete. Try again shortly.");
      return {
        id: value["id"],
        injuredAt,
        arriveAt,
        departAt,
        clinicAt,
        treated: value["treated"] === true,
      };
    },
  });
}

export type RoadAccidentNotice = { title: string; detail: string };

/** What the injured player sees at a given moment, or null once the outcome has expired. */
export function roadAccidentNotice(
  status: RoadAccidentStatus | null | undefined,
  nowMs: number,
): RoadAccidentNotice | null {
  if (!status || nowMs >= status.injuredAt + ROAD_ACCIDENT_VISIBLE_MS) return null;
  if (nowMs < status.arriveAt)
    return {
      title: "You were hurt in an accident",
      detail: "An ambulance is on its way to you.",
    };
  if (nowMs < status.departAt)
    return {
      title: "The rescue team is treating you",
      detail: status.treated ? "Your health is recovering." : "Hold on, help is here.",
    };
  if (nowMs < status.clinicAt)
    return {
      title: "On the way to the clinic",
      detail: "The ambulance is taking you back to the clinic.",
    };
  return {
    title: "Treated and discharged",
    detail: status.treated
      ? "You were treated at the clinic and your health is back up."
      : "You are at the clinic.",
  };
}

/**
 * Reports a collision during a trip. The server checks that a trip is under way, allows one collision
 * per trip, and applies the damage (up to 30 health). `impact` is 0 to 1; the server clamps it.
 * Nothing calls this yet: collision detection waits for trip traffic.
 */
export async function reportRoadCollision(impact: number): Promise<void> {
  // road_collision_report is new and not yet in the generated Supabase types.
  const { error } = await supabase.rpc(
    "road_collision_report" as never,
    { p_impact: impact } as never,
  );
  if (error) throw new Error(error.message);
}
