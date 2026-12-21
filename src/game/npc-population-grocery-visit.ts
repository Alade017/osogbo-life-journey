import {
  mallGroceryLegs,
  fishGroceryLegs,
  MALL_GROCERY_CHECKOUT_LEG,
} from "./npc-population-grocery-venues";
import { advanceFoodAccessLeg } from "./npc-population-food-local-access";
import { mallStopById } from "./osun-mall-complex";
import { FISH_MARKET } from "./fish-market-lot";
import { decideNpcActivity } from "./npc-population-needs";
import { resolvePopulationDestination } from "./npc-population-movement";
import { samePopulationScene } from "./npc-population-scene";
import { runtimeNpcFoodPurchase, runtimeNpcMallCataloguePurchase } from "./npc-population-commands";
import {
  populationFoodOffers,
  type PopulationFoodCatalogueRow,
  type PopulationFoodShopAccess,
} from "./npc-population-food-catalogue";
import type { PopulationRuntime } from "./npc-population-runtime";
import type { PopulationRoadAccess } from "./npc-population-road-access";
import type { WalkPoint } from "./grid-walk-path";
import { isDiningItem } from "@/lib/food-venue";
import { purchaseTotal, shopIsOpen } from "@/lib/economy-service";
import { npcEssentialReserve } from "./npc-population-economy";
import { OSUN_MALL_GROCERY_SHOP, MALL_GROCERY_STOP } from "./npc-population-grocery-venues";
export type GroceryVenueKind = "mall" | "fish";
export type GroceryVisit = Readonly<{
  kind: GroceryVenueKind;
  leg: number;
  waypoint: number;
  position: WalkPoint;
  decisionMinute: number;
  queueOrder: number;
}>;
export function groceryVisitLegs(kind: GroceryVenueKind) {
  return kind === "mall" ? mallGroceryLegs() : fishGroceryLegs("fresh");
}
/** Queue order is also the deterministic movement-update order at shared choke points. */
export function compareGroceryQueueOrder(
  a: Pick<GroceryVisit, "queueOrder" | "decisionMinute"> & { npcId: string },
  b: Pick<GroceryVisit, "queueOrder" | "decisionMinute"> & { npcId: string },
) {
  return a.queueOrder - b.queueOrder ||
    a.decisionMinute - b.decisionMinute ||
    a.npcId.localeCompare(b.npcId);
}

export function groceryQueuePositionClear(
  candidate: WalkPoint,
  current: WalkPoint,
  blockers: readonly WalkPoint[],
  minimumDistance = 1.3,
) {
  return blockers.every((point) => {
    const nextDistance = Math.hypot(candidate[0] - point[0], candidate[1] - point[1]);
    const currentDistance = Math.hypot(current[0] - point[0], current[1] - point[1]);
    return nextDistance >= minimumDistance || nextDistance > currentDistance;
  });
}

export function groceryCheckoutOwner(state: PopulationRuntime, kind: GroceryVenueKind) {
  return state.agents
    .filter((agent) => agent.groceryVisit?.kind === kind)
    .sort((a, b) =>
      compareGroceryQueueOrder(
        { ...a.groceryVisit!, npcId: a.identity.id },
        { ...b.groceryVisit!, npcId: b.identity.id },
      ),
    )[0]?.identity.id ?? null;
}
export function initializeGroceryVisit(
  state: PopulationRuntime,
  kind: GroceryVenueKind,
  access: PopulationFoodShopAccess,
  rows: readonly PopulationFoodCatalogueRow[],
  roads: readonly PopulationRoadAccess[],
  isActive: (slug: string) => boolean,
  player: WalkPoint,
) {
  const scene = access.facility.destination;
  const slug = kind === "mall" ? "osun-mall" : "fish-market";
  const entry = kind === "mall" ? (mallStopById.entrance.point as WalkPoint) : FISH_MARKET.spawn;
  if (
    scene.locationSlug !== slug ||
    !isActive(slug) ||
    !groceryVisitLegs(kind) ||
    Math.hypot(player[0] - entry[0], player[1] - entry[1]) < 0.8
  )
    return state;
  const matches = roads.filter(
    (r) =>
      r.landmarkId === scene.landmarkId &&
      r.locationSlug === slug &&
      r.districtId === scene.districtId,
  );
  const cell = matches.length === 1 ? matches[0]?.roadCells[0] : undefined;
  if (!cell) return state;
  if (state.agents.some((agent) =>
    agent.groceryVisit?.kind === kind &&
    Math.hypot(agent.groceryVisit.position[0] - entry[0], agent.groceryVisit.position[1] - entry[1]) < 1.3
  )) return state;
  const queueOrder = state.agents.reduce(
    (next, agent) => agent.groceryVisit?.kind === kind
      ? Math.max(next, agent.groceryVisit.queueOrder + 1)
      : next,
    0,
  );
  for (const agent of state.agents) {
    if (agent.location || agent.identity.homeDistrictId !== scene.districtId) continue;
    const decision = decideNpcActivity(agent.identity, agent.needs, state.time, agent.decision);
    if (
      decision?.activity !== "shop"
    )
      continue;
    const foodOffers = populationFoodOffers(agent, access, rows, "groceries", state.time.hour);
    const nonFoodOffer = kind === "mall" && rows.some((row) => {
      const item = row.item;
      const shop = row.shop;
      if (!row.is_available || !item || !shop || !access.shopIds.includes(shop.id) ||
          shop.location_id !== access.locationId || shop.slug !== OSUN_MALL_GROCERY_SHOP ||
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
    if (!foodOffers.length && !nonFoodOffer) continue;
    const destination = resolvePopulationDestination(agent.identity, decision, isActive);
    if (!destination || !samePopulationScene(destination, scene)) continue;
    return {
      ...state,
      agents: state.agents.map((a) =>
        a === agent
          ? {
              ...a,
              decision,
              effectiveDecision: decision,
              destination,
              location: { endpoint: { destination: scene, accessCell: cell }, journey: null },
              groceryVisit: {
                kind,
                leg: 0,
                waypoint: 0,
                position: entry,
                decisionMinute: decision.startedAt,
                queueOrder,
              },
              venuePosition: entry,
            }
          : a,
      ),
    };
  }
  return state;
}
export function recordGroceryVisitCheckpoint(
  state: PopulationRuntime,
  npcId: string,
  expected: GroceryVisit,
  position: WalkPoint,
  doorOpen: boolean,
  access: PopulationFoodShopAccess | null,
  rows: readonly PopulationFoodCatalogueRow[],
) {
  const agent = state.agents.find((a) => a.identity.id === npcId),
    visit = agent?.groceryVisit;
  const legs = visit ? groceryVisitLegs(visit.kind) : null,
    leg = visit && legs?.[visit.leg],
    target = visit && leg?.route[visit.waypoint];
  if (
    !agent?.location ||
    agent.location.journey ||
    !visit ||
    !leg ||
    !target ||
    visit.kind !== expected.kind ||
    visit.decisionMinute !== expected.decisionMinute ||
    visit.leg !== expected.leg ||
    visit.waypoint !== expected.waypoint ||
    (leg.kind === "door" && !doorOpen) ||
    !position.every(Number.isFinite) ||
    Math.hypot(position[0] - target[0], position[1] - target[1]) > 0.15
  )
    return state;
  const complete = visit.waypoint === leg.route.length - 1;
  const nextLeg = complete ? advanceFoodAccessLeg(legs!, visit.leg, position, doorOpen) : visit.leg;
  if (complete && nextLeg === visit.leg) return state;
  const checkout = visit.kind === "mall" ? MALL_GROCERY_CHECKOUT_LEG : 3;
  if (complete && visit.leg === checkout && groceryCheckoutOwner(state, visit.kind) !== npcId)
    return state;
  const ownsCheckout = complete && visit.leg === checkout &&
    groceryCheckoutOwner(state, visit.kind) === npcId;
  const canShop = ownsCheckout && access &&
    agent.effectiveDecision?.activity === "shop" &&
    agent.effectiveDecision.startedAt === visit.decisionMinute;
  const hasFoodOffer = canShop && populationFoodOffers(agent, access!, rows, "groceries", state.time.hour).length > 0;
  const mallRetailRows = canShop && visit.kind === "mall" && !hasFoodOffer
    ? rows.filter((row) => row.is_available && row.item && row.shop &&
        row.shop.location_id === access!.locationId && row.shop.slug === OSUN_MALL_GROCERY_SHOP &&
        access!.shopIds.includes(row.shop.id) && !isDiningItem(row.item) &&
        shopIsOpen(row.shop.is_open, row.shop.opening_hour, row.shop.closing_hour, state.time.hour))
        .sort((a, b) => (a.buy_price ?? a.item!.buy_price) - (b.buy_price ?? b.item!.buy_price) ||
          a.id.localeCompare(b.id))
    : [];
  let checkoutResult = canShop && hasFoodOffer
    ? runtimeNpcFoodPurchase(
        state, npcId, access!, rows, "groceries",
        JSON.stringify([npcId, "groceries", visit.decisionMinute]),
        { facilityId: access!.facility.id, minute: (state.time.day - 1) * 1440 +
          state.time.hour * 60 + state.time.minute, arrived: true, stationAvailable: true },
      )
    : null;
  if (canShop && !hasFoodOffer && visit.kind === "mall") {
    for (const row of mallRetailRows) {
      const purchase = runtimeNpcMallCataloguePurchase(
        state, npcId, row,
        JSON.stringify([npcId, "osun-mall-retail", visit.decisionMinute, row.id]),
        { locationId: access!.locationId,
          minute: (state.time.day - 1) * 1440 + state.time.hour * 60 + state.time.minute,
          position, stationAvailable: true },
      );
      if (purchase.accepted) { checkoutResult = purchase; break; }
    }
  }
  // A failed checkout must not be recorded as a successful shopping visit.
  // Release the queue position and send the NPC back out without adding stock.
  const checkoutFailed = ownsCheckout && checkoutResult?.accepted !== true;
  const next = checkoutResult?.accepted ? checkoutResult.state : state;
  const done = nextLeg === legs!.length || checkoutFailed;
  return {
    ...next,
    agents: next.agents.map((a) =>
      a.identity.id !== npcId
        ? a
        : {
            ...a,
            groceryVisit: done
              ? undefined
              : { ...visit, leg: nextLeg, waypoint: complete ? 0 : visit.waypoint + 1, position },
            venuePosition: done ? undefined : position,
            location: done
              ? {
                  endpoint: {
                    destination: {
                      kind: "district" as const,
                      districtId: agent.location!.endpoint.destination.districtId,
                      locationSlug: null,
                      landmarkId: null,
                    },
                    accessCell: agent.location!.endpoint.accessCell,
                  },
                  journey: null,
                }
              : a.location,
          },
    ),
  };
}
