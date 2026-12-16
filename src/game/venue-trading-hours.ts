/**
 * Opening windows for player venues, in real Africa/Lagos hours (the world clock, not each player's
 * game clock). Essential places (food, the mall and fuel)
 * stay open late for players and residents; markets close early; everything else closes at 8 PM.
 */
export type TradingWindow = Readonly<{ openHour: number; closeHour: number }>;

const ALL_DAY: TradingWindow = { openHour: 0, closeHour: 24 };
const LATE: TradingWindow = { openHour: 7, closeHour: 22 };
const CLINIC: TradingWindow = { openHour: 7, closeHour: 22 };
const EVENT: TradingWindow = { openHour: 7, closeHour: 23 };
// The Community Event Centre opens every day, 08:00 to midnight.
const EVENT_CENTRE: TradingWindow = { openHour: 8, closeHour: 24 };
const MARKET: TradingWindow = { openHour: 7, closeHour: 19 };
const STANDARD: TradingWindow = { openHour: 7, closeHour: 20 };

const WINDOWS: Readonly<Record<string, TradingWindow>> = {
  "osun-mall": LATE,
  "riverside-food-court": LATE,
  "olaiya-buka": LATE,
  "fuel-and-go": LATE,
  "fish-market": MARKET,
  "oja-oba": MARKET,
  "state-hospital": ALL_DAY,
  "community-clinic": CLINIC,
  "general-hospital": CLINIC,
  "community-pharmacy": CLINIC,
  "central-church": EVENT_CENTRE,
  "sports-ground": EVENT,
};

export function venueTradingWindow(slug: string): TradingWindow {
  return WINDOWS[slug] ?? STANDARD;
}

export function venueIsOpen(slug: string, hour: number): boolean {
  const window = venueTradingWindow(slug);
  return hour >= window.openHour && hour < window.closeHour;
}

/** Slugs that are closed at this game hour, for the NPC simulation's environment. */
export function closedVenueSlugs(slugs: Iterable<string>, hour: number): Set<string> {
  const closed = new Set<string>();
  for (const slug of slugs) if (!venueIsOpen(slug, hour)) closed.add(slug);
  return closed;
}
