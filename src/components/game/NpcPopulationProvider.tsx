import { useQuery } from "@tanstack/react-query";
import { q } from "@/lib/game";
import type { PopulationFoodCatalogueRow } from "@/game/npc-population-food-catalogue";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { usePopulationRuntime } from "@/hooks/use-population-runtime";
import type { PopulationRuntime, PopulationRuntimeInputs } from "@/game/npc-population-runtime";
import { populationRoadAccess, type PopulationRoadAccess } from "@/game/npc-population-road-access";
import { populationEnvironmentFromSnapshots } from "@/game/npc-population-environment-inputs";
import { isPlayableLocationRecord } from "@/game/playable-district";
import {
  STANDARD_WINDOW,
  closedVenueSlugs,
  tradingWindowsBySlug,
} from "@/game/venue-trading-hours";
import { useTradingClock } from "@/hooks/use-world-clock";

type PopulationContextValue = Readonly<{
  runtime: PopulationRuntime | null;
  roadAccess: readonly PopulationRoadAccess[];
  /** Existing read-only catalogue snapshot; undefined until loaded or on error. */
  foodCatalogue: readonly PopulationFoodCatalogueRow[] | undefined;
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
  const roadAccess = useMemo(() => populationRoadAccess(locations ?? []), [locations]);
  // Venue hours follow real Lagos time, so NPCs leave and return on the same schedule as the venues.
  const { hour: tradingHour } = useTradingClock();
  const inputs = useMemo<PopulationRuntimeInputs>(() => {
    const active = new Set(
      (locations ?? []).filter(isPlayableLocationRecord).map((location) => location.slug),
    );
    const windows = tradingWindowsBySlug(
      (locations ?? []).flatMap((row) => {
        if (!isPlayableLocationRecord(row)) return [];
        const hours = row as unknown as {
          opening_hour?: number | null;
          closing_hour?: number | null;
        };
        return [
          {
            slug: row.slug,
            opening_hour: hours.opening_hour ?? null,
            closing_hour: hours.closing_hour ?? null,
          },
        ];
      }),
    );
    const closedLocationSlugs = closedVenueSlugs(
      active,
      tradingHour,
      (slug) => windows.get(slug) ?? STANDARD_WINDOW,
    );
    return {
      planningOnly: false,
      isActive: (slug) => active.has(slug),
      environmentAt: (time) =>
        populationEnvironmentFromSnapshots(time, {
          closedLocationSlugs,
          unsafeDistrictIds: new Set<string>(),
        }),
    };
  }, [locations, tradingHour]);
  const { runtime, dispatch } = usePopulationRuntime(inputs, locations !== undefined);
  const value = useMemo(
    () => ({ runtime, roadAccess, dispatch, isActive: inputs.isActive, foodCatalogue }),
    [runtime, roadAccess, dispatch, inputs, foodCatalogue],
  );
  return <PopulationContext.Provider value={value}>{children}</PopulationContext.Provider>;
}

export function useNpcPopulation() {
  return useContext(PopulationContext);
}
