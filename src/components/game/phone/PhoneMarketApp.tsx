import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Store, ShoppingBag, Sparkles, Check, Package, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { formatNaira, q, rpc, useGameAction } from "@/lib/game";
import { PublicStallDirectory } from "./PublicStallDirectory";
import { StallManagerPanel } from "./StallManagerPanel";
import { StallSupplyPanel } from "./StallSupplyPanel";
import {
  getMarketStallRentStatus,
  getMyPlayerStall,
  getMyStallStock,
  payMarketStallRent,
  rentMarketStall,
  marketStallErrorMessage,
  saveMyPlayerStall,
  STALL_CATEGORY_OPTIONS,
  type StallCategory,
} from "@/lib/market-stall-service";
import { getMyStallStockScope } from "@/lib/stall-supply-service";
import { useStallStockManagement } from "@/hooks/use-stall-stock-management";
import { PaletteSelect } from "@/components/ui/palette-select";
import "./phone-market-app.css";

/**
 * Number field that lets the player type freely and only clamps to the allowed
 * range when they leave the field. Clamping on every keystroke made multi-digit
 * values impossible to type (the first digit was pushed up to the minimum).
 */
function DraftNumberInput({
  value,
  min,
  max,
  onCommit,
  className,
  ...rest
}: {
  value: number;
  min: number;
  max: number;
  onCommit: (next: number) => void;
  className?: string;
  "aria-label": string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      {...rest}
      type="text"
      inputMode="numeric"
      className={className}
      value={draft ?? String(value)}
      onChange={(event) => setDraft(event.target.value.replace(/\D/g, "").replace(/^0+/, ""))}
      onBlur={() => {
        if (draft === null) return;
        const typed = draft === "" ? min : Number(draft);
        onCommit(Math.max(min, Math.min(max, typed)));
        setDraft(null);
      }}
    />
  );
}

const THEMES = [
  { id: "indigo", label: "Adire Indigo", color: "#1e3a8a", border: "#3b82f6" },
  { id: "gold", label: "Osun Gold", color: "#854d0e", border: "#eab308" },
  { id: "green", label: "Grove Green", color: "#14532d", border: "#22c55e" },
  { id: "terracotta", label: "Warm Terracotta", color: "#7c2d12", border: "#f97316" },
];

export function PhoneMarketApp() {
  const character = useQuery(q.character());
  if (character.isPending) return <p role="status">Loading your market…</p>;
  if (character.isError || !character.data)
    return (
      <div role="alert">
        Your character could not load.{" "}
        <button type="button" onClick={() => void character.refetch()}>
          Reload market
        </button>
      </div>
    );
  return <MarketAppContent key={character.data.id} characterId={character.data.id} />;
}

function MarketAppContent({ characterId }: { characterId: string }) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"stalls" | "buy" | "manage" | "players">("stalls");
  const { data: character } = useQuery(q.character());
  const { data: wallet } = useQuery(q.wallet());
  const { data: inventory } = useQuery(q.inventory());
  const { data: locations } = useQuery(q.locations());
  const [quantities, setQuantities] = useState<Record<string, number>>({});

  const stallQuery = useQuery({
    queryKey: ["playerStall", character?.id],
    enabled: !!character?.id,
    queryFn: () => getMyPlayerStall(character!.id),
    retry: false,
  });
  const rentQuery = useQuery({
    queryKey: ["marketStallRent", character?.id],
    enabled: !!character?.id,
    queryFn: getMarketStallRentStatus,
    retry: false,
  });
  const activeLease = rentQuery.isSuccess && rentQuery.data?.status === "current";
  const stockQuery = useQuery({
    queryKey: ["myStallStock", character?.id],
    enabled: !!character?.id && activeLease,
    queryFn: getMyStallStock,
    retry: false,
  });
  const stockScope = useQuery({
    queryKey: ["myStallStockScope", character?.id],
    enabled: !!character?.id && activeLease,
    queryFn: getMyStallStockScope,
    retry: false,
  });
  // Bag goods the stall can sell: depot goods for the stall's category, plus anything the player bought.
  const scopeIds = useMemo(() => new Set(stockScope.data?.itemIds ?? []), [stockScope.data]);
  const bagStock = (inventory ?? []).filter(
    (entry) => entry.item?.sellable && entry.item.buy_price > 0 && scopeIds.has(entry.item_id),
  );
  const stallListing = useQuery({
    queryKey: ["marketStallListing"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("game_properties")
        .select("rent_price")
        .eq("slug", "oja-oba-market-stall")
        .eq("property_type", "market_stall")
        .eq("is_active", true)
        .maybeSingle();
      if (error) throw error;
      return data?.rent_price ?? null;
    },
  });
  const weeklyRentPrice = stallListing.data ?? null;
  const npcStalls = useQuery({
    queryKey: ["npcMarketStalls"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("npc_market_stalls")
        .select("id,name,goods,status,visitor_count");
      if (error) throw error;
      return (data ?? []) as {
        id: string;
        name: string;
        goods: string;
        status: string;
        visitor_count: number;
      }[];
    },
  });

  const [nameDraft, setStallName] = useState<string | undefined>();
  const [categoryDraft, setSelectedCategory] = useState<StallCategory | undefined>();
  const [selectedTheme, setSelectedTheme] = useState("indigo");
  const [openDraft, setStallOpen] = useState<boolean | undefined>();
  const stallName = nameDraft ?? stallQuery.data?.name ?? "";
  const selectedCategory =
    categoryDraft ??
    STALL_CATEGORY_OPTIONS.find((option) => option.id === stallQuery.data?.stall_category)?.id ??
    "fabrics";
  const stallOpen = openDraft ?? stallQuery.data?.is_open ?? false;
  const savedOpen = activeLease && !!stallQuery.data?.is_open;
  const stockManagement = useStallStockManagement(characterId);
  const wasStockBusy = useRef(false);
  useEffect(() => {
    // When a stock save finishes, drop the local edits so the list shows the saved values.
    if (wasStockBusy.current && !stockManagement.busy) setQuantities({});
    wasStockBusy.current = stockManagement.busy;
  }, [stockManagement.busy]);

  const invalidateStallState = async () => {
    await Promise.all([
      queryClient.invalidateQueries(
        { queryKey: ["playerStall", character?.id] },
        { throwOnError: true },
      ),
      queryClient.invalidateQueries({ queryKey: ["marketStallRent", character?.id] }),
      queryClient.invalidateQueries({ queryKey: ["myStallStock", character?.id] }),
      queryClient.invalidateQueries({ queryKey: ["ownedStalls", character?.id] }),
      queryClient.invalidateQueries({ queryKey: ["publicPlayerStalls"] }),
      queryClient.invalidateQueries({ queryKey: q.wallet().queryKey }),
      queryClient.invalidateQueries({ queryKey: q.inventory().queryKey }),
      queryClient.invalidateQueries({ queryKey: ["transactions"] }),
    ]);
    await queryClient.invalidateQueries({ queryKey: ["stallOverview"] });
    await queryClient.invalidateQueries({ queryKey: ["marketStock"] });
  };
  const rentMutation = useMutation({
    mutationFn: () => rentMarketStall(),
    onSuccess: async () => {
      await invalidateStallState();
      toast.success("You rented an Oja-Oba stall for one week.");
    },
    onError: (error: Error) => toast.error(marketStallErrorMessage(error)),
  });
  const payRentMutation = useMutation({
    mutationFn: () => payMarketStallRent(),
    onSuccess: async () => {
      await invalidateStallState();
      toast.success("Your Oja-Oba stall rent is current. Reopen it when you are ready.");
    },
    onError: (error: Error) => toast.error(error.message.replaceAll("_", " ")),
  });
  const saveStallMutation = useMutation({
    mutationFn: async () => {
      if (!character?.id) throw new Error("Character not loaded");
      const name = stallName.trim() || `${character.name}'s Oja-Oba Stall`;
      return saveMyPlayerStall({
        name,
        category: selectedCategory,
        isOpen: stallOpen,
      });
    },
    onSuccess: async (result) => {
      await invalidateStallState();
      setStallName(undefined);
      setSelectedCategory(undefined);
      setStallOpen(undefined);
      toast.success(
        result.isOpen ? "Stall is now open at Oja-Oba Market." : "Stall details saved.",
      );
    },
    onError: (err) => toast.error(marketStallErrorMessage(err)),
  });
  return (
    <div className="phone-sub-app market-app" role="region" aria-label="Market and Stall Rental">
      <div className="phone-sub-header">
        <div className="market-app-hero">
          <span className="market-app-hero-icon">
            <ShoppingBag aria-hidden="true" size={21} />
          </span>
          <div>
            <h2>Market</h2>
            <p>Shop nearby, manage your stall, and discover local sellers.</p>
          </div>
        </div>
        <div className="phone-segmented-tabs market-app-tabs" aria-label="Market sections">
          <button
            type="button"
            aria-pressed={tab === "stalls"}
            className={tab === "stalls" ? "is-active" : ""}
            onClick={() => setTab("stalls")}
          >
            <Store className="h-4 w-4" aria-hidden="true" />
            <span>My Stall</span>
          </button>
          <button
            type="button"
            aria-pressed={tab === "buy"}
            className={tab === "buy" ? "is-active" : ""}
            onClick={() => setTab("buy")}
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span>Buy stock</span>
          </button>
          <button
            type="button"
            aria-pressed={tab === "manage"}
            className={tab === "manage" ? "is-active" : ""}
            onClick={() => setTab("manage")}
          >
            <Package className="h-4 w-4" aria-hidden="true" />
            <span>Manage stock</span>
          </button>
          <button
            type="button"
            aria-pressed={tab === "players"}
            className={tab === "players" ? "is-active" : ""}
            onClick={() => setTab("players")}
          >
            <Store className="h-4 w-4" aria-hidden="true" />
            <span>Player stalls</span>
          </button>
        </div>
      </div>

      <div className="phone-sub-content">
        {tab === "players" ? (
          character?.user_id ? (
            <PublicStallDirectory key={character.user_id} accountId={character.user_id} />
          ) : (
            <p role="status" className="p-3">
              Sign in and load your character to browse player stalls.
            </p>
          )
        ) : tab === "stalls" || tab === "buy" || tab === "manage" ? (
          <div className="market-app-section space-y-4 p-3">
            {tab === "stalls" && (
              <>
                <section
                  className="phone-card market-app-lease space-y-3 p-3"
                  aria-label="Market stall rent"
                >
                  <div>
                    <h3 className="text-sm font-bold">Oja-Oba Stall Lease</h3>
                    <p className="text-xs text-muted-foreground">
                      Rent is paid weekly. An overdue stall closes until rent is current and you
                      reopen it.
                    </p>
                  </div>
                  {rentQuery.isPending && <p role="status">Checking your stall lease…</p>}
                  {rentQuery.isError && (
                    <div role="alert" className="space-y-2">
                      <p>{rentQuery.error.message}</p>
                      <button
                        type="button"
                        className="market-app-action"
                        onClick={() => void rentQuery.refetch()}
                      >
                        Try again
                      </button>
                    </div>
                  )}
                  {rentQuery.data === null && !rentQuery.isPending && !rentQuery.isError && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold">
                        {weeklyRentPrice
                          ? `First week: ${formatNaira(weeklyRentPrice)}`
                          : stallListing.isPending
                            ? "Checking the stall price…"
                            : "This stall is not available to rent right now."}
                      </p>
                      <button
                        type="button"
                        className="rounded-lg bg-primary px-3 py-2 text-xs font-bold text-primary-foreground disabled:opacity-50"
                        disabled={rentMutation.isPending || !character || !weeklyRentPrice}
                        onClick={() => rentMutation.mutate()}
                      >
                        {rentMutation.isPending ? "Renting…" : "Rent a stall"}
                      </button>
                      {rentMutation.isError && (
                        <p role="alert" className="w-full text-xs text-destructive">
                          {marketStallErrorMessage(rentMutation.error)}
                        </p>
                      )}
                    </div>
                  )}
                  {rentQuery.data && (
                    <div className="space-y-2">
                      <p className="text-xs">
                        <strong>{formatNaira(rentQuery.data.weeklyRentMinor)} per week</strong>
                        {" · "}
                        <span className="capitalize">{rentQuery.data.status}</span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Due{" "}
                        {new Intl.DateTimeFormat("en-NG", {
                          dateStyle: "medium",
                          timeStyle: "short",
                          timeZone: "Africa/Lagos",
                        }).format(new Date(rentQuery.data.dueAt))}
                        {" (Lagos)"}
                      </p>
                      {rentQuery.data.status !== "current" && (
                        <div className="space-y-2">
                          <p role="status" className="text-xs">
                            Your stall is closed while rent is overdue. Pay now or use the rent
                            relief options on Property.
                          </p>
                          <button
                            type="button"
                            className="rounded-lg bg-primary px-3 py-2 text-xs font-bold text-primary-foreground disabled:opacity-50"
                            disabled={payRentMutation.isPending}
                            onClick={() => payRentMutation.mutate()}
                          >
                            {payRentMutation.isPending ? "Paying…" : "Pay overdue rent"}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </section>
                {/* Player's Stall Builder Card */}
                {stallQuery.isPending ? (
                  <p role="status">Loading your saved stall…</p>
                ) : stallQuery.isError ? (
                  <div role="alert">
                    <p>Your saved stall could not load. Reload it before editing.</p>
                    <button type="button" onClick={() => void stallQuery.refetch()}>
                      Reload stall details
                    </button>
                  </div>
                ) : (
                  <div className="phone-card market-app-stall">
                    <div className="flex items-center justify-between gap-2 border-b border-border/40 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="phone-app-icon-badge phone-app-green">
                          <Store className="h-4 w-4" />
                        </span>
                        <div>
                          <h3 className="font-bold text-sm">Your Oja-Oba Market Stall</h3>
                          <p className="text-xs text-muted-foreground">Manage your town stall</p>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          savedOpen
                            ? "bg-emerald-500/20 text-emerald-600"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {savedOpen ? "● Open (saved)" : "○ Closed (saved)"}
                      </span>
                    </div>

                    {/* Stall Live Preview */}
                    <div
                      className="market-app-preview my-3 p-3 rounded-xl text-white transition-all"
                      style={{
                        backgroundColor:
                          THEMES.find((t) => t.id === selectedTheme)?.color ?? "#1e3a8a",
                        borderColor:
                          THEMES.find((t) => t.id === selectedTheme)?.border ?? "#3b82f6",
                        borderWidth: 2,
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold tracking-wider uppercase opacity-80">
                          Oja-Oba Stall
                        </span>
                        <span className="text-xs flex items-center gap-1 opacity-90">
                          <TrendingUp className="h-3 w-3" />
                          {stallOpen ? "Receiving Shoppers" : "Standby"}
                        </span>
                      </div>
                      <h4 className="text-lg font-black mt-1">
                        {stallName.trim() || `${character?.name ?? "Your"}'s Market Stall`}
                      </h4>
                      <p className="text-xs opacity-90 mt-0.5">
                        {STALL_CATEGORY_OPTIONS.find((cat) => cat.id === selectedCategory)?.label ??
                          selectedCategory}
                      </p>
                      <div className="mt-3 pt-2 border-t border-white/20 flex justify-between text-xs font-medium">
                        <span>Stall preview</span>
                        <span>{stallOpen ? "Open to visitors" : "Closed"}</span>
                      </div>
                    </div>

                    {/* Stall Form Controls */}
                    <p className="text-xs text-muted-foreground">
                      Preview changes take effect after saving. The status above reflects your saved
                      stall and current lease.
                    </p>
                    <fieldset
                      disabled={!activeLease || saveStallMutation.isPending}
                      className="space-y-3"
                    >
                      <div>
                        <label className="text-xs font-bold block mb-1">Stall Name</label>
                        <input
                          type="text"
                          value={stallName}
                          placeholder={`${character?.name ?? "My"}'s Corner Store`}
                          onChange={(e) => setStallName(e.target.value)}
                          className="w-full text-sm px-3 py-2 rounded-lg border border-border bg-background focus:ring-2 focus:ring-primary outline-none"
                          maxLength={50}
                        />
                      </div>

                      <div>
                        <label className="text-xs font-bold block mb-1">
                          Goods or Service Category
                        </label>
                        <PaletteSelect
                          value={selectedCategory}
                          disabled={!activeLease}
                          onValueChange={(next) => {
                            const category = STALL_CATEGORY_OPTIONS.find(
                              (option) => option.id === next,
                            );
                            if (category) setSelectedCategory(category.id);
                          }}
                          options={STALL_CATEGORY_OPTIONS.map((cat) => ({
                            value: cat.id,
                            label: cat.label,
                          }))}
                        />
                        {selectedCategory && (
                          <p className="text-[11px] text-muted-foreground mt-1">
                            {
                              STALL_CATEGORY_OPTIONS.find((cat) => cat.id === selectedCategory)
                                ?.desc
                            }
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="text-xs font-bold block mb-1">
                          Canopy colour preview
                        </label>
                        <p className="text-[11px] text-muted-foreground mb-2">
                          Preview on this phone; your stall name, goods and open status are saved.
                        </p>
                        <div className="grid min-w-0 grid-cols-2 gap-2 min-[380px]:grid-cols-4">
                          {THEMES.map((theme) => (
                            <button
                              type="button"
                              key={theme.id}
                              onClick={() => setSelectedTheme(theme.id)}
                              className={`py-2 px-1 rounded-lg text-xs font-bold border transition-all text-center ${
                                selectedTheme === theme.id
                                  ? "ring-2 ring-primary border-primary"
                                  : "border-border"
                              }`}
                              style={{ backgroundColor: `${theme.color}25` }}
                            >
                              {theme.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <div>
                          <span className="text-xs font-bold block">Open for Customers</span>
                          <span className="text-[11px] text-muted-foreground">
                            Show your stall as open in town
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={!activeLease}
                          onClick={() => setStallOpen(!stallOpen)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                            stallOpen
                              ? "bg-emerald-600 text-white"
                              : "bg-muted text-foreground hover:bg-muted/80"
                          }`}
                        >
                          {stallOpen ? "Stall is Open" : "Stall is Closed"}
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={!activeLease || saveStallMutation.isPending}
                        onClick={() => saveStallMutation.mutate()}
                        className="w-full py-2.5 rounded-xl font-bold text-sm bg-primary text-primary-foreground hover:opacity-90 transition-all flex items-center justify-center gap-2 mt-2 disabled:opacity-50"
                      >
                        <Check className="h-4 w-4" />
                        {saveStallMutation.isPending ? "Saving stall..." : "Save stall details"}
                      </button>
                      {!activeLease && (
                        <div className="market-app-lease-gate" role="status">
                          <strong>
                            {rentQuery.isPending
                              ? "Checking your stall lease…"
                              : rentQuery.isError
                                ? "Your stall lease could not be verified."
                                : "Rent is required to open your stall."}
                          </strong>
                          <p>
                            {rentQuery.data && rentQuery.data.status !== "current"
                              ? "Your lease is overdue. Pay the outstanding week before reopening your stall."
                              : "Rent the Oja-Oba stall for the first week, then save your details and switch on customer access."}
                          </p>
                          {rentQuery.isSuccess && rentQuery.data === null && (
                            <button
                              type="button"
                              disabled={rentMutation.isPending || !weeklyRentPrice}
                              onClick={() => rentMutation.mutate()}
                            >
                              {rentMutation.isPending
                                ? "Renting…"
                                : weeklyRentPrice
                                  ? `Rent stall · ${formatNaira(weeklyRentPrice)}`
                                  : "Rent unavailable"}
                            </button>
                          )}
                          {rentQuery.isSuccess &&
                            rentQuery.data &&
                            rentQuery.data.status !== "current" && (
                              <button
                                type="button"
                                disabled={payRentMutation.isPending}
                                onClick={() => payRentMutation.mutate()}
                              >
                                {payRentMutation.isPending ? "Paying…" : "Pay overdue rent"}
                              </button>
                            )}
                          {rentQuery.isError && (
                            <button type="button" onClick={() => void rentQuery.refetch()}>
                              Retry lease check
                            </button>
                          )}
                        </div>
                      )}
                      {saveStallMutation.isError && (
                        <p className="market-app-save-error" role="alert">
                          {marketStallErrorMessage(saveStallMutation.error)}
                        </p>
                      )}
                    </fieldset>
                  </div>
                )}
              </>
            )}

            {tab === "stalls" && <StallManagerPanel />}
            {tab === "manage" && !activeLease && (
              <p role="status" className="phone-card p-3 text-xs text-muted-foreground">
                Rent your Oja-Oba stall in My Stall first. Stock can only be managed while your
                lease is current.
              </p>
            )}
            {tab === "manage" && (
              <>
                {(stockManagement.pending || stockManagement.storageError) && (
                  <div role="status" className="phone-card space-y-2 p-3">
                    <p>
                      {stockManagement.storageError
                        ? "The saved stock request could not be read. Restore browser storage and reload the request before changing stock."
                        : "A stock update needs confirmation. Retry the saved request; it will not transfer items twice."}
                    </p>
                    <button
                      type="button"
                      disabled={stockManagement.busy}
                      onClick={() =>
                        stockManagement.storageError
                          ? stockManagement.reloadSaved()
                          : stockManagement.submit()
                      }
                    >
                      {stockManagement.storageError
                        ? "Reload saved stock request"
                        : stockManagement.busy
                          ? "Confirming stock…"
                          : "Retry stock update"}
                    </button>
                  </div>
                )}
                {activeLease && (
                  <section
                    className="phone-card market-app-stock space-y-3 p-3"
                    aria-label="My stall stock"
                  >
                    <div>
                      <h3 className="text-sm font-bold">Manage stock</h3>
                      <p className="text-xs text-muted-foreground">
                        Only goods for your stall are listed here: depot goods for your category and
                        anything you bought from a depot.
                      </p>
                    </div>
                    <div className="market-app-how-to" aria-label="How selling works">
                      <strong className="text-xs">How selling works</strong>
                      <ol className="text-xs text-muted-foreground">
                        <li>
                          <b>Buy stock</b> at a depot in the Buy stock tab. Single items arrive in
                          your bag straight away; bulk orders arrive in a few hours.
                        </li>
                        <li>
                          <b>Put goods on your stall.</b> Items from your bag are listed below. Bulk
                          deliveries wait in the market stock on the My Stall tab. Pick a quantity
                          and a price between the reference buy price and five times it.
                        </li>
                        <li>
                          <b>Customers buy</b> while your stall is open. Most sales happen from 5pm
                          to 8pm. Higher prices sell more slowly. Stalls are closed from midnight to
                          6am.
                        </li>
                        <li>
                          <b>Collect your takings</b> in My Stall. Two salesmen speed up sales.
                        </li>
                      </ol>
                    </div>
                    {stockQuery.isPending && <p role="status">Loading your stock…</p>}
                    {stockQuery.isError && (
                      <div role="alert">
                        <p>Your stall stock could not be loaded.</p>
                        <button
                          type="button"
                          className="market-app-action"
                          onClick={() => void stockQuery.refetch()}
                        >
                          Try again
                        </button>
                      </div>
                    )}
                    <h4 className="text-xs font-bold">On your stall</h4>
                    {stockQuery.data?.length === 0 && (
                      <p className="text-xs text-muted-foreground">
                        Nothing is on your stall yet. Goods you list appear here.
                      </p>
                    )}
                    {stockQuery.data?.map((item) => {
                      const quantity = quantities[`${item.id}:stock`] ?? item.quantity;
                      const price = quantities[`${item.id}:price`] ?? item.priceMinor;
                      return (
                        <div
                          className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-t pt-2"
                          key={item.id}
                        >
                          <div className="min-w-0">
                            <strong className="block text-xs">{item.name}</strong>
                            <span className="text-[11px] text-muted-foreground">
                              {item.quantity === 0 ? "Sold out" : `${item.quantity} listed`} ·{" "}
                              {formatNaira(item.priceMinor)}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <DraftNumberInput
                              aria-label={`Listed quantity for ${item.name}`}
                              min={0}
                              max={999}
                              value={quantity}
                              onCommit={(next) =>
                                setQuantities((current) => ({
                                  ...current,
                                  [`${item.id}:stock`]: next,
                                }))
                              }
                              className="w-14 rounded border bg-background px-2 py-1 text-xs"
                            />
                            <DraftNumberInput
                              aria-label={`Listed price for ${item.name}`}
                              min={item.referenceBuyPrice}
                              max={item.referenceBuyPrice * 5}
                              value={price}
                              onCommit={(next) =>
                                setQuantities((current) => ({
                                  ...current,
                                  [`${item.id}:price`]: next,
                                }))
                              }
                              className="w-20 rounded border bg-background px-2 py-1 text-xs"
                            />
                            <button
                              type="button"
                              className="rounded border px-2 py-1 text-[11px]"
                              disabled={stockManagement.blocked}
                              onClick={() =>
                                stockManagement.submit({
                                  action: "set_price",
                                  itemId: item.id,
                                  priceMinor: price,
                                })
                              }
                            >
                              {stockManagement.busy ? "Saving…" : "Save price"}
                            </button>
                            <button
                              type="button"
                              className="rounded border px-2 py-1 text-[11px]"
                              disabled={stockManagement.blocked}
                              onClick={() =>
                                stockManagement.submit({
                                  action: "set_quantity",
                                  itemId: item.id,
                                  quantity,
                                })
                              }
                            >
                              {stockManagement.busy ? "Saving…" : "Set quantity"}
                            </button>
                            <button
                              type="button"
                              className="rounded border px-2 py-1 text-[11px]"
                              disabled={stockManagement.blocked}
                              onClick={() =>
                                stockManagement.submit({ action: "remove", itemId: item.id })
                              }
                            >
                              {stockManagement.busy ? "Saving…" : "Remove"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    <h4 className="text-xs font-bold">In your bag</h4>
                    {bagStock.map((entry) => {
                      const quantity = quantities[entry.item_id] ?? 1;
                      const price =
                        quantities[`${entry.item_id}:price`] ?? entry.item.buy_price * 2;
                      return (
                        <div
                          className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-t pt-2"
                          key={entry.id}
                        >
                          <div className="min-w-0">
                            <strong className="block text-xs">{entry.item.name}</strong>
                            <span className="text-[11px] text-muted-foreground">
                              {entry.quantity} in bag · reference{" "}
                              {formatNaira(entry.item.buy_price)}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <DraftNumberInput
                              aria-label={`Quantity to stock for ${entry.item.name}`}
                              min={1}
                              max={entry.quantity}
                              value={quantity}
                              onCommit={(next) =>
                                setQuantities((current) => ({
                                  ...current,
                                  [entry.item_id]: next,
                                }))
                              }
                              className="w-14 rounded border bg-background px-2 py-1 text-xs"
                            />
                            <DraftNumberInput
                              aria-label={`Price for ${entry.item.name}`}
                              min={entry.item.buy_price}
                              max={entry.item.buy_price * 5}
                              value={price}
                              onCommit={(next) =>
                                setQuantities((current) => ({
                                  ...current,
                                  [`${entry.item_id}:price`]: next,
                                }))
                              }
                              className="w-20 rounded border bg-background px-2 py-1 text-xs"
                            />
                            <button
                              type="button"
                              className="rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground disabled:opacity-50"
                              disabled={stockManagement.blocked || quantity > entry.quantity}
                              onClick={() =>
                                stockManagement.submit({
                                  action: "add",
                                  itemId: entry.item_id,
                                  quantity,
                                  priceMinor: price,
                                })
                              }
                            >
                              {stockManagement.busy ? "Saving…" : "Put on stall"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    {!bagStock.length && !stockQuery.data?.length && !stockQuery.isPending && (
                      <p role="status" className="text-xs text-muted-foreground">
                        Nothing to list yet. Buy stock for your{" "}
                        {STALL_CATEGORY_OPTIONS.find(
                          (option) => option.id === stockScope.data?.category,
                        )?.label ?? "stall"}{" "}
                        at a depot in the Buy stock tab, then come back here.
                      </p>
                    )}
                  </section>
                )}
              </>
            )}
            {tab === "buy" && (
              <>
                <StallSupplyPanel />
                {/* Popular NPC Market Stalls */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2 px-1">
                    Active Oja-Oba Market Vendors
                  </h4>
                  <div className="space-y-2">
                    {npcStalls.isLoading && <p role="status">Loading market vendors...</p>}
                    {npcStalls.isError && (
                      <p role="alert">
                        Market vendors are unavailable.{" "}
                        <button
                          type="button"
                          className="text-primary underline"
                          onClick={() => void npcStalls.refetch()}
                        >
                          Try again
                        </button>
                      </p>
                    )}
                    {!npcStalls.isLoading && !npcStalls.isError && !npcStalls.data?.length && (
                      <p className="text-xs text-muted-foreground">
                        No town vendors are listed yet.
                      </p>
                    )}
                    {npcStalls.data?.map((npc) => (
                      <div
                        key={npc.id}
                        className="phone-card market-app-vendor flex items-center justify-between gap-3 p-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <strong className="text-sm font-bold truncate">{npc.name}</strong>
                            <span className="text-[10px] bg-emerald-500/20 text-emerald-600 px-1.5 py-0.5 rounded font-bold capitalize">
                              {npc.status}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5 truncate">
                            {npc.goods}
                          </p>
                          <small className="text-[11px] text-primary block mt-1">
                            {npc.visitor_count} visits
                          </small>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
export default PhoneMarketApp;
