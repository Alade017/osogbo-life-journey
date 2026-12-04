import { useMemo } from "react";
import { CharacterBody, bodyVariantFor } from "./CharacterBody";
import { populationAppearance } from "@/game/npc-population-appearance";
import type { PopulationIdentity } from "@/game/npc-population";
import { populationNpcMotion } from "@/game/npc-population-motion";

const BODY_HEIGHT = 1.7;
const STATURE_SCALE = [0.92, 1, 1.06] as const;

/** Reuse the player rig and wardrobe; position and collision remain owned by the scene actor. */
export function PopulationNpcBody({
  npc,
  moving,
  activity,
}: {
  npc: PopulationIdentity;
  moving: boolean;
  activity: string;
}) {
  const look = useMemo(() => populationAppearance(npc), [npc]);
  return (
    <CharacterBody
      variant={bodyVariantFor(look.gender)}
      gender={look.gender}
      appearance={look.appearance}
      height={BODY_HEIGHT * (STATURE_SCALE[look.appearance.stature] ?? 1)}
      motion={populationNpcMotion(moving, activity)}
      poseUpdateInterval={1 / 15}
    />
  );
}
