import { FUEL_AND_GO, martFixtures } from "./fuel-and-go-lot";
import { planFuelMartPopulationAccess, planFuelMartPopulationExit, advanceFoodAccessLeg } from "./npc-population-food-local-access";
import { resolvePopulationDestination } from "./npc-population-movement";
import { decideNpcActivity } from "./npc-population-needs";
import { samePopulationScene } from "./npc-population-scene";
import { runtimeNpcFoodPurchase, runtimeNpcFuelMartCataloguePurchase } from "./npc-population-commands";
import { runtimeConsumeNpcMeal } from "./npc-population-consumption";
import type { PopulationRuntime } from "./npc-population-runtime";
import type { PopulationFoodShopAccess, PopulationFoodCatalogueRow } from "./npc-population-food-catalogue";
import type { PopulationRoadAccess } from "./npc-population-road-access";
import type { WalkPoint } from "./grid-walk-path";
import { isDiningItem } from "@/lib/food-venue";
import { purchaseTotal, shopIsOpen } from "@/lib/economy-service";
import { npcEssentialReserve } from "./npc-population-economy";
import { FUEL_MART_POPULATION_ZONE } from "./npc-population-neighborhood";
import { NEIGHBORHOOD_INTERACTABLE_ZONES } from "./neighborhood-interactions";

export function fuelMartVisitLegs() {
  const enter = planFuelMartPopulationAccess(FUEL_AND_GO.spawn);
  const exit = planFuelMartPopulationExit();
  return enter && exit ? [...enter, ...exit] : null;
}

/** Initial placement of one previously unlocated local identity. Never relocate
 * an existing district/venue owner or claim continuous exterior travel. */
export function initializeFuelMartPopulation(
  state: PopulationRuntime,
  access: PopulationFoodShopAccess,
  roads: readonly PopulationRoadAccess[],
  isActive: (slug: string) => boolean,
  player: WalkPoint,
  rows: readonly PopulationFoodCatalogueRow[] = [],
): PopulationRuntime {
  const scene = access.facility.destination;
  const neighborhoodZone = NEIGHBORHOOD_INTERACTABLE_ZONES.find((item) =>
    item.id === FUEL_MART_POPULATION_ZONE.zoneId &&
    item.landmarkId === FUEL_MART_POPULATION_ZONE.zoneLandmarkId,
  );
  if (scene.locationSlug !== FUEL_MART_POPULATION_ZONE.venueSlug ||
      scene.districtId !== FUEL_MART_POPULATION_ZONE.districtId ||
      scene.landmarkId !== FUEL_MART_POPULATION_ZONE.landmarkId ||
      !neighborhoodZone ||
      !isActive(scene.locationSlug) ||
      !fuelMartVisitLegs() ||
      Math.hypot(player[0]-FUEL_AND_GO.spawn[0], player[1]-FUEL_AND_GO.spawn[1]) < 0.8 ||
      state.agents.some((agent) => agent.location && samePopulationScene(agent.location.endpoint.destination, scene))) return state;
  const matches = roads.filter((road) => road.landmarkId === scene.landmarkId &&
    road.locationSlug === scene.locationSlug && road.districtId === scene.districtId);
  const cell = matches.length === 1 ? matches[0]?.roadCells[0] : undefined;
  if (!cell) return state;
  for (const agent of state.agents) {
    const approach = agent.venueApproach;
    if (
      agent.location ||
      agent.identity.homeDistrictId !== scene.districtId ||
      agent.identity.source !== "generated" ||
      agent.reaction !== "routine" ||
      !approach ||
      approach.status !== "arrived" ||
      approach.sceneSlug !== FUEL_MART_POPULATION_ZONE.neighborhoodSlug ||
      approach.landmarkId !== scene.landmarkId ||
      !Number.isSafeInteger(approach.decisionMinute) ||
      ![approach.position.x, approach.position.y].every(Number.isFinite) ||
      Math.hypot(
        approach.position.x - neighborhoodZone.accessPoint.x,
        approach.position.y - neighborhoodZone.accessPoint.y,
      ) > 0.35 ||
      !agent.neighborhoodPosition ||
      agent.neighborhoodPosition.sceneSlug !== approach.sceneSlug ||
      ![agent.neighborhoodPosition.x, agent.neighborhoodPosition.y].every(Number.isFinite) ||
      Math.hypot(
        agent.neighborhoodPosition.x - approach.position.x,
        agent.neighborhoodPosition.y - approach.position.y,
      ) > 0.001
    ) continue;
    const decision = decideNpcActivity(agent.identity, agent.needs, state.time, agent.decision);
    if (!decision || !["shop", "eat"].includes(decision.activity) ||
        decision.startedAt !== approach.decisionMinute) continue;
    const hasMeal = agent.foodInventory?.some((item) => item.preparation === "consumable" && item.quantity > 0);
    const hasNonFoodOffer = decision?.activity === "shop" && rows.some((row) => {
      const item = row.item;
      const shop = row.shop;
      if (!row.is_available || !item || !shop || !access.shopIds.includes(shop.id) ||
          shop.location_id !== access.locationId || shop.slug !== FUEL_AND_GO.shopSlug ||
          !shopIsOpen(shop.is_open, shop.opening_hour, shop.closing_hour, state.time.hour) ||
          isDiningItem(item) || !Number.isSafeInteger(row.minimum_quantity) || row.minimum_quantity < 1 ||
          (row.stock !== null && (!Number.isSafeInteger(row.stock) || row.stock < row.minimum_quantity)) ||
          !Number.isSafeInteger(item.max_stack) || item.max_stack < 1 || typeof item.stackable !== "boolean")
        return false;
      const owned = agent.ownedItems?.find((entry) => entry.itemId === item.id)?.quantity ?? 0;
      const capacity = Math.min(item.max_stack, item.stackable ? item.max_stack : 1) - owned;
      const price = row.buy_price ?? item.buy_price;
      return row.minimum_quantity <= capacity &&
        !purchaseTotal(price, row.minimum_quantity, Math.max(0, agent.budget.cash - npcEssentialReserve())).error;
    });
    if (!decision || (decision.activity === "eat" && hasMeal) ||
        (decision.activity !== "eat" && !(decision.activity === "shop" && hasNonFoodOffer))) continue;
    const destination = resolvePopulationDestination(agent.identity, decision, isActive);
    if (!destination || !samePopulationScene(destination, scene)) continue;
    return { ...state, agents: state.agents.map((item) => item === agent ? {
      ...item, decision, effectiveDecision: decision, destination,
      location: { endpoint: { destination: scene, accessCell: cell }, journey: null },
      fuelMartVisit: { leg: 0, waypoint: 0, position: FUEL_AND_GO.spawn, decisionMinute: decision.startedAt },
      venuePosition: FUEL_AND_GO.spawn,
    } : item) };
  }
  return state;
}

/** Observe take-away eating only while the NPC remains at the authored checkout. */
export function observeFuelMartTakeawayMeal(
  state: PopulationRuntime,
  npcId: string,
  decisionMinute: number,
  observedMinute: number,
  stationAvailable: boolean,
): PopulationRuntime {
  const agent = state.agents.find((item) => item.identity.id === npcId);
  const visit = agent?.fuelMartVisit;
  const scene = agent?.location?.endpoint.destination;
  const checkout = martFixtures.find((item) => item.id === "checkout");
  const atCheckout = !!checkout && !!visit &&
    Math.hypot(visit.position[0] - checkout.approach[0], visit.position[1] - checkout.approach[1]) <= 0.15;
  const now = (state.time.day - 1) * 1440 + state.time.hour * 60 + state.time.minute;
  const exitLeg = Math.max(0, (fuelMartVisitLegs()?.length ?? 3) - 3);
  const leave = (current: PopulationRuntime): PopulationRuntime => ({
    ...current,
    agents: current.agents.map((item) => item.identity.id !== npcId || !item.fuelMartVisit ? item : {
      ...item,
      fuelMartVisit: { leg: exitLeg, waypoint: 0, position: visit?.position ?? FUEL_AND_GO.shop, decisionMinute },
    }),
  });
  if (!agent || agent.identity.source !== "generated" ||
      !visit?.takingMeal || visit.leg !== 3 || !atCheckout ||
      visit.decisionMinute !== decisionMinute ||
      !scene || scene.kind !== "venue" || scene.locationSlug !== "fuel-and-go" ||
      !agent.destination || !samePopulationScene(agent.destination, scene) ||
      agent.location?.journey || observedMinute !== now || !Number.isSafeInteger(observedMinute))
    return state;
  if (agent.effectiveDecision?.activity !== "eat" ||
      agent.effectiveDecision.startedAt !== decisionMinute ||
      agent.reaction === "safety" || agent.reaction === "closure")
    return leave(state);
  const meal = agent.foodInventory?.find((item) =>
    item.preparation === "consumable" && Number.isSafeInteger(item.quantity) && item.quantity > 0 &&
    !!item.mealEffect && Number.isInteger(item.mealEffect.durationMinutes) &&
    item.mealEffect.durationMinutes >= 1 && item.mealEffect.durationMinutes <= 60 &&
    Number.isInteger(item.mealEffect.hungerRestore) && item.mealEffect.hungerRestore > 0 &&
    item.mealEffect.hungerRestore <= 100);
  if (!meal?.mealEffect) return leave(state);
  if (!stationAvailable) {
    return {
      ...state,
      agents: state.agents.map((item) => item !== agent ? item : {
        ...item, fuelMartVisit: { ...visit, mealProgress: undefined },
      }),
    };
  }
  const previous = visit.mealProgress;
  if (previous?.itemId === meal.itemId && previous.lastMinute === now) return state;
  const startedMinute = previous?.itemId === meal.itemId && previous.lastMinute === now - 1
    ? previous.startedMinute
    : now;
  if (now - startedMinute < meal.mealEffect.durationMinutes) {
    return {
      ...state,
      agents: state.agents.map((item) => item !== agent ? item : {
        ...item, fuelMartVisit: { ...visit, mealProgress: { itemId: meal.itemId, startedMinute, lastMinute: now } },
      }),
    };
  }
  const consumed = runtimeConsumeNpcMeal(state, npcId, {
    scene,
    itemId: meal.itemId,
    decisionMinute,
    startedMinute,
    completedMinute: now,
    verifiedMinutes: now - startedMinute,
    completed: true,
    stationAvailable: true,
  });
  return consumed.accepted ? leave(consumed.state) : {
    ...state,
    agents: state.agents.map((item) => item !== agent ? item : {
      ...item, fuelMartVisit: { ...visit, mealProgress: undefined },
    }),
  };
}

/** Publish actual actor checkpoints only. Checkout is leg 3, followed by return
 * legs. A stale callback cannot advance another visit. */
export function recordFuelMartCheckpoint(
  state: PopulationRuntime, npcId: string, decisionMinute: number,
  leg: number, waypoint: number, position: WalkPoint, doorOpen: boolean,
  access: PopulationFoodShopAccess | null, rows: readonly PopulationFoodCatalogueRow[],
): PopulationRuntime {
  const agent = state.agents.find((item) => item.identity.id === npcId);
  const visit = agent?.fuelMartVisit;
  const legs = fuelMartVisitLegs();
  const step = legs?.[leg];
  if (!agent?.location || agent.location.journey || agent.location.endpoint.destination.locationSlug !== "fuel-and-go" ||
      !visit || visit.decisionMinute !== decisionMinute || visit.leg !== leg || !step ||
      waypoint !== visit.waypoint || !position.every(Number.isFinite) ||
      (step.kind === "door" && !doorOpen)) return state;
  const target = step.route[waypoint];
  if (!target || Math.hypot(position[0]-target[0], position[1]-target[1]) > 0.15) return state;
  const complete = waypoint === step.route.length - 1;
  const nextLeg = complete ? advanceFoodAccessLeg(legs!, leg, position, doorOpen) : leg;
  if (complete && nextLeg === leg) return state;
  let next = state;
  if (leg === 3 && complete && agent.effectiveDecision?.activity === "shop" &&
      agent.effectiveDecision.startedAt === decisionMinute && access) {
    const candidates = rows.filter((row) => row.is_available && row.item && row.shop &&
      row.shop.location_id === access.locationId && row.shop.slug === FUEL_AND_GO.shopSlug &&
      access.shopIds.includes(row.shop.id) && !isDiningItem(row.item) &&
      shopIsOpen(row.shop.is_open, row.shop.opening_hour, row.shop.closing_hour, state.time.hour))
      .sort((a, b) => (a.buy_price ?? a.item!.buy_price) - (b.buy_price ?? b.item!.buy_price) ||
        a.id.localeCompare(b.id));
    for (const row of candidates) {
      const purchase = runtimeNpcFuelMartCataloguePurchase(state, npcId, row,
        JSON.stringify([npcId, "fuel-and-go-retail", decisionMinute, row.id]), access, {
          minute: (state.time.day - 1) * 1440 + state.time.hour * 60 + state.time.minute,
          position, stationAvailable: true,
        });
      if (purchase.accepted) {
        next = purchase.state;
        break;
      }
    }
  }
  if (leg === 3 && complete && agent.effectiveDecision?.startedAt === decisionMinute) {
    const checkout = martFixtures.find((item) => item.id === "checkout");
    const atCheckout = !!checkout &&
      Math.hypot(position[0]-checkout.approach[0], position[1]-checkout.approach[1]) <= 0.15;
    if (atCheckout && access && agent.effectiveDecision?.activity === "eat" &&
        !agent.foodInventory?.some((item) =>
          item.preparation === "consumable" && Number.isSafeInteger(item.quantity) && item.quantity > 0 &&
          !!item.mealEffect && Number.isInteger(item.mealEffect.durationMinutes) &&
          item.mealEffect.durationMinutes >= 1 && item.mealEffect.durationMinutes <= 60 &&
          Number.isInteger(item.mealEffect.hungerRestore) && item.mealEffect.hungerRestore > 0 &&
          item.mealEffect.hungerRestore <= 100)) {
      next = runtimeNpcFoodPurchase(state, npcId, access, rows, "ready-to-eat",
        JSON.stringify([npcId, "meal", decisionMinute]), {
          facilityId: access.facility.id, minute: (state.time.day-1)*1440+state.time.hour*60+state.time.minute,
          arrived: true, stationAvailable: true,
        }).state;
    }
    const stockedAgent = next.agents.find((item) => item.identity.id === npcId);
    const hasMeal = stockedAgent?.foodInventory?.some((item) =>
      item.preparation === "consumable" && Number.isSafeInteger(item.quantity) && item.quantity > 0 &&
      !!item.mealEffect && Number.isInteger(item.mealEffect.durationMinutes) &&
      item.mealEffect.durationMinutes >= 1 && item.mealEffect.durationMinutes <= 60 &&
      Number.isInteger(item.mealEffect.hungerRestore) && item.mealEffect.hungerRestore > 0 &&
      item.mealEffect.hungerRestore <= 100);
    if (atCheckout && hasMeal && agent.effectiveDecision?.activity === "eat") {
      return {
        ...next,
        agents: next.agents.map((item) => item.identity.id !== npcId || !item.fuelMartVisit ? item : {
          ...item,
          fuelMartVisit: { ...item.fuelMartVisit, takingMeal: true, mealProgress: undefined, position },
          venuePosition: position,
        }),
      };
    }
  }
  const finished = nextLeg === legs!.length;
  return { ...next, agents: next.agents.map((item) => item.identity.id !== npcId ? item : {
    ...item,
    fuelMartVisit: finished ? undefined : { ...visit, leg: nextLeg, waypoint: complete ? 0 : waypoint+1, position },
    venuePosition: finished ? undefined : position,
    venueApproach: finished ? undefined : item.venueApproach,
    location: finished ? { endpoint: { destination: { kind: "district" as const,
      districtId: agent.location!.endpoint.destination.districtId, locationSlug: null, landmarkId: null },
      accessCell: agent.location!.endpoint.accessCell }, journey: null } : item.location,
  }) };
}
