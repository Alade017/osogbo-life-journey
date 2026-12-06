import type { ThreeEvent } from "@react-three/fiber";
import { useMemo } from "react";
import { BufferGeometry, DoubleSide, Float32BufferAttribute } from "three";
import type { CentrePoint } from "@/game/community-event-centre";
import { centre, centreBanquetTables } from "@/game/community-event-centre";
import type { WalkPoint } from "@/game/grid-walk-path";
import { WorldInstances, type WorldInstance } from "./WorldScene";

function cylinderMaterial(color: string) {
  return <meshStandardMaterial color={color} roughness={0.78} />;
}

export function ChampagneSwag({
  at,
  width,
  drop = 1.15,
  rotation = 0,
}: {
  at: CentrePoint;
  width: number;
  drop?: number;
  rotation?: number;
}) {
  const { vertices, normals, bulbs } = useMemo(() => {
    const segments = 26;
    const folds = 9;
    const coords: number[] = [];
    const point = (i: number, f: number): CentrePoint => {
      const u = i / segments;
      const v = f / folds;
      const sag = Math.pow(Math.sin(Math.PI * u), 0.83);
      return [
        (u - 0.5) * width,
        -drop * sag - v * (0.12 + sag * 0.55),
        0.061 * Math.sin(f * 2.17) * (0.2 + sag),
      ];
    };
    for (let i = 0; i < segments; i++) {
      for (let f = 0; f < folds; f++) {
        const a = point(i, f),
          b = point(i + 1, f),
          c = point(i + 1, f + 1),
          d = point(i, f + 1);
        coords.push(...a, ...c, ...b, ...a, ...d, ...c);
      }
    }
    const geometry = new BufferGeometry();
    const positions = new Float32BufferAttribute(coords, 3);
    geometry.setAttribute("position", positions);
    geometry.computeVertexNormals();
    const normals = geometry.getAttribute("normal").array as Float32Array;
    geometry.dispose();
    return {
      vertices: positions.array,
      normals,
      bulbs: Array.from({ length: 14 }, (_, i): WorldInstance => {
        const [x, y] = point((i * segments) / 13, folds);
        return { position: [x, y - 0.023, 0.09], scale: [0.062, 0.062, 0.062] };
      }),
    };
  }, [width, drop]);
  return (
    <group position={at} rotation-y={rotation}>
      <mesh>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[vertices, 3]} />
          <bufferAttribute attach="attributes-normal" args={[normals, 3]} />
        </bufferGeometry>
        <meshStandardMaterial color="#dfbd96" side={DoubleSide} roughness={0.58} />
      </mesh>
      <WorldInstances
        items={bulbs}
        color="#fff3bf"
        tone="linen"
        shape="sphere"
        castShadow={false}
      />
    </group>
  );
}

// One set of furniture transforms is reused by every table.
const tableSettings: WorldInstance[] = [];
const chairFrames: WorldInstance[] = [];
const chairCushions: WorldInstance[] = [];
for (let index = 0; index < 6; index++) {
  const angle = (index * Math.PI) / 3;
  const ring = (r: number, y: number): CentrePoint => [Math.sin(angle) * r, y, Math.cos(angle) * r];
  tableSettings.push({ position: ring(0.67, 0.813), scale: [0.27, 0.032, 0.27] });
  chairCushions.push({ position: ring(1.13, 0.47), scale: [0.39, 0.08, 0.4], rotation: angle });
  chairFrames.push(
    { position: ring(1.13, 0.245), scale: [0.32, 0.49, 0.32], rotation: angle },
    { position: ring(1.299, 0.735), scale: [0.36, 0.53, 0.055], rotation: angle },
  );
}

function TableSetting() {
  return (
    <>
      <mesh position-y={0.42}>
        <cylinderGeometry args={[0.88, 0.92, 0.74, 22]} />
        {cylinderMaterial("#b69477")}
      </mesh>
      <mesh position-y={0.785}>
        <cylinderGeometry args={[0.91, 0.91, 0.043, 28]} />
        {cylinderMaterial("#f3dbc0")}
      </mesh>
      <mesh position-y={0.94}>
        <cylinderGeometry args={[0.075, 0.065, 0.24, 10]} />
        {cylinderMaterial("#c4a36f")}
      </mesh>
      <mesh position-y={1.08}>
        <sphereGeometry args={[0.125, 9, 7]} />
        {cylinderMaterial("#ece0cc")}
      </mesh>
      <WorldInstances
        items={tableSettings}
        shape="sphere"
        color="#fff2d8"
        tone="linen"
        castShadow={false}
      />
      <WorldInstances items={chairCushions} color="#bcaa99" tone="linen" castShadow={false} />
      <WorldInstances items={chairFrames} color="#987b63" tone="timber" castShadow={false} />
    </>
  );
}

export function BanquetFurniture({
  onVisit,
}: {
  onVisit?: ((id: string, point?: WalkPoint) => void) | undefined;
}) {
  const { x, z, width, depth } = centre.danceFloor;
  return (
    <group name="banquet-furniture">
      {centreBanquetTables.map(({ x, z }) => (
        <group key={`${x}:${z}`} position={[x, 0, z]}>
          <TableSetting />
        </group>
      ))}
      <mesh
        position={[x, 0.013, z]}
        {...(onVisit && {
          onClick: (event: ThreeEvent<MouseEvent>) => {
            event.stopPropagation();
            if (event.delta <= 5) onVisit("dance-floor", [event.point.x, event.point.z]);
          },
        })}
      >
        <boxGeometry args={[width, 0.026, depth]} />
        <meshStandardMaterial color="#302732" roughness={0.34} metalness={0.16} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[x + (side * width) / 2, 0.027, z]}>
            <boxGeometry args={[0.048, 0.013, depth]} />
            <meshStandardMaterial color="#ead6ac" emissive="#835f3a" emissiveIntensity={0.35} />
          </mesh>
          <mesh position={[x, 0.027, z + (side * depth) / 2]}>
            <boxGeometry args={[width, 0.013, 0.048]} />
            <meshStandardMaterial color="#ead6ac" emissive="#835f3a" emissiveIntensity={0.35} />
          </mesh>
        </group>
      ))}
      {[1, 2, 3, 4, 5].flatMap((index) => [
        <mesh key={`row-${index}`} position={[x, 0.029, z + (index / 6 - 0.5) * depth]}>
          <boxGeometry args={[width - 0.1, 0.006, 0.012]} />
          <meshStandardMaterial color="#534653" />
        </mesh>,
        <mesh key={`col-${index}`} position={[x + (index / 6 - 0.5) * width, 0.029, z]}>
          <boxGeometry args={[0.012, 0.006, depth - 0.1]} />
          <meshStandardMaterial color="#534653" />
        </mesh>,
      ])}
    </group>
  );
}
