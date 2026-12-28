import { Suspense, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import {
  CLINIC_FIXTURE_ANCHORS,
  CLINIC_FIXTURE_MODELS,
  CLINIC_FURNITURE_MODELS,
  FURNITURE_SCALE,
  type ClinicFurnitureKey,
} from "@/game/clinic-furniture";

/** One named part of a GLB, cloned so each placement gets its own object. */
function ClinicModelPart({
  unit,
  position,
}: {
  unit: ClinicFurnitureKey;
  position: readonly [number, number, number];
}) {
  const model = CLINIC_FURNITURE_MODELS[unit];
  const { scene } = useGLTF(model.url);
  const part = useMemo(() => {
    const node = scene.getObjectByName(model.node);
    return node ? node.clone(true) : null;
  }, [scene, model.node]);
  if (!part) return null;
  return <primitive object={part} position={position} scale={FURNITURE_SCALE} />;
}

/** The hospital furniture on the clinic's fixtures, at the same spots the walking rules block. */
export function ClinicFurniture() {
  return (
    <Suspense fallback={null}>
      <group name="clinic-furniture">
        {Object.entries(CLINIC_FIXTURE_MODELS).flatMap(([fixtureId, placements]) => {
          const anchor = CLINIC_FIXTURE_ANCHORS[fixtureId];
          if (!anchor) return [];
          return placements.map(([unit, dx, dz], index) => (
            <ClinicModelPart
              key={`${fixtureId}:${unit}:${index}`}
              unit={unit}
              position={[anchor[0] + dx, 0, anchor[1] + dz]}
            />
          ));
        })}
      </group>
    </Suspense>
  );
}
