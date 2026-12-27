import type { ThreeEvent } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import { useMemo } from "react";
import { BufferGeometry, DoubleSide, Float32BufferAttribute } from "three";
import { WORLD_PALETTE } from "@/components/3d/world-theme";
import { WorldMaterial } from "./WorldScene";
import { SceneBoxGeometryProvider, useSceneBoxGeometry } from "./scene-box-geometries";
import {
  CLINIC_BUILDING,
  CLINIC_CORRIDORS,
  CLINIC_EXTERIOR,
  CLINIC_PARKING,
  CLINIC_ROOMS,
  CLINIC_SCALE,
  CLINIC_WALLS,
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
}: {
  position: Point3;
  size: Size3;
  color?: string;
  rotation?: Point3;
  onClick?: ((event: ThreeEvent<MouseEvent>) => void) | undefined;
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
      <WorldMaterial tone="wall" color={color} />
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

function DoorFrame({ room, height }: { room: ClinicRoom; height: number }) {
  const { side, center, width } = room.door;
  const vertical = side === "east" || side === "west";
  const wallCoordinate =
    side === "north"
      ? room.z
      : side === "south"
        ? room.z + room.depth
        : side === "west"
          ? room.x
          : room.x + room.width;
  const doorHeight = Math.min(2.25, height - 0.3);
  const frameDepth = 0.22;
  const leftPost: Point3 = vertical
    ? [wallCoordinate, doorHeight / 2, center[1] - width / 2]
    : [center[0] - width / 2, doorHeight / 2, wallCoordinate];
  const rightPost: Point3 = vertical
    ? [wallCoordinate, doorHeight / 2, center[1] + width / 2]
    : [center[0] + width / 2, doorHeight / 2, wallCoordinate];
  const postSize: Size3 = vertical
    ? [frameDepth, doorHeight, 0.14]
    : [0.14, doorHeight, frameDepth];
  const lintelPosition: Point3 = vertical
    ? [wallCoordinate, doorHeight - 0.07, center[1]]
    : [center[0], doorHeight - 0.07, wallCoordinate];
  const lintelSize: Size3 = vertical ? [frameDepth, 0.14, width] : [width, 0.14, frameDepth];
  const upperHeight = Math.max(0, height - doorHeight);
  const upperPosition: Point3 = vertical
    ? [wallCoordinate, doorHeight + upperHeight / 2, center[1]]
    : [center[0], doorHeight + upperHeight / 2, wallCoordinate];
  const upperSize: Size3 = vertical
    ? [frameDepth, upperHeight, width]
    : [width, upperHeight, frameDepth];
  const leafWidth = width / 2 - 0.07;
  const leafSize: Size3 = vertical
    ? [0.065, doorHeight - 0.12, leafWidth]
    : [leafWidth, doorHeight - 0.12, 0.065];
  const offset = width * 0.25;
  const sideOffset = side === "north" || side === "west" ? 0.12 : -0.12;
  const leftPosition: Point3 = vertical
    ? [wallCoordinate + sideOffset, doorHeight / 2, center[1] - offset]
    : [center[0] - offset, doorHeight / 2, wallCoordinate + sideOffset];
  const rightPosition: Point3 = vertical
    ? [wallCoordinate + sideOffset, doorHeight / 2, center[1] + offset]
    : [center[0] + offset, doorHeight / 2, wallCoordinate + sideOffset];
  const baseRotation = vertical ? Math.PI / 2 : 0;
  return (
    <group name={`clinic-door-${room.id}`}>
      <Box position={leftPost} size={postSize} color={WORLD_PALETTE.windowFrame} />
      <Box position={rightPost} size={postSize} color={WORLD_PALETTE.windowFrame} />
      <Box position={lintelPosition} size={lintelSize} color={WORLD_PALETTE.windowFrame} />
      {upperHeight > 0.01 && <Box position={upperPosition} size={upperSize} color="#e7d8bc" />}
      <Box
        position={leftPosition}
        size={leafSize}
        rotation={[0, baseRotation - 0.58, 0]}
        color={WORLD_PALETTE.door}
      />
      <Box
        position={rightPosition}
        size={leafSize}
        rotation={[0, baseRotation + 0.58, 0]}
        color={WORLD_PALETTE.door}
      />
    </group>
  );
}

function Desk({ width = 2.5, depth = 0.9 }: { width?: number; depth?: number }) {
  return (
    <group name="clinic-work-desk">
      <Box position={[0, 1.08, 0]} size={[width, 0.12, depth]} color="#e7ddca" />
      <Box
        position={[0, 1.0, 0]}
        size={[width - 0.12, 0.08, depth - 0.12]}
        color={WORLD_PALETTE.timber}
      />
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((z) => (
          <Box
            key={x + ":" + z}
            position={[x * width * 0.43, 0.52, z * depth * 0.38]}
            size={[0.09, 1.0, 0.09]}
            color="#765b43"
          />
        )),
      )}
      <Box position={[0, 0.88, -depth * 0.38]} size={[width * 0.84, 0.22, 0.08]} color="#765b43" />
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

function ClinicRoomSign({ room }: { room: ClinicRoom }) {
  const { side, center } = room.door;
  const vertical = side === "east" || side === "west";
  const wallCoordinate =
    side === "north"
      ? room.z
      : side === "south"
        ? room.z + room.depth
        : side === "west"
          ? room.x
          : room.x + room.width;
  const position: Point3 = vertical
    ? [wallCoordinate + (side === "west" ? 0.06 : -0.06), 2.95, center[1]]
    : [center[0], 2.95, wallCoordinate + (side === "north" ? 0.06 : -0.06)];
  return (
    <group position={position} rotation={[0, vertical ? Math.PI / 2 : 0, 0]}>
      <Box
        position={[0, 0.04, -0.04]}
        size={[Math.min(3.1, room.door.width + 1.05), 0.62, 0.1]}
        color="#29495b"
      />
      <Text
        position={[0, 0.04, 0.025]}
        fontSize={0.22}
        maxWidth={2.9}
        color="#fffaf0"
        anchorX="center"
        anchorY="middle"
        textAlign="center"
      >
        {room.id === "reception"
          ? "RECEPTION"
          : room.id === "triage-records"
            ? "TRIAGE & RECORDS"
            : room.id === "patient-waiting"
              ? "PATIENT WAITING"
              : room.name.toUpperCase()}
      </Text>
    </group>
  );
}

function FixtureObject({
  fixture,
  selected,
  onSelect,
}: {
  fixture: VenueFixture;
  selected: boolean;
  onSelect?: ((id: string) => void) | undefined;
}) {
  const [x, z] = fixture.position;
  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta <= 5) onSelect?.(fixture.id);
  };

  return (
    <group position={[x, 0, z]} onClick={handleClick}>
      <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.9, 1.05, 28]} />
        <meshBasicMaterial
          color={selected ? WORLD_PALETTE.sign : WORLD_PALETTE.foliage}
          transparent
          opacity={selected ? 0.95 : 0.55}
        />
      </mesh>
      {fixture.id.includes("waiting-seats") ? (
        <group position={[0, 0, 0]}>
          <WaitingSeats count={4} />
        </group>
      ) : fixture.id.includes("observation-beds") ? (
        <group>
          {[-4.2, 0, 4.2].map((x) => (
            <group key={x} position={[x, 0, 0]}>
              <Bed />
            </group>
          ))}
          {[-2.1, 2.1].map((x) => (
            <Box
              key={x}
              position={[x, 1.05, 0]}
              size={[0.12, 1.9, 2.55]}
              color={WORLD_PALETTE.linen}
            />
          ))}
        </group>
      ) : fixture.id.includes("maternity-beds") ? (
        <group>
          {[-1.8, 1.8].map((x) => (
            <group key={x} position={[x, 0, 0]}>
              <Bed width={1.15} length={2.05} />
            </group>
          ))}
          <Box position={[0, 1.05, 0]} size={[0.12, 1.9, 2.5]} color={WORLD_PALETTE.linen} />
        </group>
      ) : fixture.id.includes("emergency-bed") ? (
        <group>
          <Bed />
          <Box position={[1.35, 0.82, -0.2]} size={[0.5, 0.95, 0.55]} color={WORLD_PALETTE.metal} />
        </group>
      ) : fixture.id.includes("consultation") ? (
        <group>
          <group position={[1.35, 0, 0]}>
            <Desk width={2.3} />
            <Chair position={[0, 0, 1.2]} />
          </group>
          <group position={[-1.55, 0, 0]}>
            <Bed width={1.05} length={1.85} />
          </group>
        </group>
      ) : fixture.id.includes("lab-bench") ? (
        <LabBench />
      ) : fixture.id.includes("pharmacy") ? (
        <group>
          <Cabinet width={0.95} height={2.05} />
          <Box position={[0, 0.82, 0.48]} size={[2.5, 0.12, 0.78]} color={WORLD_PALETTE.timber} />
        </group>
      ) : fixture.id === "clinic-reception" ? (
        <ReceptionStation />
      ) : fixture.id === "clinic-triage-records" ? (
        <group>
          <Desk width={3.5} depth={0.85} />
          <Box position={[0, 1.42, -0.34]} size={[0.9, 0.48, 0.08]} color="#283b4b" />
          <Box position={[0, 1.18, -0.32]} size={[1.0, 0.06, 0.42]} color={WORLD_PALETTE.metal} />
          <Box position={[-1.35, 1.24, 0.05]} size={[0.42, 0.12, 0.3]} color="#e4e0d5" />
          <Box position={[1.28, 1.22, 0.04]} size={[0.38, 0.16, 0.32]} color="#b8c7c5" />
        </group>
      ) : fixture.kind === "counter" ? (
        <Desk width={fixture.id.includes("reception") ? 3 : 2.5} />
      ) : fixture.kind === "seat" ? (
        <WaitingSeats count={3} />
      ) : fixture.kind === "table" ? (
        <LabBench />
      ) : (
        <Cabinet />
      )}
    </group>
  );
}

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

function Ambulance({ position }: { position: Point3 }) {
  return (
    <group position={position}>
      <Box position={[0, 1.15, 0]} size={[2.35, 2.1, 5.1]} color="#f5f4ee" />
      <Box position={[0, 2.05, 0.35]} size={[2.2, 0.14, 4.8]} color="#ffffff" />
      <Box position={[0, 1.15, 1.12]} size={[2.38, 0.34, 0.18]} color="#bd3434" />
      <Box position={[0, 1.8, 1.28]} size={[1.4, 0.78, 0.08]} color={WORLD_PALETTE.glass} />
      <Box position={[0, 1.82, -1.2]} size={[1.75, 0.72, 0.08]} color={WORLD_PALETTE.glass} />
      <Box position={[0, 2.32, -0.1]} size={[1.15, 0.12, 0.7]} color="#d8d9d4" />
      <Box position={[0, 2.45, -0.1]} size={[0.48, 0.18, 0.48]} color="#c73b3b" />
      <Box position={[0, 1.38, 1.42]} size={[0.48, 0.5, 0.08]} color="#ffffff" />
      <Box position={[0, 1.38, 1.47]} size={[0.12, 0.62, 0.09]} color="#c83232" />
      <Box position={[0, 1.38, 1.47]} size={[0.62, 0.12, 0.09]} color="#c83232" />
      {[-0.95, 0.95].flatMap((x) =>
        [-1.65, 1.65].map((z) => <Wheel key={x + ":" + z} position={[x, 0.48, z]} />),
      )}
    </group>
  );
}

function Car({ position, color = "#747b80" }: { position: Point3; color?: string }) {
  return (
    <group position={position}>
      <Box position={[0, 0.72, 0]} size={[1.9, 1.05, 4.1]} color={color} />
      <Box position={[0, 1.22, -0.15]} size={[1.62, 0.82, 2.0]} color={WORLD_PALETTE.glass} />
      <Box position={[0, 0.95, 2.08]} size={[1.65, 0.28, 0.12]} color="#d7d8d4" />
      {[-0.82, 0.82].flatMap((x) =>
        [-1.3, 1.3].map((z) => <Wheel key={x + ":" + z} position={[x, 0.38, z]} />),
      )}
    </group>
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
  return (
    <group position={position}>
      <Box position={[0, 0.58, 0]} size={wallSize} color="#d9c69f" />
      <Box position={[0, 1.34, 0]} size={railSize} color={WORLD_PALETTE.concrete} />
    </group>
  );
}

function Gate({ position, width }: { position: Point3; width: number }) {
  return (
    <group position={position}>
      <Box position={[-width / 2, 1.25, 0]} size={[0.18, 2.5, 0.2]} color={WORLD_PALETTE.metal} />
      <Box position={[width / 2, 1.25, 0]} size={[0.18, 2.5, 0.2]} color={WORLD_PALETTE.metal} />
      {Array.from({ length: 13 }, (_, index) => (
        <Box
          key={index}
          position={[-width / 2 + (index + 1) * (width / 14), 1.1, 0]}
          size={[0.07, 2.05, 0.1]}
          color={WORLD_PALETTE.metal}
        />
      ))}
      <Box position={[0, 2.22, 0]} size={[width, 0.12, 0.14]} color={WORLD_PALETTE.metal} />
    </group>
  );
}

function SecurityPost({ position }: { position: Point3 }) {
  return (
    <group position={position}>
      <Box position={[0, 1.45, 0]} size={[4.2, 2.9, 4.2]} color="#e4d3b3" />
      <Box position={[0, 3.0, 0]} size={[4.65, 0.2, 4.65]} color={WORLD_PALETTE.roof} />
      <Box position={[0, 1.55, 2.13]} size={[1.5, 1.2, 0.08]} color={WORLD_PALETTE.glass} />
      <Box position={[-1.3, 1.5, -2.13]} size={[0.08, 1.3, 1.2]} color={WORLD_PALETTE.glass} />
      <Box position={[1.3, 1.5, -2.13]} size={[0.08, 1.3, 1.2]} color={WORLD_PALETTE.glass} />
    </group>
  );
}

function ClinicSign() {
  return (
    <group position={[4, 0, 21.1]}>
      <Box position={[0, 2.2, 0]} size={[8.5, 1.05, 0.22]} color={WORLD_PALETTE.indigo} />
      <Box position={[-3.7, 1.1, 0]} size={[0.18, 2.2, 0.18]} color={WORLD_PALETTE.metal} />
      <Box position={[3.7, 1.1, 0]} size={[0.18, 2.2, 0.18]} color={WORLD_PALETTE.metal} />
      <Box position={[0, 2.2, 0.14]} size={[0.45, 0.62, 0.06]} color="#ffffff" />
      <Box position={[0, 2.2, 0.18]} size={[0.12, 0.75, 0.06]} color="#c83e3e" />
      <Box position={[0, 2.2, 0.18]} size={[0.75, 0.12, 0.06]} color="#c83e3e" />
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

const CLINIC_ROOF_PLANES: readonly (readonly Point3[])[] = [
  [
    [-11, 5.45, 0],
    [11, 5.45, 0],
    [22.8, 3.35, -18.8],
    [-22.8, 3.35, -18.8],
  ],
  [
    [11, 5.45, 0],
    [-11, 5.45, 0],
    [-22.8, 3.35, 18.8],
    [22.8, 3.35, 18.8],
  ],
  [
    [11, 5.45, 0],
    [22.8, 3.35, -18.8],
    [22.8, 3.35, 18.8],
  ],
  [
    [-11, 5.45, 0],
    [-22.8, 3.35, 18.8],
    [-22.8, 3.35, -18.8],
  ],
];

function ExteriorRoof() {
  return (
    <group name="clinic-hipped-roof">
      <RoofPlane vertices={CLINIC_ROOF_PLANES[0]!} color={WORLD_PALETTE.roof} />
      <RoofPlane vertices={CLINIC_ROOF_PLANES[1]!} color={WORLD_PALETTE.roof} />
      <RoofPlane vertices={CLINIC_ROOF_PLANES[2]!} color={WORLD_PALETTE.roofLight} />
      <RoofPlane vertices={CLINIC_ROOF_PLANES[3]!} color={WORLD_PALETTE.roofLight} />
      <mesh position={[0, 5.5, 0]} castShadow>
        <boxGeometry args={[22.8, 0.24, 0.42]} />
        <meshStandardMaterial color={WORLD_PALETTE.roofLight} roughness={0.9} />
      </mesh>
      <mesh position={[0, 3.34, -18.85]} castShadow>
        <boxGeometry args={[45.8, 0.22, 0.28]} />
        <meshStandardMaterial color={WORLD_PALETTE.roofLight} roughness={0.9} />
      </mesh>
      <mesh position={[0, 3.34, 18.85]} castShadow>
        <boxGeometry args={[45.8, 0.22, 0.28]} />
        <meshStandardMaterial color={WORLD_PALETTE.roofLight} roughness={0.9} />
      </mesh>
      <mesh position={[-22.85, 3.34, 0]} castShadow>
        <boxGeometry args={[0.28, 0.22, 37.7]} />
        <meshStandardMaterial color={WORLD_PALETTE.roofLight} roughness={0.9} />
      </mesh>
      <mesh position={[22.85, 3.34, 0]} castShadow>
        <boxGeometry args={[0.28, 0.22, 37.7]} />
        <meshStandardMaterial color={WORLD_PALETTE.roofLight} roughness={0.9} />
      </mesh>
      {Array.from({ length: 17 }, (_, index) => (
        <group key={index}>
          <Box
            position={[-20 + index * 2.5, 4.4, -9.4]}
            size={[0.045, 0.035, 18.8]}
            rotation={[0.111, 0, 0]}
            color="#a9a49a"
          />
          <Box
            position={[-20 + index * 2.5, 4.4, 9.4]}
            size={[0.045, 0.035, 18.8]}
            rotation={[-0.111, 0, 0]}
            color="#a9a49a"
          />
        </group>
      ))}
    </group>
  );
}

/**
 * Outside walls are drawn taller than the interior walls so the building reads as a full clinic
 * from the yard. This is visual only: walking and the interior use CLINIC_WALLS and the cutaway
 * height, which are unchanged. The roof is lifted by the same amount to stay on the walls.
 */
const EXTERIOR_WALL_HEIGHT = 4.8;

function ClinicExteriorBuilding() {
  const h = EXTERIOR_WALL_HEIGHT;
  const roofLift = EXTERIOR_WALL_HEIGHT - CLINIC_BUILDING.wallHeight;
  return (
    <group name="clinic-exterior-building">
      <Box position={[0, -0.08, 0]} size={[45, 0.5, 37]} color={WORLD_PALETTE.concrete} />
      <Box position={[0, h / 2, -18]} size={[44, h, 0.22]} color="#e6d2ad" />
      <Box position={[-22, h / 2, 0]} size={[0.22, h, 36]} color="#e6d2ad" />
      <Box position={[22, h / 2, 0]} size={[0.22, h, 36]} color="#e6d2ad" />
      <Box position={[-10, h / 2, 18]} size={[24, h, 0.22]} color="#e6d2ad" />
      <Box position={[14, h / 2, 18]} size={[16, h, 0.22]} color="#e6d2ad" />
      <Box position={[0, 0.45, 18.15]} size={[44, 0.9, 0.28]} color="#c8a86e" />
      <Box position={[-17, 1.75, 18.18]} size={[2.8, 1.35, 0.08]} color={WORLD_PALETTE.glass} />
      <Box position={[-10, 1.75, 18.18]} size={[2.8, 1.35, 0.08]} color={WORLD_PALETTE.glass} />
      <Box position={[-3, 1.75, 18.18]} size={[2.8, 1.35, 0.08]} color={WORLD_PALETTE.glass} />
      <Box position={[10, 1.75, 18.18]} size={[2.8, 1.35, 0.08]} color={WORLD_PALETTE.glass} />
      <Box position={[18, 1.75, 18.18]} size={[2.8, 1.35, 0.08]} color={WORLD_PALETTE.glass} />
      {[-13, -4, 5, 14].map((z) => (
        <group key={z}>
          <WindowPanel position={[-22.15, 1.85, z]} vertical width={2.1} />
          <WindowPanel position={[22.15, 1.85, z]} vertical width={2.1} />
        </group>
      ))}
      {[-17, -9, -1, 8, 17].map((x) => (
        <WindowPanel key={x} position={[x, 1.8, -18.16]} width={2.2} />
      ))}
      <Box position={[4, 1.55, 18.28]} size={[3.7, 2.7, 0.12]} color={WORLD_PALETTE.glass} />
      <Box position={[4, 1.55, 18.36]} size={[0.12, 2.9, 0.08]} color={WORLD_PALETTE.metal} />
      <Box position={[2.2, 1.55, 18.36]} size={[0.12, 2.9, 0.08]} color={WORLD_PALETTE.metal} />
      <Box position={[5.8, 1.55, 18.36]} size={[0.12, 2.9, 0.08]} color={WORLD_PALETTE.metal} />
      <Box position={[4, 3.35, 18.8]} size={[9.2, 0.24, 5.4]} color={WORLD_PALETTE.roof} />
      {[-0.2, 8.2].map((x) => (
        <Box key={x} position={[x, 1.55, 20.8]} size={[0.28, 3.1, 0.28]} color="#c49c62" />
      ))}
      <Box position={[0, 0.35, 18.8]} size={[44, 0.45, 1.8]} color="#c8a86e" />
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
function ClinicStreetContext() {
  const fenceZ = CLINIC_EXTERIOR.yardDepth / 2;
  return (
    <group name="clinic-street-context">
      <Box position={[0, -0.03, fenceZ + 9]} size={[120, 0.05, 18]} color="#4a4d50" />
      <Box position={[0, 0.02, fenceZ + 0.6]} size={[120, 0.06, 1.2]} color="#b9b4a8" />
      {[-40, -20, 0, 20, 40].map((x) => (
        <Box
          key={x}
          position={[x, 0.03, fenceZ + 9]}
          size={[4, 0.01, 0.25]}
          color={WORLD_PALETTE.roadMarking}
        />
      ))}
      <Box position={[50, 6, -4]} size={[14, 12, 22]} color="#d8c7a6" />
      <Box position={[50, 12.2, -4]} size={[14.6, 0.5, 22.6]} color="#9d6d4b" />
      <Box position={[-50, 5, 10]} size={[12, 10, 18]} color="#c9b08a" />
      <Box position={[-50, 10.2, 10]} size={[12.6, 0.4, 18.6]} color="#7d8988" />
      <Tree position={[-33, 0, fenceZ + 3]} scale={1.2} />
      <Tree position={[33, 0, fenceZ + 3]} scale={1.2} />
      <Tree position={[44, 0, 22]} scale={1} />
    </group>
  );
}

function ClinicGrounds() {
  const fenceZ = CLINIC_EXTERIOR.yardDepth / 2;
  const fenceX = CLINIC_EXTERIOR.yardWidth / 2;
  return (
    <group name="clinic-medical-compound">
      <Box
        position={[0, -0.55, 0]}
        size={[CLINIC_EXTERIOR.yardWidth, 0.55, CLINIC_EXTERIOR.yardDepth]}
        color={WORLD_PALETTE.cityLawn}
      />
      <Box position={[0, -0.23, 0]} size={[51, 0.16, 43]} color={WORLD_PALETTE.paving} />
      <Box position={[4, -0.12, 24]} size={[9, 0.18, 12]} color={WORLD_PALETTE.path} />
      <Box position={[-27, -0.12, -3]} size={[11, 0.18, 16]} color={WORLD_PALETTE.paving} />
      <Box position={[25, -0.12, 10]} size={[14, 0.18, 24]} color={WORLD_PALETTE.paving} />

      {CLINIC_PARKING.map((bay, index) => (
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
      <Car position={[23, 0, 13]} color="#777f84" />
      <Car position={[27, 0, 5]} color="#555f68" />
      <Ambulance position={[CLINIC_EXTERIOR.ambulance[0], 0, CLINIC_EXTERIOR.ambulance[1]]} />

      <WaterTower position={[CLINIC_EXTERIOR.waterTower[0], 0, CLINIC_EXTERIOR.waterTower[1]]} />
      <Box position={[29, 0.72, -13]} size={[2.1, 1.4, 1.7]} color="#d2cfc4" />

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
      <Gate position={[CLINIC_EXTERIOR.ambulanceGateX, 0, fenceZ]} width={8} />
      <Gate position={[CLINIC_EXTERIOR.visitorGateX, 0, fenceZ]} width={8} />

      <SecurityPost
        position={[CLINIC_EXTERIOR.securityPost[0], 0, CLINIC_EXTERIOR.securityPost[1]]}
      />
      <ClinicSign />

      <Tree position={[-29, 0, -17]} scale={1.1} />
      <Tree position={[30, 0, 17]} scale={1.05} />
      <Tree position={[-29, 0, 15]} scale={0.9} />
      <Tree position={[17, 0, -25]} scale={0.8} />
      {Array.from({ length: 8 }, (_, index) => (
        <Shrub key={index} position={[-31 + index * 8.5, 0.55, 27.8]} scale={0.8} />
      ))}
      {Array.from({ length: 7 }, (_, index) => (
        <Shrub key={index} position={[31.8, 0.55, -22 + index * 7]} scale={0.75} />
      ))}
    </group>
  );
}

function InteriorRoomFloor({
  room,
  selected,
  onSelect,
  onWalkTo,
}: {
  room: ClinicRoom;
  selected: boolean;
  onSelect?: ((id: string) => void) | undefined;
  onWalkTo?: ((point: readonly [number, number]) => void) | undefined;
}) {
  return (
    <mesh
      position={[room.x + room.width / 2, 0.035, room.z + room.depth / 2]}
      rotation={[-Math.PI / 2, 0, 0]}
      onClick={(event) => {
        event.stopPropagation();
        if (event.delta <= 5) {
          onSelect?.(room.id);
          onWalkTo?.(room.approach);
        }
      }}
    >
      <planeGeometry args={[room.width - 0.08, room.depth - 0.08]} />
      <meshStandardMaterial color={selected ? "#c7d8ce" : room.color} roughness={0.96} />
    </mesh>
  );
}

type ClinicWallPiece = ClinicRect & { y: number; height: number };
const CLINIC_WINDOW_LINES = [
  { axis: "horizontal" as const, coordinate: -18, centers: [-18, -10, -2, 7, 17] },
  { axis: "horizontal" as const, coordinate: 18, centers: [-17, -10, -3, 11, 18] },
  { axis: "vertical" as const, coordinate: -22, centers: [-13, -1, 13] },
  { axis: "vertical" as const, coordinate: 22, centers: [-13, -1, 13] },
] as const;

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
}: {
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
      <Box position={[0, -0.18, 0]} size={[44.4, 0.36, 36.4]} color={WORLD_PALETTE.concrete} />
      <Box position={[0, -0.015, 0]} size={[44, 0.06, 36]} color={WORLD_PALETTE.tileLight} />

      {CLINIC_CORRIDORS.map((corridor, index) => (
        <group key={index} name={`clinic-corridor-${index}`}>
          <Box
            position={[corridor.x + corridor.width / 2, 0.025, corridor.z + corridor.depth / 2]}
            size={[corridor.width, 0.045, corridor.depth]}
            color="#d0cec4"
          />
          {Array.from(
            { length: Math.max(0, Math.floor(corridor.width / 2) - 1) },
            (_, tile) => corridor.x + 2 * (tile + 1),
          ).map((x) => (
            <Box
              key={`x-${x}`}
              position={[x, 0.052, corridor.z + corridor.depth / 2]}
              size={[0.025, 0.008, corridor.depth - 0.08]}
              color="#b8b6ad"
            />
          ))}
          {Array.from(
            { length: Math.max(0, Math.floor(corridor.depth / 2) - 1) },
            (_, tile) => corridor.z + 2 * (tile + 1),
          ).map((z) => (
            <Box
              key={`z-${z}`}
              position={[corridor.x + corridor.width / 2, 0.052, z]}
              size={[corridor.width - 0.08, 0.008, 0.025]}
              color="#b8b6ad"
            />
          ))}
        </group>
      ))}

      {CLINIC_ROOMS.map((room) => (
        <InteriorRoomFloor
          key={room.id}
          room={room}
          selected={selectedRoom === room.id}
          onSelect={onRoomSelect}
          onWalkTo={onWalkTo}
        />
      ))}

      {CLINIC_WALLS.map((wall, index) => (
        <ClinicWall key={index} wall={wall} />
      ))}

      {CLINIC_ROOMS.map((room) => (
        <DoorFrame key={room.id} room={room} height={wallHeight} />
      ))}
      {CLINIC_ROOMS.map((room) => (
        <ClinicRoomSign key={`sign-${room.id}`} room={room} />
      ))}

      {(
        [
          [-18, -18.12],
          [-10, -18.12],
          [-2, -18.12],
          [7, -18.12],
          [17, -18.12],
        ] as const
      ).map(([x, z]) => (
        <WindowPanel key={x} position={[x, 1.35, z]} width={2.0} />
      ))}
      {[-13, -1, 13].map((z) => (
        <group key={z}>
          <WindowPanel position={[-22.12, 1.35, z]} vertical width={2.0} />
          <WindowPanel position={[22.12, 1.35, z]} vertical width={2.0} />
        </group>
      ))}
      {[-17, -10, -3, 11, 18].map((x) => (
        <WindowPanel key={`front-${x}`} position={[x, 1.35, 18.12]} width={1.8} />
      ))}

      <group position={[-10, 0, 13]}>
        <Box position={[0, 0.025, -2.2]} size={[5.4, 0.05, 0.045]} color="#b6a27e" />
        <Box position={[0, 0.025, 2.2]} size={[5.4, 0.05, 0.045]} color="#b6a27e" />
      </group>
      {fixtures.map((fixture) => (
        <FixtureObject
          key={fixture.id}
          fixture={fixture}
          selected={selectedFixture === fixture.id}
          onSelect={onSelectFixture}
        />
      ))}

      <Box position={[4, 0.12, 17.7]} size={[3.4, 0.18, 0.25]} color={WORLD_PALETTE.door} />
      <Box position={[4, 1.05, 17.78]} size={[0.12, 2.05, 0.1]} color={WORLD_PALETTE.metal} />
      <Box position={[2.2, 1.05, 17.78]} size={[0.12, 2.05, 0.1]} color={WORLD_PALETTE.metal} />
      <Box position={[5.8, 1.05, 17.78]} size={[0.12, 2.05, 0.1]} color={WORLD_PALETTE.metal} />
    </group>
  );
}

/**
 * The clinic and its yard render together. Outside, the player sees the exterior shell with its
 * roof. Inside, the roof and outer walls are cut away so the interior is the focus.
 */
function CommunityClinicContents({
  outside = false,
  selectedRoom = "reception",
  onRoomSelect,
  fixtures = [],
  selectedFixture = "",
  onSelectFixture,
  onWalkTo,
}: {
  outside?: boolean;
  selectedRoom?: string;
  onRoomSelect?: ((id: string) => void) | undefined;
  fixtures?: readonly VenueFixture[];
  selectedFixture?: string;
  onSelectFixture?: ((id: string) => void) | undefined;
  onWalkTo?: ((point: readonly [number, number]) => void) | undefined;
}) {
  return (
    <group name="community-clinic-blueprint" scale={CLINIC_SCALE}>
      {onWalkTo && (
        // Invisible floor over the building and the yard: taps on corridors, clear floor or the
        // grounds walk there. Room and furniture tiles sit above it and stop the event first.
        <mesh
          position={[0, 0.02, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          onClick={(event) => {
            event.stopPropagation();
            // event.point is in world metres; walking is in layout metres.
            if (event.delta <= 5)
              onWalkTo([event.point.x / CLINIC_SCALE, event.point.z / CLINIC_SCALE]);
          }}
        >
          <planeGeometry args={[CLINIC_EXTERIOR.yardWidth, CLINIC_EXTERIOR.yardDepth]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
      <ClinicGrounds />
      <ClinicStreetContext />
      {outside ? (
        <ClinicExteriorBuilding />
      ) : (
        <InteriorCutaway
          selectedRoom={selectedRoom}
          onRoomSelect={onRoomSelect}
          fixtures={fixtures}
          selectedFixture={selectedFixture}
          onSelectFixture={onSelectFixture}
          onWalkTo={onWalkTo}
        />
      )}
    </group>
  );
}

export function CommunityClinicScene(props: Parameters<typeof CommunityClinicContents>[0]) {
  return (
    <SceneBoxGeometryProvider>
      <CommunityClinicContents {...props} />
    </SceneBoxGeometryProvider>
  );
}
