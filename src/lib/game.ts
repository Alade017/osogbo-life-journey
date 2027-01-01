import { eleganceTechHub } from "@/game/elegance-tech-hub";
import { osunMallLocation, retiredMallPlace, retiredMallShop } from "@/lib/osun-mall-location";
import {
  electronicsWorldLocation,
  describeElectronicsWorldJob,
} from "@/lib/electronics-world-location";
import { RETIRED_LOCATION_SLUGS } from "@/lib/retired-locations";
import { uniosunCampus } from "@/game/uniosun-campus";
import { OLAIYA_LOCATION } from "@/lib/osogbo-districts";
import { freedomPark } from "@/game/freedom-park";
import { getBusinessOverview, executeBusinessCommand } from "@/lib/business-service";
import { getAdvertisingMarket } from "@/lib/advertising-service";
// Client-side data access for OSUN LIFE.
// Reads go through RLS-protected tables (players only ever see their own rows).
// Every state change goes through server-validated database functions (RPCs);
// the browser has no write access to characters, wallets, missions, etc.
import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database, Json } from "@/integrations/supabase/types";
import { osunHighCourt } from "@/lib/osun-high-court-location";
import { veterinaryClinic } from "@/lib/veterinary-clinic-location";
import { displayNameForLocation, normalizeCityLocation } from "@/lib/location-service";
import { progressionFromExperience, XP_PER_LEVEL } from "@/lib/progression-service";
import { getMissions } from "@/lib/mission-service";

export type Character = Database["public"]["Tables"]["characters"]["Row"];
export type Job = Database["public"]["Tables"]["jobs"]["Row"];
export type Activity = Database["public"]["Tables"]["activities"]["Row"];
export type PlayerSkill = Database["public"]["Tables"]["player_skills"]["Row"];
export type Location = Database["public"]["Tables"]["locations"]["Row"];
export type MapLocation = Pick<
  Location,
  | "id"
  | "name"
  | "slug"
  | "type"
  | "description"
  | "latitude"
  | "longitude"
  | "icon"
  | "image_url"
  | "is_active"
  | "interaction_radius_m"
  | "level_required"
  | "metadata"
>;
export type MapLocationBounds = {
  north: number;
  south: number;
  east: number;
  west: number;
};
export type GamePlace = Database["public"]["Tables"]["game_places"]["Row"];
export type GameBillboard = Database["public"]["Tables"]["game_billboards"]["Row"];
export type Advertisement = Database["public"]["Tables"]["advertisements"]["Row"];
export type BankAccount = {
  id: string;
  account_number: string;
  branch_location_id: string;
  branch_name: string;
  opened_at: string;
};

export type BankAccountLookup = {
  account_number: string;
  bank_name: string;
  holder_name: string;
};

export type BankTransferResult = {
  ok: boolean;
  duplicate: boolean;
  amount: number;
  fee: number;
  bank: number;
  to_account: string;
  to_name: string;
};

export type BankComplaint = {
  id: string;
  subject: string;
  details: string;
  status: "open" | "resolved";
  created_at: string;
  branch_name: string;
};

export { XP_PER_LEVEL };
export const ENERGY_REGEN_SECONDS = 120;

export function formatNaira(n: number | bigint | null | undefined) {
  return "\u20A6" + Number(n ?? 0).toLocaleString("en-NG");
}

/** Short money for HUD pills: ₦40.7M, ₦16.9K. Full figures stay on the wallet page. */
export function formatNairaShort(n: number | bigint | null | undefined) {
  const value = Number(n ?? 0);
  const abs = Math.abs(value);
  const short = (divisor: number, suffix: string) =>
    "\u20A6" + (value / divisor).toFixed(1).replace(/\.0$/, "") + suffix;
  if (abs >= 1_000_000_000) return short(1_000_000_000, "B");
  if (abs >= 1_000_000) return short(1_000_000, "M");
  if (abs >= 10_000) return short(1_000, "K");
  return formatNaira(value);
}

export { careerShiftPay } from "@/lib/economy-service";

export function xpProgress(xp: number) {
  const progression = progressionFromExperience(xp);
  return {
    into: progression.experienceIntoLevel,
    needed: progression.experienceRequired,
    pct: progression.progressPercent,
    toNextLevel: progression.experienceToNextLevel,
    level: progression.level,
  };
}

function unwrap<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export type BankPinStatus = { set: boolean; locked_until: string | null };

export type CharacterDocument = {
  slug: string;
  title: string;
  office: string;
  office_slug: string;
  fee: number;
  issued: boolean;
  issued_at: string | null;
  /** Whether the office is open at this moment (Lagos time). */
  open_now: boolean;
  open_hour: number;
  close_hour: number;
};

/** Bank functions return { ok: false, error } for PIN failures so the attempt count is kept. */
function bankResultOrThrow<T>(data: T): T {
  const result = data as unknown as { ok?: boolean; error?: string } | null;
  if (result && result.ok === false) throw new Error(result.error ?? "Bank request failed");
  return data;
}

/**
 * Typed view of the food functions and table added after the generated Supabase types
 * were last committed. Keeps the generated types file untouched.
 */
type LooseResult<T> = { data: T | null; error: { message: string } | null };
/** A timed meal: cook makes a recipe, eat uses a ready meal from the fridge. */
export type MealAction = "cook" | "eat";

export type FridgeRow = {
  id: string;
  quantity: number;
  expires_at: string | null;
  item: { name: string; slug: string; effects: Json } | null;
};
type LooseQuery<T> = PromiseLike<LooseResult<T[]>> & {
  eq: (column: string, value: string) => PromiseLike<LooseResult<T[]>>;
};
const looseSupabase = supabase as unknown as {
  rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<LooseResult<unknown>>;
  from: (table: string) => {
    select: <T>(columns: string) => LooseQuery<T>;
  };
};

export type FoodRecipeRow = {
  meal_slug: string;
  lines: { ingredient: string; quantity: number; optional?: boolean }[];
  servings: number;
};

/** Every cooking recipe, read from the database so the client and server share one list. */
export async function fetchFoodRecipes(): Promise<FoodRecipeRow[]> {
  const res = await looseSupabase
    .from("food_recipes")
    .select<FoodRecipeRow>("meal_slug, lines, servings");
  return unwrap({ data: res.data ?? [], error: res.error });
}

/** Ingredients the player holds outside the fridge, counted by item slug. */
export async function fetchKitchenStock(): Promise<Record<string, number>> {
  const res = await looseSupabase.from("food_stock").select<{
    quantity: number;
    expires_at: string | null;
    storage_location: string;
    item: { slug: string } | null;
  }>("quantity, expires_at, storage_location, item:inventory_items(slug)");
  const rows = unwrap({ data: res.data ?? [], error: res.error });
  const now = Date.now();
  const counts: Record<string, number> = {};
  for (const row of rows) {
    // Cooking draws from kitchen and fridge stock alike, so both are counted.
    if (!row.item) continue;
    if (row.expires_at !== null && Date.parse(row.expires_at) <= now) continue;
    counts[row.item.slug] = (counts[row.item.slug] ?? 0) + row.quantity;
  }
  return counts;
}

/** Cooks and meals chosen on the server but not yet eaten (for example, the app closed mid-timer). */
export async function fetchPendingCookMeals(): Promise<
  { requestId: string; action: MealAction }[]
> {
  const res = await looseSupabase
    .from("cook_meal_choices")
    .select<{ request_id: string; action: MealAction; eaten_at: string | null }>(
      "request_id, action, eaten_at",
    );
  const rows = unwrap({ data: res.data ?? [], error: res.error });
  return rows
    .filter((row) => row.eaten_at === null)
    .map((row) => ({ requestId: row.request_id, action: row.action }));
}

/** Finished dishes in the player's fridge that have not expired yet. */
export async function fetchFridgeMeals(): Promise<FridgeRow[]> {
  const res = await looseSupabase
    .from("food_stock")
    .select<FridgeRow>("id, quantity, expires_at, item:inventory_items(name, slug, effects)")
    .eq("storage_location", "fridge");
  const rows = unwrap({ data: res.data ?? [], error: res.error });
  const now = Date.now();
  return rows.filter((row) => row.expires_at === null || Date.parse(row.expires_at) > now);
}

function parseBankAccount(value: Json): BankAccount | null {
  if (value === null) return null;
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new Error("The bank account response is invalid.");
  }
  const { id, account_number, branch_location_id, branch_name, opened_at } = value;
  if (
    typeof id !== "string" ||
    typeof account_number !== "string" ||
    typeof branch_location_id !== "string" ||
    typeof branch_name !== "string" ||
    typeof opened_at !== "string"
  ) {
    throw new Error("The bank account response is incomplete.");
  }
  return { id, account_number, branch_location_id, branch_name, opened_at };
}

export const q = {
  accountSummary: () =>
    queryOptions({
      queryKey: ["accountSummary"],
      retry: false,
      queryFn: async () => unwrap(await supabase.rpc("my_account_summary")) as Json,
    }),
  advertisingMarket: () =>
    queryOptions({
      queryKey: ["advertisingMarket"],
      queryFn: getAdvertisingMarket,
      refetchInterval: 60_000,
    }),
  playerAdvertisements: () =>
    queryOptions({
      queryKey: ["playerAdvertisements"],
      staleTime: 30_000,
      queryFn: async () =>
        unwrap(
          await supabase
            .from("player_advertisements")
            .select("*")
            .order("starts_at", { ascending: false }),
        ) as unknown as import("@/lib/map-billboard-map").PlayerBillboardCampaign[],
    }),
  businessMarket: () =>
    queryOptions({
      queryKey: ["businessInvestmentMarket"],
      queryFn: getBusinessOverview,
      refetchInterval: 60_000,
    }),
  character: () =>
    queryOptions({
      queryKey: ["character"],
      retry: false,
      queryFn: async () => unwrap(await supabase.from("characters").select("*").maybeSingle()),
    }),
  homeSave: () =>
    queryOptions({
      queryKey: ["homeSave"],
      retry: false,
      queryFn: async () => unwrap(await supabase.rpc("my_home_save")) as Json,
    }),
  homeVisitPolicy: () =>
    queryOptions({
      queryKey: ["homeVisitPolicy"],
      retry: false,
      queryFn: async () => unwrap(await supabase.rpc("my_home_visit_policy")) as Json,
    }),
  friendHomeVisit: (characterId: string) =>
    queryOptions({
      queryKey: ["friendHomeVisit", characterId],
      retry: false,
      queryFn: async () =>
        unwrap(
          await supabase.rpc("get_friend_home_for_visit", {
            p_target_character_id: characterId,
          }),
        ) as Json,
    }),
  friendHouseVisit: (characterId: string) =>
    queryOptions({
      queryKey: ["friendHouseVisit", characterId],
      retry: false,
      queryFn: async () =>
        unwrap(
          await supabase.rpc("get_friend_house_for_visit", {
            p_target_character_id: characterId,
          }),
        ) as Json,
    }),
  npcs: () =>
    queryOptions({
      queryKey: ["npcs"],
      staleTime: 5 * 60_000,
      queryFn: async () => unwrap(await supabase.from("npc_definitions").select("*").order("name")),
    }),
  npcRelationships: () =>
    queryOptions({
      queryKey: ["npcRelationships"],
      queryFn: async () => unwrap(await supabase.from("character_npc_relationships").select("*")),
    }),
  npcEvents: () =>
    queryOptions({
      queryKey: ["npcEvents"],
      queryFn: async () =>
        unwrap(
          await supabase
            .from("npc_interaction_events")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(40),
        ),
    }),
  profile: () =>
    queryOptions({
      queryKey: ["profile"],
      queryFn: async () => {
        // Profiles are readable across players, so the query is limited to the signed-in player's row.
        const { data: auth, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        const userId = auth.user?.id;
        if (!userId) throw new Error("Sign in to load your profile.");
        return unwrap(await supabase.from("profiles").select("*").eq("id", userId).maybeSingle());
      },
    }),
  wallet: () =>
    queryOptions({
      queryKey: ["wallet"],
      queryFn: async () => unwrap(await supabase.from("wallets").select("*").maybeSingle()),
    }),
  bankAccount: () =>
    queryOptions({
      queryKey: ["bankAccount"],
      queryFn: async () => parseBankAccount(unwrap(await supabase.rpc("my_bank_account"))),
    }),
  bankComplaints: () =>
    queryOptions({
      queryKey: ["bankComplaints"],
      queryFn: async () =>
        unwrap(await supabase.rpc("my_bank_complaints")) as unknown as BankComplaint[],
    }),
  propertyListings: () =>
    queryOptions({
      queryKey: ["propertyListings"],
      queryFn: async () => unwrap(await supabase.rpc("my_game_property_listings")),
    }),
  transactions: () =>
    queryOptions({
      queryKey: ["transactions"],
      queryFn: async () =>
        unwrap(
          await supabase
            .from("transactions")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(30),
        ),
    }),
  jobs: () =>
    queryOptions({
      queryKey: ["jobs"],
      staleTime: 5 * 60_000,
      retry: false,
      queryFn: async () =>
        unwrap(
          await supabase
            .from("jobs")
            .select("*")
            .neq("slug", "learning_assistant")
            .order("sort_order"),
        )?.map(describeElectronicsWorldJob) ?? null,
    }),
  activities: () =>
    queryOptions({
      queryKey: ["activities"],
      staleTime: 5 * 60_000,
      retry: false,
      queryFn: async () =>
        unwrap(
          await supabase.from("activities").select("*").eq("is_available", true).order("name"),
        ),
    }),
  activityCompletions: () =>
    queryOptions({
      queryKey: ["activityCompletions"],
      staleTime: 15_000,
      refetchInterval: 15_000,
      queryFn: async () =>
        unwrap(
          await supabase
            .from("activity_completions")
            .select("*")
            .order("completed_at", { ascending: false })
            .limit(30),
        ),
    }),
  places: () =>
    queryOptions({
      queryKey: ["places"],
      staleTime: 5 * 60_000,
      queryFn: async () =>
        unwrap(
          await supabase
            .from("game_places")
            .select("*")
            .neq("slug", retiredMallPlace)
            .order("sort_order"),
        ),
    }),
  billboards: () =>
    queryOptions({
      queryKey: ["billboards"],
      staleTime: 60_000,
      queryFn: async () =>
        unwrap(
          await supabase.from("game_billboards").select("*").eq("status", "active").order("name"),
        ),
    }),
  advertisements: () =>
    queryOptions({
      queryKey: ["advertisements"],
      staleTime: 60_000,
      queryFn: async () =>
        unwrap(
          await supabase
            .from("advertisements")
            .select("*")
            .eq("status", "active")
            .order("starts_at", { ascending: false }),
        ),
    }),
  educationCourses: () =>
    queryOptions({
      queryKey: ["educationCourses"],
      staleTime: 5 * 60_000,
      queryFn: async () =>
        unwrap(await supabase.from("education_courses").select("*").order("sort_order")),
    }),
  myCourses: () =>
    queryOptions({
      queryKey: ["myCourses"],
      queryFn: async () => unwrap(await supabase.from("player_courses").select("*")),
    }),
  myJobs: () =>
    queryOptions({
      queryKey: ["myJobs"],
      queryFn: async () => unwrap(await supabase.from("character_jobs").select("*")),
    }),
  playerSkills: () =>
    queryOptions({
      queryKey: ["playerSkills"],
      queryFn: async () => unwrap(await supabase.from("player_skills").select("*")),
    }),
  venueTradingHours: () =>
    queryOptions({
      queryKey: ["venueTradingHours"],
      staleTime: 5 * 60_000,
      queryFn: async () =>
        unwrap(
          await supabase.from("venue_trading_hours").select("slug, opening_hour, closing_hour"),
        ) ?? [],
    }),
  locations: () =>
    queryOptions({
      queryKey: ["locations"],
      staleTime: 5 * 60_000,
      queryFn: async () =>
        (
          unwrap(
            await supabase
              .from("locations")
              .select("*")
              .eq("is_active", true)
              .not("slug", "in", RETIRED_LOCATION_SLUGS)
              .order("sort_order"),
          ) ?? []
        ).map((raw) => {
          // PostgREST returns numeric columns as strings; the map and street code expect numbers.
          const location = {
            ...raw,
            map_x: Number(raw.map_x),
            map_y: Number(raw.map_y),
            canvas_x: Number(raw.canvas_x),
            canvas_y: Number(raw.canvas_y),
          };
          if (location.slug === osunMallLocation.slug) return { ...location, ...osunMallLocation };
          if (location.slug === eleganceTechHub.slug)
            return {
              ...location,
              name: eleganceTechHub.name,
              description: eleganceTechHub.description,
              tagline: eleganceTechHub.tagline,
            };
          if (location.slug === osunHighCourt.slug) return { ...location, ...osunHighCourt };
          if (location.slug === electronicsWorldLocation.slug)
            return { ...location, ...electronicsWorldLocation };
          if (location.slug === veterinaryClinic.slug) return { ...location, ...veterinaryClinic };
          if (location.slug === OLAIYA_LOCATION.slug)
            return { ...location, name: OLAIYA_LOCATION.name };
          if (location.slug === uniosunCampus.slug)
            return {
              ...location,
              name: uniosunCampus.name,
              tagline: uniosunCampus.description,
              description: uniosunCampus.description,
            };
          if (location.slug === freedomPark.slug) return { ...location, name: freedomPark.name };
          const name = displayNameForLocation(location);
          return name === location.name ? location : { ...location, name };
        }),
    }),
  mapLocations: (bounds?: MapLocationBounds) =>
    queryOptions({
      queryKey: ["mapLocations", bounds ?? null],
      staleTime: 60_000,
      retry: false,
      queryFn: async () => {
        const pageSize = 500;
        const allLocations: MapLocation[] = [];
        for (let from = 0; ; from += pageSize) {
          let request = supabase
            .from("locations")
            .select(
              "id,name,slug,type,description,latitude,longitude,icon,image_url,is_active,interaction_radius_m,level_required,metadata",
            )
            .eq("is_active", true)
            .not("slug", "in", RETIRED_LOCATION_SLUGS);
          if (bounds) {
            request = request
              .gte("latitude", bounds.south)
              .lte("latitude", bounds.north)
              .gte("longitude", bounds.west)
              .lte("longitude", bounds.east);
          }
          const page = unwrap(await request.order("name").range(from, from + pageSize - 1)) ?? [];
          allLocations.push(...page);
          if (page.length < pageSize) break;
        }
        return allLocations.map(normalizeCityLocation);
      },
    }),
  locationById: (id: string | null) =>
    queryOptions({
      queryKey: ["mapLocation", id],
      enabled: !!id,
      staleTime: 60_000,
      retry: false,
      queryFn: async () => {
        if (!id) return null;
        const location = unwrap(
          await supabase
            .from("locations")
            .select(
              "id,name,slug,type,description,latitude,longitude,icon,image_url,is_active,interaction_radius_m,level_required,metadata",
            )
            .eq("id", id)
            .eq("is_active", true)
            .not("slug", "in", RETIRED_LOCATION_SLUGS)
            .maybeSingle(),
        );
        return location ? normalizeCityLocation(location) : null;
      },
    }),
  searchMapLocations: (search: string) =>
    queryOptions({
      queryKey: ["mapLocationSearch", search],
      enabled: search.length >= 3,
      staleTime: 30_000,
      retry: false,
      queryFn: async () => {
        const request = () =>
          supabase
            .from("locations")
            .select(
              "id,name,slug,type,description,latitude,longitude,icon,image_url,is_active,interaction_radius_m,level_required,metadata",
            )
            .eq("is_active", true)
            .not("slug", "in", RETIRED_LOCATION_SLUGS)
            .not("latitude", "is", null)
            .not("longitude", "is", null);
        const displayNames = [
          freedomPark,
          OLAIYA_LOCATION,
          uniosunCampus,
          osunHighCourt,
          electronicsWorldLocation,
          eleganceTechHub,
        ];
        const matchingSlugs = displayNames
          .filter(({ name, slug }) => {
            const query = search.trim().toLowerCase();
            return (
              name.toLowerCase().includes(query) ||
              (slug === uniosunCampus.slug &&
                ("uniosun".includes(query) || "osogbo school of art".includes(query)))
            );
          })
          .map(({ slug }) => slug);
        const hiddenNames = `(${displayNames.map(({ slug }) => slug).join(",")})`;
        const [result, renamedResult] = await Promise.all([
          request()
            .not("latitude", "is", null)
            .not("longitude", "is", null)
            .not("slug", "in", hiddenNames)
            .ilike("name", `%${search}%`)
            .order("name")
            .limit(10),
          matchingSlugs.length ? request().in("slug", matchingSlugs).order("name") : null,
        ]);
        const renamed = renamedResult ? (unwrap(renamedResult) ?? []) : [];
        return [...renamed, ...(unwrap(result) ?? [])].slice(0, 10).map(normalizeCityLocation);
      },
    }),
  visits: () =>
    queryOptions({
      queryKey: ["visits"],
      queryFn: async () => unwrap(await supabase.from("location_visits").select("*")),
    }),
  inventory: () =>
    queryOptions({
      queryKey: ["inventory"],
      queryFn: async () =>
        unwrap(
          await supabase
            .from("player_inventory")
            .select("*, item:inventory_items(*)")
            .order("acquired_at"),
        ),
    }),
  shops: () =>
    queryOptions({
      queryKey: ["shops"],
      staleTime: 60_000,
      queryFn: async () =>
        unwrap(
          await supabase.from("shops").select("*").eq("is_open", true).neq("slug", retiredMallShop),
        ),
    }),
  shopItems: () =>
    queryOptions({
      queryKey: ["shopItems"],
      staleTime: 60_000,
      queryFn: async () =>
        unwrap(
          await supabase
            .from("shop_items")
            .select("*, item:inventory_items(*), shop:shops!inner(*)")
            .eq("is_available", true)
            .neq("shop.slug", retiredMallShop),
        ),
    }),
  equipment: () =>
    queryOptions({
      queryKey: ["equipment"],
      queryFn: async () =>
        unwrap(
          await supabase
            .from("player_equipment")
            .select("*, item:inventory_items(*)")
            .order("slot"),
        ),
    }),
  missions: (userId = "", characterId = "") =>
    queryOptions({
      queryKey: ["missions", userId, characterId],
      enabled: !!userId && !!characterId,
      queryFn: () => getMissions(userId, characterId),
      retry: false,
    }),
  notifications: () =>
    queryOptions({
      queryKey: ["notifications"],
      queryFn: async () =>
        unwrap(
          await supabase
            .from("notifications")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(50),
        ),
    }),
};

/** Wraps a server-validated game action; refreshes all player data after it runs. */
export function useGameAction<TArgs, TResult>(
  fn: (args: TArgs) => Promise<TResult>,
  opts?: { onSuccess?: (r: TResult) => void; onError?: (error: Error) => void },
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (r) => opts?.onSuccess?.(r),
    onError: (e: Error) => {
      opts?.onError?.(e);
      toast.error(e.message);
    },
    onSettled: () => qc.invalidateQueries(),
  });
}

/** A trip counts only when the database says the character now stands in the chosen place. */
function confirmArrival<T>(result: T, locationId: string): T {
  const confirmed =
    !!result &&
    typeof result === "object" &&
    (result as { location_id?: unknown }).location_id === locationId;
  if (!confirmed)
    throw new Error("The server did not confirm your arrival. Refresh and try again.");
  return result;
}

export const rpc = {
  businessAction: executeBusinessCommand,
  savePlayerWorldPosition: async (args: {
    worldX: number;
    worldY: number;
    buildingSlug: string | null;
    expectedRevision: number;
    requestId: string;
  }) =>
    unwrap(
      await supabase.rpc("save_player_world_position", {
        p_world_x: args.worldX,
        p_world_y: args.worldY,
        p_building_slug: args.buildingSlug ?? "",
        p_expected_revision: args.expectedRevision,
        p_request_id: args.requestId,
      }),
    ) as Json,
  travelToCityLocation: async (args: {
    locationId: string;
    mode: string;
    worldX: number;
    worldY: number;
    expectedRevision: number;
    requestId: string;
  }) =>
    confirmArrival(
      unwrap(
        await supabase.rpc("travel_to_city_location", {
          p_location_id: args.locationId,
          p_mode: args.mode,
          p_world_x: args.worldX,
          p_world_y: args.worldY,
          p_expected_revision: args.expectedRevision,
          p_request_id: args.requestId,
        }),
      ) as Json,
      args.locationId,
    ),
  chooseCookMeal: async (args: { mealSlug: string; requestId: string; action?: MealAction }) =>
    unwrap(
      await looseSupabase.rpc("set_cook_meal_choice", {
        p_meal_slug: args.mealSlug,
        p_request_id: args.requestId,
        p_action: args.action ?? "cook",
      }),
    ),
  eatReadyMeal: async (requestId: string) =>
    unwrap(await looseSupabase.rpc("eat_ready_meal", { p_request_id: requestId })) as {
      meal: string;
      health: number;
      energy: number;
      hunger: number;
      thirst: number;
    },
  discardCookMeal: async (requestId: string) =>
    unwrap(
      await looseSupabase.rpc("discard_cook_meal_choice", {
        p_request_id: requestId,
      }),
    ),
  cookMeal: async (args: { mealSlug: string | null; servings: number; requestId: string }) =>
    unwrap(
      await looseSupabase.rpc("cook_meal", {
        p_meal_slug: args.mealSlug,
        p_servings: args.servings,
        p_request_id: args.requestId,
      }),
    ) as {
      meal: string;
      servings: number;
      health: number;
      energy: number;
      hunger: number;
      thirst: number;
    },
  /** Charges running energy: 1 point per full 30 seconds the server accepts. */
  runEnergyCost: async (args: { seconds: number; requestId: string }) =>
    unwrap(
      await looseSupabase.rpc("run_energy_cost", {
        p_seconds: args.seconds,
        p_request_id: args.requestId,
      }),
    ) as { energy: number; energy_spent: number; seconds_counted: number },
  eatFridgeMeal: async (args: { stockId: string; requestId: string }) =>
    unwrap(
      await looseSupabase.rpc("eat_fridge_meal", {
        p_stock_id: args.stockId,
        p_request_id: args.requestId,
      }),
    ) as {
      item: string;
      category: string;
      time_minutes: number;
      health: number;
      energy: number;
      hunger: number;
      thirst: number;
    },
  saveMyHome: async (payload: Json, expectedRevision: number) =>
    unwrap(
      await supabase.rpc("save_my_home", {
        p_payload: payload,
        p_expected_revision: expectedRevision,
      }),
    ) as Json,
  setHomeVisitAccess: async (allowFriends: boolean) =>
    unwrap(
      await supabase.rpc("set_my_home_visit_access", { p_allow_friends: allowFriends }),
    ) as Json,

  setMyAppTileStyle: async (style: "rounded" | "circle") =>
    unwrap(await supabase.rpc("set_my_app_tile_style", { p_style: style })),
  setMyAppTheme: async (theme: "light" | "dark") =>
    unwrap(await supabase.rpc("set_my_app_theme", { p_theme: theme })),
  updateMySettings: async (patch: {
    displayName?: string | undefined;
    musicEnabled?: boolean | undefined;
    effectsEnabled?: boolean | undefined;
    reducedMotion?: boolean | undefined;
  }) =>
    unwrap(
      await supabase.rpc("update_my_settings", {
        ...(patch.displayName !== undefined ? { p_display_name: patch.displayName } : {}),
        ...(patch.musicEnabled !== undefined ? { p_music_enabled: patch.musicEnabled } : {}),
        ...(patch.effectsEnabled !== undefined ? { p_effects_enabled: patch.effectsEnabled } : {}),
        ...(patch.reducedMotion !== undefined ? { p_reduced_motion: patch.reducedMotion } : {}),
      }),
    ) as Json,
  purchaseHomeUpgrade: async (args: {
    roomId: string;
    upgradeId: string;
    expectedRevision: number;
    requestId: string;
  }) =>
    unwrap(
      await supabase.rpc("purchase_home_upgrade", {
        p_room_id: args.roomId,
        p_upgrade_id: args.upgradeId,
        p_expected_revision: args.expectedRevision,
        p_request_id: args.requestId,
      }),
    ) as Json,
  purchaseHomeFurniture: async (args: {
    itemId: string;
    expectedRevision: number;
    requestId: string;
  }) =>
    unwrap(
      await supabase.rpc("purchase_home_furniture", {
        p_item_id: args.itemId,
        p_expected_revision: args.expectedRevision,
        p_request_id: args.requestId,
      }),
    ) as Json,
  interactWithNpc: async (args: { npcId: string; action: string; requestId: string }) =>
    unwrap(
      await supabase.rpc("interact_with_npc", {
        p_npc_id: args.npcId,
        p_action: args.action,
        p_request_id: args.requestId,
      }),
    ) as unknown as {
      event_id: string;
      accepted: boolean;
      message: string;
      friendship?: number;
      romance?: number;
      trust?: number;
      conflict?: number;
      meetings?: number;
      duplicate: boolean;
    },
  refreshEnergy: async () => unwrap(await supabase.rpc("refresh_my_energy")),
  selectJob: async (jobId: string) => unwrap(await supabase.rpc("select_job", { p_job_id: jobId })),
  completeEducationCourse: async (courseSlug: string) =>
    unwrap(
      await supabase.rpc("complete_education_course", { p_course_slug: courseSlug }),
    ) as unknown as {
      course: string;
      tuition: number;
      energy_spent: number;
      intelligence_gain: number;
      career_gain: number;
    },
  performJob: async (args: { requestId: string }) =>
    unwrap(await supabase.rpc("perform_job", { p_request_id: args.requestId })) as unknown as {
      earned: number;
      xp: number;
      energy_spent: number;
      hunger_gained: number;
      thirst_gained: number;
      duration_minutes: number;
      game_time: { minute: number; hour: number; day: number; weekday: number };
      stress_gained: number;
      level: number;
    },
  promoteCurrentJob: async () => unwrap(await supabase.rpc("promote_current_job")) as Json,
  acquireProperty: async (args: { propertyId: string; tenure: "owned" | "rented" }) =>
    unwrap(
      await supabase.rpc("acquire_game_property", {
        p_property_id: args.propertyId,
        p_tenure: args.tenure,
      }),
    ) as Json,
  travelToLocation: async ({ locationId, mode }: { locationId: string; mode: string }) =>
    confirmArrival(
      unwrap(
        await supabase.rpc("travel_to_location", { p_location_id: locationId, p_mode: mode }),
      ) as unknown as {
        location_id: string;
        location: string;
        mode: string;
        fare: number;
        travel_minutes: number;
        first_visit: boolean;
        weather?: string;
        traffic?: string;
        game_time?: { minute: number; hour: number; day: number; weekday: number };
      },
      locationId,
    ),
  savePlayerMapPosition: async (position: {
    latitude: number;
    longitude: number;
    movementState: "idle" | "walking";
  }) =>
    unwrap(
      await supabase.rpc("save_player_map_position", {
        p_latitude: position.latitude,
        p_longitude: position.longitude,
        p_movement_state: position.movementState,
      }),
    ),
  eatAtPlace: async (placeId: string) =>
    unwrap(await supabase.rpc("eat_at_place", { p_place_id: placeId })) as unknown as {
      venue: string;
      cost: number;
      hunger_restored: number;
      happiness_gained: number;
    },
  mallLeisureActivity: async (args: {
    activity: "cinema_ticket" | "arcade_play";
    requestId: string;
  }) =>
    unwrap(
      await supabase.rpc("mall_leisure_activity", {
        p_activity: args.activity,
        p_request_id: args.requestId,
      }),
    ) as unknown as {
      activity: string;
      cost: number;
      happiness_gained: number;
      minutes: number;
      cash: number;
    },
  useInventoryItem: async (inventoryId: string) =>
    unwrap(await supabase.rpc("use_inventory_item", { p_inventory_id: inventoryId })),
  discardInventoryItem: async (inventoryId: string, quantity = 1) =>
    unwrap(
      await supabase.rpc("discard_inventory_item", {
        p_inventory_id: inventoryId,
        p_quantity: quantity,
      }),
    ),
  equipInventoryItem: async (inventoryId: string, slot: string) =>
    unwrap(
      await supabase.rpc("equip_inventory_item", { p_inventory_id: inventoryId, p_slot: slot }),
    ),
  unequipItem: async (slot: string) => unwrap(await supabase.rpc("unequip_item", { p_slot: slot })),
  saveDashboardPins: async (pins: string[]) =>
    unwrap(await supabase.rpc("save_dashboard_pins", { p_pins: pins })) as Json,
  depositCash: async (amount: number) =>
    unwrap(await supabase.rpc("bank_deposit_cash", { p_amount: amount })),
  withdrawCash: async (amount: number, pin: string) =>
    bankResultOrThrow(
      unwrap(await supabase.rpc("bank_withdraw_cash", { p_amount: amount, p_pin: pin })),
    ),
  bankPinStatus: async () =>
    unwrap(await supabase.rpc("bank_pin_status")) as unknown as BankPinStatus,
  setBankPin: async (args: { pin: string; currentPin?: string | null }) =>
    bankResultOrThrow(
      unwrap(
        await supabase.rpc("set_bank_pin", {
          p_pin: args.pin,
          p_current_pin: args.currentPin ?? null,
        }),
      ),
    ),
  resetBankPin: async () => bankResultOrThrow(unwrap(await supabase.rpc("reset_bank_pin"))),
  documentOverview: async () =>
    unwrap(await supabase.rpc("document_overview")) as unknown as CharacterDocument[],
  issueDocument: async (slug: string) =>
    bankResultOrThrow(unwrap(await supabase.rpc("issue_document", { p_slug: slug }))),
  lookupBankAccount: async (accountNumber: string) =>
    unwrap(
      await supabase.rpc("bank_lookup_account", { p_account_number: accountNumber }),
    ) as unknown as BankAccountLookup,
  transferBankMoney: async (args: {
    accountNumber: string;
    amount: number;
    requestId: string;
    pin: string;
  }) =>
    bankResultOrThrow(
      unwrap(
        await supabase.rpc("bank_transfer_to_account", {
          p_account_number: args.accountNumber,
          p_amount: args.amount,
          p_request_id: args.requestId,
          p_pin: args.pin,
        }),
      ),
    ) as unknown as BankTransferResult,
  fileBankComplaint: async (args: { subject: string; details: string; requestId: string }) =>
    unwrap(
      await supabase.rpc("bank_file_complaint", {
        p_subject: args.subject,
        p_details: args.details,
        p_request_id: args.requestId,
      }),
    ) as unknown as { ok: boolean; duplicate: boolean; id?: string },
  openBankAccount: async () => {
    const account = parseBankAccount(unwrap(await supabase.rpc("open_bank_account")));
    if (!account) throw new Error("The bank account was not returned after opening.");
    return account;
  },
  purchaseShopItem: async (args: { shopItemId: string; quantity: number; requestId: string }) =>
    unwrap(
      await supabase.rpc("purchase_shop_item", {
        p_shop_item_id: args.shopItemId,
        p_quantity: args.quantity,
        p_request_id: args.requestId,
      }),
    ),
  haggleShopItem: async (args: { shopItemId: string; requestId: string }) =>
    unwrap(
      await supabase.rpc("haggle_shop_item", {
        p_shop_item_id: args.shopItemId,
        p_request_id: args.requestId,
      }),
    ),
  sellInventoryItem: async (args: { shopId: string; inventoryId: string; quantity: number }) =>
    unwrap(
      await supabase.rpc("sell_inventory_item", {
        p_shop_id: args.shopId,
        p_inventory_id: args.inventoryId,
        p_quantity: args.quantity,
      }),
    ),
  performLocationActivity: async (args: {
    locationId: string;
    action: "worship" | "tithe" | "file_complaint";
    amount?: number;
    targetCharacterId?: string | null;
    details?: string | null;
    requestId: string;
  }) =>
    unwrap(
      await supabase.rpc("perform_location_activity", {
        p_location_id: args.locationId,
        p_action: args.action,
        p_request_id: args.requestId,
        p_amount: args.amount ?? 0,
        ...(args.targetCharacterId ? { p_target_character_id: args.targetCharacterId } : {}),
        ...(args.details ? { p_details: args.details } : {}),
      }),
    ),
  claimMission: async (id: string) =>
    unwrap(await supabase.rpc("claim_mission", { p_player_mission_id: id })) as unknown as {
      money: number;
      xp: number;
    },
  markRead: async (id?: string) =>
    unwrap(await supabase.rpc("mark_notifications_read", id ? { p_id: id } : {})),
};
