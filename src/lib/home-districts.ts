import { supabase } from "@/integrations/supabase/client";

export const HOME_DISTRICT_QUERY_KEY = "homeDistrictState";

export type HomeDistrict = { slug: string; name: string; sortOrder: number };
export type HomeDistrictState = { chosenSlug: string | null; districts: HomeDistrict[] };

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/** The player's chosen district (null until they pick one) and the ten districts to choose from. */
export async function fetchHomeDistrictState(): Promise<HomeDistrictState> {
  const { data, error } = await supabase.rpc("home_district_state");
  if (error) throw new Error(error.message);
  const state = record(data);
  const districts = Array.isArray(state?.["districts"]) ? state["districts"] : [];
  return {
    chosenSlug: typeof state?.["chosenSlug"] === "string" ? state["chosenSlug"] : null,
    districts: districts.flatMap((entry) => {
      const item = record(entry);
      if (!item || typeof item["slug"] !== "string" || typeof item["name"] !== "string") return [];
      return [
        {
          slug: item["slug"],
          name: item["name"],
          sortOrder: typeof item["sortOrder"] === "number" ? item["sortOrder"] : 0,
        },
      ];
    }),
  };
}

/** Saves the district. A home the player already has moves to the same house type there. */
export async function chooseHomeDistrict(slug: string): Promise<{ movedHome: boolean }> {
  const { data, error } = await supabase.rpc("choose_home_district", { p_slug: slug });
  if (error) throw new Error(error.message);
  return { movedHome: record(data)?.["movedHome"] === true };
}
