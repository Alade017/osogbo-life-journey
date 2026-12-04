import { supabase } from "@/integrations/supabase/client";
import { GAME_RPC_TIMEOUT_MS, withTimeout } from "@/lib/request-timeout";

export const BULK_MINIMUM = 30;
export const BULK_MAXIMUM = 500;
export const DELIVERY_FEE_RATE = 0.05;

/** Depots sell in bulk only. */
export type SupplyMode = "bulk";

export interface SupplierGood {
  itemId: string;
  name: string;
  retailPrice: number;
  bulkPrice: number;
  stock: number;
  stackable: boolean;
  maxStack: number;
}

export interface StallSupplier {
  id: string;
  slug: string;
  name: string;
  category: string;
  locationId: string;
  openHour: number;
  closeHour: number;
  isOpen: boolean;
  atLocation: boolean;
  goods: SupplierGood[];
}

export interface MarketStockItem {
  itemId: string;
  name: string;
  quantity: number;
  stackable: boolean;
  referenceBuyPrice: number;
}

export interface InTransitOrder {
  orderId: string;
  name: string;
  quantity: number;
  arriveAt: string;
}

export interface MarketStock {
  stock: MarketStockItem[];
  inTransit: InTransitOrder[];
}

export interface SupplyReceipt {
  orderId: string;
  mode: SupplyMode;
  item: string;
  quantity: number;
  goodsMinor: number;
  feeMinor: number;
  totalMinor: number;
  cash: number;
  status: "in_transit" | "delivered";
  arriveAt: string;
  duplicate: boolean;
}

export interface Salesman {
  id: string;
  name: string;
  wageMinor: number;
  arrearsMinor: number;
  nextWageDue: string;
  active: boolean;
}

export interface StallStockLine {
  itemId: string;
  name: string;
  quantity: number;
  priceMinor: number;
  referencePriceMinor: number;
}

export type StallOverview =
  | { hasStall: false }
  | {
      hasStall: true;
      id: string;
      name: string;
      category: string;
      ownerOpen: boolean;
      leaseActive: boolean;
      isOpen: boolean;
      closedHours: string;
      takingsMinor: number;
      salesToday: { units: number; amountMinor: number };
      stock: StallStockLine[];
      salesmen: Salesman[];
    };

const ERROR_COPY: Readonly<Record<string, string>> = {
  REGISTERED_ACCOUNT_REQUIRED: "Create an account to trade at the market.",
  CREATE_CHARACTER_FIRST: "Create a character first.",
  SUPPLIER_UNAVAILABLE: "This supplier is no longer taking orders.",
  SUPPLIER_CLOSED: "This supplier is closed right now. Come back when it opens.",
  TRAVEL_TO_SUPPLIER_FIRST: "Travel to this supplier before buying from it.",
  SUPPLY_STOCK_UNAVAILABLE: "Not enough of this item is left with the supplier.",
  BULK_QUANTITY_OUT_OF_RANGE: "Bulk orders are 30 to 500 pieces.",
  BULK_ONLY: "Depots sell in bulk only. Order 30 to 500 pieces.",
  INVALID_QUANTITY: "Choose a valid quantity.",
  ITEM_NOT_FOR_YOUR_STALL:
    "Only goods for your stall category, or goods you ordered from a depot, can go on your stall.",
  USE_MARKET_STOCK:
    "Put on stall takes goods from your market stock. Order them from a depot first.",
  INSUFFICIENT_FUNDS: "You do not have enough cash for this order.",
  INVENTORY_STACK_FULL: "Your inventory cannot hold any more of this item.",
  RENT_A_CURRENT_STALL: "Rent a current stall before doing this.",
  NOT_ENOUGH_MARKET_STOCK: "You do not have that many pieces in market stock yet.",
  PRICE_OUT_OF_RANGE: "The price must be between 1 and 5 times the item's buy price.",
  STALL_STOCK_LIMIT: "Your stall already holds 999 of this item.",
  STALL_LISTING_LIMIT: "Your stall has reached its limit of 20 different items.",
  ITEM_NOT_SELLABLE: "This item cannot be sold on a stall.",
  SALESMAN_LIMIT: "A stall can employ at most two salesmen.",
  INVALID_NAME: "Use a name of 2 to 40 characters.",
  SALESMAN_NOT_FOUND: "That salesman is no longer employed.",
  SALESMAN_HAS_UNPAID_WAGES: "Pay this salesman's unpaid wages before letting them go.",
  INSUFFICIENT_TAKINGS: "You cannot withdraw more than the stall has taken.",
  IDEMPOTENCY_CONFLICT: "That request was already used for something else. Try again.",
};

export function stallSupplyErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? "");
  const code = message
    .match(/\b[A-Z][A-Z0-9_]{2,}\b/g)
    ?.find((candidate) => candidate in ERROR_COPY);
  return code ? ERROR_COPY[code]! : "That change could not be completed. Try again.";
}

type Rpc = (
  name: string,
  args: Record<string, unknown>,
) => Promise<{ data: unknown; error: { message: string } | null }>;

async function callRpc(name: string, args: Record<string, unknown>): Promise<unknown> {
  const rpc = supabase.rpc.bind(supabase) as unknown as Rpc;
  // A hung call must end in an error, otherwise the buttons stay pending forever.
  const { data, error } = await withTimeout(
    rpc(name, args),
    GAME_RPC_TIMEOUT_MS,
    "The market did not respond. Check your connection and try again.",
  );
  if (error) throw new Error(error.message);
  return data;
}

/** Depots that trade in one stall category, or every depot when no category is given. */
export async function listStallSuppliers(category: string | null = null): Promise<StallSupplier[]> {
  return (await callRpc("list_stall_suppliers", { p_category: category })) as StallSupplier[];
}

export async function getMyMarketStock(): Promise<MarketStock> {
  return (await callRpc("get_my_market_stock", {})) as MarketStock;
}

export async function buyStallSupply(input: {
  supplierId: string;
  itemId: string;
  quantity: number;
  requestId?: string;
}): Promise<SupplyReceipt> {
  return (await callRpc("buy_stall_supply", {
    p_supplier_id: input.supplierId,
    p_item_id: input.itemId,
    p_mode: "bulk",
    p_quantity: input.quantity,
    p_request_id: input.requestId ?? crypto.randomUUID(),
  })) as SupplyReceipt;
}

// Goods the Manage stock tab should offer: the stall category's depot goods plus anything the player has bought.
export type StallStockScope = { category: string | null; itemIds: string[] };
export async function getMyStallStockScope(): Promise<StallStockScope> {
  const raw = (await callRpc("my_stall_stock_scope", {})) as {
    category: string | null;
    itemIds: string[];
  };
  return { category: raw.category ?? null, itemIds: raw.itemIds ?? [] };
}

export async function getMyStallOverview(): Promise<StallOverview> {
  return (await callRpc("get_my_stall_overview", {})) as StallOverview;
}

export async function stockStallFromMarket(input: {
  itemId: string;
  quantity: number;
  priceMinor: number;
  requestId?: string;
}) {
  return callRpc("stock_stall_from_market", {
    p_item_id: input.itemId,
    p_quantity: input.quantity,
    p_price_minor: input.priceMinor,
    p_request_id: input.requestId ?? crypto.randomUUID(),
  });
}

export async function hireStallSalesman(name: string) {
  return callRpc("hire_stall_salesman", { p_name: name });
}

export async function dismissStallSalesman(salesmanId: string) {
  return callRpc("dismiss_stall_salesman", { p_salesman_id: salesmanId });
}

export async function withdrawStallTakings(input: { amountMinor: number; requestId?: string }) {
  return callRpc("withdraw_stall_takings", {
    p_amount: input.amountMinor,
    p_request_id: input.requestId ?? crypto.randomUUID(),
  });
}

/** Total in naira for a bulk order, with the 5% delivery fee. */
export function supplyTotal(unitPrice: number, quantity: number) {
  const goods = unitPrice * quantity;
  const fee = Math.ceil(goods * DELIVERY_FEE_RATE);
  return { goods, fee, total: goods + fee };
}

export interface StallIncomeReceipt {
  amount: number;
  claimedAt: string | null;
}

export interface StallIncome {
  hasStall: boolean;
  enrolled: boolean;
  isOpen: boolean;
  /** Unclaimed income that can be paid into the wallet now. */
  claimable: number;
  todayEarned: number;
  todayPaid: number;
  ratePerHour: number;
  dailyCap: number;
  lastReceipt: StallIncomeReceipt | null;
}

export interface StallIncomeClaim {
  requestId: string;
  amount: number;
  cash: number;
  duplicate: boolean;
}

interface RawReceipt {
  amount?: unknown;
  claimedAt?: unknown;
}

function parseReceipt(value: unknown): StallIncomeReceipt | null {
  if (!value || typeof value !== "object") return null;
  const receipt = value as RawReceipt;
  return {
    amount: Number(receipt.amount ?? 0),
    claimedAt: typeof receipt.claimedAt === "string" ? receipt.claimedAt : null,
  };
}

interface RawIncome {
  hasStall?: unknown;
  enrolled?: unknown;
  isOpen?: unknown;
  claimable?: unknown;
  todayEarned?: unknown;
  todayPaid?: unknown;
  ratePerHour?: unknown;
  dailyCap?: unknown;
  lastReceipt?: unknown;
}

interface RawClaim {
  requestId?: unknown;
  amount?: unknown;
  cash?: unknown;
  duplicate?: unknown;
}

export async function getMyStallIncome(): Promise<StallIncome> {
  const raw = (await callRpc("get_stall_income", {})) as RawIncome;
  return {
    hasStall: raw.hasStall === true,
    enrolled: raw.enrolled === true,
    isOpen: raw.isOpen === true,
    claimable: Number(raw.claimable ?? 0),
    todayEarned: Number(raw.todayEarned ?? 0),
    todayPaid: Number(raw.todayPaid ?? 0),
    ratePerHour: Number(raw.ratePerHour ?? 0),
    dailyCap: Number(raw.dailyCap ?? 0),
    lastReceipt: parseReceipt(raw.lastReceipt),
  };
}

/** Pays the unclaimed stall income into the wallet. Reusing the request ID never pays twice. */
export async function claimStallIncome(requestId: string): Promise<StallIncomeClaim> {
  const raw = (await callRpc("claim_stall_income", { p_request_id: requestId })) as RawClaim;
  return {
    requestId: String(raw.requestId ?? requestId),
    amount: Number(raw.amount ?? 0),
    cash: Number(raw.cash ?? 0),
    duplicate: raw.duplicate === true,
  };
}
