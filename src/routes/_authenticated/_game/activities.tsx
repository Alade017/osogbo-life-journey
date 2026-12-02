import { createFileRoute } from "@tanstack/react-router";
import { ActivityCatalogueApp } from "@/components/game/ActivityCatalogueApp";
import { GamesApp } from "@/components/game/mini-games/GamesApp";
import { pageMeta } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/_game/activities")({
  head: () =>
    pageMeta(
      "Activities",
      "Discover activities, take part in town life and play games in OSOGBO LIFE.",
    ),
  component: ActivitiesPage,
});

function ActivitiesPage() {
  return (
    <div className="activities-hub-page">
      <ActivityCatalogueApp />
      <section className="activities-hub-games" aria-label="Mini-games">
        <header>
          <h2>Mini-games</h2>
          <p>Take a break with games already available in the city.</p>
        </header>
        <GamesApp />
      </section>
    </div>
  );
}
