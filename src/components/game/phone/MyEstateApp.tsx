import { lazy, Suspense, useState } from "react";
import {
  ArrowLeftRight,
  ArrowUpRight,
  Building2,
  House,
  LayoutDashboard,
  Store,
  WalletCards,
  BriefcaseBusiness,
  BadgeCheck,
} from "lucide-react";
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

  const metrics = [
    { label: "Owned homes", value: ownedHomes.length, icon: House },
    { label: "Market stalls", value: ownedStalls.length, icon: Store },
    { label: "Businesses", value: businessCount, icon: BriefcaseBusiness },
    { label: "Company holdings", value: shareCount, icon: WalletCards },
  ];

  return (
    <section className="my-estate-app" aria-label="My Estate">
      <header className="my-estate-header">
        <div className="my-estate-brand">
          <span className="my-estate-brand-icon" aria-hidden="true">
            <Building2 size={21} />
          </span>
          <div>
            <p className="my-estate-kicker">PROPERTY MANAGEMENT</p>
            <h2>My Estate</h2>
          </div>
        </div>
        <button
          type="button"
          className="my-estate-market-link"
          onClick={() => onOpenApp("Real Estate")}
        >
          <span>Find a home</span>
          <ArrowUpRight size={14} aria-hidden="true" />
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
            <section className="my-estate-welcome">
              <div className="my-estate-welcome-copy">
                <span className="my-estate-welcome-eyebrow">
                  <BadgeCheck size={13} aria-hidden="true" /> YOUR PROPERTY PORTFOLIO
                </span>
                <h3>Build your place in the city.</h3>
                <p>One place to manage where you live, what you own and what you trade.</p>
                <button type="button" onClick={() => onOpenApp("Real Estate")}>
                  Explore properties <ArrowUpRight size={15} aria-hidden="true" />
                </button>
              </div>
              <div className="my-estate-welcome-art" aria-hidden="true">
                <Building2 size={74} strokeWidth={1.1} />
                <span className="my-estate-art-orbit my-estate-art-orbit--one" />
                <span className="my-estate-art-orbit my-estate-art-orbit--two" />
              </div>
            </section>

            <div className="my-estate-block-heading">
              <div>
                <span className="my-estate-overline">AT A GLANCE</span>
                <h3>Your portfolio</h3>
              </div>
              <span className="my-estate-live-badge">
                <span /> LIVE
              </span>
            </div>

            <article className="my-estate-residence-card">
              <span className="my-estate-residence-icon" aria-hidden="true">
                <House size={19} />
              </span>
              <div className="my-estate-residence-copy">
                <span>ACTIVE RESIDENCE</span>
                <strong>
                  {overviewLoading ? "Loading your home…" : homeQuery.data?.name ?? "No home selected"}
                </strong>
                <small>
                  {homeQuery.data?.tenure === "owned"
                    ? "Owned residence"
                    : homeQuery.data?.tenure === "rented"
                      ? "Rented residence"
                      : "Choose a property to call home"}
                </small>
              </div>
              <button
                type="button"
                aria-label="View my home"
                onClick={() => setSection("My Home")}
              >
                <ArrowUpRight size={17} />
              </button>
            </article>

            <div className="my-estate-summary-grid" aria-label="Property summary">
              {metrics.map(({ label, value, icon: Icon }) => (
                <article className="my-estate-summary-card" key={label}>
                  <span className="my-estate-summary-icon" aria-hidden="true">
                    <Icon size={17} />
                  </span>
                  <span className="my-estate-summary-label">{label}</span>
                  <strong>{overviewLoading ? "—" : value}</strong>
                </article>
              ))}
            </div>

            {overviewError ? (
              <p className="my-estate-overview-error" role="alert">
                Some portfolio details could not be loaded. Open My Assets to retry those details.
              </p>
            ) : null}

            <div className="my-estate-block-heading my-estate-block-heading--actions">
              <div>
                <span className="my-estate-overline">QUICK ACCESS</span>
                <h3>Manage your estate</h3>
              </div>
            </div>
            <div className="my-estate-action-list">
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
                    <span className="my-estate-action-copy">
                      <strong>{id}</strong>
                      <small>{description}</small>
                    </span>
                    <ArrowUpRight size={17} aria-hidden="true" />
                  </button>
                ),
              )}
            </div>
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
