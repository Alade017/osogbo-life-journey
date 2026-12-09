import { Suspense, useMemo, useEffect, useRef } from "react";
import { BufferGeometry, Float32BufferAttribute, type Group } from "three";
import { Clone, useGLTF } from "@react-three/drei";
import { WorldMaterial } from "./WorldScene";
import { WORLD_PALETTE, type WorldTone } from "./world-theme";
import {
  RESIDENTIAL_COMPOUND,
  RESIDENTIAL_GARAGE,
  compoundFeatures,
  type CompoundFeatureId,
  type residentialHomePresentation,
} from "@/game/residential-compound";
type Point = [number, number, number];
function Block({ at, size, tone = "wall" }: { at: Point; size: Point; tone?: WorldTone }) {
  return (
    <mesh position={at} castShadow receiveShadow>
      <boxGeometry args={size} />
      <WorldMaterial tone={tone} />
    </mesh>
  );
}
/** Four-sided roof within the existing house footprint. */
function HipRoof({ height, tone }: { height: number; tone: WorldTone }) {
  const geometry = useMemo(() => {
    const x = 3.1, z = 2.1, ridge = x - z, rise = 1.05;
    const a = [-x, 0, -z], b = [x, 0, -z], c = [x, 0, z], d = [-x, 0, z];
    const l = [-ridge, rise, 0], r = [ridge, rise, 0];
    const vertices = [a, l, r, a, r, b, b, r, c, c, r, l, c, l, d, d, l, a].flat();
    const mesh = new BufferGeometry();
    mesh.setAttribute("position", new Float32BufferAttribute(vertices, 3));
    mesh.computeVertexNormals();
    return mesh;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} position={[0, height, 0]} castShadow receiveShadow>
      <WorldMaterial tone={tone} />
    </mesh>
  );
}

function Frontage({ floors = 1, personal = false, style = "hip", illumination = 0 }: {
  floors?: number; personal?: boolean; style?: "hip" | "gable"; illumination?: number;
}) {
  const floorHeight = 2.7;
  const height = floors * floorHeight;
  const roofBase = height + 0.24;
  return (
    <group>
      <Block at={[0, 0.12, 0]} size={[6.2, 0.24, 4.2]} tone="concrete" />
      <Block at={[0, height / 2 + 0.24, 0]} size={[6, height, 4]} />
      {style === "hip" ? <HipRoof height={roofBase} tone={personal ? "roof" : "roofLight"} /> : (
        <>
          {[-1, 1].map((side) => (
            <group key={side} position={[side * 1.5, roofBase + 0.5, 0]} rotation={[0, 0, -side * Math.atan2(1, 3)]}>
              <Block at={[0, 0, 0]} size={[Math.hypot(3, 1), 0.12, 4.2]} tone="roof" />
            </group>
          ))}
          {[-1, 1].map((side) => (
            <mesh key={side} position={[0, roofBase, side * 2]}>
              <bufferGeometry>
                <bufferAttribute attach="attributes-position" args={[new Float32Array([-3,0,0, 3,0,0, 0,1,0]), 3]} />
              </bufferGeometry>
              <meshStandardMaterial color="#b3a28a" side={2} />
            </mesh>
          ))}
        </>
      )}
      <Block at={[0, roofBase, 0]} size={[6.2, 0.12, 4.2]} tone="concrete" />
      <Block at={[0, 1.3, 2.04]} size={[1.15, 2.1, 0.08]} tone={personal ? "indigo" : "door"} />
      <Block at={[0.36, 1.25, 2.1]} size={[0.08, 0.12, 0.04]} tone="metal" />
      {Array.from({ length: floors }, (_, floor) => (
        <group key={floor}>
          {[-1, 1].map((side) => (
            <group key={side}>
              <Block at={[side * 1.85, floor * floorHeight + 1.65, 2.04]} size={[1.3, 1.1, 0.08]} tone="windowFrame" />
              <mesh position={[side * 1.85, floor * floorHeight + 1.65, 2.09]}>
                <boxGeometry args={[1.05, 0.88, 0.04]} />
                <meshStandardMaterial color="#8fa5b3" emissive="#ffcb83" emissiveIntensity={illumination * 0.9} />
              </mesh>
              <Block at={[side * 1.85, floor * floorHeight + 1.65, 2.12]} size={[0.045, 0.88, 0.025]} tone="metal" />
              <Block at={[side * 1.85, floor * floorHeight + 1.65, 2.12]} size={[1.05, 0.045, 0.025]} tone="metal" />
              <Block at={[side * 3.01, floor * floorHeight + 1.65, 0]} size={[0.08, 1.1, 1.3]} tone="windowFrame" />
              <Block at={[side * 3.06, floor * floorHeight + 1.65, 0]} size={[0.04, 0.88, 1.05]} tone="glass" />
            </group>
          ))}
          {floor > 0 && <Block at={[0, floor * floorHeight + 0.24, 0]} size={[6.1, 0.13, 4.1]} tone="concrete" />}
        </group>
      ))}
      <Block at={[0, 2.5, 2.18]} size={[3.5, 0.14, 0.45]} tone="roofLight" />
      <Block at={[0, 0.12, 2.15]} size={[1.7, 0.24, 0.25]} tone="concrete" />
    </group>
  );
}
/** Spacing between the dots on the rim of the plinth, in metres. */
const RIM_DOT_SPACING = 1.2;

/**
 * The round plinth the compound stands on, as in the reference. It is a circle that reaches the
 * courtyard corners, with a dotted rim. Walking stays inside the walls; this is ground only.
 */
function CompoundPlinth({ width, depth }: { width: number; depth: number }) {
  const radius = Math.hypot(width, depth) / 2 + 0.6;
  const dots = Math.round((2 * Math.PI * radius) / RIM_DOT_SPACING);
  return (
    <group>
      <mesh position={[0, -0.1, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[radius, 96]} />
        <WorldMaterial tone="compoundGround" />
      </mesh>
      {Array.from({ length: dots }, (_, index) => {
        const angle = (index / dots) * Math.PI * 2;
        return (
          <mesh key={index} position={[radius * Math.cos(angle), 0.02, radius * Math.sin(angle)]}>
            <sphereGeometry args={[0.12, 8, 6]} />
            <meshBasicMaterial color={WORLD_PALETTE.windowFrame} />
          </mesh>
        );
      })}
    </group>
  );
}

function WaterPoint() {
  return (
    <group>
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((z) => (
          <Block
            key={x + ":" + z}
            at={[x * 0.75, 1.2, z * 0.75]}
            size={[0.1, 2.4, 0.1]}
            tone="metal"
          />
        )),
      )}
      <Block at={[0, 2.4, 0]} size={[1.9, 0.12, 1.9]} tone="metal" />
      <mesh position={[0, 3.1, 0]} castShadow>
        <cylinderGeometry args={[0.8, 0.8, 1.3, 16]} />
        <WorldMaterial tone="slate" />
      </mesh>
      <Block at={[0, 3.79, 0]} size={[0.6, 0.08, 0.6]} tone="metal" />
      <Block at={[1.1, 0.7, 0.6]} size={[0.07, 1.4, 0.07]} tone="metal" />
      <Block at={[1.1, 1.35, 0.8]} size={[0.07, 0.07, 0.45]} tone="metal" />
      <Block at={[1.1, 0.04, 0.9]} size={[0.9, 0.08, 0.8]} tone="tileBath" />
    </group>
  );
}
function DryingArea() {
  return (
    <group>
      {[-1.6, 1.6].map((x) => (
        <group key={x}>
          <Block at={[x, 1.2, 0]} size={[0.09, 2.4, 0.09]} tone="metal" />
          <Block at={[x, 2.4, 0]} size={[0.09, 0.09, 1.4]} tone="metal" />
        </group>
      ))}
      {[-0.55, 0, 0.55].map((z) => (
        <Block key={z} at={[0, 2.4, z]} size={[3.2, 0.025, 0.025]} tone="linen" />
      ))}
    </group>
  );
}
/** The owned car, loaded from the same GLB the showroom uses, facing out of the garage. */
function ParkedCar({ modelId }: { modelId: string }) {
  const { scene } = useGLTF(`/models/showrooms/${modelId}.glb`);
  return (
    <group rotation={[0, Math.PI / 2, 0]}>
      <Clone object={scene} />
    </group>
  );
}

/**
 * Open-sided carport after the reference: slim dark posts, a flat frame with a light panel roof,
 * tiled paving and glass at the back. Sized from the car models, so the car is never scaled.
 */
function Garage({ carId }: { carId: string | null }) {
  const { width, depth, height } = RESIDENTIAL_GARAGE;
  const post = 0.08;
  const paving = 0.06;
  const glassHeight = 1.1;
  const corners = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => [sx, sz] as const));
  return (
    <group>
      <Block at={[0, paving / 2, 0]} size={[width + 0.3, paving, depth + 0.3]} tone="paving" />
      {corners.map(([sx, sz]) => (
        <Block
          key={sx + ":" + sz}
          at={[(sx * (width - post)) / 2, height / 2, (sz * (depth - post)) / 2]}
          size={[post, height, post]}
          tone="garageFrame"
        />
      ))}
      <Block at={[0, height, 0]} size={[width, 0.06, depth]} tone="garageFrame" />
      <Block at={[0, height + 0.05, 0]} size={[width - 0.1, 0.03, depth - 0.1]} tone="glassPanel" />
      <Block
        at={[0, glassHeight / 2 + paving, -(depth - post) / 2]}
        size={[width - post, glassHeight, 0.03]}
        tone="glassPanel"
      />
      {carId && (
        <Suspense fallback={null}>
          <ParkedCar modelId={carId} />
        </Suspense>
      )}
    </group>
  );
}

export function ResidentialCompoundScene({
  home,
  selected,
  onSelect,
  onWalk,
  ownedModelId = null,
  embedded = false,
  illumination = 0,
}: {
  illumination?: number;
  home: ReturnType<typeof residentialHomePresentation>;
  selected: CompoundFeatureId | null;
  /** Render on the district ground instead of a standalone display plinth. */
  embedded?: boolean;
  onSelect: (id: CompoundFeatureId) => void;
  onWalk: (point: [number, number]) => void;
  /** The first car the player owns, parked in the garage. */
  ownedModelId?: string | null;
}) {
  const root = useRef<Group>(null);
  const layout = RESIDENTIAL_COMPOUND,
    features = compoundFeatures(home?.sharedFacilities ?? false);
  return (
    <group ref={root} name="residential-compound-courtyard">
      {embedded ? (
        <Block at={[0, 0.005, 0]} size={[layout.width, 0.01, layout.depth]} tone="compoundGround" />
      ) : (
        <CompoundPlinth width={layout.width} depth={layout.depth} />
      )}
      <mesh
        position={[0, 0.012, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        onClick={(event) => {
          event.stopPropagation();
          if (event.delta <= 5 && root.current) {
            const local = root.current.worldToLocal(event.point.clone());
            onWalk([local.x, local.z]);
          }
        }}
      >
        <planeGeometry args={[layout.width, layout.depth]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <Block at={[0, 0.025, 3]} size={[1.8, 0.05, 13]} tone="path" />
      <Block at={[0, 0.02, 0]} size={[11, 0.04, 4.2]} tone="sidewalk" />
      <Block at={[0, 0.7, -9.8]} size={[20, 1.4, 0.15]} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Block at={[side * 9.8, 0.7, 0]} size={[0.15, 1.4, 20]} />
          <Block at={[side * 5.8, 0.45, 9.8]} size={[8.2, 0.9, 0.15]} />
          <Block at={[side * 5.8, 0.94, 9.8]} size={[8.2, 0.08, 0.22]} tone="concrete" />
          {Array.from({ length: 18 }, (_, index) => (
            <Block key={index} at={[side * (1.8 + index * 0.45), 1.23, 9.8]} size={[0.035, 0.58, 0.035]} tone="metal" />
          ))}
          <Block at={[side * 5.8, 1.53, 9.8]} size={[8.2, 0.055, 0.055]} tone="metal" />
          <Block at={[side * 1.7, 1.2, 9.8]} size={[0.25, 2.4, 0.25]} tone="concrete" />
          <group position={[side * 1.7, 0, 9.8]} rotation={[0, (side * Math.PI) / 2, 0]}>
            <Block at={[-side * 0.8, 0.22, 0]} size={[1.6, 0.4, 0.08]} tone="metal" />
            {Array.from({ length: 9 }, (_, index) => (
              <Block key={index} at={[-side * (0.08 + index * 0.18), 0.96, 0]} size={[0.04, 1.1, 0.04]} tone="metal" />
            ))}
            <Block at={[-side * 0.8, 1.5, 0]} size={[1.6, 0.06, 0.08]} tone="metal" />
          </group>
        </group>
      ))}
      {layout.privateFronts.map((front, index) => (
        <group key={index} position={[front.x, 0, front.z]} rotation={[0, front.rotation, 0]}>
          <Frontage illumination={illumination} style={index === 0 ? "gable" : "hip"} />
        </group>
      ))}
      <group
        position={[0, 0, -5]}
        onClick={(event) => {
          event.stopPropagation();
          if (event.delta <= 5) onSelect("home-entry");
        }}
      >
        <Frontage illumination={illumination} floors={home?.floors ?? 1} personal={!!home} />
      </group>
      {features.map((feature) => (
        <group
          key={feature.id}
          position={[feature.x, 0, feature.z]}
          onClick={(event) => {
            event.stopPropagation();
            if (event.delta <= 5) onSelect(feature.id);
          }}
        >
          {feature.id === "garage" ? (
            <Garage carId={ownedModelId} />
          ) : feature.id === "courtyard" ? (
            <>
              <Block at={[0, 0.5, 0]} size={[2.4, 0.14, 0.65]} tone="timber" />
              <Block at={[0, 0.85, -0.3]} size={[2.4, 0.65, 0.1]} tone="timber" />
              {[-0.9, 0.9].map((x) => (
                <Block key={x} at={[x, 0.23, 0]} size={[0.12, 0.46, 0.5]} tone="metal" />
              ))}
            </>
          ) : feature.id === "water" ? (
            <WaterPoint />
          ) : feature.id === "drying" ? (
            <DryingArea />
          ) : feature.id === "wash" ? (
            <>
              <Block at={[0, 0.1, 0]} size={[3.5, 0.2, 2.8]} tone="tileBath" />
              <Block at={[0, 1.35, -1.35]} size={[3.5, 2.7, 0.12]} />
              <Block at={[-1.7, 0.5, 0]} size={[0.12, 1, 2.8]} />
              <Block at={[1.7, 0.5, 0]} size={[0.12, 1, 2.8]} />
              <Block at={[0, 0.6, -0.7]} size={[2.8, 1.2, 0.8]} tone="concrete" />
              <Block at={[0, 1.24, -0.7]} size={[2.9, 0.08, 0.9]} tone="tileLight" />
            </>
          ) : feature.id === "gate" ? (
            <Block at={[0, 0.025, 0]} size={[3.4, 0.05, 0.7]} tone="concrete" />
          ) : null}
          {selected === feature.id && (
            <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.75, 0.85, 32]} />
              <meshBasicMaterial color={home ? WORLD_PALETTE.sign : WORLD_PALETTE.slate} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
}
