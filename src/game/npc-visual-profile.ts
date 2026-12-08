import { BODY_BUILDS, BODY_HEIGHTS, HAIR_COLORS, HAIR_STYLES_BY_GENDER, OUTFITS, SKIN_TONES, TROUSERS, SHOE_COLORS, normalizeAvatarAppearance } from "./avatar-appearance";

function hash(value: string): number {
  let result = 2166136261;
  for (const character of value) result = Math.imul(result ^ character.charCodeAt(0), 16777619);
  return result >>> 0;
}

/** Visual-only fallback for fictional NPCs without authored appearance records. */
export function npcVisualProfile(id: string, colors?: { shirtColor: string; trouserColor: string }) {
  const gender = hash(id + ":body") % 2 === 0 ? "male" : "female";
  const index = (key: string, palette: readonly unknown[]) => hash(id + ":" + key) % palette.length;
  const colorIndex = (color: string | undefined, palette: readonly string[], key: string) => {
    const match = color ? palette.indexOf(color.toLowerCase()) : -1;
    return match >= 0 ? match : index(key, palette);
  };
  return {
    gender,
    appearance: normalizeAvatarAppearance({
      clothed: true,
      skin: index("skin", SKIN_TONES),
      hair: index("hair", HAIR_STYLES_BY_GENDER[gender]!),
      hairColor: index("hairColor", HAIR_COLORS),
      outfit: colorIndex(colors?.shirtColor, OUTFITS, "outfit"),
      bottoms: colorIndex(colors?.trouserColor, TROUSERS, "bottoms"),
      shoes: index("shoes", SHOE_COLORS),
      stature: index("stature", BODY_HEIGHTS),
      build: index("build", BODY_BUILDS),
      headwear: 0,
    }, gender),
  };
}
