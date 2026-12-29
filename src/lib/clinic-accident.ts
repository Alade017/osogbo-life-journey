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
