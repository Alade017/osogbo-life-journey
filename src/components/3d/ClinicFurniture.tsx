import { Suspense, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import {
  clinicFixtureFootprints,
  clinicVisiblePlacements,
  CLINIC_FURNITURE_MODELS,
  FURNITURE_SCALE,
  type ClinicFurnitureKey,
  type ClinicYaw,
} from "@/game/clinic-furniture";

/** One named part of a GLB, cloned so each placement gets its own object. */
function ClinicModelPart({
  unit,
  position,
  yaw,
}: {
  unit: ClinicFurnitureKey;
  position: readonly [number, number, number];
  yaw: ClinicYaw;
}) {
  const model = CLINIC_FURNITURE_MODELS[unit];
  const { scene } = useGLTF(model.url);
  const part = useMemo(() => {
    const node = scene.getObjectByName(model.node);
    return node ? node.clone(true) : null;
  }, [scene, model.node]);
  if (!part) return null;
  return (
    <primitive
      object={part}
      position={position}
      rotation={[0, (yaw * Math.PI) / 180, 0]}
      scale={FURNITURE_SCALE}
    />
  );
}

/** An invisible floor-to-waist target over a fixture: tapping it opens that fixture's actions. */
function ClinicFixtureTarget({
  fixtureId,
  x,
  z,
  width,
  depth,
  onSelect,
}: {
  fixtureId: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  onSelect: (fixtureId: string) => void;
}) {
  return (
    <mesh
      position={[x + width / 2, 0.8, z + depth / 2]}
      onClick={(event) => {
        event.stopPropagation();
        onSelect(fixtureId);
      }}
    >
      <boxGeometry args={[width, 1.6, depth]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

/** The hospital furniture on the clinic's fixtures, at the same spots the walking rules block. */
export function ClinicFurniture({
  onSelectFixture,
  accidentActive = false,
}: {
  onSelectFixture?: ((fixtureId: string) => void) | undefined;
  /** Brings out the stretcher while a clinic accident is happening. */
  accidentActive?: boolean;
}) {
  const footprints = useMemo(() => clinicFixtureFootprints(), []);
  return (
    <Suspense fallback={null}>
      <group name="clinic-furniture">
        {onSelectFixture &&
          Object.entries(footprints).map(([fixtureId, rect]) => (
            <ClinicFixtureTarget
              key={`target:${fixtureId}`}
              fixtureId={fixtureId}
              x={rect.x}
              z={rect.z}
              width={rect.width}
              depth={rect.depth}
              onSelect={onSelectFixture}
            />
          ))}
        {clinicVisiblePlacements(accidentActive).map((piece) => (
          <ClinicModelPart
            key={`${piece.fixtureId}:${piece.key}:${piece.index}`}
            unit={piece.key}
            position={[piece.x, 0, piece.z]}
            yaw={piece.yaw}
          />
        ))}
      </group>
    </Suspense>
  );
}
