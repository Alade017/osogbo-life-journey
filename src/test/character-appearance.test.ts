import { describe, expect, it } from "vitest";
import { resolveEquippedHeadwear } from "@/game/wearable-outfits";
import {
  HAIR_COLORS,
  HAIR_STYLES_BY_GENDER,
  OUTFITS,
  SKIN_TONES,
  TROUSERS,
} from "@/components/game/Avatar";
import {
  appearanceForGender,
  DEFAULT_CHARACTER_APPEARANCE,
  randomizeCharacterAppearance,
} from "@/lib/character-appearance";

describe("character appearance customization", () => {
  it("resets to the established starter look", () => {
    expect(DEFAULT_CHARACTER_APPEARANCE).toEqual({
      clothed: true,
      skin: 1,
      hair: 1,
      hairColor: 0,
      outfit: 0,
      bottoms: 0,
      shoes: 0,
      headwear: 0,
      stature: 1,
      build: 1,
    });
  });

  it.each(["female", "male", "nonbinary", "unknown"])(
    "keeps randomized %s appearance indices within available assets",
    (gender) => {
      const appearance = randomizeCharacterAppearance(gender, () => 0.999);
      const styles = HAIR_STYLES_BY_GENDER[gender] ?? HAIR_STYLES_BY_GENDER["nonbinary"] ?? [];

      expect(appearance.skin).toBeLessThan(SKIN_TONES.length);
      expect(appearance.hair).toBeLessThan(styles.length);
      expect(appearance.hairColor).toBeLessThan(HAIR_COLORS.length);
      expect(appearance.outfit).toBeLessThan(OUTFITS.length);
      expect(appearance.bottoms).toBeLessThan(TROUSERS.length);
      expect(appearance.shoes).toBe(0);
      expect(appearance.headwear).toBe(0); // Character creation never assigns headwear.
      expect(appearance.stature).toBeLessThan(3);
      expect(appearance.build).toBeLessThan(4);
    },
  );

  it("produces a repeatable look when given a controlled random source", () => {
    const random = () => 0.5;
    expect(randomizeCharacterAppearance("female", random)).toEqual(
      randomizeCharacterAppearance("female", random),
    );
  });

  it("keeps an existing hairstyle selection valid when presentation changes", () => {
    expect(appearanceForGender({ ...DEFAULT_CHARACTER_APPEARANCE, hair: 5 }, "male").hair).toBe(5);
    expect(appearanceForGender({ ...DEFAULT_CHARACTER_APPEARANCE, hair: 99 }, "male").hair).toBe(
      HAIR_STYLES_BY_GENDER["male"]!.length - 1,
    );
    expect(appearanceForGender({ ...DEFAULT_CHARACTER_APPEARANCE, hair: -4 }, "female").hair).toBe(
      0,
    );
  });
});

it("adds the reference short crop without moving existing female hairstyle indices", () => {
  expect(HAIR_STYLES_BY_GENDER["female"]!.slice(0, 6)).toEqual([
    "Low bun",
    "Natural afro",
    "Knotless braids",
    "Bald",
    "Bantu knots",
    "Locs",
  ]);
  const index = HAIR_STYLES_BY_GENDER["female"]!.indexOf("Short crop");
  expect(index).toBeGreaterThan(5);
  expect(appearanceForGender({ ...DEFAULT_CHARACTER_APPEARANCE, hair: index }, "female").hair).toBe(
    index,
  );
});

describe("inventory headwear rendering", () => {
  it("renders no headwear when the head slot is empty", () => {
    expect(resolveEquippedHeadwear([])).toBe(0);
    expect(resolveEquippedHeadwear([{ slot: "top", item: { slug: "gele" } }])).toBe(0);
  });

  it.each([
    ["gele", 1],
    ["fila", 2],
    ["cap", 3],
    ["flat_cap", 7],
    ["trucker_cap", 8],
    ["newsboy_cap", 9],
    ["ivy_cap", 10],
  ] as const)("maps equipped %s to its procedural model", (slug, style) => {
    expect(resolveEquippedHeadwear([{ slot: "head", item: { slug } }])).toBe(style);
  });

  it("does not invent a cap for unknown inventory headwear", () => {
    expect(resolveEquippedHeadwear([{ slot: "head", item: { slug: "unmodeled_hat" } }])).toBe(0);
  });
});
