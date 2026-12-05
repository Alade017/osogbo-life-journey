import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  ChartNoAxesCombined,
  Coins,
  Landmark,
  LockKeyhole,
  MapPin,
  TrendingUp,
  WalletCards,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";

import { formatNaira, q, rpc } from "@/lib/game";
import { investmentAmountError, settleMyCompanies } from "@/lib/business-service";
import "./business-investment.css";

type BusinessTab = "overview" | "companies" | "business" | "visit" | "earnings";
const BUSINESS_TABS: { id: BusinessTab; label: string; icon: typeof Building2 }[] = [
  { id: "overview", label: "Overview", icon: ChartNoAxesCombined },
  { id: "companies", label: "Companies", icon: Building2 },
  { id: "business", label: "Business", icon: Landmark },
  { id: "visit", label: "Visit", icon: MapPin },
  { id: "earnings", label: "Earnings", icon: WalletCards },
];

// Empty tabs explain what the area is for and, where there is one, offer the next step.
function EmptyNudge({
  title,
  body,
  action,
  onAction,
}: {
  title: string;
  body: string;
  action?: string | undefined;
  onAction?: (() => void) | undefined;
}) {
  return (
    <div className="business-empty">
      <strong>{title}</strong>
      <p>{body}</p>
      {action && onAction && (
        <Button size="sm" onClick={onAction}>
          {action}
        </Button>
      )}
    </div>
  );
}

// Stock a new company starts with: one day of visitors per service, costed at wholesale.
function openingStockCost(services: { visitorsPerDay: number; unitCost: number }[]) {
  return services.reduce((sum, service) => sum + service.visitorsPerDay * service.unitCost, 0);
}

function formatLagos(iso: string) {
  return new Date(iso).toLocaleString("en-NG", {
    timeZone: "Africa/Lagos",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function investmentProgress(maturesAt: string, termDays: number) {
  const termMs = termDays * 24 * 60 * 60 * 1000;
  const remaining = new Date(maturesAt).getTime() - Date.now();
  return Math.max(4, Math.min(100, 100 - (remaining / termMs) * 100));
}

export function BusinessInvestmentApp({ mode }: { mode: "company" | "invest" }) {
  const qc = useQueryClient();
  const [amount, setAmount] = useState("10000");
  const [cancelConfirmId, setCancelConfirmId] = useState<string | null>(null);
  const [tab, setTab] = useState<BusinessTab>("overview");
  const marketQuery = useQuery(q.businessMarket());
  const data = marketQuery.data;
  const mutation = useMutation({
    mutationFn: rpc.businessAction,
    retry: false,
    onSuccess: async () => {
      toast.success("Your game finances have been updated.");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["businessInvestmentMarket"] }),
        qc.invalidateQueries({ queryKey: ["wallet"] }),
        qc.invalidateQueries({ queryKey: ["transactions"] }),
      ]);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  // Shows "Saving…"-style labels on the button that was pressed while its request is in flight.
  const pendingVars = mutation.variables as
    { kind?: string; id?: string; slug?: string; serviceId?: string } | undefined;
  function busy(kind: string, key?: string) {
    return (
      mutation.isPending &&
      pendingVars?.kind === kind &&
      (key === undefined || pendingVars?.id === key || pendingVars?.slug === key)
    );
  }

  function readWhole(id: string): number {
    const raw = (document.getElementById(id) as HTMLInputElement | null)?.value ?? "";
    return raw.trim() === "" ? Number.NaN : Number(raw);
  }

  // Earnings are automatic. Opening the app catches up on any settlement the hourly job has not reached yet.
  useEffect(() => {
    if (mode !== "company") return;
    void settleMyCompanies()
      .then(() => qc.invalidateQueries({ queryKey: ["businessInvestmentMarket"] }))
      .catch(() => undefined);
  }, [mode, qc]);

  if (marketQuery.isPending) return <p className="p-5 text-sm">Loading your game finances…</p>;
  if (marketQuery.error || !data)
    return (
      <div className="p-5">
        <p role="alert">{marketQuery.error?.message ?? "Unable to load the finance market."}</p>
        <Button onClick={() => void marketQuery.refetch()}>Retry</Button>
      </div>
    );

  const activeFixed = data.myInvestments.filter((item) => !item.cancelledAt && !item.claimedAt);
  const investedTotal = activeFixed.reduce((sum, item) => sum + item.principal, 0);
  const expectedReturn = activeFixed.reduce(
    (sum, item) => sum + Math.floor((item.principal * item.yieldBps) / 10_000),
    0,
  );
  // Other players' companies at the character's current location can be visited and paid for.
  const businessesHere = data.companies.filter(
    (company) => !company.isOwner && company.location === data.myLocationSlug,
  );
  const catalogueByName = new Map(data.businesses.map((business) => [business.name, business]));
  const visitWaiting = data.myCompanies.reduce(
    (sum, company) => sum + company.visitSalesPending,
    0,
  );
  const weeklyRent = data.myCompanies.reduce((sum, company) => sum + company.weeklyRent, 0);
  const staffHired = data.myCompanies.reduce((sum, company) => sum + company.staffCount, 0);
  // Each company's newest settlement is its latest hour, so summing those gives what the last hour added to takings.
  const lastHourNet = data.myCompanies.reduce(
    (sum, company) => sum + (company.recentSettlements[0]?.ownerNet ?? 0),
    0,
  );
  const takingsReady = data.myCompanies.reduce((sum, company) => sum + company.takings, 0);
  const records = data.myCompanies
    .flatMap((company) =>
      company.recentSettlements.map((entry) => ({
        ...entry,
        companyId: company.id,
        companyName: company.name,
      })),
    )
    .sort((a, b) => new Date(b.settledAt).getTime() - new Date(a.settledAt).getTime());

  return (
    <div className="phone-finance-app business-finance-app">
      {mode === "company" && (
        <nav className="business-tabs" role="tablist" aria-label="Business sections">
          {BUSINESS_TABS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`business-tab-${item.id}`}
                aria-selected={tab === item.id}
                aria-controls="business-tab-panel"
                className="business-tab"
                onClick={() => setTab(item.id)}
              >
                <Icon size={15} aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
      <div
        className="business-panel"
        role={mode === "company" ? "tabpanel" : undefined}
        id="business-tab-panel"
        aria-labelledby={mode === "company" ? `business-tab-${tab}` : undefined}
      >
        {mutation.isError && (
          <div role="alert">
            <p>{mutation.error.message}</p>
            <Button
              disabled={mutation.isPending}
              onClick={() => mutation.variables && mutation.mutate(mutation.variables)}
            >
              Retry last action
            </Button>
          </div>
        )}
        {mode === "invest" && (
          <section className="investment-summary" aria-label="Investment portfolio summary">
            <div>
              <WalletCards size={17} />
              <span>Active principal</span>
              <strong>{formatNaira(investedTotal)}</strong>
            </div>
            <div>
              <TrendingUp size={17} />
              <span>Expected return</span>
              <strong>{formatNaira(expectedReturn)}</strong>
            </div>
            <div>
              <Coins size={17} />
              <span>Open products</span>
              <strong>{activeFixed.length}</strong>
            </div>
          </section>
        )}
        {mode === "company" ? (
          <>
            {tab === "overview" && (
              <>
                <section className="investment-summary" aria-label="Business overview">
                  <div>
                    <Building2 size={17} />
                    <span>Companies</span>
                    <strong>{data.myCompanies.length}</strong>
                  </div>
                  <div>
                    <WalletCards size={17} />
                    <span>Takings ready</span>
                    <strong>{formatNaira(takingsReady)}</strong>
                  </div>
                  <div>
                    <TrendingUp size={17} />
                    <span>Added last hour</span>
                    <strong>{formatNaira(lastHourNet)}</strong>
                  </div>
                  <div>
                    <Coins size={17} />
                    <span>Visit payments waiting</span>
                    <strong>{formatNaira(visitWaiting)}</strong>
                  </div>
                </section>
                <section className="investment-summary" aria-label="Business costs and reach">
                  <div>
                    <WalletCards size={17} />
                    <span>Weekly rent</span>
                    <strong>{formatNaira(weeklyRent)}</strong>
                  </div>
                  <div>
                    <Building2 size={17} />
                    <span>Staff hired</span>
                    <strong>{staffHired}</strong>
                  </div>
                  <div>
                    <MapPin size={17} />
                    <span>Open here now</span>
                    <strong>{businessesHere.length}</strong>
                  </div>
                </section>
                <p className="phone-finance-hint">
                  Earnings collect in each company's takings every hour, and move to your wallet at
                  midnight (Lagos time) unless you withdraw them first. Visit payments from other
                  players are paid out at the next settlement.
                </p>
                {!data.myCompanies.length && (
                  <EmptyNudge
                    title="Start your first company"
                    body="Buy a business from the Business tab. Once you own it, it earns money automatically every hour. Staff and fair prices raise what it makes."
                    action="Browse businesses"
                    onAction={() => setTab("business")}
                  />
                )}
              </>
            )}
            {tab === "companies" && (
              <>
                <h2>
                  <Building2 size={18} /> Your companies
                </h2>
                <div className="phone-finance-list">
                  {data.myCompanies.map((company) => (
                    <article className="phone-finance-card" key={company.id}>
                      <div>
                        <strong>{company.name}</strong>
                        <small>
                          {company.location} · bought for {formatNaira(company.purchasePrice)}
                        </small>
                      </div>
                      <div className="phone-company-services">
                        {company.services.map((service) => (
                          <label key={service.id}>
                            {service.name}
                            <input
                              aria-label={`${company.name} ${service.name} price`}
                              type="number"
                              min={service.minPrice}
                              max={service.maxPrice}
                              defaultValue={company.prices[service.id] ?? service.defaultPrice}
                              id={`price-${company.id}-${service.id}`}
                            />
                          </label>
                        ))}
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={mutation.isPending}
                        onClick={() => {
                          const prices = Object.fromEntries(
                            company.services.map((service) => [
                              service.id,
                              readWhole(`price-${company.id}-${service.id}`),
                            ]),
                          );
                          const bad = company.services.find((service) => {
                            const value = prices[service.id] as number;
                            return (
                              !Number.isSafeInteger(value) ||
                              value < service.minPrice ||
                              value > service.maxPrice
                            );
                          });
                          if (bad) {
                            toast.error(
                              `Enter a whole price for ${bad.name} between ${bad.minPrice.toLocaleString("en-NG")} and ${bad.maxPrice.toLocaleString("en-NG")}.`,
                            );
                            return;
                          }
                          mutation.mutate({ kind: "configure", id: company.id, prices });
                        }}
                      >
                        {busy("configure", company.id) ? "Saving…" : "Save service prices"}
                      </Button>
                      <section
                        className="space-y-3 rounded-lg border p-3"
                        aria-label={`${company.name} takings`}
                      >
                        <div>
                          <strong className="text-sm">Takings</strong>
                          <p className="text-xs text-muted-foreground">
                            Earnings collect here. Withdraw any time, or they move to your wallet
                            automatically at midnight (Lagos time). Investors receive their share
                            when takings are paid out.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <strong className="text-sm">{formatNaira(company.takings)} ready</strong>
                          <Button
                            size="sm"
                            disabled={company.takings < 1 || mutation.isPending}
                            onClick={() =>
                              mutation.mutate({
                                kind: "withdraw",
                                id: company.id,
                                requestId: crypto.randomUUID(),
                              })
                            }
                          >
                            {busy("withdraw", company.id) ? "Withdrawing…" : "Withdraw takings"}
                          </Button>
                        </div>
                      </section>
                      <section
                        className="space-y-3 rounded-lg border p-3"
                        aria-label={`${company.name} stock`}
                      >
                        <div>
                          <strong className="text-sm">Stock</strong>
                          <p className="text-xs text-muted-foreground">
                            Visits use up stock. A service with no stock cannot be visited until you
                            restock it.
                          </p>
                        </div>
                        {company.services.map((service) => {
                          const units = company.stock[service.id] ?? 0;
                          const inputId = `restock-${company.id}-${service.id}`;
                          return (
                            <div key={service.id} className="space-y-2 rounded-md border p-3">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <strong className="block text-sm">{service.name}</strong>
                                  <p className="text-xs text-muted-foreground">
                                    {units} in stock · costs {formatNaira(service.unitCost)} a unit
                                  </p>
                                </div>
                                {units < 1 ? (
                                  <Badge variant="destructive">Sold out</Badge>
                                ) : (
                                  <Badge variant="secondary">In stock</Badge>
                                )}
                              </div>
                              <div className="flex items-end gap-2">
                                <label className="flex-1 text-xs font-semibold">
                                  Units to buy (30 to 500)
                                  <input
                                    aria-label={`${company.name} ${service.name} units to buy`}
                                    type="number"
                                    min={1}
                                    max={500}
                                    defaultValue={30}
                                    id={inputId}
                                    className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
                                  />
                                </label>
                                <Button
                                  size="sm"
                                  disabled={mutation.isPending}
                                  onClick={() => {
                                    const units = readWhole(inputId);
                                    if (!Number.isSafeInteger(units) || units < 30 || units > 500) {
                                      toast.error(
                                        "Restock in bulk: enter a whole number between 30 and 500.",
                                      );
                                      return;
                                    }
                                    mutation.mutate({
                                      kind: "restock",
                                      id: company.id,
                                      serviceId: service.id,
                                      units,
                                      requestId: crypto.randomUUID(),
                                    });
                                  }}
                                >
                                  {busy("restock", company.id) ? "Restocking…" : "Restock"}
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                        <label className="flex items-center justify-between gap-3 rounded-md border p-3">
                          <span>
                            <strong className="block text-sm">Auto-restock</strong>
                            <span className="text-xs text-muted-foreground">
                              When a service falls below half of a day's visitors, buys bulk stock
                              of 30 to 500 units, up to 1,000 units per service, if you have the
                              cash.
                            </span>
                          </span>
                          <Switch
                            aria-label={`Auto-restock for ${company.name}`}
                            checked={company.autoRestock}
                            disabled={mutation.isPending}
                            onCheckedChange={(enabled) =>
                              mutation.mutate({ kind: "autoRestock", id: company.id, enabled })
                            }
                          />
                        </label>
                      </section>
                      <label className="phone-finance-share-input">
                        Shares to offer (max 3,000)
                        <input
                          aria-label={`${company.name} shares to offer`}
                          type="number"
                          min={0}
                          max={3000}
                          defaultValue={company.sharesForSale}
                          id={`shares-${company.id}`}
                        />
                      </label>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={mutation.isPending}
                        onClick={() => {
                          const shares = readWhole(`shares-${company.id}`);
                          if (!Number.isSafeInteger(shares) || shares < 0 || shares > 3000) {
                            toast.error("Enter a whole number of shares between 0 and 3,000.");
                            return;
                          }
                          mutation.mutate({ kind: "offer", id: company.id, shares });
                        }}
                      >
                        {busy("offer", company.id) ? "Offering…" : "Offer shares"}
                      </Button>
                      <div className="phone-finance-meta">
                        <span>Tier {company.tier}</span>
                        <span>Rent {formatNaira(company.weeklyRent)} a week</span>
                        <span>
                          Staff {company.staffCount} of {company.staffCap} ·{" "}
                          {formatNaira(company.staffDailyWage)} a day each
                        </span>
                        <span>Visit payments waiting {formatNaira(company.visitSalesPending)}</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={mutation.isPending || company.staffCount >= company.staffCap}
                          onClick={() => mutation.mutate({ kind: "hire", id: company.id })}
                        >
                          {busy("hire", company.id) ? "Hiring…" : "Hire staff"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={mutation.isPending || company.staffCount === 0}
                          onClick={() => mutation.mutate({ kind: "dismiss", id: company.id })}
                        >
                          {busy("dismiss", company.id) ? "Dismissing…" : "Dismiss staff"}
                        </Button>
                      </div>
                      <p className="phone-finance-hint">
                        Earnings collect in takings every hour. They move to your wallet at midnight
                        (Lagos time) unless you withdraw them first.
                      </p>
                      {company.recentSettlements.length > 0 && (
                        <div
                          className="phone-finance-ledger"
                          aria-label={`${company.name} recent earnings`}
                        >
                          <strong>Recent earnings</strong>
                          {company.recentSettlements.map((entry) => (
                            <small key={entry.settledAt}>
                              {new Date(entry.settledAt).toLocaleString("en-NG", {
                                timeZone: "Africa/Lagos",
                                dateStyle: "medium",
                                timeStyle: "short",
                              })}
                              {" · sales "}
                              {formatNaira(entry.sales)}
                              {entry.visitSales > 0
                                ? ` (incl. ${formatNaira(entry.visitSales)} from visits)`
                                : ""}
                              {" · rent and wages "}
                              {formatNaira(entry.rent + entry.wages)}
                              {entry.stockCost > 0
                                ? ` · stock bought ${formatNaira(entry.stockCost)}`
                                : ""}
                              {" · added to takings "}
                              {formatNaira(entry.ownerNet)}
                            </small>
                          ))}
                        </div>
                      )}
                    </article>
                  ))}
                  {!data.myCompanies.length && (
                    <EmptyNudge
                      title="No companies yet"
                      body="Companies you buy show up here, with their prices, staff and recent earnings."
                      action="Browse businesses"
                      onAction={() => setTab("business")}
                    />
                  )}
                </div>
              </>
            )}
            {tab === "visit" && (
              <>
                <h2>
                  <MapPin size={18} /> Visit a business here
                </h2>
                {!data.myLocationSlug ? (
                  <EmptyNudge
                    title="Location unknown"
                    body="Your location is not on the map yet. Go to the map first, then come back here."
                  />
                ) : !businessesHere.length ? (
                  <EmptyNudge
                    title="Nothing to visit here"
                    body="Player-owned businesses appear here when you stand where they are on the map. Travel to a place where another player runs a company, then open this tab."
                  />
                ) : (
                  <div className="phone-finance-list">
                    {businessesHere.map((company) => {
                      const catalogue = catalogueByName.get(company.name);
                      return (
                        <article className="phone-finance-card" key={company.id}>
                          <strong>{company.name}</strong>
                          <small>
                            Owned by {company.owner}. Visit payments go to the company and are paid
                            out at its next hourly settlement.
                          </small>
                          {catalogue?.services.map((service) => {
                            const stock = company.stock[service.id] ?? 0;
                            return (
                              <Button
                                key={service.id}
                                size="sm"
                                variant="outline"
                                disabled={mutation.isPending || stock < 1}
                                onClick={() =>
                                  mutation.mutate({
                                    kind: "visit",
                                    id: company.id,
                                    serviceId: service.id,
                                    requestId: crypto.randomUUID(),
                                  })
                                }
                              >
                                {busy("visit", company.id) && pendingVars?.serviceId === service.id
                                  ? "Paying…"
                                  : stock < 1
                                    ? `${service.name} · Out of stock`
                                    : `${service.name} · ${formatNaira(company.prices[service.id] ?? service.defaultPrice)}`}
                              </Button>
                            );
                          })}
                        </article>
                      );
                    })}
                  </div>
                )}
              </>
            )}
            {tab === "business" && (
              <>
                <h2>
                  <Landmark size={18} /> Business opportunities
                </h2>
                {!data.businesses.length && (
                  <EmptyNudge
                    title="No businesses are open right now"
                    body="New businesses open here over time. Check back later."
                  />
                )}
                <div className="phone-finance-list">
                  {data.businesses.map((business) => (
                    <article className="phone-finance-card" key={business.slug}>
                      <strong>{business.name}</strong>
                      <small>
                        {business.location} · Tier {business.tier} · {business.dailyCustomers}{" "}
                        simulated daily customers
                      </small>
                      <small>
                        Rent {formatNaira(business.weeklyRent)} a week · up to {business.staffCap}{" "}
                        staff
                      </small>
                      <p>{business.description}</p>
                      <strong>{formatNaira(business.price)}</strong>
                      <small>
                        Opening stock {formatNaira(openingStockCost(business.services))} is paid on
                        top. Stock costs{" "}
                        {business.services
                          .map(
                            (service) => `${service.name} ${formatNaira(service.unitCost)} a unit`,
                          )
                          .join(" · ")}
                        .
                      </small>
                      {business.owned ? (
                        <small className="phone-finance-reason">
                          Already owned by {business.ownerName ?? "another player"}. You can buy
                          shares in it under Invest.
                        </small>
                      ) : null}
                      <Button
                        size="sm"
                        disabled={mutation.isPending || business.owned}
                        onClick={() =>
                          mutation.mutate({
                            kind: "buy",
                            slug: business.slug,
                            requestId: crypto.randomUUID(),
                          })
                        }
                      >
                        {business.owned
                          ? "Owned"
                          : busy("buy", business.slug)
                            ? "Buying…"
                            : "Buy company"}
                      </Button>
                    </article>
                  ))}
                </div>
              </>
            )}
            {tab === "earnings" && (
              <>
                <h2>
                  <WalletCards size={18} /> Earnings records
                </h2>
                {!records.length ? (
                  <EmptyNudge
                    title="No earnings yet"
                    body={
                      data.myCompanies.length
                        ? "Your first settlement appears here after the next hour."
                        : "Earnings are paid every hour from companies you own. Buy one to start."
                    }
                    action={data.myCompanies.length ? undefined : "Browse businesses"}
                    onAction={() => setTab("business")}
                  />
                ) : (
                  <div className="phone-finance-list">
                    {records.map((entry) => (
                      <article
                        className="phone-finance-card"
                        key={`${entry.companyId}-${entry.settledAt}`}
                      >
                        <strong>{entry.companyName}</strong>
                        <small>{formatLagos(entry.settledAt)}</small>
                        <div className="phone-finance-ledger">
                          <span>
                            Sales {formatNaira(entry.sales)}
                            {entry.visitSales > 0
                              ? ` (incl. ${formatNaira(entry.visitSales)} from visits)`
                              : ""}
                          </span>
                          <span>Rent and wages {formatNaira(entry.rent + entry.wages)}</span>
                          {entry.stockCost > 0 && (
                            <span>Stock bought {formatNaira(entry.stockCost)}</span>
                          )}
                          <strong>Added to takings {formatNaira(entry.ownerNet)}</strong>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
                <p className="phone-finance-hint">Shows each company's latest five settlements.</p>
              </>
            )}
          </>
        ) : (
          <>
            <h2>
              <ChartNoAxesCombined size={18} /> Invest
            </h2>
            <label className="phone-finance-share-input">
              Investment amount in Naira
              <input
                type="number"
                min={1}
                step={1}
                value={amount}
                aria-invalid={!!investmentAmountError(Number(amount), 1, Number.MAX_SAFE_INTEGER)}
                onChange={(event) => setAmount(event.target.value)}
              />
            </label>
            <p className="phone-finance-hint" role="status">
              Choose a product below. Each product sets its own minimum and maximum.
            </p>
            <h3>
              <LockKeyhole size={16} /> Fixed-term products
            </h3>
            <div className="phone-finance-list">
              {data.products.map((product) => (
                <article className="phone-finance-card" key={product.slug}>
                  <strong>{product.name}</strong>
                  <small>
                    {product.termDays} days · {(product.yieldBps / 100).toFixed(0)}% fixed game
                    return
                  </small>
                  <p>{product.description}</p>
                  <small>
                    Minimum {formatNaira(product.minAmount)} · Maximum{" "}
                    {formatNaira(product.maxAmount)}
                  </small>
                  {investmentAmountError(Number(amount), product.minAmount, product.maxAmount) && (
                    <small className="phone-finance-reason" role="status">
                      {investmentAmountError(Number(amount), product.minAmount, product.maxAmount)}
                    </small>
                  )}
                  <Button
                    size="sm"
                    disabled={
                      mutation.isPending ||
                      !!investmentAmountError(Number(amount), product.minAmount, product.maxAmount)
                    }
                    onClick={() =>
                      mutation.mutate({
                        kind: "fixed",
                        slug: product.slug,
                        amount: Number(amount),
                        requestId: crypto.randomUUID(),
                      })
                    }
                  >
                    {busy("fixed", product.slug) ? "Investing…" : "Invest"}
                  </Button>
                </article>
              ))}
            </div>
            <h3>
              <Coins size={16} /> Player-owned companies
            </h3>
            <div className="phone-finance-list">
              {data.companies
                .filter((company) => company.sharesForSale > 0 && !company.isOwner)
                .map((company) => (
                  <article className="phone-finance-card" key={company.id}>
                    <strong>{company.name}</strong>
                    <small>
                      Owned by {company.owner} · {company.sharesForSale} shares offered at{" "}
                      {formatNaira(company.pricePerShare)} each
                    </small>
                    <label className="phone-finance-share-input">
                      Shares to buy
                      <input
                        type="number"
                        min={1}
                        max={Math.min(3000, company.sharesForSale)}
                        defaultValue={1}
                        id={`invest-shares-${company.id}`}
                      />
                    </label>
                    <Button
                      size="sm"
                      disabled={mutation.isPending}
                      onClick={() => {
                        const shares = readWhole(`invest-shares-${company.id}`);
                        const max = Math.min(3000, company.sharesForSale);
                        if (!Number.isSafeInteger(shares) || shares < 1 || shares > max) {
                          toast.error(
                            `Enter a whole number of shares between 1 and ${max.toLocaleString("en-NG")}.`,
                          );
                          return;
                        }
                        mutation.mutate({
                          kind: "invest",
                          id: company.id,
                          requestId: crypto.randomUUID(),
                          shares,
                        });
                      }}
                    >
                      {busy("invest", company.id) ? "Buying…" : "Buy shares"}
                    </Button>
                  </article>
                ))}
              {!data.companies.some((company) => company.sharesForSale > 0 && !company.isOwner) && (
                <p className="phone-finance-empty">No players have offered company shares yet.</p>
              )}
            </div>
            <h3>
              <WalletCards size={16} /> Your investments
            </h3>
            {!data.myInvestments.length && !data.myCompanyInvestments.length && (
              <p className="phone-finance-empty">You do not have any investments yet.</p>
            )}
            {data.myCompanyInvestments.map((holding) => (
              <article className="phone-finance-card" key={holding.companyId}>
                <strong>{holding.name}</strong>
                <small>
                  {holding.shares.toLocaleString("en-NG")} shares ·{" "}
                  {(holding.shares / 100).toFixed(2)}% ownership
                </small>
              </article>
            ))}
            {data.myInvestments.map((investment) => (
              <article className="phone-finance-card" key={investment.id}>
                <strong>{investment.product}</strong>
                <small>
                  {formatNaira(investment.principal)} · matures{" "}
                  {new Date(investment.maturesAt).toLocaleString("en-NG", {
                    timeZone: "Africa/Lagos",
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </small>
                {investment.cancelledAt ? (
                  <small>Cancelled · principal returned; yield forfeited</small>
                ) : investment.claimedAt ? (
                  <small>Claimed</small>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {new Date(investment.maturesAt).getTime() <= Date.now() ? (
                      <Button
                        size="sm"
                        disabled={mutation.isPending}
                        onClick={() => mutation.mutate({ kind: "claimFixed", id: investment.id })}
                      >
                        {busy("claimFixed", investment.id) ? "Claiming…" : "Claim matured funds"}
                      </Button>
                    ) : cancelConfirmId === investment.id ? (
                      <div className="phone-finance-confirm">
                        <small>
                          Cancel this investment? Your principal is returned and the yield is
                          forfeited.
                        </small>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setCancelConfirmId(null)}
                          >
                            Keep investment
                          </Button>
                          <Button
                            size="sm"
                            disabled={mutation.isPending}
                            onClick={() => {
                              setCancelConfirmId(null);
                              mutation.mutate({
                                kind: "cancelFixed",
                                id: investment.id,
                                requestId: crypto.randomUUID(),
                              });
                            }}
                          >
                            {busy("cancelFixed", investment.id) ? "Cancelling…" : "Yes, cancel"}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={mutation.isPending}
                        onClick={() => setCancelConfirmId(investment.id)}
                      >
                        Cancel investment
                      </Button>
                    )}
                  </div>
                )}
                {!investment.cancelledAt && !investment.claimedAt && (
                  <div
                    className="investment-progress"
                    aria-label={`Matures ${new Date(investment.maturesAt).toLocaleDateString("en-NG")}`}
                  >
                    <span
                      style={{
                        width: `${investmentProgress(investment.maturesAt, data.products.find((product) => product.name === investment.product)?.termDays ?? 30)}%`,
                      }}
                    />
                  </div>
                )}
              </article>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
