import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Read the stylesheet from disk: vitest returns an empty string for `?raw` CSS imports here.
const phoneStyles = readFileSync(resolve(process.cwd(), "src/components/game/phone.css"), "utf8");

function getCssRule(source: string, selector: string) {
  const selectorIndex = source.indexOf(selector);
  if (selectorIndex < 0) return "";

  const openingBrace = source.indexOf("{", selectorIndex);
  if (openingBrace < 0) return "";

  let depth = 0;
  for (let index = openingBrace; index < source.length; index += 1) {
    if (source[index] === "{") depth += 1;
    if (source[index] === "}") depth -= 1;
    if (depth === 0) return source.slice(openingBrace + 1, index);
  }

  return "";
}

describe("phone launcher responsive layout", () => {
  it("lets the browser handle both scroll axes and snap to full-width pages", () => {
    const pagesRule = getCssRule(phoneStyles, ".phone-app-pages {");

    expect(pagesRule).toMatch(/overflow-x:\s*auto;/);
    expect(pagesRule).toMatch(/overflow-y:\s*auto;/);
    expect(pagesRule).toMatch(/touch-action:\s*pan-x pan-y pinch-zoom;/);
    expect(pagesRule).toMatch(/scroll-snap-type:\s*x mandatory;/);

    const gridRule = getCssRule(phoneStyles, ".phone-app-grid {");
    expect(gridRule).toMatch(/min-width:\s*100%/);
    expect(gridRule).toMatch(/scroll-snap-stop:\s*always;/);
  });
});
