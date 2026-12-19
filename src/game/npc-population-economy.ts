import { ECONOMY_ASSUMPTIONS, purchaseTotal } from "@/lib/economy-service";
import { populationSeed, type PopulationIdentity } from "./npc-population";

export type NpcExpense = "food" | "transport" | "rent" | "household" | "recreation" | "medical";
export type NpcEconomyEvent = Readonly<
  {
    id: string;
    minute: number;
  } & (
    | { kind: "income"; amount: number; completedWork: boolean }
    | { kind: "expense"; category: NpcExpense; amount: number }
    | { kind: "save" | "withdraw"; amount: number }
  )
>;
export type NpcOwnedItem = Readonly<{
  itemId: string;
  name: string;
  quantity: number;
  maxStack: number;
  stackable: boolean;
}>;

export type NpcShopStockPurchase = Readonly<{ offerId: string; quantity: number }>;

export type NpcInventory = Readonly<{
  npcId: string;
  items: readonly NpcOwnedItem[];
}>;

export type NpcBudget = Readonly<{
  npcId: string;
  cash: number;
  savings: number;
  income: number;
  expenses: number;
  lastMinute: number;
  eventIdsAtLastMinute: readonly string[];
}>;
export type NpcBudgetResult = Readonly<{
  accepted: boolean;
  budget: NpcBudget;
  reason: string | null;
}>;

const validAmount = (value: number) => Number.isSafeInteger(value) && value > 0;
const employed = (npc: PopulationIdentity) =>
  ["worker", "transport", "public-service"].includes(npc.category);

/** Provisional NPC funds use existing game-value assumptions, not player wallet grants. */
export function initialNpcBudget(npc: PopulationIdentity): NpcBudget | null {
  if (npc.source !== "generated") return null;
  const seed = populationSeed(npc.id + ":budget");
  return {
    npcId: npc.id,
    cash: ECONOMY_ASSUMPTIONS.basicFood * (4 + (seed % 7)),
    savings: employed(npc) ? ECONOMY_ASSUMPTIONS.entryShiftPay * (1 + (seed % 4)) : 0,
    income: 0,
    expenses: 0,
    lastMinute: -1,
    eventIdsAtLastMinute: [],
  };
}

/** Default planning quote only; callers must use actual configured wages when available. */
export function npcShiftPayEstimate(npc: PopulationIdentity): number {
  if (npc.source !== "generated" || !employed(npc)) return 0;
  return ECONOMY_ASSUMPTIONS.entryShiftPay;
}

/** Essential cash reserve is an estimate, not a property lease or a payment obligation. */
export function npcEssentialReserve(): number {
  return (
    ECONOMY_ASSUMPTIONS.basicFood +
    ECONOMY_ASSUMPTIONS.localTransportFare +
    ECONOMY_ASSUMPTIONS.weeklyStarterRent
  );
}

/** Pure transaction reducer. Events must arrive in chronological order and keep stable IDs.
 * Duplicate IDs at the current minute and all older events are rejected.
 * No backend, player wallet, shop stock, or actual property records are touched.
 */
export function applyNpcEconomyEvent(
  npc: PopulationIdentity,
  budget: NpcBudget,
  event: NpcEconomyEvent,
): NpcBudgetResult {
  const reject = (reason: string): NpcBudgetResult => ({ accepted: false, budget, reason });
  if (npc.source !== "generated" || budget.npcId !== npc.id) return reject("Invalid NPC budget.");
  if (
    !event.id.trim() ||
    !validAmount(event.amount) ||
    !Number.isSafeInteger(event.minute) ||
    event.minute < 0
  )
    return reject("Invalid transaction.");
  if (
    event.minute < budget.lastMinute ||
    (event.minute === budget.lastMinute && budget.eventIdsAtLastMinute.includes(event.id))
  )
    return reject("Duplicate or stale transaction.");
  let { cash, savings, income, expenses } = budget;
  switch (event.kind) {
    case "income":
      if (!employed(npc) || !event.completedWork) return reject("No completed work.");
      cash += event.amount;
      income += event.amount;
      break;
    case "expense":
      if (event.amount > cash) return reject("Insufficient NPC cash.");
      if (
        (event.category === "household" || event.category === "recreation") &&
        cash - event.amount < npcEssentialReserve()
      )
        return reject("Protect essential funds.");
      cash -= event.amount;
      expenses += event.amount;
      break;
    case "save":
      if (cash - event.amount < npcEssentialReserve()) return reject("Protect essential funds.");
      cash -= event.amount;
      savings += event.amount;
      break;
    case "withdraw":
      if (event.amount > savings) return reject("Insufficient NPC savings.");
      savings -= event.amount;
      cash += event.amount;
      break;
  }
  if (
    ![cash, savings, income, expenses].every((value) => Number.isSafeInteger(value) && value >= 0)
  )
    return reject("Invalid balance.");
  return {
    accepted: true,
    reason: null,
    budget: {
      ...budget,
      cash,
      savings,
      income,
      expenses,
      lastMinute: event.minute,
      eventIdsAtLastMinute:
        event.minute === budget.lastMinute
          ? [...budget.eventIdsAtLastMinute, event.id]
          : [event.id],
    },
  };
}

export type NpcPurchaseOffer = Readonly<{
  id: string;
  price: number;
  available: boolean;
  category: "food" | "household" | "recreation";
}>;

/** Select an affordable supplied offer, without reserving stock or executing a sale. */
export function chooseNpcPurchase(
  budget: NpcBudget,
  offers: readonly NpcPurchaseOffer[],
  category: NpcPurchaseOffer["category"],
): NpcPurchaseOffer | null {
  const available =
    category === "food" ? budget.cash : Math.max(0, budget.cash - npcEssentialReserve());
  return (
    offers
      .filter(
        (offer) =>
          offer.available &&
          offer.category === category &&
          !purchaseTotal(offer.price, 1, available).error,
      )
      .sort((a, b) => a.price - b.price || a.id.localeCompare(b.id))[0] ?? null
  );
}
