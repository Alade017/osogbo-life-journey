import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type ClinicHealth = { health: number; stress: number };

/** Players start at 50 for both needs; the row is created on their first clinic visit. */
export const CLINIC_HEALTH_START = 50;

/** Health and stress for one character. Players read only their own row (row-level security). */
export function clinicHealthQuery(characterId: string | undefined) {
  return queryOptions({
    queryKey: ["clinicHealth", characterId],
    enabled: !!characterId,
    retry: false,
    queryFn: async (): Promise<ClinicHealth> => {
      // character_health is new and not yet in the generated Supabase types.
      const { data, error } = await supabase
        .from("character_health" as never)
        .select("health,stress")
        .eq("character_id", characterId as string)
        .maybeSingle();
      if (error) throw new Error(error.message);
      const row = data as unknown as ClinicHealth | null;
      return row ?? { health: CLINIC_HEALTH_START, stress: CLINIC_HEALTH_START };
    },
  });
}

/** Health is good when high; stress is good when low. */
export function clinicNeedStatus(
  need: "health" | "stress",
  value: number,
): "healthy" | "warning" | "critical" {
  if (need === "health") return value <= 30 ? "critical" : value <= 60 ? "warning" : "healthy";
  return value >= 70 ? "critical" : value >= 40 ? "warning" : "healthy";
}
