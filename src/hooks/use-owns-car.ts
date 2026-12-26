import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const OWNS_CAR_QUERY_KEY = "ownsCar";

/** Whether the character owns at least one car. Resolves to false while loading, so car travel stays locked until proven. */
export function useOwnsCar(characterId: string | null | undefined) {
  return useQuery({
    queryKey: [OWNS_CAR_QUERY_KEY, characterId],
    enabled: !!characterId,
    staleTime: 30_000,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("character_vehicles")
        .select("id", { count: "exact", head: true })
        .eq("character_id", characterId!);
      if (error) throw error;
      return (count ?? 0) > 0;
    },
  });
}
