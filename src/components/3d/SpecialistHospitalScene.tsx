import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { memo, useRef } from "react";
import { Path, Shape, Vector3, type Group } from "three";
import { CanvasLabel } from "./CanvasLabel";
import { ProceduralProp } from "./props/ProceduralProp";
import { palmTreeParts } from "./props/procedural-props";
import { WorldInstances, WorldTrees } from "./WorldScene";
import {
  hospital,
  hospitalAmbulance,
  hospitalBeds,
  hospitalDoorZ,
  hospitalFurnishings,
  hospitalLiftBounds,
  hospitalRooms,
  hospitalStairSteps,
  hospitalUpperStairSteps,
  hospitalStairVoid,
  hospitalWalls,
  type HospitalArea,
  type HospitalRoom,
} from "@/game/specialist-hospital";
import type { WalkPoint } from "@/game/grid-walk-path";
import type { RoomPoint } from "@/game/house-navigation";

type Point = [number, number, number];
const limestone = "#ddc9a9";
const white = "#f4e9d5";
const bronze = "#585047";
const glazing = "#b2b4a4";
const ink = "#20383d";
const teal = "#76a5aa";
const wood = "#a77e5c";
const roomFloor = {
  reception: "#d4b78c",
  waiting: "#d7c7ad",
  beds: "#c3d4d3",
  theatre: "#93bcc6",
  consultation: "#dbc6a6",
  diagnostics: "#d2d5d6",
};

function Box({
  at,
  size,
  color,
  glass = false,
}: {
  at: Point;
  size: Point;
  color: string;
  glass?: boolean;
}) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        roughness={glass ? 0.34 : 0.79}
        transparent={glass}
        opacity={glass ? 0.31 : 1}
        depthWrite={!glass}
      />
    </mesh>
  );
}

function pick(event: ThreeEvent<MouseEvent>, action: () => void) {
  if (event.delta > 5) return;
  event.stopPropagation();
  action();
}

function Sign({
  text,
  at,
  height,
  color = ink,
}: {
  text: string;
  at: Point;
  height: number;
  color?: string;
}) {
  return <CanvasLabel text={text} position={at} fontSize={height} color={color} />;
}

function Glazing({
  at,
  width,
  height,
  panes,
}: {
  at: Point;
  width: number;
  height: number;
  panes: number;
}) {
  return (
    <group position={at}>
      <Box at={[0, 0, 0]} size={[width, height, 0.09]} color={glazing} glass />
      <WorldInstances
        tone="wall"
        color={bronze}
        castShadow={false}
        items={Array.from({ length: panes + 1 }, (_, i) => ({
          position: [(i / panes - 0.5) * width, 0, 0.061],
          scale: [0.075, height, 0.12],
        }))}
      />
      {[-0.5, 0, 0.5].map((level) => (
        <Box
          key={level}
          at={[0, level * height, 0.062]}
          size={[width, 0.07, 0.12]}
          color={bronze}
        />
      ))}
    </group>
  );
}

function Entrance({ open, action }: { open: boolean; action?: () => void }) {
  const leaves = useRef<(Group | null)[]>([]);
  const { invalidate } = useThree();
  useFrame((_, delta) => {
    const target = open ? 2.05 : 0.82;
    for (const [index, leaf] of leaves.current.entries()) {
      if (!leaf) continue;
      const side = index === 0 ? -1 : 1;
      leaf.position.x += (side * target - leaf.position.x) * (1 - Math.exp(-delta * 11));
      if (Math.abs(side * target - leaf.position.x) > 0.002) invalidate();
    }
  });
  return (
    <group position={[0, 0, 10.99]}
      {...(action && { onClick: (event: ThreeEvent<MouseEvent>) => pick(event, action) })}>
      <Box at={[-1.72, 1.49, 0.12]} size={[0.12, 3.02, 0.22]} color={bronze} />
      <Box at={[1.72, 1.49, 0.12]} size={[0.12, 3.02, 0.22]} color={bronze} />
      {[-1, 1].map((side, index) => (
        <group key={side} ref={(node) => { leaves.current[index] = node; }}
          position={[side * 0.82, 0, 0.15]}>
          <Box at={[0, 1.49, 0]} size={[1.58, 2.95, 0.085]} color="#6f999c" glass />
          <Box at={[0, 1.49, 0.055]} size={[0.055, 2.95, 0.07]} color={bronze} />
          <Box at={[side * 0.59, 1.47, 0.11]} size={[0.045, 0.38, 0.08]} color="#d9c8a7" />
          <Box at={[0, 0.17, 0.07]} size={[1.52, 0.09, 0.11]} color={bronze} />
        </group>
      ))}
      <Box at={[0, 3.02, 0]} size={[5.68, 0.19, 0.21]} color={bronze} />
      <Box at={[0, 0.045, 0.48]} size={[4.2, 0.09, 0.92]} color="#a99d8a" />
    </group>
  );
}

const exteriorTrees = [
  [-20, -8],
  [-20, 0],
  [-20, 18.3],
  [-9, -13],
  [0, -13],
  [12, -13],
  [20, -11],
  [20, 0],
  [20, 9],
  [-7.4, 12],
  [9.5, 11.8],
  [-20, 23],
  [20, 24],
].map(([x, z], i) => ({
  position: [x!, z!] as [number, number],
  height: i % 3 === 0 ? 4.6 : 3.3,
  canopyScale: 1.05,
}));

const palms = palmTreeParts({ height: 4.8, frondLength: 2.15 });

function Ambulance() {
  const { x, z } = hospitalAmbulance;
  return (
    <group position={[x, 0, z]}>
      <Box at={[0, 0.47, 0]} size={[2.17, 0.44, 4.88]} color={ink} />
      <Box at={[0, 1.4, -0.54]} size={[2.2, 1.78, 3.36]} color="#f5f2e6" />
      <Box at={[0, 1.12, 1.69]} size={[2.09, 1.22, 1.55]} color="#f5f2e6" />
      <Box at={[0, 1.45, 2.475]} size={[1.82, 0.51, 0.04]} color="#53737e" />
      <Box at={[0, 0.86, 2.485]} size={[1.94, 0.19, 0.04]} color="#ce4947" />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box at={[1.112 * side, 1.12, -0.54]} size={[0.025, 0.25, 3.36]} color="#ce4947" />
          <Box
            at={[side * 0.46, 2.34, 0.55]}
            size={[0.8, 0.12, 0.27]}
            color={side < 0 ? "#bd3738" : "#2f67aa"}
          />
        </group>
      ))}
      {[-1, 1].flatMap((x) =>
        [-1.43, 1.48].map((z) => (
          <mesh key={x + ":" + z} position={[x, 0.41, z]} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.39, 0.39, 0.24, 12]} />
            <meshStandardMaterial color="#242828" />
          </mesh>
        )),
      )}
    </group>
  );
}

function Grounds({ walk, exterior }: { walk: (point: WalkPoint) => void; exterior: boolean }) {
  return (
    <>
      <mesh
        position={[0, -0.27, 5.4]}
        onClick={(event) => pick(event, () => walk([event.point.x, event.point.z]))}
      >
        <boxGeometry args={[45, 0.5, 41.8]} />
        <meshStandardMaterial color="#484e53" />
      </mesh>
      <Box at={[0, 0.017, 13.1]} size={[5.9, 0.035, 4.9]} color="#d7c6ab" />
      <Box at={[0, 0.028, 9.95]} size={[8.8, 0.045, 1.05]} color="#b8aa94" />
      {[-18.5, -13.2, 13.2, 18.5].map((x) => (
        <group key={x}>
          <Box at={[x, 0.34, 8.8]} size={[0.24, 0.68, 0.24]} color="#d7c6ab" />
          <Box at={[x, 0.72, 8.8]} size={[0.42, 0.12, 0.42]} color="#777e75" />
        </group>
      ))}
      {[-15, -10, 10, 15].map((x) => (
        <group key={x}>
          <Box at={[x, 0.18, 19.2]} size={[3.5, 0.36, 1.35]} color="#d4c3a8" />
          <Box at={[x, 0.4, 19.2]} size={[3.18, 0.12, 1.08]} color="#758b72" />
        </group>
      ))}
      <Box at={[0, 0.012, 11.15]} size={[33.8, 0.02, 2.2]} color="#d7c6ab" />
      <WorldInstances
        tone="wall"
        color="#eee8da"
        castShadow={false}
        items={[6.1, 10.5, 14.9, 19.3].flatMap((x) =>
          [14.7, 22.35].map((z) => ({ position: [x, 0.022, z], scale: [0.075, 0.017, 4.1] })),
        )}
      />
      {hospitalBeds.map(({ x, z, w, d }) => (
        <group key={x}>
          <Box at={[x, 0.14, z]} size={[w, 0.29, d]} color={limestone} />
          <Box at={[x, 0.29, z]} size={[w - 0.17, 0.06, d - 0.17]} color="#607d4e" />
          <WorldInstances
            tone="wall"
            color="#718c51"
            shape="sphere"
            castShadow={false}
            items={Array.from({ length: 7 }, (_, i) => ({
              position: [
                x + (w > d ? ((i - 3) * w) / 7.5 : 0),
                0.49,
                z + (d > w ? ((i - 3) * d) / 7.5 : 0),
              ],
              scale: [0.53, 0.41, 0.54],
            }))}
          />
        </group>
      ))}
      {exterior && (
        <>
          <WorldTrees positions={exteriorTrees} />
          {[-7.4, 9.5].map((x) => (
            <ProceduralProp key={x} position={[x, 0, 11.95]} parts={palms} />
          ))}
        </>
      )}
      <Ambulance />
      <Box at={[-15.9, 3.75, 12.43]} size={[9.85, 0.55, 5.95]} color={limestone} />
      <Box at={[-15.9, 3.79, 15.43]} size={[9.91, 0.45, 0.12]} color={white} />
      <Sign text="AMBULANCE" at={[-15.9, 3.8, 15.51]} height={1.13} color="#b43136" />
      {[-20.25, -11.65].map((x) => (
        <Box key={x} at={[x, 1.75, 14.75]} size={[0.51, 3.5, 0.55]} color={limestone} />
      ))}
    </>
  );
}

function Exterior() {
  const floorHeight = hospital.rise;
  const floors = [0, 1, 2] as const;
  return (
    <group name="osun-specialist-hospital-three-storey-campus">
      {/* Three-storey reinforced-concrete frame and warm brick curtain-wall bands. */}
      {floors.map((floor) => {
        const y = floor * floorHeight;
        return (
          <group key={floor} position={[0, y, 0]}>
            <Box at={[0, 2.04, -11]} size={[34, 4.12, 0.34]} color={limestone} />
            <Box at={[0, 2.04, 11]} size={[34, 4.12, 0.34]} color={limestone} />
            {[-1, 1].map((side) => (
              <group key={side}>
                <Box at={[side * 17, 2.04, 0]} size={[0.42, 4.12, 22]} color={limestone} />
                <Box at={[side * 11.1, 3.93, 11.2]} size={[11.55, 0.18, 0.56]} color={bronze} />
                <Glazing at={[side * 11.05, 2.18, 11.2]} width={11.05} height={3.25} panes={8} />
                <Box at={[side * 5.4, 2.06, 11.25]} size={[0.66, 4.1, 0.72]} color={limestone} />
                {[-7.2, -2.9, 1.4, 5.7].map((z) => (
                  <group key={z} position={[side * 17.24, 2.15, z]} rotation-y={(side * Math.PI) / 2}>
                    <Glazing at={[0, 0, 0]} width={2.2} height={2.25} panes={3} />
                    <Box at={[0, -1.2, 0]} size={[2.28, 0.16, 0.18]} color={wood} />
                  </group>
                ))}
              </group>
            ))}
            <Box at={[0, 3.98, 0]} size={[34.25, 0.24, 22.28]} color={bronze} />
            <Box at={[0, 0.14, 0]} size={[34.05, 0.28, 22.12]} color={limestone} />
            {floor === 0 && (
              <>
                <Glazing at={[0, 2.08, 11.29]} width={10.5} height={3.22} panes={8} />
                <Box at={[0, 3.95, 11.65]} size={[11.4, 0.72, 0.72]} color={limestone} />
                <Sign text="OSUN SPECIALIST HOSPITAL" at={[0, 3.96, 12.04]} height={1.22} />
                <Box at={[0, 3.8, 13.12]} size={[12.2, 0.22, 4.3]} color={limestone} />
                {[-5.4, 5.4].map((x) => (
                  <Box key={x} at={[x, 1.88, 14.15]} size={[0.38, 3.76, 0.42]} color={limestone} />
                ))}
                <Box at={[0, 3.8, 14.15]} size={[11.2, 0.22, 0.42]} color={limestone} />
              </>
            )}
            {floor > 0 && (
              <>
                {/* Upper-floor glazed clinical atrium breaks up the otherwise blank front facade. */}
                <Glazing at={[0, 2.12, 11.25]} width={8.8} height={3.08} panes={7} />
                {[-5.15, 5.15].map((x) => (
                  <Box key={x} at={[x, 2.05, 11.32]} size={[0.34, 4.08, 0.48]} color="#bd835f" />
                ))}
                <Box at={[0, 3.96, 11.43]} size={[10.9, 0.2, 0.54]} color={bronze} />
              </>
            )}
            {floor === 1 && (
              <>
                <Box at={[0, 2.0, -11.25]} size={[11.5, 3.95, 0.16]} color="#bd835f" />
                <Glazing at={[0, 2.08, -11.16]} width={9.2} height={3.12} panes={7} />
              </>
            )}
            {floor === 2 && (
              <>
                {/* Recessed upper ward level visible in the compound cutaway. */}
                <Box at={[0, 2.02, -11.25]} size={[11.5, 4.0, 0.18]} color="#bd835f" />
                <Glazing at={[0, 2.1, -11.14]} width={9.2} height={3.15} panes={7} />
                <Box at={[0, 4.18, 0]} size={[34.6, 0.42, 22.6]} color={limestone} />
                <Box at={[0, 4.42, 0]} size={[34.8, 0.12, 22.8]} color="#aaa9a2" />
                <Box at={[0, 4.25, 0]} size={[10.5, 0.16, 8.8]} color="#777d7e" />
                <Box at={[0, 4.29, 0]} size={[8.7, 0.08, 7.0]} color="#d8d2c5" />
                <Box at={[-7.6, 2.1, -2.4]} size={[5.8, 4.0, 5.2]} color={limestone} />
                <Box at={[-7.6, 4.16, -2.4]} size={[6.0, 0.16, 5.4]} color="#aaa9a2" />
                <Box at={[7.6, 2.1, -5.0]} size={[11.8, 4.0, 9.0]} color={limestone} />
                <Box at={[7.6, 4.16, -5.0]} size={[12.0, 0.16, 9.2]} color="#aaa9a2" />
              </>
            )}
          </group>
        );
      })}
      {/* Service and plant zone behind the clinical block. */}
      <Box at={[-11.2, 0.75, -15.0]} size={[3.2, 1.5, 2.4]} color="#c9c2b2" />
      <Box at={[11.1, 0.75, -15.0]} size={[3.2, 1.5, 2.4]} color="#c9c2b2" />
      {[-8.8, 8.8].map((x) => (
        <group key={x} position={[x, 0, -17.2]}>
          <Box at={[0, 0.3, 0]} size={[0.22, 0.6, 0.22]} color={bronze} />
          <mesh position={[0, 2.1, 0]}>
            <cylinderGeometry args={[0.82, 0.82, 2.8, 24]} />
            <meshStandardMaterial color="#aeb7b8" metalness={0.45} roughness={0.36} />
          </mesh>
          <mesh position={[0, 3.55, 0]}>
            <cylinderGeometry args={[0.86, 0.86, 0.14, 24]} />
            <meshStandardMaterial color="#7e8e91" metalness={0.45} roughness={0.35} />
          </mesh>
          {[-1, 1].map((side) => (
            <Box key={side} at={[side * 0.62, 0.55, 0]} size={[0.12, 0.9, 0.12]} color={bronze} />
          ))}
        </group>
      ))}
    </group>
  );
}

const topSlab = new Shape();
topSlab.moveTo(-17, -11);
topSlab.lineTo(17, -11);
topSlab.lineTo(17, 11);
topSlab.lineTo(-17, 11);
topSlab.closePath();
const { x, z, w, d } = hospitalStairVoid;
const opening = new Path();
opening.moveTo(x - w / 2, -z - d / 2);
opening.lineTo(x - w / 2, -z + d / 2);
opening.lineTo(x + w / 2, -z + d / 2);
opening.lineTo(x + w / 2, -z - d / 2);
opening.closePath();
topSlab.holes.push(opening);

function Bed({ x, y, z, theatre = false }: { x: number; y: number; z: number; theatre?: boolean }) {
  return (
    <group position={[x, y, z]}>
      <Box at={[0, 0.29, 0]} size={[0.66, 0.55, 1.85]} color="#688083" />
      <Box at={[0, 0.62, 0]} size={[1.29, 0.19, 2.57]} color="#e1eee9" />
      <Box
        at={[0, 0.757, -0.27]}
        size={[1.17, 0.13, 1.58]}
        color={theatre ? "#3c6d74" : "#9fc4c7"}
      />
      <Box at={[0, 0.755, 0.77]} size={[0.88, 0.15, 0.5]} color={white} />
      {[-0.61, 0.61].map((side) => (
        <Box key={side} at={[side, 0.85, -0.2]} size={[0.07, 0.13, 1.42]} color="#e6eee8" />
      ))}
      <Box at={[0, 1.12, -1.22]} size={[1.19, 0.58, 0.096]} color="#dce7e3" />
      {!theatre && (
        <>
          <Box at={[-0.26, 1.26, -1.14]} size={[0.46, 0.27, 0.045]} color="#335453" />
          <Box at={[0.78, 0.73, -0.68]} size={[0.46, 0.08, 0.46]} color="#d9e1dc" />
          <Box at={[0.78, 1.08, -0.68]} size={[0.07, 0.66, 0.07]} color="#71878a" />
          <Box at={[0.78, 1.42, -0.68]} size={[0.4, 0.06, 0.3]} color="#8ab1b5" />
          <Box at={[-0.88, 1.08, 0.36]} size={[0.34, 0.58, 0.34]} color="#e6e8df" />
          <Box at={[-0.88, 1.4, 0.36]} size={[0.38, 0.08, 0.38]} color="#8ca5a2" />
        </>
      )}
    </group>
  );
}

type MachineKind = "xray" | "ultrasound" | "ct" | "incubator" | "ventilator" | "anesthesia" | "monitor" | "sterilizer" | "operating-light";

function MedicalMachine({ kind, at }: { kind: MachineKind; at: Point }) {
  return (
    <group position={at}>
      {kind === "ct" ? (
        <>
          <Box at={[0, 0.45, 0]} size={[2.55, 0.82, 2.15]} color="#d8dfd9" />
          <mesh position={[0, 1.58, -0.12]} rotation-x={Math.PI / 2}><torusGeometry args={[0.78, 0.22, 12, 28]} /><meshStandardMaterial color="#e9eee8" roughness={0.38} /></mesh>
          <Box at={[0, 0.96, 0.86]} size={[0.72, 0.12, 2.7]} color="#8daeb0" />
          <Box at={[0, 1.03, 1.28]} size={[0.82, 0.16, 0.58]} color="#e8eee8" />
        </>
      ) : kind === "xray" ? (
        <>
          <Box at={[0, 0.55, 0]} size={[1.25, 1.05, 0.78]} color="#d7dfda" />
          <Box at={[0, 1.55, -0.28]} size={[0.16, 1.0, 0.16]} color="#8b9c9b" />
          <Box at={[0, 2.08, -0.28]} size={[1.28, 0.16, 0.18]} color="#aab7b4" />
          <Box at={[0, 1.78, 0.04]} size={[0.62, 0.58, 0.12]} color="#53777b" />
          <Box at={[0, 0.18, 0.75]} size={[0.72, 0.18, 1.65]} color="#e8eee8" />
        </>
      ) : kind === "ultrasound" ? (
        <>
          <Box at={[0, 0.52, 0]} size={[0.88, 0.95, 0.62]} color="#e4e9e2" />
          <Box at={[0, 1.36, -0.14]} size={[0.72, 0.62, 0.12]} color="#263e48" />
          <Box at={[0, 1.36, -0.06]} size={[0.58, 0.45, 0.025]} color="#79aeb2" />
          <Box at={[0, 0.1, 0]} size={[0.76, 0.16, 0.58]} color="#758b89" />
          {[-0.3, 0.3].map((x) => <mesh key={x} position={[x, 0.08, 0.2]}><cylinderGeometry args={[0.09, 0.09, 0.12, 12]} /><meshStandardMaterial color={bronze} /></mesh>)}
          <Box at={[0.48, 0.92, 0.26]} size={[0.08, 0.34, 0.08]} color="#aeb9b5" />
        </>
      ) : kind === "incubator" ? (
        <>
          <Box at={[0, 0.55, 0]} size={[1.42, 0.22, 1.95]} color="#dfe9e5" />
          <Box at={[0, 1.12, -0.12]} size={[1.35, 0.92, 1.68]} color="#9ec4c5" glass />
          <Box at={[0, 1.6, -0.12]} size={[1.42, 0.09, 1.78]} color="#e8eee8" />
          <Box at={[0, 0.18, 0]} size={[0.18, 0.62, 0.18]} color="#899b98" />
          <Box at={[0, 0.1, 0]} size={[1.08, 0.12, 1.3]} color="#899b98" />
          <Box at={[0.82, 1.42, -0.45]} size={[0.42, 0.48, 0.16]} color="#263e48" />
        </>
      ) : kind === "operating-light" ? (
        <>
          <Box at={[0, 2.55, 0]} size={[0.12, 0.18, 0.12]} color={bronze} />
          <Box at={[0, 2.42, 0]} size={[0.12, 0.12, 1.25]} color="#aeb9b5" />
          <mesh position={[0, 2.18, 0.72]}><cylinderGeometry args={[0.58, 0.5, 0.18, 20]} /><meshStandardMaterial color="#e9eee8" emissive="#d8e8df" emissiveIntensity={0.18} /></mesh>
          {Array.from({ length: 8 }, (_, i) => <mesh key={i} position={[Math.cos(i * Math.PI / 4) * 0.32, 2.08, 0.72 + Math.sin(i * Math.PI / 4) * 0.32]}><sphereGeometry args={[0.055, 8, 6]} /><meshStandardMaterial color="#d5e8e2" emissive="#b5d6d0" emissiveIntensity={0.4} /></mesh>)}
        </>
      ) : (
        <>
          <Box at={[0, 0.62, 0]} size={[0.82, 1.12, 0.72]} color={kind === "sterilizer" ? "#c6d0cb" : "#dfe7e2"} />
          <Box at={[0, 1.38, -0.37]} size={[0.74, 0.56, 0.12]} color="#263e48" />
          <Box at={[0, 1.38, -0.29]} size={[0.57, 0.36, 0.025]} color="#79aeb2" />
          <Box at={[0, 0.14, 0]} size={[0.94, 0.16, 0.84]} color="#778c8a" />
          {[-0.29, 0.29].map((x) => <mesh key={x} position={[x, 0.08, 0.27]}><cylinderGeometry args={[0.09, 0.09, 0.12, 12]} /><meshStandardMaterial color={bronze} /></mesh>)}
          <Box at={[0.48, 0.92, 0.14]} size={[0.12, 0.32, 0.12]} color="#aeb9b5" />
          {kind === "ventilator" && (
            <>
              <Box at={[-0.52, 1.1, 0.12]} size={[0.16, 0.42, 0.16]} color="#8ca6a4" />
              <mesh position={[-0.52, 1.62, 0.12]}><cylinderGeometry args={[0.11, 0.11, 0.48, 12]} /><meshStandardMaterial color="#d7e3dc" /></mesh>
              <mesh position={[0.42, 1.04, 0.34]} rotation-x={Math.PI / 2}><torusGeometry args={[0.22, 0.035, 8, 18]} /><meshStandardMaterial color="#6e999b" /></mesh>
            </>
          )}
          {kind === "anesthesia" && (
            <>
              {[-0.35, 0.35].map((x, i) => (
                <group key={x}>
                  <mesh position={[x, 0.52, 0.5]}><cylinderGeometry args={[0.11, 0.11, 0.64, 12]} /><meshStandardMaterial color={i === 0 ? "#8cae9b" : "#9babb6"} /></mesh>
                  <mesh position={[x, 0.88, 0.5]}><cylinderGeometry args={[0.13, 0.13, 0.08, 12]} /><meshStandardMaterial color={bronze} /></mesh>
                </group>
              ))}
              <mesh position={[0.38, 1.58, 0.22]} rotation-z={Math.PI / 2}><torusGeometry args={[0.22, 0.035, 8, 18]} /><meshStandardMaterial color="#6e999b" /></mesh>
            </>
          )}
          {kind === "monitor" && (
            <>
              <Box at={[0, 1.68, -0.33]} size={[0.62, 0.055, 0.08]} color="#d9e4df" />
              <Box at={[0, 0.9, 0.42]} size={[0.09, 0.62, 0.09]} color="#8a9c98" />
              <Box at={[0, 0.58, 0.42]} size={[0.72, 0.08, 0.5]} color="#dfe7e2" />
            </>
          )}
          {kind === "sterilizer" && (
            <>
              <mesh position={[0, 0.72, 0.43]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.24, 0.24, 0.09, 20]} /><meshStandardMaterial color="#879b97" /></mesh>
              <Box at={[0.38, 1.05, 0.43]} size={[0.08, 0.2, 0.08]} color="#6f999c" />
            </>
          )}
        </>
      )}
      <Box at={[0, 0.035, 0]} size={[1.55, 0.07, 1.85]} color="#c5c9c1" />
    </group>
  );
}

function FurnishRoom({ room, y }: { room: HospitalRoom; y: number }) {
  return (
    <>
      {hospitalFurnishings(room).map(({ x, z, w, d }, i) => {
        const key = x + ":" + z;
        if (
          room.use === "beds" ||
          (room.use === "theatre" && i === 0) ||
          (room.use === "consultation" && i === 1)
        ) {
          return (
            <group key={key} position={[x, y, z]} rotation-y={room.rect.z > 0 ? Math.PI : 0}>
              <Bed x={0} y={0} z={0} theatre={room.use === "theatre"} />
              {room.use === "beds" && (
                <>
                  <Box at={[-0.77, 1.53, -0.38]} size={[0.056, 2.02, 1.65]} color="#afc6c8" />
                  <Box at={[-0.77, 2.58, -0.39]} size={[0.079, 0.065, 1.83]} color="#768b8a" />
                </>
              )}
              {room.use === "theatre" &&
                [-0.6, 0.73].map((offset) => (
                  <group key={offset}>
                    <Box at={[offset, 2.75, -0.6]} size={[0.08, 0.82, 0.08]} color={white} />
                    <mesh position={[offset, 2.28, -0.6]}>
                      <cylinderGeometry args={[0.36, 0.41, 0.13, 16]} />
                      <meshStandardMaterial color="#eff1e5" />
                    </mesh>
                  </group>
                ))}
            </group>
          );
        }
        if (room.use === "waiting")
          return (
            <group key={key}>
              <Box at={[x, y + 0.39, z]} size={[w, 0.13, d]} color={wood} />
              <Box at={[x, y + 0.67, z - d / 2 + 0.055]} size={[w, 0.43, 0.11]} color="#987557" />
              {[-0.38, 0, 0.38].map((part) => (
                <Box
                  key={part}
                  at={[x + part * w, y + 0.19, z]}
                  size={[0.11, 0.35, 0.61]}
                  color={bronze}
                />
              ))}
            </group>
          );
        return (
          <group key={key}>
            <Box
              at={[x, y + 0.465, z]}
              size={[w, 0.93, d * 0.84]}
              color={room.use === "theatre" || room.use === "diagnostics" ? teal : wood}
            />
            <Box at={[x, y + 0.97, z]} size={[w + 0.08, 0.105, d]} color={white} />
            <Box at={[x - w * 0.22, y + 1.25, z]} size={[0.54, 0.38, 0.11]} color="#476369" />
            {room.use === "reception" && (
              <>
                <WorldInstances
                  tone="wall"
                  color="#bf9870"
                  castShadow={false}
                  items={Array.from({ length: 19 }, (_, i) => ({
                    position: [x + (i - 9) * 0.24, y + 0.485, z + d * 0.426],
                    scale: [0.057, 0.83, 0.075],
                  }))}
                />
                <Sign text="RECEPTION" at={[x, y + 1.62, z + d / 2]} height={0.89} />
              </>
            )}
          </group>
        );
      })}
      {room.id === "diagnostics" && (
        <>
          <MedicalMachine kind="xray" at={[-14.7, y, -5.6]} />
          <MedicalMachine kind="ultrasound" at={[-8.1, y, -5.5]} />
          <MedicalMachine kind="ct" at={[-14.4, y, -9.2]} />
        </>
      )}
      {room.id === "emergency" && (
        <>
          <MedicalMachine kind="ventilator" at={[14.1, y, 8.3]} />
          <MedicalMachine kind="monitor" at={[7.7, y, 8.3]} />
        </>
      )}
      {room.id === "theatre" && (
        <>
          <MedicalMachine kind="anesthesia" at={[10.1, y, -9.2]} />
          <MedicalMachine kind="operating-light" at={[7.9, y, -5.5]} />
          <MedicalMachine kind="monitor" at={[5.9, y, -9.3]} />
        </>
      )}
      {room.id === "neonatal" && (
        <>
          <MedicalMachine kind="incubator" at={[-14.4, y, -8.5]} />
          <MedicalMachine kind="monitor" at={[-8.1, y, -8.5]} />
        </>
      )}
      {room.id === "maternity" && (
        <>
          <MedicalMachine kind="ultrasound" at={[-14.4, y, 8.6]} />
          <MedicalMachine kind="monitor" at={[-8.1, y, 8.6]} />
        </>
      )}
      {room.id === "staff" && <MedicalMachine kind="sterilizer" at={[16.1, y, 8.7]} />}
    </>
  );
}

function RoomDoor({
  room,
  y,
  open,
  action,
}: {
  room: HospitalRoom;
  y: number;
  open: boolean;
  action?: () => void;
}) {
  const width = room.id === "reception" ? 2.95 : 1.7;
  const z = hospitalDoorZ(room);
  const hinge = useRef<Group>(null);
  const { invalidate } = useThree();
  useFrame((_, delta) => {
    if (!hinge.current) return;
    const target = open ? (-Math.sign(z) * Math.PI) / 2 : 0;
    hinge.current.rotation.y += (target - hinge.current.rotation.y) * (1 - Math.exp(-delta * 10));
    if (Math.abs(target - hinge.current.rotation.y) > 0.002) invalidate();
  });
  return (
    <group position={[room.doorX, y, z]}
      {...(action && { onClick: (event: ThreeEvent<MouseEvent>) => pick(event, action) })}>
      <Box at={[-width / 2, 1.35, 0]} size={[0.12, 2.7, 0.24]} color={bronze} />
      <Box at={[width / 2, 1.35, 0]} size={[0.12, 2.7, 0.24]} color={bronze} />
      <Box at={[0, 2.7, 0]} size={[width + 0.12, 0.12, 0.24]} color={bronze} />
      <Box at={[0, 2.48, 0.09]} size={[width - 0.16, 0.055, 0.07]} color="#d4c5a8" />
      <Box at={[0, 2.92, 0.1]} size={[width + 0.38, 0.2, 0.08]} color={white} />
      <Sign text={room.label.toUpperCase()} at={[0, 2.93, 0.16]} height={0.48} />
      <group ref={hinge} position={[-width / 2 + 0.06, 0, 0]}>
        <Box at={[width / 2, 1.31, 0]} size={[width - 0.12, 2.55, 0.11]} color={wood} />
        <Box at={[width / 2, 1.72, 0.064]} size={[width - 0.3, 1.12, 0.035]} color="#a9c4c2" glass />
        <Box at={[width - 0.28, 1.3, 0.13]} size={[0.055, 0.34, 0.08]} color="#d8c69f" />
        <Box at={[width / 2, 0.14, 0.03]} size={[width - 0.12, 0.1, 0.18]} color={bronze} />
      </group>
    </group>
  );
}

function VerticalCore({
  floor,
  liftOpen,
  liftY,
  stairs,
  lift,
}: {
  floor: 0 | 1 | 2;
  liftOpen: boolean;
  liftY: number;
  stairs: (direction: "up" | "down") => void;
  lift: () => void;
}) {
  const cabin = useRef<Group>(null);
  const doors = useRef<(Group | null)[]>([]);
  const landingDoors = useRef<(Group | null)[]>([]);
  const { invalidate } = useThree();
  useFrame((_, delta) => {
    if (cabin.current) {
      const next = cabin.current.position.y + (liftY - cabin.current.position.y) * (1 - Math.exp(-delta * 7));
      cabin.current.position.y = next;
      if (Math.abs(liftY - next) > 0.002) invalidate();
    }
    const target = liftOpen ? 1.15 : 0.56;
    for (const group of [doors.current, landingDoors.current]) {
      for (const [index, door] of group.entries()) {
        if (!door) continue;
        const doorTarget = index === 0 ? -target : target;
        door.position.x += (doorTarget - door.position.x) * (1 - Math.exp(-delta * 12));
        if (Math.abs(doorTarget - door.position.x) > 0.002) invalidate();
      }
    }
  });
  const stairFlights = floor === 1
    ? [{ base: 0, steps: hospitalStairSteps }, { base: hospital.rise, steps: hospitalUpperStairSteps }]
    : floor === 0
      ? [{ base: 0, steps: hospitalStairSteps }]
      : [{ base: hospital.rise, steps: hospitalUpperStairSteps }];
  return (
    <>
      <group onClick={(event) => pick(event, () => stairs(
        floor === 0 ? "up" : floor === 2 ? "down" : event.point.y < hospital.rise - 0.12 ? "down" : "up",
      ))}>
        {stairFlights.map(({ base, steps }, flightIndex) => {
          const flightX = steps[0]![0];
          const railRotation = Math.atan2(hospital.rise, hospital.stairBottom - hospital.stairTop);
          return (
            <group key={flightIndex}>
              <WorldInstances tone="wall" color="#aaa095" castShadow={false}
                items={steps.map(([x, stepY, z]) => ({
                  position: [x, stepY - 0.11, z],
                  scale: [2.06, 0.22, 0.4],
                }))} />
              {[-1, 1].map((side) => (
                <group key={side}
                  position={[flightX + side * 1.045, base + hospital.rise / 2, (hospital.stairBottom + hospital.stairTop) / 2]}
                  rotation-x={railRotation}>
                  <Box at={[0, 0.73, 0]} size={[0.1, 0.095, 7.9]} color={bronze} />
                  {Array.from({ length: 7 }, (_, i) => (
                    <Box key={i} at={[0, 0.16 + i * 0.19, -3.35 + i * 1.02]}
                      size={[0.09, 0.72, 0.09]} color="#8f887c" />
                  ))}
                </group>
              ))}
            </group>
          );
        })}
        <Box at={[hospital.stairX, 0.12, -1.86]} size={[2.21, 0.18, 0.64]} color={teal} />
        <Box at={[hospital.upperStairX, hospital.rise + 0.12, -9.54]} size={[2.21, 0.18, 0.64]} color={teal} />
        {floor === 1 && <Box at={[-2.2, hospital.rise + 0.06, -9.54]} size={[5.15, 0.16, 1.28]} color="#b8aa94" />}
        <Box at={[hospital.upperStairX, hospital.rise * 2 + 0.12, -1.86]} size={[2.21, 0.18, 0.64]} color={teal} />
      </group>
      
      <group position={[hospitalLiftBounds.x, 0, hospitalLiftBounds.z]}>
        {[-1, 1].map((side) => (
          <group key={side}>
            <Box at={[side * 1.34, hospital.rise, -1.62]} size={[0.14, hospital.rise * 2.1, 0.16]} color={bronze} />
            <Box at={[side * 1.34, hospital.rise, 1.62]} size={[0.14, hospital.rise * 2.1, 0.16]} color={bronze} />
            <Box at={[side * 1.39, hospital.rise, 0]} size={[0.055, hospital.rise * 2.02, 3.12]} color="#9ab7b7" glass />
          </group>
        ))}
        {[0, 1, 2].map((level) => (
          <group key={level} position={[0, level * hospital.rise, 0]}>
            <Box at={[0, 1.35, -1.62]} size={[2.72, 2.7, 0.13]} color="#aaa397" />
            <Box at={[0, 2.77, -1.62]} size={[2.84, 0.12, 0.18]} color={bronze} />
            <Box at={[-1.37, 1.35, 1.67]} size={[0.12, 2.7, 0.14]} color={bronze} />
            <Box at={[1.37, 1.35, 1.67]} size={[0.12, 2.7, 0.14]} color={bronze} />
            <Box at={[0, 2.72, 1.67]} size={[2.82, 0.12, 0.14]} color={bronze} />
            <Sign text={level === 0 ? "G" : String(level)} at={[1.04, 2.43, 1.75]} height={0.36} />
          </group>
        ))}
        <group ref={cabin} position={[0, liftY, 0]}>
          <Box at={[0, 0.09, 0]} size={[2.48, 0.18, 2.78]} color="#858d8b" />
          <Box at={[0, 2.55, 0]} size={[2.48, 0.12, 2.78]} color="#aaa397" />
          <Box at={[-1.18, 1.31, 0]} size={[0.12, 2.5, 2.65]} color="#a9c4c2" glass />
          <Box at={[1.18, 1.31, 0]} size={[0.12, 2.5, 2.65]} color="#a9c4c2" glass />
          <Box at={[0, 1.31, -1.31]} size={[2.3, 2.5, 0.1]} color="#d5d0c4" />
          <Box at={[0, 2.36, -1.24]} size={[1.45, 0.16, 0.035]} color="#536c70" />
          <Sign text="OSUN LIFT" at={[0, 2.4, -1.17]} height={0.38} />
          {[-1, 1].map((side, index) => (
            <group key={side} ref={(node) => { doors.current[index] = node; }}
              position={[side * 0.56, 0, 1.37]}>
              <Box at={[0, 1.27, 0]} size={[1.1, 2.48, 0.095]} color="#72999c" glass />
              <Box at={[0, 1.27, 0.055]} size={[0.045, 2.48, 0.055]} color={bronze} />
            </group>
          ))}
        </group>
        <group position={[0, floor * hospital.rise, 1.67]}>
          {[-1, 1].map((side, index) => (
            <group key={side} ref={(node) => { landingDoors.current[index] = node; }}
              position={[side * 0.56, 0, 0]}>
              <Box at={[0, 1.27, 0]} size={[1.1, 2.48, 0.095]} color="#72999c" glass />
              <Box at={[0, 1.27, 0.055]} size={[0.045, 2.48, 0.055]} color={bronze} />
            </group>
          ))}
        </group>
        <Box at={[0, 0.04, 1.95]} size={[3.25, 0.08, 0.62]} color="#a9a092" />
        <Box at={[0, hospital.rise * 2 + 2.91, 1.95]} size={[3.25, 0.16, 0.28]} color={bronze} />
      </group>
      <group onClick={(event) => pick(event, lift)}>
        {[-1, 1].map((side) => (
          <Box key={side}
            at={[hospitalLiftBounds.x + side * 1.42, floor * hospital.rise + 1.35, hospitalLiftBounds.z + 1.72]}
            size={[0.16, 2.7, 0.2]} color={bronze} />
        ))}
        <Box at={[hospitalLiftBounds.x, floor * hospital.rise + 2.78, hospitalLiftBounds.z + 1.72]}
          size={[3.0, 0.16, 0.2]} color={bronze} />
        <Box at={[hospitalLiftBounds.x, floor * hospital.rise + 0.08, hospitalLiftBounds.z + 1.72]}
          size={[2.8, 0.12, 0.24]} color="#b9ad99" />
        <Sign text="LIFT" at={[hospitalLiftBounds.x, floor * hospital.rise + 2.95, hospitalLiftBounds.z + 1.84]} height={0.48} />
      </group>
    </>
  );
}

export const SpecialistHospitalScene = memo(function SpecialistHospitalScene({
  area,
  entranceOpen,
  liftOpen,
  doors,
  onWalk,
  onEntry,
  onRoom,
  onStairs,
  onLift,
  liftY,
}: {
  area: HospitalArea;
  entranceOpen: boolean;
  liftOpen: boolean;
  doors: string[];
  onWalk: (point: WalkPoint) => void;
  onEntry: () => void;
  onRoom: (room: HospitalRoom) => void;
  onStairs: (direction: "up" | "down") => void;
  onLift: () => void;
  liftY: number;
}) {
  const outside = area === "grounds";
  const top = area === 1 || area === 2;
  return (
    <>
      <color attach="background" args={[outside ? "#bcccbf" : "#e2dacf"]} />
      <hemisphereLight args={["#fff1d9", "#7a7167", 2.04]} />
      <directionalLight position={[-11, 21, 17]} color="#ffedd1" intensity={1.7} />
      <Grounds exterior={outside} walk={onWalk} />
      {([0, 1, 2] as const)
        .filter((floor) => floor === 0 || floor === area || (area === 2 && floor === 1) || outside)
        .map((floor) => {
          const y = floor * hospital.rise;
          const action =
            area === floor
              ? {
                  onClick: (event: ThreeEvent<MouseEvent>) =>
                    pick(event, () => onWalk([event.point.x, event.point.z])),
                }
              : {};
          return (
            <group key={floor}>
              {floor === 0 ? (
                <mesh position={[0, -0.14, 0]} {...action}>
                  <boxGeometry args={[34, 0.28, 22]} />
                  <meshStandardMaterial color="#d3c4ac" />
                </mesh>
              ) : (
                <mesh position={[0, y - 0.26, 0]} rotation-x={-Math.PI / 2} {...action}>
                  <extrudeGeometry args={[topSlab, { depth: 0.26, bevelEnabled: false }]} />
                  <meshStandardMaterial color="#d6cbb6" />
                </mesh>
              )}
              <Box at={[0, y + 1.58, -10.95]} size={[34, 3.17, 0.18]} color={limestone} />
              {hospitalWalls(floor).map(({ x, z, w, d }, i) => (
                <Box
                  key={i}
                  at={[x, y + (outside ? 1.35 : 1.42), z]}
                  size={[w, outside ? 2.7 : 2.84, d]}
                  color={white}
                />
              ))}
              {hospitalRooms[floor].map((room) => (
                <group key={room.id}>
                  <Box
                    at={[room.rect.x, y + 0.011, room.rect.z]}
                    size={[room.rect.w - 0.17, 0.02, room.rect.d]}
                    color={roomFloor[room.use]}
                  />
                  <FurnishRoom room={room} y={y} />
                  <RoomDoor
                    room={room}
                    y={y}
                    open={doors.includes(room.id)}
                    {...(area === floor && { action: () => onRoom(room) })}
                  />
                </group>
              ))}
            </group>
          );
        })}
      {outside && <Exterior />}
      <Entrance open={entranceOpen} {...(!top && { action: onEntry })} />
      {!outside && (
        <VerticalCore floor={area} liftOpen={liftOpen} liftY={liftY} stairs={onStairs} lift={onLift} />
      )}
    </>
  );
});

export function SpecialistHospitalCamera({
  area,
  player,
}: {
  area: HospitalArea;
  player: RoomPoint;
}) {
  const focus = useRef(new Vector3()),
    target = useRef(new Vector3()),
    goal = useRef(new Vector3());
  const initialized = useRef(false);
  useFrame(({ camera, size, invalidate }, delta) => {
    const outside = area === "grounds";
    const zoom = Math.max(1, (outside ? 1.03 : 0.76) / (size.width / size.height));
    target.current.set(
      player[0] * (outside ? 0.16 : 0.67),
      outside ? 3.2 : player[1] + 0.42,
      outside ? 4 : player[2] * 0.62,
    );
    const t =
      !initialized.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : 1 - Math.exp(-Math.min(delta, 0.08) * 7);
    focus.current.lerp(target.current, t);
    goal.current
      .set((outside ? -25 : 13) * zoom, (outside ? 26 : 21) * zoom, (outside ? 47 : 26) * zoom)
      .add(focus.current);
    camera.position.lerp(goal.current, t);
    camera.lookAt(focus.current);
    initialized.current = true;
    if (
      focus.current.distanceToSquared(target.current) +
        camera.position.distanceToSquared(goal.current) >
      0.0003
    )
      invalidate();
  });
  return null;
}
