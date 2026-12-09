import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const EXTERNAL_NEWS_REGIONS = ["nigeria", "world", "osun"] as const;
export type ExternalNewsRegion = (typeof EXTERNAL_NEWS_REGIONS)[number];
export type ExternalNewsItem = {
  id: string;
  title: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: string | null;
};

const REFRESH_MS = 15 * 60 * 1000;
// After a failed refresh (GDELT returns 429 when asked too often, or times out), wait before
// asking again. Without this, every request retried and kept the provider rate-limited.
const FAILURE_COOLDOWN_MS = 15 * 60 * 1000;
const MAX_ITEMS = 20;
const PROVIDER_TIMEOUT_MS = 20000;
const GDELT_URL = "https://api.gdeltproject.org/api/v2/doc/doc";
const GOOGLE_NEWS_RSS_URL = "https://news.google.com/rss/search";
// Google News RSS is a public feed with no key. It needs a browser-like User-Agent or it may refuse.
const GOOGLE_NEWS_HEADERS = {
  Accept: "application/rss+xml, application/xml;q=0.9",
  "User-Agent": "Mozilla/5.0 (compatible; OsogboLife/1.0)",
};

type NewsProvider = "gdelt" | "google-news";

// Osun headlines come from Google News RSS. Nigeria and World stay on GDELT.
const PROVIDER_BY_REGION: Record<ExternalNewsRegion, NewsProvider> = {
  nigeria: "gdelt",
  world: "gdelt",
  osun: "google-news",
};

const GDELT_QUERY_BY_REGION: Record<"nigeria" | "world", string> = {
  nigeria: "sourcecountry:nigeria",
  world: "(world OR international)",
};

const GOOGLE_NEWS_QUERY_OSUN = '("Osun State" OR Osogbo OR Osun) when:3d';

function safeText(value: unknown, limit: number) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, limit) : "";
}

// GDELT sends seendate as compact UTC, for example 20261116T080330Z. Date() cannot parse
// that form, which left every headline without a date.
const GDELT_SEENDATE = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/;

function parseDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const compact = GDELT_SEENDATE.exec(value.trim());
  const parsed = compact
    ? new Date(
        Date.UTC(
          +compact[1]!,
          +compact[2]! - 1,
          +compact[3]!,
          +compact[4]!,
          +compact[5]!,
          +compact[6]!,
        ),
      )
    : new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function sourceName(url: string, value: unknown) {
  const supplied = safeText(value, 120);
  if (supplied) return supplied;
  try {
    return new URL(url).hostname.replace(/^www\./, "").slice(0, 120);
  } catch {
    return "News source";
  }
}

export function mapGdeltArticles(region: ExternalNewsRegion, payload: unknown) {
  const articles = (payload as { articles?: unknown })?.articles;
  if (!Array.isArray(articles)) return [];
  const seen = new Set<string>();
  return articles.flatMap((entry) => {
    const item = entry as Record<string, unknown>;
    const sourceUrl = safeText(item["url"], 2000);
    const title = safeText(item["title"], 300);
    if (!sourceUrl || !title || !/^https?:\/\//.test(sourceUrl) || seen.has(sourceUrl)) return [];
    seen.add(sourceUrl);
    return [
      {
        region,
        provider: "gdelt",
        source_name: sourceName(sourceUrl, item["domain"]),
        source_url: sourceUrl,
        title,
        published_at: parseDate(item["seendate"]),
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      },
    ];
  });
}

const XML_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

function decodeXml(value: string) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
      if (entity.startsWith("#")) {
        const hex = entity[1]?.toLowerCase() === "x";
        const code = hex ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
        return Number.isFinite(code) && code > 0 && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : match;
      }
      return XML_ENTITIES[entity.toLowerCase()] ?? match;
    });
}

function tagText(block: string, tag: string) {
  const match = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`).exec(block);
  return match ? decodeXml(match[1]!).trim() : "";
}

// Google News titles end in " - Publisher". The publisher is already in <source>, so drop the suffix.
function withoutSourceSuffix(title: string, source: string) {
  const suffix = ` - ${source}`;
  return source && title.endsWith(suffix) ? title.slice(0, -suffix.length) : title;
}

export function mapGoogleNewsItems(region: ExternalNewsRegion, xml: string) {
  const blocks = xml.match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/g) ?? [];
  const seen = new Set<string>();
  return blocks.flatMap((block) => {
    const sourceUrl = safeText(tagText(block, "link"), 2000);
    const source = safeText(tagText(block, "source"), 120);
    const title = safeText(withoutSourceSuffix(tagText(block, "title"), source), 300);
    if (!sourceUrl || !title || !/^https?:\/\//.test(sourceUrl) || seen.has(sourceUrl)) return [];
    seen.add(sourceUrl);
    const publishedMs = Date.parse(tagText(block, "pubDate"));
    return [
      {
        region,
        provider: "google-news",
        source_name: source || sourceName(sourceUrl, undefined),
        source_url: sourceUrl,
        title,
        published_at: Number.isNaN(publishedMs) ? null : new Date(publishedMs).toISOString(),
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      },
    ];
  });
}

function gdeltUrl(region: "nigeria" | "world") {
  const url = new URL(GDELT_URL);
  url.searchParams.set("query", GDELT_QUERY_BY_REGION[region]);
  url.searchParams.set("mode", "artlist");
  url.searchParams.set("format", "json");
  url.searchParams.set("maxrecords", String(MAX_ITEMS));
  return url;
}

function googleNewsUrl() {
  const url = new URL(GOOGLE_NEWS_RSS_URL);
  url.searchParams.set("q", GOOGLE_NEWS_QUERY_OSUN);
  url.searchParams.set("hl", "en-NG");
  url.searchParams.set("gl", "NG");
  url.searchParams.set("ceid", "NG:en");
  return url;
}

async function fetchProviderItems(region: ExternalNewsRegion) {
  if (PROVIDER_BY_REGION[region] === "google-news") {
    const response = await fetch(googleNewsUrl(), {
      headers: GOOGLE_NEWS_HEADERS,
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Provider returned ${response.status}`);
    return mapGoogleNewsItems(region, await response.text());
  }
  const response = await fetch(gdeltUrl(region as "nigeria" | "world"), {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Provider returned ${response.status}`);
  return mapGdeltArticles(region, await response.json());
}

async function refresh(region: ExternalNewsRegion) {
  const items = await fetchProviderItems(region);
  if (!items.length) throw new Error("Provider returned no usable headlines");
  const db = supabaseAdmin;
  const { error } = await db
    .from("external_news_items")
    .upsert(items, { onConflict: "source_url" });
  if (error) throw error;
  await db.from("external_news_refreshes").upsert({
    region,
    provider: PROVIDER_BY_REGION[region],
    refreshed_at: new Date().toISOString(),
    failed_at: null,
    failure_message: null,
    updated_at: new Date().toISOString(),
  });
}

export async function getExternalNews(region: ExternalNewsRegion): Promise<ExternalNewsItem[]> {
  const db = supabaseAdmin;
  const { data: refreshRow } = await db
    .from("external_news_refreshes")
    .select("refreshed_at,failed_at")
    .eq("region", region)
    .maybeSingle();
  const refreshedAt = refreshRow?.refreshed_at ? Date.parse(refreshRow.refreshed_at) : 0;
  const failedAt = refreshRow?.failed_at ? Date.parse(refreshRow.failed_at) : 0;
  const failedRecently = failedAt > refreshedAt && Date.now() - failedAt < FAILURE_COOLDOWN_MS;
  if (!failedRecently && (!refreshedAt || Date.now() - refreshedAt > REFRESH_MS)) {
    try {
      await refresh(region);
    } catch (error) {
      await db.from("external_news_refreshes").upsert({
        region,
        provider: PROVIDER_BY_REGION[region],
        failed_at: new Date().toISOString(),
        failure_message: error instanceof Error ? error.message.slice(0, 300) : "Refresh failed",
        updated_at: new Date().toISOString(),
      });
    }
  }
  const { data, error } = await db
    .from("external_news_items")
    .select("id,title,source_name,source_url,published_at")
    .eq("region", region)
    .gt("expires_at", new Date().toISOString())
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(MAX_ITEMS);
  if (error) throw error;
  return (data ?? []).map((item) => ({
    id: item.id,
    title: item.title,
    sourceName: item.source_name,
    sourceUrl: item.source_url,
    publishedAt: item.published_at,
  }));
}
