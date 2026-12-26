import {
  BODY_BUILDS,
  BODY_HEIGHTS,
  HAIR_COLORS,
  HAIR_STYLES_BY_GENDER,
  OUTFITS,
  SHOE_COLORS,
  SKIN_TONES,
  TROUSERS,
  normalizeAvatarAppearance,
  type Appearance,
} from "./avatar-appearance";
import { populationSeed, type PopulationIdentity, type PopulationRole } from "./npc-population";

export type NpcGender = "male" | "female";
export type PopulationAppearance = Readonly<{
  gender: NpcGender;
  appearance: Readonly<Required<Appearance>>;
}>;

// Existing authored identities keep a deliberate presentation, rather than inferring gender from names.
const AUTHORED_GENDERS: Readonly<Record<string, NpcGender>> = {
  "npc-adeola": "female",
  "npc-tunde": "male",
  "npc-morenike": "female",
  "npc-kunle": "male",
  "npc-bisola": "female",
  "npc-sade": "female",
  "zone-npc-tunde": "male",
  "zone-npc-musa": "male",
  "zone-npc-risi": "female",
  "zone-npc-sikira": "female",
  "zone-npc-chidi": "male",
};

export function populationGender(id: string): NpcGender {
  return (
    (Object.hasOwn(AUTHORED_GENDERS, id) ? AUTHORED_GENDERS[id] : undefined) ??
    (populationSeed(id + ":gender") % 2 === 0 ? "male" : "female")
  );
}

type Uniform = Readonly<Pick<Required<Appearance>, "outfit" | "bottoms" | "shoes">>;
// Palette-based workwear, not new garment meshes or equipped player items.
const WORKWEAR: Partial<Record<PopulationRole, Uniform>> = {
  transport: { outfit: 1, bottoms: 1, shoes: 0 },
  "public-service": { outfit: 3, bottoms: 0, shoes: 0 },
};

export function populationAppearance(npc: PopulationIdentity): PopulationAppearance {
  const gender = populationGender(npc.id);
  const pick = (field: string, length: number) =>
    populationSeed(`${npc.appearanceSeed}:${field}`) % length;
  const appearance = normalizeAvatarAppearance(
    {
      clothed: true,
      skin: pick("skin", SKIN_TONES.length),
      hair: pick("hair", HAIR_STYLES_BY_GENDER[gender]!.length),
      hairColor: pick("hairColor", HAIR_COLORS.length),
      outfit: pick("outfit", OUTFITS.length),
      bottoms: pick("bottoms", TROUSERS.length),
      shoes: pick("shoes", SHOE_COLORS.length),
      stature: pick("stature", BODY_HEIGHTS.length),
      build: pick("build", BODY_BUILDS.length),
      headwear: 0,
      ...WORKWEAR[npc.category],
    },
    gender,
  );
  return Object.freeze({ gender, appearance: Object.freeze(appearance) });
}
