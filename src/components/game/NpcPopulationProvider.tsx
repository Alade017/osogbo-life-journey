import { useQuery } from "@tanstack/react-query";
import { q } from "@/lib/game";
import { supabase } from "@/integrations/supabase/client";
import type { PopulationFoodCatalogueRow } from "@/game/npc-population-food-catalogue";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { usePopulationRuntime } from "@/hooks/use-population-runtime";
import type { PopulationRuntime, PopulationRuntimeInputs } from "@/game/npc-population-runtime";
import type { NpcPrimeRideOffer } from "@/game/npc-population-vehicles";
import { parseNpcHouseOffers, type NpcHouseOffer } from "@/game/npc-population-housing";
import { populationRoadAccess, type PopulationRoadAccess } from "@/game/npc-population-road-access";
import { populationEnvironmentFromSnapshots } from "@/game/npc-population-environment-inputs";
import { isPlayableLocationRecord } from "@/game/playable-district";
import { closedVenueSlugs } from "@/game/venue-trading-hours";
import { useTradingClock } from "@/hooks/use-world-clock";
import { primeRideCatalogueQuery } from "@/components/game/use-prime-ride-sales";
import {
  parseNpcResidentialSceneRecords,
  type NpcResidentialSceneRecord,
} from "@/game/npc-population-residential-data";

type PopulationContextValue = Readonly<{
  runtime: PopulationRuntime | null;
  roadAccess: readonly PopulationRoadAccess[];
  /** Existing read-only catalogue snapshot; undefined until loaded or on error. */
  foodCatalogue: readonly PopulationFoodCatalogueRow[] | undefined;
  /** Active PrimeRide offers shared with NPC planning; never includes commercial fleets. */
  primeRideOffers: readonly NpcPrimeRideOffer[] | undefined;
  /** Active priced residential listings from the existing property catalogue. */
  houseOffers: readonly NpcHouseOffer[] | undefined;
  /** Validated residential scene records loaded from the authorized Supabase scene view. */
  residentialSceneRecords: readonly NpcResidentialSceneRecord[];
  /** Distinguishes an empty successful view from a query that has not loaded or failed. */
  residentialSceneState: "waiting" | "loading" | "ready" | "error";
  residentialSceneError: string | null;
  isActive: (slug: string) => boolean;
  dispatch: (command: (current: PopulationRuntime) => PopulationRuntime) => void;
}>;
const PopulationContext = createContext<PopulationContextValue | null>(null);

/** Mount once under the character-keyed GameTimeProvider. Planning only until real scene adapters exist. */
export function NpcPopulationProvider({
  locations,
  residentialSceneRows,
  children,
}: {
  locations: readonly unknown[] | undefined;
  /** Optional fixture override for tests; production loads the authorized Supabase scene view. */
  residentialSceneRows?: readonly unknown[];
  children: ReactNode;
}) {
  const catalogue = useQuery({ ...q.shopItems(), enabled: locations !== undefined });
  const foodCatalogue =
    catalogue.isSuccess && !catalogue.isFetching ? (catalogue.data ?? undefined) : undefined;
  const primeRideCatalogue = useQuery({
    ...primeRideCatalogueQuery(),
    enabled: locations !== undefined,
  });
  const primeRideOffers = useMemo(
    () =>
      primeRideCatalogue.isSuccess && !primeRideCatalogue.isFetching
        ? (primeRideCatalogue.data ?? []).map((offer) => ({ ...offer, is_active: true }))
        : undefined,
    [primeRideCatalogue.data, primeRideCatalogue.isFetching, primeRideCatalogue.isSuccess],
  );
  const houseCatalogue = useQuery({
    queryKey: ["npcHousePurchaseOffers"],
    enabled: locations !== undefined,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("game_properties")
        .select("id,house_type_id,purchase_price,metadata,location_id")
        .eq("is_active", true)
        .not("purchase_price", "is", null)
        .not("house_type_id", "is", null)
        .order("purchase_price", { ascending: true });
      if (error) throw error;
      const propertyRows = data ?? [];
      const locationIds = [...new Set(propertyRows.map((row) => row.location_id).filter(
        (id): id is string => !!id,
      ))];
      if (!locationIds.length) return parseNpcHouseOffers(propertyRows);
      const { data: districtRows, error: districtError } = await supabase
        .from("map_location_districts")
        .select("location_id,district_id")
        .in("location_id", locationIds);
      if (districtError) throw districtError;
      const districtByLocation = new Map<string, string>();
      const ambiguousLocations = new Set<string>();
      for (const row of districtRows ?? []) {
        const existing = districtByLocation.get(row.location_id);
        if (existing && existing !== row.district_id) {
          ambiguousLocations.add(row.location_id);
          districtByLocation.delete(row.location_id);
          continue;
        }
        if (!ambiguousLocations.has(row.location_id))
          districtByLocation.set(row.location_id, row.district_id);
      }
      if (districtByLocation.size !== locationIds.length) {
        throw new Error(
          "NPC property offers require one canonical district mapping per property location.",
        );
      }
      return parseNpcHouseOffers(propertyRows, districtByLocation);
    },
  });
  const houseOffers =
    houseCatalogue.isSuccess && !houseCatalogue.isFetching
      ? houseCatalogue.data
      : undefined;
  const residentialSceneQuery = useQuery({
    queryKey: ["npcResidentialSceneData"],
    enabled: locations !== undefined && residentialSceneRows === undefined,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("npc_residential_scene_data")
        .select("*");
      if (error) throw error;
      return data ?? [];
    },
  });
  const resolvedResidentialSceneRows = residentialSceneRows ??
    (residentialSceneQuery.isSuccess && !residentialSceneQuery.isFetching
      ? residentialSceneQuery.data
      : []);
  const residentialSceneRecords = useMemo(
    () => parseNpcResidentialSceneRecords(resolvedResidentialSceneRows),
    [resolvedResidentialSceneRows],
  );
  const residentialSceneState = residentialSceneRows !== undefined
    ? "ready"
    : locations === undefined
      ? "waiting"
      : residentialSceneQuery.isError
        ? "error"
        : residentialSceneQuery.isSuccess && !residentialSceneQuery.isFetching
          ? "ready"
          : "loading";
  const residentialSceneError = residentialSceneRows === undefined && residentialSceneQuery.isError
    ? residentialSceneQuery.error instanceof Error
      ? residentialSceneQuery.error.message
      : "Residential scene data could not be loaded."
    : null;
  const roadAccess = useMemo(() => populationRoadAccess(locations ?? []), [locations]);
  // Venue hours follow real Lagos time, so NPCs leave and return on the same schedule as the venues.
  const { hour: tradingHour } = useTradingClock();
  const inputs = useMemo<PopulationRuntimeInputs>(() => {
    const active = new Set(
      (locations ?? []).filter(isPlayableLocationRecord).map((location) => location.slug),
    );
    const closedLocationSlugs = closedVenueSlugs(active, tradingHour);
    return {
      // Scene access and performed-activity adapters are not mounted yet.
      // Keep needs and rewards frozen rather than simulating unobserved activity.
      planningOnly: true,
      isActive: (slug) => active.has(slug),
      primeRideOffers: active.has("car-dealership") ? primeRideOffers : undefined,
      environmentAt: (time) =>
        populationEnvironmentFromSnapshots(time, {
          closedLocationSlugs,
          unsafeDistrictIds: new Set<string>(),
        }),
    };
  }, [locations, tradingHour, primeRideOffers]);
  const { runtime, dispatch } = usePopulationRuntime(inputs, locations !== undefined);
  const value = useMemo(
    () => ({
      runtime,
      roadAccess,
      dispatch,
      isActive: inputs.isActive,
      foodCatalogue,
      primeRideOffers,
      houseOffers,
      residentialSceneRecords,
      residentialSceneState,
      residentialSceneError,
    }),
    [runtime, roadAccess, dispatch, inputs, foodCatalogue, primeRideOffers, houseOffers, residentialSceneRecords, residentialSceneState, residentialSceneError],
  );
  return <PopulationContext.Provider value={value}>{children}</PopulationContext.Provider>;
}

export function useNpcPopulation() {
  return useContext(PopulationContext);
}
