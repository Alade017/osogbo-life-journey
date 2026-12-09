// Checks the game update manifest (src/data/game-updates.json) before it is synced to the database.
// Kept free of imports so the sync script and the tests can both use it.

export type GameUpdateEntry = {
  slug: string;
  title: string;
  summary: string;
  app: string;
  published_on: string;
};

const SLUG = /^[a-z0-9][a-z0-9-]{2,79}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function fail(index: number, message: string): never {
  throw new Error(`game-updates.json entry ${index + 1}: ${message}`);
}

function text(value: unknown, min: number, max: number, index: number, field: string) {
  if (typeof value !== "string") fail(index, `${field} must be text`);
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    fail(index, `${field} must be ${min}-${max} characters`);
  }
  return trimmed;
}

export function parseGameUpdateManifest(input: unknown): GameUpdateEntry[] {
  if (!Array.isArray(input)) throw new Error("game-updates.json must be a list");
  const slugs = new Set<string>();
  return input.map((raw, index) => {
    if (!raw || typeof raw !== "object") fail(index, "must be an object");
    const entry = raw as Record<string, unknown>;
    const slug = text(entry["slug"], 3, 80, index, "slug");
    if (!SLUG.test(slug)) fail(index, "slug must use lowercase letters, numbers and hyphens");
    if (slugs.has(slug)) fail(index, `slug "${slug}" appears twice`);
    slugs.add(slug);
    const publishedOn = text(entry["published_on"], 10, 10, index, "published_on");
    if (!DATE.test(publishedOn) || Number.isNaN(Date.parse(`${publishedOn}T00:00:00Z`))) {
      fail(index, "published_on must be a date like 2026-12-09");
    }
    return {
      slug,
      title: text(entry["title"], 3, 120, index, "title"),
      summary: text(entry["summary"], 10, 400, index, "summary"),
      app: text(entry["app"], 1, 40, index, "app"),
      published_on: publishedOn,
    };
  });
}
