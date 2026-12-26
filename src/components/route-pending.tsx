import { WorldLoadingIndicator } from "@/components/game/WorldLoadingIndicator";

/**
 * Shown the moment a route is waiting for its code or data. Without it, the previous
 * page (for example a home with its styles still loading) stays on screen until the
 * new route arrives, which can take several seconds on a phone.
 */
export function RoutePending() {
  return <WorldLoadingIndicator presentation="screen" title="Loading" />;
}
