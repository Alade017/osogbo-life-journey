import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type ClinicAccident = { id: string; startsAt: string; endsAt: string };

/** How often the clinic checks whether an accident has started or ended. */
export const CLINIC_ACCIDENT_POLL_MS = 15_000;

const timestamp = (value: unknown): value is string =>
  typeof value === "string" && Number.isFinite(Date.parse(value));

/** The accident happening at the clinic now, or null. Accidents are scheduled and checked on the server. */
export function clinicAccidentQuery(characterId: string | undefined) {
  return queryOptions({
    queryKey: ["clinicAccident", characterId],
    enabled: !!characterId,
    retry: false,
    refetchInterval: CLINIC_ACCIDENT_POLL_MS,
    queryFn: async (): Promise<ClinicAccident | null> => {
      // clinic_active_accident is new and not yet in the generated Supabase types.
      const { data, error } = await supabase.rpc("clinic_active_accident" as never);
      if (error) throw new Error(error.message);
      if (data === null || data === undefined) return null;
      const value = data as unknown as Record<string, unknown>;
      if (
        typeof value["id"] !== "string" ||
        !timestamp(value["startsAt"]) ||
        !timestamp(value["endsAt"])
      )
        throw new Error("The clinic returned an invalid emergency. Try again shortly.");
      return { id: value["id"], startsAt: value["startsAt"], endsAt: value["endsAt"] };
    },
  });
}

/** How the injured player looks, for drawing them lying on the road. Only asked for while an accident is on. */
export type ClinicInjuredLook = {
  accidentId: string;
  characterId: string;
  name: string;
  gender: string | null;
  appearance: Record<string, unknown> | null;
};

/** The injured player's look for the accident now, or null. Enabled only while an accident is active. */
export function clinicInjuredLookQuery(enabled: boolean) {
  return queryOptions({
    queryKey: ["clinicInjuredLook"],
    enabled,
    retry: false,
    refetchInterval: CLINIC_ACCIDENT_POLL_MS,
    queryFn: async (): Promise<ClinicInjuredLook | null> => {
      // clinic_accident_injured_look is new and not yet in the generated Supabase types.
      const { data, error } = await supabase.rpc("clinic_accident_injured_look" as never);
      if (error) throw new Error(error.message);
      if (data === null || data === undefined) return null;
      const value = data as unknown as Record<string, unknown>;
      if (
        typeof value["accidentId"] !== "string" ||
        typeof value["characterId"] !== "string" ||
        typeof value["name"] !== "string"
      )
        throw new Error("The injured player's look was incomplete. Try again shortly.");
      const appearance =
        value["appearance"] && typeof value["appearance"] === "object"
          ? (value["appearance"] as Record<string, unknown>)
          : null;
      return {
        accidentId: value["accidentId"],
        characterId: value["characterId"],
        name: value["name"],
        gender: typeof value["gender"] === "string" ? value["gender"] : null,
        appearance,
      };
    },
  });
}

/** The injured player lies on the road until the ambulance loads them, at 19 seconds after the injury. */
export const INJURED_LYING_UNTIL_SECONDS = 19;

/** How far the fall has got, 0 to 1, given seconds since the injury. Eases out, so it lands softly. */
export const INJURED_FALL_SECONDS = 0.5;
export function injuredFallProgress(elapsedSeconds: number): number {
  const t = Math.min(1, Math.max(0, elapsedSeconds / INJURED_FALL_SECONDS));
  return 1 - (1 - t) * (1 - t);
}

/** Whether the injured player is still lying on the road, given seconds since the injury. */
export function injuredPlayerOnRoad(elapsedSeconds: number): boolean {
  return elapsedSeconds >= 0 && elapsedSeconds < INJURED_LYING_UNTIL_SECONDS;
}
