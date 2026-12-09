import { describe, expect, it } from "vitest";
import { mapGoogleNewsItems } from "@/lib/external-news-api.server";

const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
<title>"Osun State" - Google News</title>
<item>
  <title>Osun assembly passes budget - Punch Newspapers</title>
  <link>https://news.google.com/rss/articles/CBMi1</link>
  <pubDate>Tue, 08 Dec 2026 09:15:00 GMT</pubDate>
  <source url="https://punchng.com">Punch Newspapers</source>
</item>
<item>
  <title>Osogbo market &amp; traders feud - Vanguard</title>
  <link>https://news.google.com/rss/articles/CBMi2</link>
  <pubDate>Mon, 07 Dec 2026 18:00:00 GMT</pubDate>
  <source url="https://vanguardngr.com">Vanguard</source>
</item>
<item>
  <title>Duplicate article - Punch Newspapers</title>
  <link>https://news.google.com/rss/articles/CBMi1</link>
  <pubDate>Tue, 08 Dec 2026 09:15:00 GMT</pubDate>
  <source url="https://punchng.com">Punch Newspapers</source>
</item>
<item>
  <title>No link story</title>
  <pubDate>Tue, 08 Dec 2026 09:15:00 GMT</pubDate>
</item>
</channel>
</rss>`;

describe("Google News RSS mapping for Osun Gist", () => {
  it("maps items with publisher, date and the article link, and drops the title's source suffix", () => {
    const entries = mapGoogleNewsItems("osun", feed);
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({
      region: "osun",
      provider: "google-news",
      title: "Osun assembly passes budget",
      source_name: "Punch Newspapers",
      source_url: "https://news.google.com/rss/articles/CBMi1",
      published_at: "2026-12-08T09:15:00.000Z",
    });
  });

  it("decodes XML entities in headlines", () => {
    const [, second] = mapGoogleNewsItems("osun", feed);
    expect(second?.title).toBe("Osogbo market & traders feud");
    expect(second?.source_name).toBe("Vanguard");
  });

  it("skips duplicate links and items with no link", () => {
    const titles = mapGoogleNewsItems("osun", feed).map((entry) => entry.title);
    expect(titles).not.toContain("Duplicate article");
    expect(titles).not.toContain("No link story");
  });

  it("returns nothing for a feed with no items", () => {
    expect(mapGoogleNewsItems("osun", "<rss><channel></channel></rss>")).toEqual([]);
  });
});
