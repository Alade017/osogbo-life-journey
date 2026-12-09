import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseGameUpdateManifest } from "@/lib/game-updates-manifest";

const valid = {
  slug: "gig-work-tabs",
  title: "Gig Work tabs",
  summary: "Browse jobs, post a job and track your posts from separate tabs.",
  app: "Gig Work",
  published_on: "2026-12-09",
};

describe("game updates manifest", () => {
  it("accepts the committed manifest file", () => {
    const committed = JSON.parse(readFileSync("src/data/game-updates.json", "utf8"));
    expect(() => parseGameUpdateManifest(committed)).not.toThrow();
  });

  it("returns trimmed entries for valid input", () => {
    const [entry] = parseGameUpdateManifest([{ ...valid, title: "  Gig Work tabs  " }]);
    expect(entry).toEqual({ ...valid, title: "Gig Work tabs" });
  });

  it("rejects a list that is not an array", () => {
    expect(() => parseGameUpdateManifest({ slug: "x" })).toThrow("must be a list");
  });

  it("rejects bad slugs and duplicate slugs", () => {
    expect(() => parseGameUpdateManifest([{ ...valid, slug: "Gig Work" }])).toThrow("slug");
    expect(() => parseGameUpdateManifest([valid, { ...valid }])).toThrow("appears twice");
  });

  it("rejects dates that are not real calendar dates", () => {
    expect(() => parseGameUpdateManifest([{ ...valid, published_on: "2026-13-40" }])).toThrow(
      "published_on",
    );
    expect(() => parseGameUpdateManifest([{ ...valid, published_on: "09/12/2026" }])).toThrow(
      "published_on",
    );
  });

  it("rejects missing or over-long text", () => {
    expect(() => parseGameUpdateManifest([{ ...valid, summary: "short" }])).toThrow("summary");
    expect(() => parseGameUpdateManifest([{ ...valid, title: "x".repeat(121) }])).toThrow("title");
    expect(() => parseGameUpdateManifest([{ ...valid, app: undefined }])).toThrow("app");
  });
});
