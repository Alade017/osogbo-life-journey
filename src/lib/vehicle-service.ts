import { supabase } from "@/integrations/supabase/client";

export const OWNED_VEHICLES_QUERY_KEY = "ownedVehicles";

/** Model ids of the cars the character owns, oldest purchase first. RLS limits this to the signed-in owner. */
export async function ownedVehicleModelIds(characterId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from("character_vehicles")
    .select("model_id")
    .eq("character_id", characterId)
    .order("purchased_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((row) => row.model_id);
}
