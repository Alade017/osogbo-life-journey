import { useMemo } from "react";
import { CharacterBody, bodyVariantFor } from "./CharacterBody";
import { populationAppearance } from "@/game/npc-population-appearance";
import type { PopulationIdentity } from "@/game/npc-population";
import { populationNpcMotion } from "@/game/npc-population-motion";
import { POPULATION_RENDER_BUDGET } from "@/game/npc-population-render-budget";

const BODY_HEIGHT = 1.7;
const STATURE_SCALE = [0.92, 1, 1.06] as const;

/** Reuse the player rig and wardrobe; position and collision remain owned by the scene actor. */
export function PopulationNpcBody({
  npc,
  moving,
  activity,
  poseHz = POPULATION_RENDER_BUDGET.standard.poseHz,
}: {
  npc: PopulationIdentity;
  moving: boolean;
  activity: string;
  poseHz?: number;
}) {
  const look = useMemo(() => populationAppearance(npc), [npc]);
  const motion = populationNpcMotion(moving, activity);
  return (
    <CharacterBody
      variant={bodyVariantFor(look.gender)}
      gender={look.gender}
      appearance={look.appearance}
      height={BODY_HEIGHT * (STATURE_SCALE[look.appearance.stature] ?? 1)}
      motion={motion}
      held={motion === "Eat" || motion === "Drink" ? <NpcMealProp drinking={motion === "Drink"} /> : null}
      poseUpdateInterval={1 / (Number.isFinite(poseHz) && poseHz > 0 ? poseHz : POPULATION_RENDER_BUDGET.standard.poseHz)}
    />
  );
}

/** Small neutral hand-held props, scaled in metres by the existing hand portal.
 * A future consumption adapter can supply the actual catalogue item model.
 */
function NpcMealProp({ drinking }: { drinking: boolean }) {
  return drinking ? (
    <group position={[0, -0.045, 0.055]}>
      <mesh position={[0, 0.035, 0]}>
        <cylinderGeometry args={[0.034, 0.03, 0.15, 10]} />
        <meshStandardMaterial color="#a6cbd5" roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.121, 0]}>
        <cylinderGeometry args={[0.018, 0.018, 0.023, 10]} />
        <meshStandardMaterial color="#e6e9e5" />
      </mesh>
    </group>
  ) : (
    <mesh position={[0, -0.045, 0.055]}>
      <sphereGeometry args={[0.043, 10, 8]} />
      <meshStandardMaterial color="#b78245" roughness={0.9} />
    </mesh>
  );
}
