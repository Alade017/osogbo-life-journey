import { createFileRoute, Link } from "@tanstack/react-router";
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
      <section className="activities-hub-discovery" aria-label="Explore activities">
        <header>
          <h2>Get out and take part</h2>
          <p>Travel to places, meet neighbours and join events around town.</p>
        </header>
        <div className="activities-hub-discovery-grid">
          <Link to="/map" className="activities-hub-discovery-card">
            <span aria-hidden="true">⚽</span>
            <strong>Sports & fitness</strong>
            <small>Find the sports ground and complete the football penalty drill.</small>
            <span className="activities-hub-card-action">Explore the map</span>
          </Link>
          <Link
            to="/social"
            search={{ playerId: undefined }}
            className="activities-hub-discovery-card"
          >
            <span aria-hidden="true">👥</span>
            <strong>Meet neighbours</strong>
            <small>Talk with NPCs, build relationships and see players nearby.</small>
            <span className="activities-hub-card-action">Open social life</span>
          </Link>
          <Link to="/party" search={{ tab: "events" }} className="activities-hub-discovery-card">
            <span aria-hidden="true">🎉</span>
            <strong>Events & parties</strong>
            <small>Host events, join invitations and take part in town gatherings.</small>
            <span className="activities-hub-card-action">View events</span>
          </Link>
        </div>
      </section>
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
