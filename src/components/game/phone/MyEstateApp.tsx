import { lazy, Suspense, useState } from "react";
import { ArrowLeftRight, Building2, House, LayoutDashboard } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { normalizeCanonicalHome } from "@/lib/canonical-home";
import { q } from "@/lib/game";
import { canonicalHomeOptions } from "@/lib/living-cost-service";
import { loadOwnedHouses } from "@/lib/property-assets";
import { PhoneAppLoader } from "@/components/game/phone/PhoneAppLoader";
import "./my-estate-app.css";

const NestaApp = lazy(() =>
  import("@/components/game/phone/NestaApp").then((module) => ({ default: module.NestaApp })),
);
const PropertyAssetsContent = lazy(() =>
  import("@/routes/_authenticated/_game/property").then((module) => ({
    default: module.PropertyAssetsContent,
  })),
);
const PropertyExchangeApp = lazy(() => import("@/components/game/phone/PropertyExchangeApp"));

type MyEstateSection = "Overview" | "My Home" | "My Assets" | "Exchange";

const SECTIONS: {
  id: MyEstateSection;
  icon: typeof House;
  description: string;
}[] = [
  { id: "Overview", icon: LayoutDashboard, description: "Your housing and property at a glance." },
  { id: "My Home", icon: House, description: "Your current residence and rent." },
  { id: "My Assets", icon: Building2, description: "Houses, stalls, businesses and investments." },
  { id: "Exchange", icon: ArrowLeftRight, description: "Buy, list and sell player properties." },
];

export function MyEstateApp({ onOpenApp }: { onOpenApp: (app: string) => void }) {
  const [section, setSection] = useState<MyEstateSection>("Overview");
  const characterQuery = useQuery(q.character());
  const characterId = characterQuery.data?.id;
  const homeQuery = useQuery({
    ...canonicalHomeOptions(characterId),
    enabled: !!characterId,
    select: normalizeCanonicalHome,
  });
  const housesQuery = useQuery({
    queryKey: ["ownedHouses", characterId],
    enabled: !!characterId,
    queryFn: () => loadOwnedHouses(characterId!),
  });
  const businessQuery = useQuery(q.businessMarket());
  const overviewLoading =
    characterQuery.isPending ||
    (Boolean(characterId) &&
      (homeQuery.isPending || housesQuery.isPending || businessQuery.isPending));
  const overviewError =
    characterQuery.isError || homeQuery.isError || housesQuery.isError || businessQuery.isError;
  const ownedHomes = (housesQuery.data ?? []).filter(
    (row) => row.tenure === "owned" && row.game_properties?.house_type_id,
  );
  const ownedStalls = (housesQuery.data ?? []).filter(
    (row) => row.game_properties?.property_type === "market_stall",
  );
  const businessCount = businessQuery.data?.myCompanies?.length ?? 0;
  const shareCount = businessQuery.data?.myCompanyInvestments?.length ?? 0;

  const openRelatedApp = (app: string) => {
    if (app === "Property") {
      setSection("My Assets");
      return;
    }
    if (app === "Find homes" || app === "Housing") {
      onOpenApp("Real Estate");
      return;
    }
    onOpenApp(app);
  };

  return (
    <section className="my-estate-app" aria-label="My Estate">
      <header className="my-estate-header">
        <div className="my-estate-brand">
          <span className="my-estate-brand-icon" aria-hidden="true">
            <Building2 size={21} />
          </span>
          <div>
            <h2>My Estate</h2>
            <p>Manage your home, assets and property deals.</p>
          </div>
        </div>
        <button
          type="button"
          className="my-estate-market-link"
          onClick={() => onOpenApp("Real Estate")}
        >
          Find a home
        </button>
      </header>

      <nav className="my-estate-tabs" aria-label="My Estate sections">
        {SECTIONS.map(({ id, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className="my-estate-tab"
            aria-current={section === id ? "page" : undefined}
            onClick={() => setSection(id)}
          >
            <Icon size={16} aria-hidden="true" />
            <span>{id}</span>
          </button>
        ))}
      </nav>

      <div className="my-estate-content">
        {section === "Overview" ? (
          <div className="my-estate-overview">
            <p className="my-estate-section-intro">
              Your property hub. Choose an area to manage your living situation, assets or trades.
            </p>
            <div className="my-estate-summary-grid" aria-label="Property summary">
              <article className="my-estate-summary-card">
                <span>Active residence</span>
                <strong>
                  {overviewLoading ? "Loading…" : homeQuery.data?.name ?? "None selected"}
                </strong>
                <small>
                  {homeQuery.data?.tenure === "owned"
                    ? "Owned home"
                    : homeQuery.data?.tenure === "rented"
                      ? "Rented home"
                      : "No active home"}
                </small>
              </article>
              <article className="my-estate-summary-card">
                <span>Owned houses</span>
                <strong>{overviewLoading ? "—" : ownedHomes.length}</strong>
              </article>
              <article className="my-estate-summary-card">
                <span>Market stalls</span>
                <strong>{overviewLoading ? "—" : ownedStalls.length}</strong>
              </article>
              <article className="my-estate-summary-card">
                <span>Businesses</span>
                <strong>{overviewLoading ? "—" : businessCount}</strong>
              </article>
              <article className="my-estate-summary-card">
                <span>Company holdings</span>
                <strong>{overviewLoading ? "—" : shareCount}</strong>
              </article>
            </div>
            {overviewError ? (
              <p className="my-estate-overview-error" role="alert">
                Some totals could not be loaded. Open My Assets to retry those details.
              </p>
            ) : null}
            {SECTIONS.filter(({ id }) => id !== "Overview").map(
              ({ id, icon: Icon, description }) => (
                <button
                  key={id}
                  type="button"
                  className="my-estate-overview-card"
                  onClick={() => setSection(id)}
                >
                  <span className="my-estate-overview-icon">
                    <Icon size={19} />
                  </span>
                  <span>
                    <strong>{id}</strong>
                    <small>{description}</small>
                  </span>
                  <span aria-hidden="true">›</span>
                </button>
              ),
            )}
          </div>
        ) : null}

        {section === "My Home" ? (
          <Suspense fallback={<PhoneAppLoader title="Loading your home…" />}>
            <NestaApp onOpenApp={openRelatedApp} />
          </Suspense>
        ) : null}

        {section === "My Assets" ? (
          <Suspense fallback={<PhoneAppLoader title="Loading your assets…" />}>
            <PropertyAssetsContent phoneMode />
          </Suspense>
        ) : null}

        {section === "Exchange" ? (
          <Suspense fallback={<PhoneAppLoader title="Opening property exchange…" />}>
            <PropertyExchangeApp />
          </Suspense>
        ) : null}
      </div>
    </section>
  );
}

export default MyEstateApp;
