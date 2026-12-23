/**
 * Trading windows for venues, in real Africa/Lagos hours (the world clock, not each player's game
 * clock). The windows live in the database on each location row (`opening_hour`, `closing_hour`):
 * a closing hour above 24 runs past midnight, so 27 means 03:00 the next morning.
 */
export type TradingWindow = Readonly<{ openHour: number; closeHour: number }>;

/** Places without a location row keep the standard day, 07:00 to 20:00. */
export const STANDARD_WINDOW: TradingWindow = { openHour: 7, closeHour: 20 };
export const ALWAYS_OPEN: TradingWindow = { openHour: 0, closeHour: 24 };

type TradingHoursRow = { opening_hour: number | null; closing_hour: number | null };

/** A row with no hours is open all day. A missing row uses the standard day. */
export function tradingWindowFromRow(row: TradingHoursRow | null | undefined): TradingWindow {
  if (!row) return STANDARD_WINDOW;
  if (row.opening_hour == null || row.closing_hour == null) return ALWAYS_OPEN;
  return { openHour: row.opening_hour, closeHour: row.closing_hour };
}

/** Trading windows keyed by location slug, for lookups from a list of location rows. */
export function tradingWindowsBySlug(
  rows: ReadonlyArray<TradingHoursRow & { slug: string }>,
): Map<string, TradingWindow> {
  return new Map(rows.map((row) => [row.slug, tradingWindowFromRow(row)]));
}

export function venueIsOpen(window: TradingWindow, hour: number): boolean {
  const { openHour: open, closeHour: close } = window;
  if (open === close || (open === 0 && close === 24)) return true;
  if (close <= 24) return hour >= open && hour < close;
  // Windows that run past midnight, such as 18:00 to 03:00.
  return hour >= open || hour + 24 < close;
}

/** Slugs that are closed at this game hour, for the NPC simulation's environment. */
export function closedVenueSlugs(
  slugs: Iterable<string>,
  hour: number,
  windowFor: (slug: string) => TradingWindow,
): Set<string> {
  const closed = new Set<string>();
  for (const slug of slugs) if (!venueIsOpen(windowFor(slug), hour)) closed.add(slug);
  return closed;
}
