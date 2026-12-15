import { useQuery } from "@tanstack/react-query";
import { q } from "@/lib/game";
import type { PopulationFoodCatalogueRow } from "@/game/npc-population-food-catalogue";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { usePopulationRuntime } from "@/hooks/use-population-runtime";
import type { PopulationRuntime, PopulationRuntimeInputs } from "@/game/npc-population-runtime";
import type { NpcPrimeRideOffer } from "@/game/npc-population-vehicles";
import { populationRoadAccess, type PopulationRoadAccess } from "@/game/npc-population-road-access";
import { populationEnvironmentFromSnapshots } from "@/game/npc-population-environment-inputs";
import { isPlayableLocationRecord } from "@/game/playable-district";
import { closedVenueSlugs } from "@/game/venue-trading-hours";
import { useTradingClock } from "@/hooks/use-world-clock";
import { primeRideCatalogueQuery } from "@/components/game/use-prime-ride-sales";

type PopulationContextValue = Readonly<{
  runtime: PopulationRuntime | null;
  roadAccess: readonly PopulationRoadAccess[];
  /** Existing read-only catalogue snapshot; undefined until loaded or on error. */
  foodCatalogue: readonly PopulationFoodCatalogueRow[] | undefined;
  /** Active PrimeRide offers shared with NPC planning; never includes commercial fleets. */
  primeRideOffers: readonly NpcPrimeRideOffer[] | undefined;
  isActive: (slug: string) => boolean;
  dispatch: (command: (current: PopulationRuntime) => PopulationRuntime) => void;
}>;
const PopulationContext = createContext<PopulationContextValue | null>(null);

/** Mount once under the character-keyed GameTimeProvider. Planning only until real scene adapters exist. */
export function NpcPopulationProvider({
  locations,
  children,
}: {
  locations: readonly unknown[] | undefined;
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
    }),
    [runtime, roadAccess, dispatch, inputs, foodCatalogue, primeRideOffers],
  );
  return <PopulationContext.Provider value={value}>{children}</PopulationContext.Provider>;
}

export function useNpcPopulation() {
  return useContext(PopulationContext);
}
