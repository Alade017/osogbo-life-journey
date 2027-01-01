import { ClinicFurniture } from "./ClinicFurniture";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Text, useGLTF } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  type Group,
  type Object3D,
} from "three";
import { CLINIC_AMBULANCE } from "@/game/clinic-vehicle";
import { setClinicParkedVehicle } from "@/game/clinic-navigation";
import {
  AMBULANCE_MODEL_SCALE,
  AMBULANCE_PARK_YAW,
  accidentSpotPoint,
  ambulanceParkPoint,
  parkedAmbulanceRect,
} from "@/game/clinic-ambulance-spot";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import type { Appearance } from "@/game/avatar-appearance";
import {
  injuredFallProgress,
  injuredPlayerOnRoad,
  INJURED_FALL_SECONDS,
  type ClinicInjuredLook,
} from "@/lib/clinic-accident";
import { WORLD_PALETTE } from "@/components/3d/world-theme";
import { WorldMaterial } from "./WorldScene";
import { clinicWoodTexture } from "./neighborhood-textures";
import type { Texture } from "three";
import { SceneBoxGeometryProvider, useSceneBoxGeometry } from "./scene-box-geometries";
import {
  CLINIC_BUILDING,
  CLINIC_CORRIDORS,
  CLINIC_ENTRY,
  CLINIC_EXTERIOR,
  CLINIC_ROOMS,
  CLINIC_SCALE,
  CLINIC_WALLS,
  CLINIC_YARD_BASE,
  YARD_SCALE,
  CLINIC_SIGN,
  CLINIC_STREET,
  CLINIC_STREET_LANES,
  clinicGateOpen,
  type ClinicRect,
  type ClinicRoom,
} from "@/game/community-clinic-layout";
import type { VenueFixture } from "@/lib/location-venue-designs";

type Point3 = [number, number, number];
type Size3 = [number, number, number];

function Box({
  position,
  size,
  color = WORLD_PALETTE.wall,
  rotation,
  onClick,
  map,
}: {
  position: Point3;
  size: Size3;
  color?: string;
  rotation?: Point3;
  onClick?: ((event: ThreeEvent<MouseEvent>) => void) | undefined;
  map?: Texture | null;
}) {
  const geometry = useSceneBoxGeometry(size);
  return (
    <mesh
      position={position}
      rotation={rotation ?? [0, 0, 0]}
      castShadow
      receiveShadow
      geometry={geometry}
      {...(onClick ? { onClick } : {})}
    >
      <WorldMaterial tone="wall" color={color} map={map ?? null} />
    </mesh>
  );
}

function WindowPanel({
  position,
  width = 2.1,
  vertical = false,
}: {
  position: Point3;
  width?: number;
  vertical?: boolean;
}) {
  const frameSize: Size3 = vertical ? [0.14, 1.35, width] : [width, 1.35, 0.14];
  const glassSize: Size3 = vertical ? [0.08, 1.12, width - 0.22] : [width - 0.22, 1.12, 0.08];
  return (
    <group position={position}>
      <Box position={[0, 0, 0]} size={frameSize} color={WORLD_PALETTE.windowFrame} />
      <Box
        position={vertical ? [0.09, 0, 0] : [0, 0, 0.09]}
        size={glassSize}
        color={WORLD_PALETTE.glass}
      />
      <Box
        position={vertical ? [0.15, 0, 0] : [0, 0, 0.15]}
        size={vertical ? [0.035, 1.22, 0.045] : [0.045, 1.22, 0.035]}
        color={WORLD_PALETTE.metal}
      />
    </group>
  );
}

function Desk({ width = 2.5, depth = 0.9 }: { width?: number; depth?: number }) {
  const wood = useMemo(() => clinicWoodTexture(), []);
  const legX = width * 0.43;
  const legZ = depth * 0.38;
  return (
    <group name="clinic-work-desk">
      {/* Wood top with a thin edge band, sitting on an apron. */}
      <Box position={[0, 1.08, 0]} size={[width, 0.1, depth]} color="#ffffff" map={wood} />
      <Box
        position={[0, 1.02, 0]}
        size={[width - 0.06, 0.06, depth - 0.06]}
        color="#8a5d36"
        map={wood}
      />
      <Box
        position={[0, 0.96, -depth * 0.38]}
        size={[width * 0.86, 0.14, 0.08]}
        color="#ffffff"
        map={wood}
      />
      <Box
        position={[0, 0.96, depth * 0.38]}
        size={[width * 0.86, 0.14, 0.08]}
        color="#ffffff"
        map={wood}
      />
      {/* Tapered legs: thicker at the floor, slimmer under the top. */}
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((z) => (
          <mesh key={x + ":" + z} position={[x * legX, 0.48, z * legZ]} castShadow receiveShadow>
            <cylinderGeometry args={[0.035, 0.05, 0.96, 10]} />
            <WorldMaterial tone="wall" color="#ffffff" map={wood} />
          </mesh>
        )),
      )}
      {/* Open shelf between the legs. */}
      <Box
        position={[0, 0.42, 0]}
        size={[width * 0.8, 0.05, depth * 0.72]}
        color="#ffffff"
        map={wood}
      />
      <Box
        position={[width * 0.2, 1.38, -depth * 0.18]}
        size={[0.58, 0.42, 0.075]}
        color="#263b4b"
      />
      <Box
        position={[width * 0.2, 1.17, -depth * 0.18]}
        size={[0.68, 0.045, 0.34]}
        color="#41494b"
      />
      <Box
        position={[width * 0.2, 1.13, depth * 0.12]}
        size={[0.62, 0.025, 0.18]}
        color="#b6b8b2"
      />
      <Box
        position={[-width * 0.25, 1.15, -depth * 0.15]}
        size={[0.42, 0.045, 0.28]}
        color="#d6d0c3"
      />
    </group>
  );
}

function Chair({ position = [0, 0, 0] }: { position?: Point3 }) {
  return (
    <group position={position} name="clinic-staff-chair">
      <Box position={[0, 0.52, 0]} size={[0.62, 0.13, 0.62]} color="#344c5d" />
      <Box position={[0, 0.91, -0.25]} size={[0.62, 0.68, 0.12]} color="#344c5d" />
      <Box position={[0, 0.86, -0.17]} size={[0.48, 0.38, 0.035]} color="#526c7b" />
      <Box position={[0, 0.28, 0]} size={[0.1, 0.48, 0.1]} color={WORLD_PALETTE.metal} />
      {[-0.23, 0.23].flatMap((x) =>
        [-0.23, 0.23].map((z) => (
          <Box
            key={x + ":" + z}
            position={[x, 0.12, z]}
            size={[0.055, 0.22, 0.055]}
            color={WORLD_PALETTE.metal}
          />
        )),
      )}
      <Box position={[0, 0.045, 0]} size={[0.66, 0.05, 0.66]} color="#252d32" />
    </group>
  );
}

function WaitingSeats({ count = 3 }: { count?: number }) {
  return (
    <group name="clinic-public-waiting-seats">
      {Array.from({ length: count }, (_, index) => (
        <group key={index} position={[(index - (count - 1) / 2) * 1.12, 0, 0]}>
          <Box position={[0, 0.53, 0]} size={[0.94, 0.16, 0.7]} color="#527b82" />
          <Box position={[0, 0.91, -0.29]} size={[0.94, 0.66, 0.14]} color="#527b82" />
          <Box position={[0, 0.88, -0.205]} size={[0.78, 0.44, 0.035]} color="#6b9598" />
          {[-0.34, 0.34].flatMap((x) =>
            [-0.22, 0.22].map((z) => (
              <Box
                key={x + ":" + z}
                position={[x, 0.25, z]}
                size={[0.055, 0.5, 0.055]}
                color={WORLD_PALETTE.metal}
              />
            )),
          )}
          <Box position={[0, 0.045, 0]} size={[0.82, 0.06, 0.56]} color="#38484b" />
        </group>
      ))}
    </group>
  );
}

function Bed({ width = 1.25, length = 2.15 }: { width?: number; length?: number }) {
  return (
    <group name="clinic-patient-bed">
      <Box position={[0, 0.43, 0]} size={[width + 0.18, 0.12, length + 0.18]} color="#aeb8b7" />
      <Box position={[0, 0.59, 0]} size={[width, 0.2, length]} color="#e8e6dc" />
      <Box position={[0, 0.74, -length * 0.31]} size={[width * 0.72, 0.12, 0.42]} color="#f7f3e9" />
      <Box position={[0, 0.76, length * 0.48]} size={[width + 0.2, 0.62, 0.12]} color="#aeb8b7" />
      <Box position={[0, 0.76, -length * 0.49]} size={[width + 0.16, 0.46, 0.1]} color="#aeb8b7" />
      {[-1, 1].flatMap((side) =>
        [-1, 1].map((end) => (
          <Box
            key={side + ":" + end}
            position={[side * (width * 0.43), 0.22, end * (length * 0.42)]}
            size={[0.065, 0.42, 0.065]}
            color="#879695"
          />
        )),
      )}
      {[-1, 1].map((side) => (
        <Box
          key={side}
          position={[side * (width * 0.48), 0.68, 0]}
          size={[0.055, 0.28, length * 0.72]}
          color="#aeb8b7"
        />
      ))}
      <Box position={[0, 0.08, 0]} size={[width + 0.08, 0.08, length + 0.08]} color="#7d8988" />
    </group>
  );
}

function Cabinet({ width = 1.2, height = 1.9 }: { width?: number; height?: number }) {
  return (
    <group name="clinic-medical-storage-cabinet">
      <Box position={[0, height / 2, 0]} size={[width, height, 0.62]} color="#d9d8ce" />
      <Box position={[0, height + 0.035, 0]} size={[width + 0.08, 0.07, 0.68]} color="#b6b8b0" />
      <Box
        position={[0, height / 2, 0.325]}
        size={[width - 0.08, height - 0.12, 0.035]}
        color="#eeeae0"
      />
      <Box position={[0, height / 2, 0.35]} size={[0.035, height - 0.18, 0.025]} color="#a7aaa4" />
      {[0.48, 0.98, 1.48]
        .filter((y) => y < height - 0.1)
        .map((y) => (
          <group key={y}>
            <Box position={[0, y, 0.37]} size={[width - 0.12, 0.035, 0.04]} color="#a9b0ad" />
            <Box position={[0, y - 0.18, 0.375]} size={[0.14, 0.035, 0.035]} color="#8d9996" />
          </group>
        ))}
      <Box
        position={[width * 0.28, height * 0.55, 0.38]}
        size={[0.045, 0.22, 0.035]}
        color="#8d9996"
      />
    </group>
  );
}

function LabBench() {
  return (
    <group>
      <Desk width={3.1} depth={0.8} />
      <Box position={[-0.85, 1.48, -0.08]} size={[0.52, 0.48, 0.48]} color={WORLD_PALETTE.glass} />
      <Box position={[0.05, 1.38, -0.08]} size={[0.62, 0.28, 0.46]} color={WORLD_PALETTE.metal} />
      <Box position={[0.92, 1.44, -0.08]} size={[0.5, 0.4, 0.42]} color={WORLD_PALETTE.slate} />
    </group>
  );
}

function ReceptionStation() {
  return (
    <group name="clinic-reception-check-in">
      <Box position={[0, 0.58, 0]} size={[4.6, 1.08, 1.02]} color="#765b43" />
      <Box position={[0, 1.16, 0]} size={[4.82, 0.12, 1.16]} color="#e9e3d5" />
      <Box position={[0, 0.68, -0.525]} size={[4.28, 0.72, 0.045]} color="#b88a5d" />
      {[-1.45, 0, 1.45].map((x) => (
        <Box key={x} position={[x, 0.68, -0.56]} size={[0.035, 0.58, 0.025]} color="#e0c49c" />
      ))}
      <Box position={[0, 1.2, -0.38]} size={[2.25, 0.055, 0.32]} color="#c5b49a" />
      {[-1.25, 0.65].map((x) => (
        <group key={x} position={[x, 0, -0.25]}>
          <Box position={[0, 1.48, 0]} size={[0.68, 0.48, 0.09]} color="#283b4b" />
          <Box position={[0, 1.22, 0.06]} size={[0.76, 0.06, 0.44]} color="#343b40" />
          <Box position={[0, 1.25, 0.3]} size={[0.68, 0.035, 0.16]} color="#252c31" />
        </group>
      ))}
      <Box position={[0.05, 1.34, 0.12]} size={[0.42, 0.08, 0.34]} color="#e9e5da" />
      <Box position={[0.05, 1.42, 0.12]} size={[0.3, 0.08, 0.22]} color="#9ca8a7" />
      <Box position={[1.75, 1.27, 0.18]} size={[0.38, 0.12, 0.32]} color="#d5d0c3" />
      <group position={[0, 0, -1.5]}>
        <Box position={[0, 2.35, 0]} size={[4.8, 0.92, 0.16]} color="#25475a" />
        <Box position={[0, 2.82, 0.02]} size={[4.95, 0.08, 0.2]} color="#d5a45c" />
        <Text
          position={[0, 2.36, 0.095]}
          fontSize={0.46}
          maxWidth={4.5}
          color="#fffaf0"
          anchorX="center"
          anchorY="middle"
          textAlign="center"
        >
          PATIENT RECEPTION
        </Text>
        <Text
          position={[0, 2.02, 0.095]}
          fontSize={0.16}
          maxWidth={4.5}
          color="#e8d9bf"
          anchorX="center"
          anchorY="middle"
          textAlign="center"
        >
          INFORMATION • CHECK-IN
        </Text>
      </group>
      <group position={[0, 0, 1.55]}>
        <Chair position={[0, 0, 0]} />
      </group>
      <Box position={[-2.55, 0.48, -0.05]} size={[0.12, 0.96, 0.12]} color="#b5a17f" />
      <Box position={[2.55, 0.48, -0.05]} size={[0.12, 0.96, 0.12]} color="#b5a17f" />
    </group>
  );
}

const HALF_W = CLINIC_BUILDING.width / 2;
const HALF_D = CLINIC_BUILDING.depth / 2;
const ENTRY_X0 = CLINIC_ENTRY.x - CLINIC_ENTRY.width / 2;
const ENTRY_X1 = CLINIC_ENTRY.x + CLINIC_ENTRY.width / 2;

/** Evenly spaced centres across [from, to], used to place windows along each wall. */
function evenlySpaced(from: number, to: number, count: number): number[] {
  return Array.from({ length: count }, (_, index) => from + ((index + 0.5) * (to - from)) / count);
}

const NORTH_WINDOWS = evenlySpaced(-HALF_W, HALF_W, 4);
const FRONT_WINDOWS = [...evenlySpaced(-HALF_W, ENTRY_X0, 3), ...evenlySpaced(ENTRY_X1, HALF_W, 2)];
const SIDE_WINDOWS = evenlySpaced(-HALF_D, HALF_D, 3);

function Tree({ position, scale = 1 }: { position: Point3; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 1.5, 0]} castShadow>
        <cylinderGeometry args={[0.28, 0.38, 3, 8]} />
        <meshStandardMaterial color={WORLD_PALETTE.timber} roughness={1} />
      </mesh>
      {[
        [0, 3.4, 0],
        [-0.9, 3.05, 0.25],
        [0.82, 3.12, -0.28],
        [0.15, 4.1, -0.1],
      ].map((p, index) => (
        <mesh key={index} position={p as Point3} castShadow>
          <sphereGeometry args={[1.25 - index * 0.1, 10, 8]} />
          <meshStandardMaterial color={index % 2 ? "#82966f" : "#718a62"} roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

function Shrub({ position, scale = 1 }: { position: Point3; scale?: number }) {
  return (
    <mesh position={position} scale={scale} castShadow>
      <sphereGeometry args={[0.72, 9, 7]} />
      <meshStandardMaterial color="#81936f" roughness={1} />
    </mesh>
  );
}

function Wheel({ position }: { position: Point3 }) {
  return (
    <mesh position={position} rotation={[0, 0, Math.PI / 2]} castShadow>
      <cylinderGeometry args={[0.42, 0.42, 0.22, 12]} />
      <meshStandardMaterial color="#34393b" roughness={0.95} />
    </mesh>
  );
}

function WaterTower({ position }: { position: Point3 }) {
  const [x, , z] = position;
  return (
    <group position={[x, 0, z]}>
      {[
        [-2, 0, -2],
        [2, 0, -2],
        [-2, 0, 2],
        [2, 0, 2],
      ].map((p, index) => (
        <group key={index} position={p as Point3}>
          <Box position={[0, 3.4, 0]} size={[0.16, 6.8, 0.16]} color={WORLD_PALETTE.metal} />
          <Box position={[0, 0.95, 0]} size={[0.12, 1.9, 0.12]} color={WORLD_PALETTE.metal} />
        </group>
      ))}
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box
            position={[0, 1.7, side * 2]}
            size={[4.15, 0.12, 0.12]}
            color={WORLD_PALETTE.metal}
          />
          <Box
            position={[side * 2, 1.7, 0]}
            size={[0.12, 0.12, 4.15]}
            color={WORLD_PALETTE.metal}
          />
          <Box
            position={[0, 4.4, side * 2]}
            size={[4.15, 0.12, 0.12]}
            color={WORLD_PALETTE.metal}
          />
          <Box
            position={[side * 2, 4.4, 0]}
            size={[0.12, 0.12, 4.15]}
            color={WORLD_PALETTE.metal}
          />
        </group>
      ))}
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box
            position={[side * 1.95, 3.0, 0]}
            size={[0.1, 3.1, 0.1]}
            rotation={[0, 0, side * 0.52]}
            color={WORLD_PALETTE.metal}
          />
          <Box
            position={[side * 1.95, 3.0, 0]}
            size={[0.1, 3.1, 0.1]}
            rotation={[0, 0, -side * 0.52]}
            color={WORLD_PALETTE.metal}
          />
          <Box
            position={[0, 3.0, side * 1.95]}
            size={[0.1, 3.1, 0.1]}
            rotation={[side * 0.52, 0, 0]}
            color={WORLD_PALETTE.metal}
          />
          <Box
            position={[0, 3.0, side * 1.95]}
            size={[0.1, 3.1, 0.1]}
            rotation={[-side * 0.52, 0, 0]}
            color={WORLD_PALETTE.metal}
          />
        </group>
      ))}
      <Box position={[0, 6.85, 0]} size={[5.4, 0.3, 5.4]} color={WORLD_PALETTE.metal} />
      <mesh position={[0, 9.05, 0]} castShadow>
        <cylinderGeometry args={[2.15, 2.15, 3.9, 20]} />
        <meshStandardMaterial color="#344b5c" roughness={0.55} metalness={0.22} />
      </mesh>
      <mesh position={[0, 11.05, 0]}>
        <cylinderGeometry args={[1.75, 2.15, 0.32, 20]} />
        <meshStandardMaterial color="#293f50" roughness={0.6} metalness={0.2} />
      </mesh>
      <mesh position={[0, 11.28, 0]}>
        <cylinderGeometry args={[0.55, 0.65, 0.18, 16]} />
        <meshStandardMaterial color="#293f50" roughness={0.6} metalness={0.2} />
      </mesh>
    </group>
  );
}

function FencePillar({ position }: { position: Point3 }) {
  return (
    <group position={position}>
      <Box position={[0, 0.92, 0]} size={[0.42, 1.84, 0.42]} color="#d8c49f" />
      <Box position={[0, 1.9, 0]} size={[0.62, 0.18, 0.62]} color="#e7d5b4" />
    </group>
  );
}

function FencePanel({
  position,
  length,
  vertical = false,
}: {
  position: Point3;
  length: number;
  vertical?: boolean;
}) {
  const wallSize: Size3 = vertical ? [0.24, 1.15, length] : [length, 1.15, 0.24];
  const railSize: Size3 = vertical ? [0.12, 0.12, length] : [length, 0.12, 0.12];
  // Spear-tip spikes along the top rail, about one every 0.8 m.
  const spikeCount = Math.max(1, Math.floor(length / 0.8));
  const spikeSize: Size3 = [0.05, 0.28, 0.05];
  return (
    <group position={position}>
      <Box position={[0, 0.58, 0]} size={wallSize} color="#d9c69f" />
      <Box position={[0, 1.34, 0]} size={railSize} color={WORLD_PALETTE.concrete} />
      {Array.from({ length: spikeCount }, (_, index) => {
        const along = -length / 2 + ((index + 0.5) * length) / spikeCount;
        return (
          <Box
            key={index}
            position={vertical ? [0, 1.55, along] : [along, 1.55, 0]}
            size={spikeSize}
            color={WORLD_PALETTE.metal}
          />
        );
      })}
    </group>
  );
}

/**
 * A two-leaf gate between two posts. Each leaf swings about its post into the yard when `open` is
 * true and swings shut when it is false. The scene renders on demand, so frames are requested only
 * while the leaves are still moving.
 */
function Gate({
  position,
  width,
  open = false,
}: {
  position: Point3;
  width: number;
  open?: boolean;
}) {
  const half = width / 2;
  const leftLeaf = useRef<Group>(null);
  const rightLeaf = useRef<Group>(null);
  const progress = useRef(0);
  const { invalidate } = useThree();

  useEffect(() => {
    invalidate();
  }, [open, invalidate]);

  useFrame((_, delta) => {
    const target = open ? 1 : 0;
    const gap = target - progress.current;
    if (Math.abs(gap) < 0.001) {
      progress.current = target;
    } else {
      // About 1.2 seconds for a full swing.
      progress.current += Math.sign(gap) * Math.min(Math.abs(gap), delta * 0.8);
      invalidate();
    }
    if (leftLeaf.current) leftLeaf.current.rotation.y = progress.current * (Math.PI / 2);
    if (rightLeaf.current) rightLeaf.current.rotation.y = -progress.current * (Math.PI / 2);
  });

  // Bars run along each leaf from its hinge post; `side` is +1 for the left leaf, -1 for the right.
  const leafBars = (side: 1 | -1) =>
    Array.from({ length: 6 }, (_, index) => (
      <Box
        key={index}
        position={[side * (index + 1) * (half / 7), 1.1, 0]}
        size={[0.07, 2.05, 0.1]}
        color={WORLD_PALETTE.metal}
      />
    ));

  return (
    <group position={position}>
      <Box position={[-half, 1.25, 0]} size={[0.18, 2.5, 0.2]} color={WORLD_PALETTE.metal} />
      <Box position={[half, 1.25, 0]} size={[0.18, 2.5, 0.2]} color={WORLD_PALETTE.metal} />
      {[-half, half].map((x) => (
        <Box key={x} position={[x, 2.6, 0]} size={[0.26, 0.26, 0.26]} color={WORLD_PALETTE.metal} />
      ))}
      <group ref={leftLeaf} position={[-half, 0, 0]}>
        {leafBars(1)}
        <Box position={[half / 2, 2.22, 0]} size={[half, 0.12, 0.14]} color={WORLD_PALETTE.metal} />
      </group>
      <group ref={rightLeaf} position={[half, 0, 0]}>
        {leafBars(-1)}
        <Box
          position={[-half / 2, 2.22, 0]}
          size={[half, 0.12, 0.14]}
          color={WORLD_PALETTE.metal}
        />
      </group>
    </group>
  );
}

/**
 * The gatehouse by the compound entrance: a booth with an overhanging roof and fascia, a framed
 * front window, a door, a "SECURITY" sign and a flagpole.
 */
function SecurityPost({ position }: { position: Point3 }) {
  return (
    <group position={position}>
      <Box position={[0, 1.45, 0]} size={[4.2, 2.9, 4.2]} color="#e4d3b3" />
      {/* Roof slab with an overhang and a fascia band around its edge. */}
      <Box position={[0, 3.05, 0]} size={[5.0, 0.22, 5.0]} color={WORLD_PALETTE.roof} />
      <Box position={[0, 2.9, 2.5]} size={[5.0, 0.3, 0.1]} color="#f4ead2" />
      <Box position={[0, 2.9, -2.5]} size={[5.0, 0.3, 0.1]} color="#f4ead2" />
      <Box position={[2.5, 2.9, 0]} size={[0.1, 0.3, 5.0]} color="#f4ead2" />
      <Box position={[-2.5, 2.9, 0]} size={[0.1, 0.3, 5.0]} color="#f4ead2" />
      {/* Front window with a frame and sill. */}
      <Box position={[0, 1.55, 2.13]} size={[1.5, 1.2, 0.08]} color={WORLD_PALETTE.glass} />
      <Box position={[0, 1.55, 2.16]} size={[1.6, 0.06, 0.06]} color={WORLD_PALETTE.metal} />
      <Box position={[0, 0.92, 2.2]} size={[1.7, 0.08, 0.3]} color="#f4ead2" />
      {[-0.78, 0.78].map((x) => (
        <Box
          key={x}
          position={[x, 1.55, 2.16]}
          size={[0.06, 1.2, 0.06]}
          color={WORLD_PALETTE.metal}
        />
      ))}
      {/* Door with a push handle. */}
      <Box position={[-1.2, 1.0, 2.14]} size={[0.8, 2.0, 0.08]} color={WORLD_PALETTE.door} />
      <Box position={[-1.0, 1.0, 2.2]} size={[0.05, 0.4, 0.05]} color={WORLD_PALETTE.metal} />
      <Box position={[0, 2.6, 2.14]} size={[2.6, 0.4, 0.1]} color={WORLD_PALETTE.indigo} />
      <Text
        position={[0, 2.6, 2.2]}
        fontSize={0.26}
        color="#fffaf0"
        anchorX="center"
        anchorY="middle"
      >
        SECURITY
      </Text>
      <Box position={[-1.3, 1.5, -2.13]} size={[0.08, 1.3, 1.2]} color={WORLD_PALETTE.glass} />
      <Box position={[1.3, 1.5, -2.13]} size={[0.08, 1.3, 1.2]} color={WORLD_PALETTE.glass} />
      {/* Flagpole beside the booth. */}
      <Box position={[1.9, 2.4, 2.0]} size={[0.08, 4.8, 0.08]} color={WORLD_PALETTE.metal} />
      <Box position={[2.3, 4.3, 2.0]} size={[0.8, 0.5, 0.04]} color="#2e7d4f" />
    </group>
  );
}

/**
 * The entrance signboard: a tall framed board on posts, set inside the yard beside the visitor path
 * and facing the street so it shows from the road above the fence.
 */
function ClinicSign() {
  const boardY = 6.0;
  return (
    <group position={[CLINIC_SIGN.x, 0, CLINIC_SIGN.z]}>
      <Box position={[0, boardY, 0]} size={[9.2, 1.9, 0.14]} color={WORLD_PALETTE.metal} />
      <Box position={[0, boardY, 0.02]} size={[8.8, 1.5, 0.22]} color={WORLD_PALETTE.indigo} />
      <Box position={[0, boardY, 0.16]} size={[8.4, 0.07, 0.02]} color="#d5a45c" />
      <Box position={[0, boardY + 1.0, 0.1]} size={[6.4, 0.08, 0.12]} color="#fff3c4" />
      <Box position={[-4.3, 3.5, 0]} size={[0.22, 7.0, 0.22]} color={WORLD_PALETTE.metal} />
      <Box position={[4.3, 3.5, 0]} size={[0.22, 7.0, 0.22]} color={WORLD_PALETTE.metal} />
      <Box position={[-3.3, boardY, 0.18]} size={[0.8, 0.8, 0.05]} color="#ffffff" />
      <Box position={[-3.3, boardY, 0.22]} size={[0.16, 0.6, 0.06]} color="#c83e3e" />
      <Box position={[-3.3, boardY, 0.22]} size={[0.6, 0.16, 0.06]} color="#c83e3e" />
      <Text
        position={[0.7, boardY, 0.2]}
        fontSize={0.4}
        maxWidth={5.2}
        color="#fffaf0"
        anchorX="center"
        anchorY="middle"
        textAlign="center"
      >
        OSUN LIFE COMMUNITY CLINIC
      </Text>
    </group>
  );
}

function RoofPlane({ vertices, color }: { vertices: readonly Point3[]; color: string }) {
  const geometry = useMemo(() => {
    const value = new BufferGeometry();
    value.setAttribute(
      "position",
      new Float32BufferAttribute(
        vertices.flatMap((point) => point),
        3,
      ),
    );
    value.setIndex(vertices.length === 3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]);
    value.computeVertexNormals();
    return value;
  }, [vertices]);
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.88} metalness={0.04} side={DoubleSide} />
    </mesh>
  );
}

// Hipped roof: ridge at half the building width, eaves overhang the walls by 0.8 m.
const ROOF_RIDGE = HALF_W / 2;
const ROOF_EAVE_X = HALF_W + 0.8;
const ROOF_EAVE_Z = HALF_D + 0.8;
// Slope of the roof planes: they fall 2.1 m from ridge to eave.
const ROOF_SLOPE = Math.atan(2.1 / ROOF_EAVE_Z);
const CLINIC_ROOF_PLANES: readonly (readonly Point3[])[] = [
  [
    [-ROOF_RIDGE, 5.45, 0],
    [ROOF_RIDGE, 5.45, 0],
    [ROOF_EAVE_X, 3.35, -ROOF_EAVE_Z],
    [-ROOF_EAVE_X, 3.35, -ROOF_EAVE_Z],
  ],
  [
    [ROOF_RIDGE, 5.45, 0],
    [-ROOF_RIDGE, 5.45, 0],
    [-ROOF_EAVE_X, 3.35, ROOF_EAVE_Z],
    [ROOF_EAVE_X, 3.35, ROOF_EAVE_Z],
  ],
  [
    [ROOF_RIDGE, 5.45, 0],
    [ROOF_EAVE_X, 3.35, -ROOF_EAVE_Z],
    [ROOF_EAVE_X, 3.35, ROOF_EAVE_Z],
  ],
  [
    [-ROOF_RIDGE, 5.45, 0],
    [-ROOF_EAVE_X, 3.35, ROOF_EAVE_Z],
    [-ROOF_EAVE_X, 3.35, -ROOF_EAVE_Z],
  ],
];
const RAFTER_COUNT = Math.round((HALF_W * 2) / 2.5) + 1;
// Rafters run edge to edge at about 2.5 m spacing, including both gable ends.
const RAFTER_X = Array.from(
  { length: RAFTER_COUNT },
  (_, index) => -HALF_W + (index * 2 * HALF_W) / (RAFTER_COUNT - 1),
);

function ExteriorRoof() {
  return (
    <group name="clinic-hipped-roof">
      <RoofPlane vertices={CLINIC_ROOF_PLANES[0]!} color={WORLD_PALETTE.roof} />
      <RoofPlane vertices={CLINIC_ROOF_PLANES[1]!} color={WORLD_PALETTE.roof} />
      <RoofPlane vertices={CLINIC_ROOF_PLANES[2]!} color={WORLD_PALETTE.roofLight} />
      <RoofPlane vertices={CLINIC_ROOF_PLANES[3]!} color={WORLD_PALETTE.roofLight} />
      <mesh position={[0, 5.5, 0]} castShadow>
        <boxGeometry args={[2 * ROOF_RIDGE + 0.8, 0.24, 0.42]} />
        <meshStandardMaterial color={WORLD_PALETTE.roofLight} roughness={0.9} />
      </mesh>
      <mesh position={[0, 3.34, -(HALF_D + 0.85)]} castShadow>
        <boxGeometry args={[2 * (HALF_W + 0.9), 0.22, 0.28]} />
        <meshStandardMaterial color={WORLD_PALETTE.roofLight} roughness={0.9} />
      </mesh>
      <mesh position={[0, 3.34, HALF_D + 0.85]} castShadow>
        <boxGeometry args={[2 * (HALF_W + 0.9), 0.22, 0.28]} />
        <meshStandardMaterial color={WORLD_PALETTE.roofLight} roughness={0.9} />
      </mesh>
      <mesh position={[-(HALF_W + 0.85), 3.34, 0]} castShadow>
        <boxGeometry args={[0.28, 0.22, 2 * (HALF_D + 0.9)]} />
        <meshStandardMaterial color={WORLD_PALETTE.roofLight} roughness={0.9} />
      </mesh>
      <mesh position={[HALF_W + 0.85, 3.34, 0]} castShadow>
        <boxGeometry args={[0.28, 0.22, 2 * (HALF_D + 0.9)]} />
        <meshStandardMaterial color={WORLD_PALETTE.roofLight} roughness={0.9} />
      </mesh>
      {/* Rafters follow the roof slope and sit just under the roof planes, so none poke through. */}
      {RAFTER_X.map((x) => (
        <group key={x}>
          <Box
            position={[x, 4.3, -ROOF_EAVE_Z / 2]}
            size={[0.045, 0.035, ROOF_EAVE_Z]}
            rotation={[ROOF_SLOPE, 0, 0]}
            color="#a9a49a"
          />
          <Box
            position={[x, 4.3, ROOF_EAVE_Z / 2]}
            size={[0.045, 0.035, ROOF_EAVE_Z]}
            rotation={[-ROOF_SLOPE, 0, 0]}
            color="#a9a49a"
          />
        </group>
      ))}
    </group>
  );
}

/**
 * A sill and a small awning for an outside window. `outward` is the side of the wall the window
 * faces: +1 or -1 along x for side walls, along z for the front and rear walls.
 */
function WindowDressing({
  position,
  width,
  vertical = false,
  outward,
}: {
  position: Point3;
  width: number;
  vertical?: boolean;
  outward: 1 | -1;
}) {
  const [x, y, z] = position;
  const outX = vertical ? outward * 0.12 : 0;
  const outZ = vertical ? 0 : outward * 0.12;
  const sillSize: Size3 = vertical ? [0.22, 0.06, width + 0.25] : [width + 0.25, 0.06, 0.22];
  const awningSize: Size3 = vertical ? [0.45, 0.05, width + 0.3] : [width + 0.3, 0.05, 0.45];
  return (
    <group>
      <Box position={[x + outX, y - 0.66, z + outZ]} size={sillSize} color="#f4ead2" />
      <Box
        position={[x + outX * 2.5, y + 0.78, z + outZ * 2.5]}
        size={awningSize}
        color="#c8a86e"
      />
    </group>
  );
}

/**
 * A horizontal band around the outside walls (a plinth or a string course). It runs round all four
 * sides, but leaves the main entrance clear so the door stays open.
 */
function ExteriorWallBand({ y, height, color }: { y: number; height: number; color: string }) {
  const inset = 0.1;
  const thickness = 0.12;
  const frontLeftEnd = ENTRY_X0 - 0.15;
  const frontRightStart = ENTRY_X1 + 0.15;
  return (
    <group>
      <Box
        position={[0, y, -(HALF_D + inset)]}
        size={[CLINIC_BUILDING.width + 2 * inset, height, thickness]}
        color={color}
      />
      <Box
        position={[-(HALF_W + inset), y, 0]}
        size={[thickness, height, CLINIC_BUILDING.depth + 2 * inset]}
        color={color}
      />
      <Box
        position={[HALF_W + inset, y, 0]}
        size={[thickness, height, CLINIC_BUILDING.depth + 2 * inset]}
        color={color}
      />
      <Box
        position={[(-HALF_W - inset + frontLeftEnd) / 2, y, HALF_D + inset]}
        size={[frontLeftEnd + HALF_W + inset, height, thickness]}
        color={color}
      />
      <Box
        position={[(frontRightStart + HALF_W + inset) / 2, y, HALF_D + inset]}
        size={[HALF_W + inset - frontRightStart, height, thickness]}
        color={color}
      />
    </group>
  );
}

/**
 * Outside walls are drawn taller than the interior walls so the building reads as a full clinic
 * from the yard. This is visual only: walking and the interior use CLINIC_WALLS and the cutaway
 * height, which are unchanged. The roof is lifted by the same amount to stay on the walls.
 */
const EXTERIOR_WALL_HEIGHT = 4.8;

function ClinicExteriorBuilding({ isNight = false }: { isNight?: boolean }) {
  const h = EXTERIOR_WALL_HEIGHT;
  const W = CLINIC_BUILDING.width;
  const D = CLINIC_BUILDING.depth;
  const roofLift = EXTERIOR_WALL_HEIGHT - CLINIC_BUILDING.wallHeight;
  return (
    <group name="clinic-exterior-building">
      <Box position={[0, -0.08, 0]} size={[W + 1, 0.5, D + 1]} color={WORLD_PALETTE.concrete} />
      <Box position={[0, h / 2, -HALF_D]} size={[W, h, 0.22]} color="#e6d2ad" />
      <Box position={[-HALF_W, h / 2, 0]} size={[0.22, h, D]} color="#e6d2ad" />
      <Box position={[HALF_W, h / 2, 0]} size={[0.22, h, D]} color="#e6d2ad" />
      <Box
        position={[(-HALF_W + ENTRY_X0) / 2, h / 2, HALF_D]}
        size={[ENTRY_X0 + HALF_W, h, 0.22]}
        color="#e6d2ad"
      />
      <Box
        position={[(ENTRY_X1 + HALF_W) / 2, h / 2, HALF_D]}
        size={[HALF_W - ENTRY_X1, h, 0.22]}
        color="#e6d2ad"
      />
      <Box position={[0, 0.45, HALF_D + 0.15]} size={[W, 0.9, 0.28]} color="#c8a86e" />
      {FRONT_WINDOWS.map((x) => (
        <Box
          key={x}
          position={[x, 1.75, HALF_D + 0.18]}
          size={[2.8, 1.35, 0.08]}
          color={WORLD_PALETTE.glass}
        />
      ))}
      {SIDE_WINDOWS.map((z) => (
        <group key={z}>
          <WindowPanel position={[-(HALF_W + 0.15), 1.85, z]} vertical width={2.1} />
          <WindowPanel position={[HALF_W + 0.15, 1.85, z]} vertical width={2.1} />
        </group>
      ))}
      {NORTH_WINDOWS.map((x) => (
        <WindowPanel key={x} position={[x, 1.8, -(HALF_D + 0.16)]} width={2.2} />
      ))}
      {/* Glazed double door with a centre mullion, side lights, a frame and push handles. */}
      <Box
        position={[CLINIC_ENTRY.x - 0.5, 1.25, HALF_D + 0.28]}
        size={[0.92, 2.1, 0.12]}
        color={WORLD_PALETTE.glass}
      />
      <Box
        position={[CLINIC_ENTRY.x + 0.5, 1.25, HALF_D + 0.28]}
        size={[0.92, 2.1, 0.12]}
        color={WORLD_PALETTE.glass}
      />
      <Box
        position={[ENTRY_X0 + 0.45, 1.3, HALF_D + 0.28]}
        size={[0.8, 2.2, 0.12]}
        color={WORLD_PALETTE.glass}
      />
      <Box
        position={[ENTRY_X1 - 0.45, 1.3, HALF_D + 0.28]}
        size={[0.8, 2.2, 0.12]}
        color={WORLD_PALETTE.glass}
      />
      <Box
        position={[CLINIC_ENTRY.x, 2.42, HALF_D + 0.36]}
        size={[CLINIC_ENTRY.width, 0.12, 0.08]}
        color={WORLD_PALETTE.metal}
      />
      <Box
        position={[CLINIC_ENTRY.x, 1.3, HALF_D + 0.36]}
        size={[0.1, 2.3, 0.08]}
        color={WORLD_PALETTE.metal}
      />
      <Box
        position={[ENTRY_X0 + 0.05, 1.3, HALF_D + 0.36]}
        size={[0.1, 2.3, 0.08]}
        color={WORLD_PALETTE.metal}
      />
      <Box
        position={[ENTRY_X1 - 0.05, 1.3, HALF_D + 0.36]}
        size={[0.1, 2.3, 0.08]}
        color={WORLD_PALETTE.metal}
      />
      {[-0.15, 0.15].map((offset) => (
        <Box
          key={offset}
          position={[CLINIC_ENTRY.x + offset, 1.1, HALF_D + 0.42]}
          size={[0.05, 0.6, 0.05]}
          color="#c7c9c4"
        />
      ))}
      {/* Ground-level step in front of the entrance. */}
      <Box
        position={[CLINIC_ENTRY.x, 0.15, HALF_D + 2.2]}
        size={[CLINIC_ENTRY.width + 0.6, 0.3, 0.6]}
        color="#d9cdb2"
      />
      <Box
        position={[CLINIC_ENTRY.x, 3.35, HALF_D + 0.8]}
        size={[9.2, 0.24, 5.4]}
        color={WORLD_PALETTE.roof}
      />
      {[-4.2, 4.2].map((offset) => (
        <Box
          key={offset}
          position={[CLINIC_ENTRY.x + offset, 1.55, HALF_D + 2.8]}
          size={[0.28, 3.1, 0.28]}
          color="#c49c62"
        />
      ))}
      <Box position={[0, 0.35, HALF_D + 0.8]} size={[W, 0.45, 1.8]} color="#c8a86e" />
      <Text
        position={[CLINIC_ENTRY.x, 3.1, HALF_D + 3.54]}
        fontSize={0.3}
        maxWidth={6}
        color="#fffaf0"
        anchorX="center"
        anchorY="middle"
      >
        COMMUNITY HEALTH CLINIC
      </Text>
      {SIDE_WINDOWS.flatMap((z) =>
        [-1, 1].map((side) => (
          <WindowDressing
            key={`side-${z}-${side}`}
            position={[side * (HALF_W + 0.15), 1.85, z]}
            width={2.1}
            vertical
            outward={side as 1 | -1}
          />
        )),
      )}
      {NORTH_WINDOWS.map((x) => (
        <WindowDressing
          key={`north-${x}`}
          position={[x, 1.8, -(HALF_D + 0.16)]}
          width={2.2}
          outward={-1}
        />
      ))}
      {FRONT_WINDOWS.map((x) => (
        <WindowDressing
          key={`front-${x}`}
          position={[x, 1.75, HALF_D + 0.18]}
          width={2.8}
          outward={1}
        />
      ))}
      {/* At night the windows glow warm from inside. */}
      {isNight && (
        <group name="clinic-lit-windows">
          {SIDE_WINDOWS.flatMap((z) =>
            [-1, 1].map((side) => (
              <Box
                key={`glow-side-${z}-${side}`}
                position={[side * (HALF_W + 0.2), 1.85, z]}
                size={[0.05, 1.1, 1.9]}
                color="#ffd98a"
              />
            )),
          )}
          {NORTH_WINDOWS.map((x) => (
            <Box
              key={`glow-north-${x}`}
              position={[x, 1.8, -(HALF_D + 0.2)]}
              size={[1.9, 1.1, 0.05]}
              color="#ffd98a"
            />
          ))}
          {FRONT_WINDOWS.map((x) => (
            <Box
              key={`glow-front-${x}`}
              position={[x, 1.75, HALF_D + 0.23]}
              size={[2.6, 1.2, 0.05]}
              color="#ffd98a"
            />
          ))}
        </group>
      )}
      <ExteriorWallBand y={0.22} height={0.44} color="#b99a68" />
      <ExteriorWallBand y={h - 0.3} height={0.2} color="#f4ead2" />
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <Box
            key={`${sx}:${sz}`}
            position={[sx * (HALF_W + 0.1), h / 2, sz * (HALF_D + 0.1)]}
            size={[0.3, h, 0.3]}
            color="#d9c49a"
          />
        )),
      )}
      <group position={[0, roofLift, 0]}>
        <ExteriorRoof />
      </group>
    </group>
  );
}

/**
 * Street around the clinic grounds: a road and kerb past the visitor gate, two neighbouring blocks
 * and a few palms. Visual only. It sits outside the yard fence, so walking and collisions are
 * unchanged, and it is drawn inside the scaled clinic group.
 */
/** A street lamp. At night the head glows and a soft pool of light falls on the walkway. */
function StreetLamp({ position, isNight }: { position: Point3; isNight: boolean }) {
  return (
    <group position={position}>
      <Box position={[0, 2.6, 0]} size={[0.18, 5.2, 0.18]} color={WORLD_PALETTE.metal} />
      <Box
        position={[0, 5.25, 0.25]}
        size={[0.6, 0.16, 0.4]}
        color={isNight ? "#ffe9a8" : "#8e949a"}
      />
      {isNight && (
        <mesh position={[0, 0.09, 0.4]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[3, 20]} />
          <meshBasicMaterial color="#ffd88a" transparent opacity={0.2} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}

/** A row of white chevrons along one lane, pointing in its direction of travel. */
function LaneChevrons({ z, direction }: { z: number; direction: 1 | -1 }) {
  const xs = [-48, -36, -24, -12, 0, 12, 24, 36, 48];
  return (
    <>
      {xs.map((x) => (
        <group key={x} position={[x, 0.02, z]} rotation={[0, direction === 1 ? 0 : Math.PI, 0]}>
          {/* Two arms meeting at the tip (x = 0), sweeping back at 45 degrees. */}
          <Box
            position={[-0.39, 0, 0.39]}
            size={[1.1, 0.02, 0.22]}
            rotation={[0, -(3 * Math.PI) / 4, 0]}
            color={WORLD_PALETTE.roadMarking}
          />
          <Box
            position={[-0.39, 0, -0.39]}
            size={[1.1, 0.02, 0.22]}
            rotation={[0, (3 * Math.PI) / 4, 0]}
            color={WORLD_PALETTE.roadMarking}
          />
        </group>
      ))}
    </>
  );
}

function ClinicStreetContext({ isNight = false }: { isNight?: boolean }) {
  const fenceZ = CLINIC_EXTERIOR.yardDepth / 2;
  const { walkwayDepth, kerbDepth, roadDepth } = CLINIC_STREET_LANES;
  // Walkway and kerb run from the fence outward, then a two-lane road, then the far kerb and walkway.
  const nearWalkZ = fenceZ + walkwayDepth / 2;
  const nearKerbZ = fenceZ + walkwayDepth + kerbDepth / 2;
  const roadStart = fenceZ + walkwayDepth + kerbDepth;
  const roadCentreZ = roadStart + roadDepth / 2;
  const farKerbZ = roadStart + roadDepth + kerbDepth / 2;
  const farWalkZ = roadStart + roadDepth + kerbDepth + walkwayDepth / 2;
  return (
    <group name="clinic-street-context">
      <Box position={[0, 0, nearWalkZ]} size={[120, 0.08, walkwayDepth]} color="#c9c4b6" />
      <Box position={[0, 0.04, nearKerbZ]} size={[120, 0.12, kerbDepth]} color="#e2ddd0" />
      <Box position={[0, -0.03, roadCentreZ]} size={[120, 0.05, roadDepth]} color="#4a4d50" />
      {/* Raised median between the two carriageways, with yellow edge stripes. */}
      <Box position={[0, 0.06, roadCentreZ]} size={[120, 0.16, 0.6]} color="#e2ddd0" />
      {[-0.3, 0.3].map((dz) => (
        <Box
          key={dz}
          position={[0, 0.07, roadCentreZ + dz]}
          size={[120, 0.18, 0.08]}
          color="#e0b020"
        />
      ))}
      {/* Direction chevrons: the near lane flows east (+x), the far lane flows west (-x). */}
      <LaneChevrons z={roadStart + roadDepth / 4} direction={1} />
      <LaneChevrons z={roadStart + (roadDepth * 3) / 4} direction={-1} />
      {[roadStart + 0.4, roadStart + roadDepth - 0.4].map((z) => (
        <Box
          key={z}
          position={[0, 0.01, z]}
          size={[120, 0.01, 0.2]}
          color={WORLD_PALETTE.roadMarking}
        />
      ))}
      <Box position={[0, 0.04, farKerbZ]} size={[120, 0.12, kerbDepth]} color="#e2ddd0" />
      <Box position={[0, 0, farWalkZ]} size={[120, 0.08, walkwayDepth]} color="#c9c4b6" />
      {/* Street lamps on both walkways, on the kerb side. */}
      {[-48, -32, -16, 0, 16, 32, 48].flatMap((x) =>
        [fenceZ + walkwayDepth - 0.4, roadStart + roadDepth + kerbDepth + 0.4].map((z) => (
          <StreetLamp key={`${x}:${z}`} position={[x, 0, z]} isNight={isNight} />
        )),
      )}
      <Box position={[50, 6, -4]} size={[14, 12, 22]} color="#d8c7a6" />
      <Box position={[50, 12.2, -4]} size={[14.6, 0.5, 22.6]} color="#9d6d4b" />
      <Box position={[-50, 5, 10]} size={[12, 10, 18]} color="#c9b08a" />
      <Box position={[-50, 10.2, 10]} size={[12.6, 0.4, 18.6]} color="#7d8988" />
      <Tree position={[-33, 0, farWalkZ + 1.8]} scale={1.2} />
      <Tree position={[33, 0, farWalkZ + 1.8]} scale={1.2} />
      <Tree position={[44, 0, 22]} scale={1} />
    </group>
  );
}

/** A wooden bench with two legs, set along the forecourt path. */
function ForecourtBench({ position }: { position: Point3 }) {
  return (
    <group position={position}>
      <Box position={[0, 0.45, 0]} size={[2.2, 0.12, 0.6]} color="#7a5a3a" />
      <Box position={[0, 0.22, 0]} size={[2.0, 0.44, 0.5]} color="#5a4228" />
    </group>
  );
}

/** A low planter box with a shrub, beside the forecourt. */
function Planter({ position }: { position: Point3 }) {
  const [x, , z] = position;
  return (
    <group position={[x, 0, z]}>
      <Box position={[0, 0.25, 0]} size={[1.4, 0.5, 0.8]} color="#b9a789" />
      <Shrub position={[0, 0.85, 0]} scale={0.9} />
    </group>
  );
}

/**
 * The compound is drawn in its base (unscaled) numbers and the whole group is scaled by YARD_SCALE,
 * so it matches the scaled yard walking layout.
 */
function ClinicGrounds({ actors = [] }: { actors?: readonly (readonly [number, number])[] }) {
  const fenceZ = CLINIC_YARD_BASE.yardDepth / 2;
  const fenceX = CLINIC_YARD_BASE.yardWidth / 2;
  return (
    <group name="clinic-medical-compound" scale={YARD_SCALE}>
      <Box
        position={[0, -0.55, 0]}
        size={[CLINIC_YARD_BASE.yardWidth, 0.55, CLINIC_YARD_BASE.yardDepth]}
        color={WORLD_PALETTE.cityLawn}
      />
      <Box position={[0, -0.23, 0]} size={[51, 0.16, 43]} color={WORLD_PALETTE.paving} />
      <Box position={[4, -0.12, 24]} size={[9, 0.18, 12]} color={WORLD_PALETTE.path} />
      <Box position={[-27, -0.12, -3]} size={[11, 0.18, 16]} color={WORLD_PALETTE.paving} />
      <Box position={[25, -0.12, 10]} size={[14, 0.18, 24]} color={WORLD_PALETTE.paving} />

      {CLINIC_YARD_BASE.parking.map((bay, index) => (
        <group key={index} position={[bay.x, 0, bay.z]}>
          <Box
            position={[-bay.width / 2, 0.04, 0]}
            size={[0.06, 0.04, bay.depth]}
            color={WORLD_PALETTE.roadMarking}
          />
          <Box
            position={[bay.width / 2, 0.04, 0]}
            size={[0.06, 0.04, bay.depth]}
            color={WORLD_PALETTE.roadMarking}
          />
          <Box
            position={[0, 0.04, -bay.depth / 2]}
            size={[bay.width, 0.04, 0.06]}
            color={WORLD_PALETTE.roadMarking}
          />
        </group>
      ))}

      <WaterTower position={[CLINIC_YARD_BASE.waterTower[0], 0, CLINIC_YARD_BASE.waterTower[1]]} />
      <Box position={[29, 0.72, -13]} size={[2.1, 1.4, 1.7]} color="#d2cfc4" />

      {/* Forecourt: benches and planters either side of the visitor path. */}
      <ForecourtBench position={[-3.5, 0, 20]} />
      <ForecourtBench position={[11.5, 0, 20]} />
      <Planter position={[-6.5, 0, 17]} />
      <Planter position={[14.5, 0, 17]} />

      <FencePanel position={[0, 0, -fenceZ]} length={fenceX * 2} />
      <FencePanel position={[-fenceX, 0, 0]} length={fenceZ * 2} vertical />
      <FencePanel position={[fenceX, 0, 0]} length={fenceZ * 2} vertical />
      <FencePanel position={[-32, 0, fenceZ]} length={4} />
      <FencePanel position={[-11, 0, fenceZ]} length={22} />
      <FencePanel position={[21, 0, fenceZ]} length={26} />
      {[-34, -30, -22, -11, 0, 8, 21, 34].map((x) => (
        <FencePillar key={x} position={[x, 0, fenceZ]} />
      ))}
      {[-34, -25, -16, -7, 0, 7, 16, 25, 34].map((x) => (
        <FencePillar key={"rear-" + x} position={[x, 0, -fenceZ]} />
      ))}
      {[-fenceZ, -20, -10, 0, 10, 20, fenceZ].map((z) => (
        <group key={z}>
          <FencePillar position={[-fenceX, 0, z]} />
          <FencePillar position={[fenceX, 0, z]} />
        </group>
      ))}
      <Gate
        position={[CLINIC_YARD_BASE.ambulanceGateX, 0, fenceZ]}
        width={8}
        open={clinicGateOpen(
          [CLINIC_EXTERIOR.ambulanceGateX, CLINIC_EXTERIOR.yardDepth / 2],
          actors,
        )}
      />
      <Gate
        position={[CLINIC_YARD_BASE.visitorGateX, 0, fenceZ]}
        width={8}
        open={clinicGateOpen([CLINIC_EXTERIOR.visitorGateX, CLINIC_EXTERIOR.yardDepth / 2], actors)}
      />
      <SecurityPost
        position={[CLINIC_YARD_BASE.securityPost[0], 0, CLINIC_YARD_BASE.securityPost[1]]}
      />
      <ClinicSign />

      <Tree position={[-29, 0, -17]} scale={1.1} />
      <Tree position={[30, 0, 17]} scale={1.05} />
      <Tree position={[-29, 0, 15]} scale={0.9} />
      <Tree position={[17, 0, -25]} scale={0.8} />
      {/* Hedge shrubs along the front fence, kept clear of the visitor path and the ambulance gate. */}
      {Array.from({ length: 8 }, (_, index) => -31 + index * 8.5)
        .filter((x) => !(x > -31.5 && x < -21) && !(x > -2.5 && x < 10.5))
        .map((x) => (
          <Shrub key={x} position={[x, 0.55, 27.8]} scale={0.8} />
        ))}
      {Array.from({ length: 7 }, (_, index) => (
        <Shrub key={index} position={[31.8, 0.55, -22 + index * 7]} scale={0.75} />
      ))}
    </group>
  );
}

type ClinicWallPiece = ClinicRect & { y: number; height: number };
const CLINIC_WINDOW_LINES = [
  { axis: "horizontal" as const, coordinate: -HALF_D, centers: NORTH_WINDOWS },
  { axis: "horizontal" as const, coordinate: HALF_D, centers: FRONT_WINDOWS },
  { axis: "vertical" as const, coordinate: -HALF_W, centers: SIDE_WINDOWS },
  { axis: "vertical" as const, coordinate: HALF_W, centers: SIDE_WINDOWS },
];

function getClinicWallPieces(wall: ClinicRect): ClinicWallPiece[] {
  const horizontal = wall.width >= wall.depth;
  const coordinate = horizontal ? wall.z + wall.depth / 2 : wall.x + wall.width / 2;
  const line = CLINIC_WINDOW_LINES.find(
    (item) =>
      item.axis === (horizontal ? "horizontal" : "vertical") &&
      Math.abs(item.coordinate - coordinate) < 0.3,
  );
  const wallHeight = CLINIC_BUILDING.cutawayWallHeight;
  if (!line) return [{ ...wall, y: wallHeight / 2, height: wallHeight }];
  const start = horizontal ? wall.x : wall.z;
  const end = start + (horizontal ? wall.width : wall.depth);
  const makePiece = (from: number, to: number, y: number, height: number): ClinicWallPiece => ({
    x: horizontal ? from : wall.x,
    z: horizontal ? wall.z : from,
    width: horizontal ? to - from : wall.width,
    depth: horizontal ? wall.depth : to - from,
    y,
    height,
  });
  const windowBottom = 0.675;
  const windowTop = 2.025;
  const intervals = line.centers
    .map((center) => [Math.max(start, center - 1), Math.min(end, center + 1)] as const)
    .filter(([from, to]) => to - from > 0.05)
    .sort((a, b) => a[0] - b[0]);
  const pieces: ClinicWallPiece[] = [];
  let cursor = start;
  for (const [from, to] of intervals) {
    if (from > cursor + 0.01) pieces.push(makePiece(cursor, from, wallHeight / 2, wallHeight));
    if (to > cursor + 0.01) {
      const openingStart = Math.max(from, cursor);
      pieces.push(makePiece(openingStart, to, windowBottom / 2, windowBottom));
      pieces.push(
        makePiece(openingStart, to, (windowTop + wallHeight) / 2, wallHeight - windowTop),
      );
      cursor = to;
    }
  }
  if (cursor < end - 0.01) pieces.push(makePiece(cursor, end, wallHeight / 2, wallHeight));
  return pieces;
}

function ClinicWall({ wall }: { wall: ClinicRect }) {
  const wallHeight = CLINIC_BUILDING.cutawayWallHeight;
  return (
    <group>
      {getClinicWallPieces(wall).map((piece, index) => (
        <Box
          key={index}
          position={[piece.x + piece.width / 2, piece.y, piece.z + piece.depth / 2]}
          size={[piece.width, piece.height, piece.depth]}
          color="#e7d8bc"
        />
      ))}
      <Box
        position={[wall.x + wall.width / 2, 0.11, wall.z + wall.depth / 2]}
        size={[wall.width, 0.22, wall.depth + 0.07]}
        color="#b7a184"
      />
      <Box
        position={[wall.x + wall.width / 2, wallHeight - 0.035, wall.z + wall.depth / 2]}
        size={[wall.width, 0.07, wall.depth + 0.06]}
        color="#b99a68"
      />
    </group>
  );
}

function InteriorCutaway({
  selectedRoom,
  onRoomSelect,
  fixtures,
  selectedFixture,
  onSelectFixture,
  onWalkTo,
  isNight = false,
  accidentActive = false,
  accidentStartedAt = null,
}: {
  isNight?: boolean;
  accidentActive?: boolean;
  /** When the injury happened (ms since epoch); the ride is timed from it. */
  accidentStartedAt?: number | null;
  selectedRoom: string;
  onRoomSelect?: ((id: string) => void) | undefined;
  fixtures: readonly VenueFixture[];
  selectedFixture: string;
  onSelectFixture?: ((id: string) => void) | undefined;
  onWalkTo?: ((point: readonly [number, number]) => void) | undefined;
}) {
  const wallHeight = CLINIC_BUILDING.cutawayWallHeight;
  return (
    <group name="community-clinic-interior-cutaway">
      <ClinicFurniture onSelectFixture={onSelectFixture} accidentActive={accidentActive} />
      {/* At night each area gets a warm ceiling light, so the interior reads inside the cutaway. */}
      {isNight &&
        CLINIC_ROOMS.map((room) => {
          const cx = room.x + room.width / 2;
          const cz = room.z + room.depth / 2;
          return (
            <group key={`ceiling-light-${room.id}`}>
              <pointLight position={[cx, 2.7, cz]} intensity={6} distance={12} color="#ffe2a8" />
              <Box position={[cx, 3.0, cz]} size={[1.1, 0.05, 1.1]} color="#fff4d6" />
            </group>
          );
        })}
      <Box
        position={[0, -0.18, 0]}
        size={[CLINIC_BUILDING.width + 0.4, 0.36, CLINIC_BUILDING.depth + 0.4]}
        color={WORLD_PALETTE.concrete}
      />
      <Box
        position={[0, -0.015, 0]}
        size={[CLINIC_BUILDING.width, 0.06, CLINIC_BUILDING.depth]}
        color={WORLD_PALETTE.tileLight}
      />

      {CLINIC_WALLS.map((wall, index) => (
        <ClinicWall key={index} wall={wall} />
      ))}

      {NORTH_WINDOWS.map((x) => (
        <WindowPanel key={`north-${x}`} position={[x, 1.35, -(HALF_D + 0.12)]} width={2.0} />
      ))}
      {SIDE_WINDOWS.map((z) => (
        <group key={z}>
          <WindowPanel position={[-(HALF_W + 0.12), 1.35, z]} vertical width={2.0} />
          <WindowPanel position={[HALF_W + 0.12, 1.35, z]} vertical width={2.0} />
        </group>
      ))}
      {FRONT_WINDOWS.map((x) => (
        <WindowPanel key={`front-${x}`} position={[x, 1.35, HALF_D + 0.12]} width={1.8} />
      ))}

      <Box
        position={[CLINIC_ENTRY.x, 0.12, HALF_D - 0.3]}
        size={[CLINIC_ENTRY.width - 0.6, 0.18, 0.25]}
        color={WORLD_PALETTE.door}
      />
      <Box
        position={[CLINIC_ENTRY.x, 1.05, HALF_D - 0.22]}
        size={[0.12, 2.05, 0.1]}
        color={WORLD_PALETTE.metal}
      />
      <Box
        position={[ENTRY_X0 + 0.2, 1.05, HALF_D - 0.22]}
        size={[0.12, 2.05, 0.1]}
        color={WORLD_PALETTE.metal}
      />
      <Box
        position={[ENTRY_X1 - 0.2, 1.05, HALF_D - 0.22]}
        size={[0.12, 2.05, 0.1]}
        color={WORLD_PALETTE.metal}
      />
    </group>
  );
}

/**
 * The clinic and its yard render together. Outside, the player sees the exterior shell with its
 * roof. Inside, the roof and outer walls are cut away so the interior is the focus.
 */
/**
 * Server timeline, in seconds after the injury: the ambulance reaches the spot at 15, treats the injured player
 * and stays parked until 25, then is back at the clinic by 50.
 */
const RIDE_OUT_SECONDS = 15;
const RIDE_DEPART_SECONDS = 19;
/** How far beside the parked ambulance the injured player lies, in layout metres. */
const PATIENT_OFFSET_X = 2.2;
/** Lying flat on the road: a standing figure tipped over so its back is on the ground. */
const LYING_TILT = -Math.PI / 2;
/** Lifts the lying body so it rests on the road surface. */
const LYING_LIFT = 0.16;
const RIDE_END_SECONDS = 50;
/** How often the roof strobes swap colour while an accident is happening. */
const STROBE_MS = 400;

useGLTF.preload(CLINIC_AMBULANCE.url);

/** Sets the emissive glow of every mesh with that name in the model. */
function setGlow(root: Object3D, name: string, color: string, intensity: number) {
  root.getObjectByName(name)?.traverse((node) => {
    if (!(node instanceof Mesh) || !(node.material instanceof MeshStandardMaterial)) return;
    node.material.emissive.set(color);
    node.material.emissiveIntensity = intensity;
  });
}

/**
 * The rescue run for a clinic accident. Its timing comes from the server: the ambulance drives out to the spot
 * by 15 seconds, then back through the gate to the clinic by 40 seconds. The lights come on for the run and the
 * roof strobes flash while the accident lasts. Drawn only while an accident is active.
 */
/**
 * The injured player, lying on the road beside the parked ambulance until it loads them at 19 seconds.
 * Drawn in world metres, outside the scaled blueprint, so the figure keeps its real size.
 */
function InjuredPatient({
  look,
  startedAt,
}: {
  look: ClinicInjuredLook | null;
  startedAt: number | null;
}) {
  const [now, setNow] = useState(() => Date.now());
  const fall = useRef<Group>(null);
  const { invalidate } = useThree();
  // The tilt is set per frame, not as a prop, so the 500 ms visibility re-render cannot reset it.
  useFrame(() => {
    if (!fall.current || startedAt === null) return;
    const elapsed = (Date.now() - startedAt) / 1000;
    fall.current.rotation.x = LYING_TILT * injuredFallProgress(elapsed);
    if (elapsed < INJURED_FALL_SECONDS) invalidate();
  });
  const watching = !!look && startedAt !== null;
  useEffect(() => {
    if (!watching) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [watching]);

  if (!look || startedAt === null) return null;
  if (!injuredPlayerOnRoad((now - startedAt) / 1000)) return null;
  const [spotX, spotZ] = accidentSpotPoint();
  return (
    <group
      name="clinic-injured-on-road"
      position={[(spotX + PATIENT_OFFSET_X) * CLINIC_SCALE, 0, spotZ * CLINIC_SCALE]}
    >
      {/* Turned to lie along the road, then tipped flat onto its back as it falls. */}
      <group rotation={[0, AMBULANCE_PARK_YAW, 0]}>
        <group ref={fall} position={[0, LYING_LIFT, 0]}>
          <WorldCharacter
            name={look.name}
            {...(look.gender ? { gender: look.gender } : {})}
            {...(look.appearance ? { appearance: look.appearance as Appearance } : {})}
            position={[0, 0, 0]}
            animation="idle"
          />
        </group>
      </group>
    </group>
  );
}

function RescueRun({ active, startedAt }: { active: boolean; startedAt: number | null }) {
  const ambulance = useRef<Group>(null);
  const strobeRed = useRef(true);
  const parkedRef = useRef(false);
  const { invalidate } = useThree();
  const { scene } = useGLTF(CLINIC_AMBULANCE.url);
  // Whatever happens, leaving the scene clears the parked obstacle.
  useEffect(() => () => setClinicParkedVehicle(null), []);
  // Cloned so the glow changes below do not touch the shared model.
  const vehicle = useMemo(() => {
    const copy = scene.clone(true);
    copy.traverse((node) => {
      if (node instanceof Mesh && node.material instanceof MeshStandardMaterial)
        node.material = node.material.clone();
    });
    return copy;
  }, [scene]);
  const route = useMemo(() => {
    type Point2 = readonly [number, number];
    const fenceZ = CLINIC_EXTERIOR.yardDepth / 2;
    const start: Point2 = [CLINIC_EXTERIOR.ambulance[0], CLINIC_EXTERIOR.ambulance[1]];
    const gate: Point2 = [CLINIC_EXTERIOR.ambulanceGateX, fenceZ];
    const park: Point2 = ambulanceParkPoint();
    const out: [Point2, Point2][] = [
      [start, gate],
      [gate, park],
    ];
    const back: [Point2, Point2][] = [
      [park, gate],
      [gate, start],
    ];
    const length = (legs: [Point2, Point2][]) =>
      legs.reduce((sum, [from, to]) => sum + Math.hypot(to[0] - from[0], to[1] - from[1]), 0);
    return {
      out,
      back,
      outLength: length(out),
      backLength: length(back),
      park,
      parkYaw: AMBULANCE_PARK_YAW,
      parkedRect: parkedAmbulanceRect(),
    };
  }, []);

  // The strobes swap while an accident is on. Each swap asks for one frame, so nothing renders between them.
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => {
      strobeRed.current = !strobeRed.current;
      invalidate();
    }, STROBE_MS);
    return () => window.clearInterval(timer);
  }, [active, invalidate]);

  useFrame(() => {
    const node = ambulance.current;
    if (!node) return;
    const elapsed = active && startedAt !== null ? (Date.now() - startedAt) / 1000 : Infinity;
    const onRide = elapsed < RIDE_END_SECONDS;
    node.visible = onRide;
    const parked = elapsed >= RIDE_OUT_SECONDS && elapsed < RIDE_DEPART_SECONDS;
    if (parked !== parkedRef.current) {
      parkedRef.current = parked;
      setClinicParkedVehicle(parked ? route.parkedRect : null);
    }
    if (!onRide) return;
    if (parked) {
      node.position.set(route.park[0], 0, route.park[1]);
      node.rotation.y = route.parkYaw;
    } else {
      // Outbound to the spot, then back through the gate to the clinic. Constant speed on the server's clock.
      const outbound = elapsed < RIDE_OUT_SECONDS;
      const legs = outbound ? route.out : route.back;
      const total = outbound ? route.outLength : route.backLength;
      const share = outbound
        ? Math.max(0, elapsed) / RIDE_OUT_SECONDS
        : (elapsed - RIDE_DEPART_SECONDS) / (RIDE_END_SECONDS - RIDE_DEPART_SECONDS);
      let distance = Math.min(1, share) * total;
      const lastLeg = legs.length - 1;
      for (const [index, [from, to]] of legs.entries()) {
        const legLength = Math.hypot(to[0] - from[0], to[1] - from[1]);
        if (distance <= legLength || index === lastLeg) {
          const t = legLength === 0 ? 1 : Math.min(1, distance / legLength);
          node.position.set(from[0] + (to[0] - from[0]) * t, 0, from[1] + (to[1] - from[1]) * t);
          node.rotation.y = Math.atan2(to[0] - from[0], to[1] - from[1]);
          break;
        }
        distance -= legLength;
      }
    }
    // Headlights on while driving; brake lights brighter while parked; roof strobes alternate.
    setGlow(vehicle, CLINIC_AMBULANCE.headlights, "#fff4d0", 1.2);
    setGlow(vehicle, CLINIC_AMBULANCE.brakeLights, "#ff2020", parked ? 1.6 : 0.3);
    setGlow(vehicle, CLINIC_AMBULANCE.roofRed, "#ff2a2a", strobeRed.current ? 2.5 : 0);
    setGlow(vehicle, CLINIC_AMBULANCE.roofBlue, "#2a6bff", strobeRed.current ? 0 : 2.5);
    // The ride is timed by the server, so keep drawing frames until it ends.
    invalidate();
  });

  const [spotX, spotZ] = accidentSpotPoint();
  return (
    <>
      <group ref={ambulance} visible={false}>
        <primitive object={vehicle} scale={AMBULANCE_MODEL_SCALE} />
      </group>
      {active && (
        <group name="clinic-accident-marker" position={[spotX, 0, spotZ]}>
          <Box position={[0, 0.12, 0]} size={[4, 0.2, 4]} color="#d83a3a" />
        </group>
      )}
    </>
  );
}

function CommunityClinicContents({
  outside = false,
  actors = [],
  selectedRoom = "reception",
  onRoomSelect,
  fixtures = [],
  selectedFixture = "",
  onSelectFixture,
  onWalkTo,
  isNight = false,
  accidentActive = false,
  accidentStartedAt = null,
  injured = null,
}: {
  outside?: boolean;
  /** Night-time venue clock: lights street lamps and the exterior windows. */
  isNight?: boolean;
  /** A clinic accident is happening: the rescue run plays and the stretcher is out. */
  accidentActive?: boolean;
  /** When the injury happened (ms since epoch); the ride is timed from it. */
  accidentStartedAt?: number | null;
  /** The injured player's look while the accident is on; they lie on the road until the ambulance takes them. */
  injured?: ClinicInjuredLook | null;
  /** Positions in layout metres of the player and any NPCs; gates open for those nearby. */
  actors?: readonly (readonly [number, number])[];
  selectedRoom?: string;
  onRoomSelect?: ((id: string) => void) | undefined;
  fixtures?: readonly VenueFixture[];
  selectedFixture?: string;
  onSelectFixture?: ((id: string) => void) | undefined;
  onWalkTo?: ((point: readonly [number, number]) => void) | undefined;
}) {
  return (
    <>
      <group name="community-clinic-blueprint" scale={CLINIC_SCALE}>
        {onWalkTo && (
          // Invisible floor over the building and the yard: taps on corridors, clear floor or the
          // grounds walk there. Room and furniture tiles sit above it and stop the event first.
          <mesh
            // Covers the yard and the street band, and sits above the road, kerbs and walkways so taps
            // there reach the walk handler instead of the ground under them.
            position={[0, 0.1, (CLINIC_STREET.nearZ + CLINIC_STREET.farZ) / 2]}
            rotation={[-Math.PI / 2, 0, 0]}
            onClick={(event) => {
              event.stopPropagation();
              // event.point is in world metres; walking is in layout metres.
              if (event.delta <= 5)
                onWalkTo([event.point.x / CLINIC_SCALE, event.point.z / CLINIC_SCALE]);
            }}
          >
            <planeGeometry
              args={[CLINIC_STREET.halfWidth * 2, CLINIC_STREET.farZ - CLINIC_STREET.nearZ]}
            />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        )}
        <ClinicGrounds actors={actors} />
        <ClinicStreetContext isNight={isNight} />
        <RescueRun active={accidentActive} startedAt={accidentStartedAt} />
        {outside ? (
          <ClinicExteriorBuilding isNight={isNight} />
        ) : (
          <InteriorCutaway
            selectedRoom={selectedRoom}
            onRoomSelect={onRoomSelect}
            fixtures={fixtures}
            selectedFixture={selectedFixture}
            onSelectFixture={onSelectFixture}
            onWalkTo={onWalkTo}
            isNight={isNight}
            accidentActive={accidentActive}
          />
        )}
      </group>
      <InjuredPatient look={injured} startedAt={accidentStartedAt} />
    </>
  );
}

export function CommunityClinicScene(props: Parameters<typeof CommunityClinicContents>[0]) {
  return (
    <SceneBoxGeometryProvider>
      <CommunityClinicContents {...props} />
    </SceneBoxGeometryProvider>
  );
}
