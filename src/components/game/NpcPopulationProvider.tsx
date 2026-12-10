import { useQuery } from "@tanstack/react-query";
import { q } from "@/lib/game";
import type { PopulationFoodCatalogueRow } from "@/game/npc-population-food-catalogue";
import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { usePopulationRuntime } from "@/hooks/use-population-runtime";
import type { PopulationRuntime, PopulationRuntimeInputs } from "@/game/npc-population-runtime";
import { populationRoadAccess, type PopulationRoadAccess } from "@/game/npc-population-road-access";
import { populationEnvironmentFromSnapshots } from "@/game/npc-population-environment-inputs";
import { isPlayableLocationRecord } from "@/game/playable-district";
import { closedVenueSlugs } from "@/game/venue-trading-hours";
import { NPC_POPULATION } from "@/game/npc-population";
import {
  createBrowserNpcHouseholdRepository,
  createDefaultNpcHouseholdState,
  type NpcHouseholdRepository,
  type NpcHouseholdState,
} from "@/game/npc-population-households";
import { OLAIYA_JUNCTION } from "@/game/districts/olaiya-junction";
import { allocateNpcHouseholdsToDistrictLots } from "@/game/npc-population-residential-plots";
import type { NpcResidentialLotAllocation } from "@/game/npc-population-residential-plots";

type PopulationContextValue = Readonly<{
  runtime: PopulationRuntime | null;
  householdState: NpcHouseholdState;
  householdRepository: NpcHouseholdRepository | null;
  residentialLotAllocation: NpcResidentialLotAllocation;
  roadAccess: readonly PopulationRoadAccess[];
  /** Existing read-only catalogue snapshot; undefined until loaded or on error. */
  foodCatalogue: readonly PopulationFoodCatalogueRow[] | undefined;
  isActive: (slug: string) => boolean;
  dispatch: (command: (current: PopulationRuntime) => PopulationRuntime) => void;
}>;
const PopulationContext = createContext<PopulationContextValue | null>(null);

/** Mount once under the character-keyed GameTimeProvider. Keep need decay disabled
 * until confirmed location access and performed-activity adapters are wired end-to-end.
 */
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
  const householdRepository = useMemo(() => {
    try {
      return createBrowserNpcHouseholdRepository(NPC_POPULATION);
    } catch {
      // Storage may be unavailable in private or restricted browser contexts.
      return null;
    }
  }, []);
  const householdState = useMemo(() => {
    const stored = householdRepository?.load();
    return stored ?? createDefaultNpcHouseholdState(NPC_POPULATION);
  }, [householdRepository]);
  useEffect(() => {
    if (!householdRepository || householdRepository.load()) return;
    try {
      householdRepository.save(householdState);
    } catch {
      // The in-memory default remains usable when browser persistence is unavailable.
    }
  }, [householdRepository, householdState]);
  // Only Olaiya currently has an authored compact district layout in this branch.
  // Do not fabricate placements for the other nine districts until their real layouts mount.
  const residentialLotAllocation = useMemo(
    () => allocateNpcHouseholdsToDistrictLots(householdState, [
      { districtId: "olaiya", layout: OLAIYA_JUNCTION },
    ]),
    [householdState],
  );
  const inputs = useMemo<PopulationRuntimeInputs>(() => {
    const active = new Set(
      (locations ?? []).filter(isPlayableLocationRecord).map((location) => location.slug),
    );
    return {
      // Runtime movement and activity execution are still opt-in pilots. Decaying all
      // generated residents here would drain needs for agents that have no confirmed
      // spawn, route, venue owner or performed activity.
      planningOnly: true,
      isActive: (slug) => active.has(slug),
      environmentAt: (time) =>
        populationEnvironmentFromSnapshots(time, {
          closedLocationSlugs: closedVenueSlugs(active, time.hour),
          unsafeDistrictIds: new Set<string>(),
        }),
    };
  }, [locations]);
  const { runtime, dispatch } = usePopulationRuntime(inputs, locations !== undefined);
  const value = useMemo(
    () => ({ runtime, householdState, householdRepository, residentialLotAllocation, roadAccess, dispatch, isActive: inputs.isActive, foodCatalogue }),
    [runtime, householdState, householdRepository, residentialLotAllocation, roadAccess, dispatch, inputs, foodCatalogue],
  );
  return <PopulationContext.Provider value={value}>{children}</PopulationContext.Provider>;
}

export function useNpcPopulation() {
  return useContext(PopulationContext);
}
