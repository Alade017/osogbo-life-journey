import { useQuery } from "@tanstack/react-query";
import { q } from "@/lib/game";
import type { PopulationFoodCatalogueRow } from "@/game/npc-population-food-catalogue";
import { fetchPopulationFoodData } from "@/game/npc-population-food-data";
import { populationRecipesFromData } from "@/game/npc-population-recipe-adapter";
import type { PopulationRecipe } from "@/game/npc-population-cooking";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePopulationRuntime } from "@/hooks/use-population-runtime";
import type { PopulationRuntime, PopulationRuntimeInputs } from "@/game/npc-population-runtime";
import { populationRoadAccess, type PopulationRoadAccess } from "@/game/npc-population-road-access";
import { populationEnvironmentFromSnapshots } from "@/game/npc-population-environment-inputs";
import type { PopulationEnvironment } from "@/game/npc-population-environment";
import { isPlayableLocationRecord } from "@/game/playable-district";
import { closedVenueSlugs } from "@/game/venue-trading-hours";
import { NEIGHBORHOOD_SIZE } from "@/game/neighborhood-model";
import { WORLD_SCALE } from "@/components/3d/world-theme";
import { NPC_POPULATION } from "@/game/npc-population";
import { assignPopulationEmployment, populationEmploymentJobsFromCatalog } from "@/game/npc-population-employment";
import {
  createBrowserNpcHouseholdRepository,
  createDefaultNpcHouseholdState,
  type NpcHouseholdRepository,
  type NpcHouseholdState,
} from "@/game/npc-population-households";
import {
  allocateNpcHouseholdsToNeighborhoodCompounds,
  neighborhoodCompoundSourcesForLocations,
  type NpcNeighborhoodResidenceAllocation,
} from "@/game/npc-population-neighborhood-residences";
import {
  npcHousePurchaseOffers,
  npcResidentialInventoryFromNeighborhoodAreas,
} from "@/game/npc-population-property-catalogue";
import type { NpcHousePurchaseOffer } from "@/game/npc-population-housing";
import type { ResidentialRestStation } from "@/game/npc-population-residential-rest";
import {
  npcResidentialInteriorLayout,
  npcResidentialRestStationForFixture,
  npcResidentialPortalForAssignment,
  type NpcResidentialInteriorLayout,
  type NpcResidentialPortal,
} from "@/game/npc-population-residential-interior";
import { applyNpcResidentialVisitCommand, type NpcResidentialVisitCommand } from "@/game/npc-population-residential-visit";

type PopulationContextValue = Readonly<{
  runtime: PopulationRuntime | null;
  householdState: NpcHouseholdState;
  householdRepository: NpcHouseholdRepository | null;
  residentialNeighborhoodAllocation: NpcNeighborhoodResidenceAllocation;
  residentialPortals: readonly NpcResidentialPortal[];
  residentialInteriorLayouts: readonly Readonly<{
    assignment: NpcNeighborhoodResidenceAllocation["assignments"][number];
    property: NpcHouseholdState["ownedProperties"][number];
    layout: NpcResidentialInteriorLayout;
    stations: readonly ResidentialRestStation[];
  }>[];
  residentialPropertyOffers: readonly NpcHousePurchaseOffer[];
  roadAccess: readonly PopulationRoadAccess[];
  /** Existing read-only catalogue snapshot; undefined until loaded or on error. */
  foodCatalogue: readonly PopulationFoodCatalogueRow[] | undefined;
  /** Validated adapter over the existing food_recipes and inventory_items rows. */
  foodRecipes: readonly PopulationRecipe[] | undefined;
  isActive: (slug: string) => boolean;
  environmentAt: (time: import("@/lib/game-time").GameTime) => PopulationEnvironment;
  dispatch: (command: (current: PopulationRuntime) => PopulationRuntime) => void;
  transitionResidentialVisit: (command: NpcResidentialVisitCommand) => void;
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
  const jobsQuery = useQuery({ ...q.jobs(), enabled: locations !== undefined });
  const placesQuery = useQuery({ ...q.places(), enabled: locations !== undefined });
  const employedPopulation = useMemo(() => assignPopulationEmployment(
    NPC_POPULATION,
    populationEmploymentJobsFromCatalog(jobsQuery.data ?? [], locations ?? [], placesQuery.data ?? []),
  ), [jobsQuery.data, locations, placesQuery.data]);
  const foodCatalogue =
    catalogue.isSuccess && !catalogue.isFetching ? (catalogue.data ?? undefined) : undefined;
  const foodData = useQuery({
    queryKey: ["populationFoodData"],
    queryFn: fetchPopulationFoodData,
    enabled: locations !== undefined,
    staleTime: 5 * 60_000,
  });
  const foodRecipes = useMemo(
    () => foodData.data
      ? populationRecipesFromData(foodData.data.recipes, foodData.data.items)
      : undefined,
    [foodData.data],
  );
  const roadAccess = useMemo(() => populationRoadAccess(locations ?? []), [locations]);
  const householdRepository = useMemo(() => {
    try {
      return createBrowserNpcHouseholdRepository(employedPopulation);
    } catch {
      // Storage may be unavailable in private or restricted browser contexts.
      return null;
    }
  }, [employedPopulation]);
  const [householdState, setHouseholdState] = useState<NpcHouseholdState>(() => {
    const stored = householdRepository?.load();
    return stored ?? createDefaultNpcHouseholdState(employedPopulation);
  });
  useEffect(() => {
    if (!householdRepository || householdRepository.load()) return;
    try {
      householdRepository.save(householdState);
    } catch {
      // The in-memory default remains usable when browser persistence is unavailable.
    }
  }, [householdRepository, householdState]);
  // Allocate against the same live NeighborhoodArea obstacles rendered by R3FNeighborhoodSurface.
  // Only active, authored location records contribute compounds; no new lots are generated here.
  const residentialNeighborhoodAllocation = useMemo(() => {
    const activeLocations = (locations ?? []).filter(isPlayableLocationRecord);
    const sources = neighborhoodCompoundSourcesForLocations(activeLocations);
    return allocateNpcHouseholdsToNeighborhoodCompounds(householdState, sources);
  }, [householdState, locations]);
  // Interior layouts exist only when an NPC household owns the exact assigned live lot.
  // Unowned compounds, player-managed homes and stale property records do not grant entry.
  const residentialInteriorLayouts = useMemo(() => {
    const propertiesByLot = new Map(
      householdState.ownedProperties.map((property) => [property.lotId, property]),
    );
    return residentialNeighborhoodAllocation.assignments.flatMap((assignment) => {
      const property = propertiesByLot.get(assignment.lotId);
      if (
        !property ||
        property.householdId !== assignment.householdId ||
        property.districtId !== assignment.districtId
      ) return [];
      const layout = npcResidentialInteriorLayout({
        residenceId: assignment.residenceId,
        districtId: assignment.districtId,
        houseTypeId: property.houseTypeId,
      });
      if (!layout) return [];
      const scene = {
        kind: "district" as const,
        districtId: assignment.districtId,
        locationSlug: null,
        landmarkId: null,
      };
      const stations = layout.fixtures.flatMap((fixture) => {
        const station = npcResidentialRestStationForFixture({
          layout,
          fixtureId: fixture.id,
          scene,
          authorizedNpcIds: assignment.memberNpcIds,
        });
        return station ? [station] : [];
      });
      return [{ assignment, property, layout, stations }];
    });
  }, [householdState.ownedProperties, residentialNeighborhoodAllocation]);
  // A portal is exposed only when the matching property, rendered compound, bounds,
  // and reachable ground-floor interior all validate against the same authored scene.
  const residentialPortals = useMemo(() => {
    const activeLocations = (locations ?? []).filter(isPlayableLocationRecord);
    const sources = neighborhoodCompoundSourcesForLocations(activeLocations);
    const sourceBySlug = new Map(sources.map((source) => [source.area.slug, source]));
    return residentialInteriorLayouts.flatMap(({ assignment, property, layout }) => {
      const source = sourceBySlug.get(assignment.sceneSlug);
      const obstacle = source?.area.obstacles?.find((item) => item.id === assignment.obstacleId);
      if (!source || !obstacle) return [];
      const portal = npcResidentialPortalForAssignment({
        assignment,
        property,
        obstacle,
        layout,
        areaBounds: {
          left: 0,
          top: 0,
          width: NEIGHBORHOOD_SIZE.width,
          height: NEIGHBORHOOD_SIZE.height,
        },
        neighborhoodUnit: WORLD_SCALE.neighborhoodUnit,
      });
      return portal ? [portal] : [];
    });
  }, [locations, residentialInteriorLayouts]);
  // Build NPC-only offers from explicit metadata on live neighborhood areas.
  const residentialPropertyOffers = useMemo(() => {
    const activeLocations = (locations ?? []).filter(isPlayableLocationRecord);
    const sources = neighborhoodCompoundSourcesForLocations(activeLocations);
    return npcHousePurchaseOffers(
      npcResidentialInventoryFromNeighborhoodAreas(sources, WORLD_SCALE.neighborhoodUnit),
    );
  }, [locations]);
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
  const { runtime, dispatch } = usePopulationRuntime(
    inputs,
    locations !== undefined,
    householdState.npcBudgets,
    householdState.npcInventories,
    householdState.npcShopStockPurchases,
    employedPopulation,
  );
  const transitionResidentialVisit = useCallback(
    (command: NpcResidentialVisitCommand) =>
      dispatch((current) => applyNpcResidentialVisitCommand(current, command)),
    [dispatch],
  );
  // Persist NPC balances, owned goods and local stock reservations, not every clock tick.
  // The browser repository is not a shared authoritative economy or cross-device store.
  
  useEffect(() => {
    if (!runtime) return;
    const npcBudgets = runtime.agents.map((agent) => agent.budget);
    const npcInventories = runtime.agents.map((agent) => ({
      npcId: agent.identity.id,
      items: agent.ownedItems ?? [],
    }));
    const npcShopStockPurchases = runtime.npcShopStockPurchases ?? [];
    if (JSON.stringify(householdState.npcBudgets) === JSON.stringify(npcBudgets) &&
        JSON.stringify(householdState.npcInventories) === JSON.stringify(npcInventories) &&
        JSON.stringify(householdState.npcShopStockPurchases) === JSON.stringify(npcShopStockPurchases)) return;
    const next = { ...householdState, npcBudgets, npcInventories, npcShopStockPurchases };
    setHouseholdState(next);
    try {
      householdRepository?.save(next);
    } catch {
      // Keep the in-memory balances; a later database adapter can replace this repository.
    }
  }, [runtime, householdState, householdRepository]);
  const value = useMemo(
    () => ({
      runtime,
      householdState,
      householdRepository,
      residentialNeighborhoodAllocation,
      residentialInteriorLayouts,
      residentialPortals,
      residentialPropertyOffers,
      roadAccess,
      dispatch,
      transitionResidentialVisit,
      isActive: inputs.isActive,
      environmentAt: inputs.environmentAt,
      foodCatalogue,
      foodRecipes,
    }),
    [
      runtime,
      householdState,
      householdRepository,
      residentialNeighborhoodAllocation,
      residentialInteriorLayouts,
      residentialPortals,
      residentialPropertyOffers,
      roadAccess,
      dispatch,
      transitionResidentialVisit,
      inputs,
      foodCatalogue,
      foodRecipes,
    ],
  );
  return <PopulationContext.Provider value={value}>{children}</PopulationContext.Provider>;
}

export function useNpcPopulation() {
  return useContext(PopulationContext);
}
