import { lazy, Suspense, useState } from "react";
import { ArrowLeftRight, Building2, House, LayoutDashboard } from "lucide-react";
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
