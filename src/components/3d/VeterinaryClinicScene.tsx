import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { memo, useRef } from "react";
import { DoubleSide, MathUtils, Vector3, type Group } from "three";
import { CanvasLabel } from "./CanvasLabel";
import { WorldVehicles, WorldInstances, WorldTrees, type WorldInstance } from "./WorldScene";
import {
  VET_LOT,
  clinicRoomDoors,
  clinicOuterWalls,
  clinicPartitions,
  petRunFence,
  clinicPlanters,
  clinicCourtyardBenches,
  clinicParking,
  clinicFixtures,
  clinicStops,
  type ClinicDoor,
  type ClinicObstacle,
  type ClinicStop,
} from "@/game/veterinary-clinic-lot";
import type { WalkPoint } from "@/game/grid-walk-path";

type Point = [number, number, number];
const sage = "#728c75";
const forest = "#3f6354";
const wood = "#a27852";
const clay = "#ac7058";
const white = "#e5ddd0";
const steel = "#879a9a";
const glass = "#9fc4c6";
const ink = "#384f45";

function Box({
  at,
  size,
  color,
  alpha = 1,
}: {
  at: Point;
  size: Point;
  color: string;
  alpha?: number;
}) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        roughness={0.84}
        transparent={alpha < 1}
        opacity={alpha}
        depthWrite={alpha === 1}
      />
    </mesh>
  );
}

function click(event: ThreeEvent<MouseEvent>, action: () => void) {
  event.stopPropagation();
  if (event.delta < 6) action();
}

const woodSlats: WorldInstance[] = Array.from({ length: 77 }, (_, i) => ({
  position: [(i - 38) * 0.28, 3.21, 7.123],
  scale: [0.033, 0.57, 0.041],
}));
const paving: WorldInstance[] = Array.from({ length: 16 }, (_, row) =>
  Array.from({ length: 24 }, (_, column): WorldInstance => ({
    position: [(column - 11.5 + (row % 2) * 0.28) * 1.18, 0.015, 7.37 + row * 0.51],
    scale: [1.156, 0.024, 0.486],
  })),
).flat();
const landscaping = clinicPlanters.flatMap(({ x, z, width, depth }) =>
  Array.from({ length: 8 }, (_, i): WorldInstance => ({
    position: [x + ((i % 4) - 1.5) * width * 0.214, 0.51, z + (i < 4 ? -1 : 1) * depth * 0.25],
    scale: [0.72, 0.64 + (i % 3) * 0.15, 0.69],
  })),
);
const trees = clinicPlanters.slice(0, 3).map(({ x, z }) => ({
  position: [x, z] as [number, number],
  height: 1.76,
  canopyScale: 1.13,
}));
const outsideCars = clinicParking.map(({ x, z }): [number, number, number] => [x, z, 0]);
const fencePosts: WorldInstance[] = petRunFence.flatMap(({ x, z, width, depth }) => {
  const count = Math.ceil(Math.max(width, depth) / 0.94);
  return Array.from({ length: count + 1 }, (_, i): WorldInstance => ({
    position: [
      x + (width > depth ? (i / count - 0.5) * width : 0),
      0.69,
      z + (depth > width ? (i / count - 0.5) * depth : 0),
    ],
    scale: [0.063, 1.38, 0.063],
  }));
});

function Grounds({ onVisit }: { onVisit: (id: ClinicStop) => void }) {
  const { west, east, rear, front, gateX } = VET_LOT.petRun;
  const ramp = clinicFixtures.ramp;
  const tunnel = clinicFixtures.tunnel;
  return (
    <>
      <WorldInstances items={paving} tone="clay" color="#bd8a6c" castShadow={false} />
      <Box at={[-9.5, 0.009, -9.3]} size={[12.3, 0.018, 3.3]} color="#6e706a" />
      <WorldVehicles positions={outsideCars} size={3.55} colorOffset={2} />
      {clinicPlanters.map(({ x, z, width, depth }) => (
        <Box key={x} at={[x, 0.13, z]} size={[width, 0.26, depth]} color="#746b52" />
      ))}
      <WorldTrees positions={trees} />
      <WorldInstances
        items={landscaping}
        tone="foliage"
        color="#5b7450"
        shape="sphere"
        castShadow={false}
      />
      {clinicCourtyardBenches.map(({ x, z, width, depth }) => (
        <group key={x}>
          <Box at={[x, 0.43, z]} size={[width, 0.12, depth]} color={wood} />
          <Box at={[x, 0.7, z - 0.33]} size={[width, 0.45, 0.1]} color={wood} />
          {[-1, 1].map((side) => (
            <Box key={side} at={[x + side * 1.2, 0.22, z]} size={[0.1, 0.44, 0.61]} color={ink} />
          ))}
        </group>
      ))}
      <Box
        at={[(west + east) / 2, 0.024, (rear + front) / 2]}
        size={[east - west, 0.035, front - rear]}
        color="#809b63"
      />
      <WorldInstances items={fencePosts} tone="wall" color={forest} castShadow={false} />
      {petRunFence.map(({ x, z, width, depth }) => (
        <group key={x + "," + z}>
          <Box at={[x, 0.23, z]} size={[width, 0.055, depth]} color={forest} />
          <Box at={[x, 1.32, z]} size={[width, 0.065, depth]} color={forest} />
        </group>
      ))}
      <group position={[ramp.x, 0, ramp.z]}>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[(side * ramp.width) / 4, 0.57, 0]} rotation-z={side * -0.48}>
            <boxGeometry args={[2.26, 0.16, ramp.depth]} />
            <meshStandardMaterial color="#bc9668" roughness={0.93} />
          </mesh>
        ))}
      </group>
      <mesh position={[tunnel.x, 0.66, tunnel.z]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.61, 0.61, tunnel.width, 20, 1, true]} />
        <meshStandardMaterial color={sage} side={DoubleSide} roughness={0.85} />
      </mesh>
      {[15.2, 19.6].map((x) => (
        <mesh key={x} position={[x, 0.08, 0.8]}>
          <cylinderGeometry args={[0.29, 0.22, 0.16, 16]} />
          <meshStandardMaterial color="#4d7c8b" />
        </mesh>
      ))}
      <Box at={[gateX, 1.88, front]} size={[2.97, 0.34, 0.18]} color={forest} />
      <CanvasLabel text="PET RUN" position={[gateX, 1.87, front + 0.095]} fontSize={0.58} />
      <mesh position={[gateX, 1, front]} onClick={(event) => click(event, () => onVisit("run"))}>
        <boxGeometry args={[2.75, 2, 0.14]} />
        <meshBasicMaterial visible={false} />
      </mesh>
    </>
  );
}

function Door({
  door,
  player,
  onDoor,
}: {
  door: ClinicDoor;
  player: Point;
  onDoor: (door: ClinicDoor) => void;
}) {
  const leaf = useRef<Group>(null);
  useFrame(({ invalidate }, delta) => {
    if (!leaf.current) return;
    const near = Math.hypot(player[0] - door.x, player[2] - door.z) < 1.9;
    const target = near ? Math.PI / 2 : 0;
    leaf.current.rotation.y = MathUtils.damp(leaf.current.rotation.y, target, 12, delta);
    if (Math.abs(leaf.current.rotation.y - target) > 0.006) invalidate();
  });
  const { x, z, width, id } = door;
  return (
    <group position={[x, 0, z]} onClick={(event) => click(event, () => onDoor(door))}>
      <Box at={[0, 2.7, 0]} size={[width + 0.24, 0.19, 0.2]} color={forest} />
      {[-1, 1].map((side) => (
        <Box
          key={side}
          at={[(side * width) / 2, 1.35, 0]}
          size={[0.095, 2.7, 0.14]}
          color={forest}
        />
      ))}
      <group position={[-width / 2 + 0.056, 0, 0]} ref={leaf}>
        <Box
          at={[width / 2 - 0.055, 1.32, 0]}
          size={[width - 0.15, 2.62, 0.08]}
          color={id === "entry" ? glass : sage}
          alpha={id === "entry" ? 0.62 : 0.9}
        />
        <Box at={[width - 0.29, 1.26, 0.084]} size={[0.06, 0.29, 0.06]} color={ink} />
      </group>
      <mesh position-y={1.28}>
        <boxGeometry args={[width, 2.56, 0.16]} />
        <meshBasicMaterial visible={false} />
      </mesh>
    </group>
  );
}

function Wall({
  obstacle,
  height,
  color,
}: {
  obstacle: ClinicObstacle;
  height: number;
  color: string;
}) {
  return (
    <Box
      at={[obstacle.x, height / 2, obstacle.z]}
      size={[obstacle.width, height, obstacle.depth]}
      color={color}
    />
  );
}

function Exterior() {
  return (
    <>
      {clinicOuterWalls.slice(0, 3).map((obstacle) => (
        <Wall key={obstacle.x + "," + obstacle.z} obstacle={obstacle} height={3.65} color={clay} />
      ))}
      <Box at={[0, 2.94, 7]} size={[22, 1.29, 0.24]} color={wood} />
      <WorldInstances items={woodSlats} tone="timber" color="#866247" castShadow={false} />
      <Box at={[0, 2.67, 7.45]} size={[22.2, 0.16, 1.11]} color={sage} />
      <Box at={[0, 3.62, 0]} size={[22.22, 0.28, 14.18]} color="#b6b3a1" />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box at={[side * 6.16, 1.38, 7.03]} size={[9.6, 2.65, 0.22]} color={glass} alpha={0.8} />
          <Box at={[side * 6.16, 0.25, 7.13]} size={[9.6, 0.5, 0.28]} color={wood} />
          {[-4.5, -2.3, 0, 2.3, 4.55].map((offset) => (
            <Box
              key={offset}
              at={[side * 6.16 + offset, 1.53, 7.14]}
              size={[0.085, 2.36, 0.14]}
              color={forest}
            />
          ))}
          <Box at={[0, 3.86, side * 7.015]} size={[22.35, 0.22, 0.22]} color={sage} />
          <Box at={[side * 11.08, 3.86, 0]} size={[0.22, 0.22, 14.1]} color={sage} />
          <Box at={[side * 4.6, 3.86, -1.6]} size={[2.28, 0.17, 1.48]} color={glass} />
          <Box at={[side * 3.6, 3.96, 3.2]} size={[1.43, 0.42, 1.21]} color="#8f9891" />
        </group>
      ))}
      <Box at={[0, 3.27, 7.166]} size={[11.9, 0.68, 0.14]} color={wood} />
      <CanvasLabel text="OSUN VETERINARY CLINIC" position={[0, 3.27, 7.249]} fontSize={1.72} />
      <Box at={[11.12, 1.92, 1.8]} size={[0.13, 1.12, 2.2]} color={glass} />
      <Box at={[11.28, 2.54, 1.8]} size={[0.47, 0.12, 2.29]} color={sage} />
    </>
  );
}

const floorJoints: WorldInstance[] = [
  ...Array.from({ length: 18 }, (_, i): WorldInstance => ({
    position: [(i - 8.5) * 1.2, 0.024, 0],
    scale: [0.013, 0.01, 13.9],
  })),
  ...Array.from({ length: 11 }, (_, i): WorldInstance => ({
    position: [0, 0.024, (i - 5) * 1.2],
    scale: [21.9, 0.01, 0.013],
  })),
];
const packageColors = ["#c8a26a", "#658571", "#864f54", "#567a8d", "#d8cbab"];
const packs = packageColors.map((color, index) => ({
  color,
  items: clinicFixtures.shelves.flatMap(({ x, z, depth }) =>
    Array.from({ length: 12 }, (_, i): WorldInstance => {
      const height = 0.24 + (index % 3) * 0.052;
      return {
        position: [
          x + 0.29,
          0.41 + Math.floor(i / 3) * 0.446 + height / 2,
          z + (((i % 3) * 5 + index - 7) * depth) / 16,
        ],
        scale: [0.27 + (i % 2) * 0.07, height, depth / 19],
      };
    }),
  ),
}));

function FurnitureBlock({
  fixture,
  height,
  color,
}: {
  fixture: ClinicObstacle;
  height: number;
  color: string;
}) {
  return (
    <Box
      at={[fixture.x, height / 2, fixture.z]}
      size={[fixture.width, height, fixture.depth]}
      color={color}
    />
  );
}

function Interior({ onVisit }: { onVisit: (id: ClinicStop) => void }) {
  const { reception, waiting, shelves, examCabinets, examTables, groomingBath, groomingTable } =
    clinicFixtures;
  return (
    <>
      {clinicOuterWalls.map((obstacle, i) => (
        <Wall
          key={obstacle.x + "," + obstacle.z}
          obstacle={obstacle}
          height={i === 0 ? 2.65 : i === 1 ? 1.75 : 0.76}
          color={i < 3 ? white : sage}
        />
      ))}
      {clinicPartitions.map((obstacle) => (
        <group key={obstacle.x + "," + obstacle.z}>
          <Wall obstacle={obstacle} height={0.93} color={sage} />
          <Box
            at={[obstacle.x, 1.13, obstacle.z]}
            size={[obstacle.width, 0.38, obstacle.depth * 0.7]}
            color={glass}
            alpha={0.56}
          />
          <Box
            at={[obstacle.x, 1.37, obstacle.z]}
            size={[obstacle.width, 0.09, obstacle.depth]}
            color={forest}
          />
        </group>
      ))}
      <WorldInstances items={floorJoints} tone="wall" color="#b8b5a6" castShadow={false} />
      <FurnitureBlock fixture={reception} height={0.96} color={wood} />
      <Box
        at={[reception.x, 1.01, reception.z]}
        size={[reception.width + 0.075, 0.12, reception.depth + 0.072]}
        color={white}
      />
      {[1.75, 4.02].map((x) => (
        <Box key={x} at={[x, 1.33, 2.31]} size={[0.49, 0.35, 0.07]} color={ink} />
      ))}
      <FurnitureBlock fixture={waiting} height={0.46} color={sage} />
      <Box
        at={[waiting.x, 0.71, waiting.z + 0.34]}
        size={[waiting.width, 0.58, 0.17]}
        color={forest}
      />
      {shelves.map(({ x, z, width, depth }) => (
        <group key={x}>
          <Box at={[x, 0.88, z]} size={[0.15, 1.76, depth]} color={wood} />
          {[0.37, 0.81, 1.25, 1.71].map((y) => (
            <Box key={y} at={[x, y, z]} size={[width, 0.073, depth]} color={wood} />
          ))}
        </group>
      ))}
      {packs.map(({ color, items }) => (
        <WorldInstances key={color} items={items} tone="wall" color={color} castShadow={false} />
      ))}
      {examCabinets.map((cabinet) => (
        <FurnitureBlock key={cabinet.x} fixture={cabinet} height={0.9} color={sage} />
      ))}
      {[...examTables, groomingTable].map((table) => (
        <group key={table.x}>
          <Box at={[table.x, 0.39, table.z]} size={[0.48, 0.77, 0.48]} color={steel} />
          <Box
            at={[table.x, 0.85, table.z]}
            size={[table.width, 0.18, table.depth]}
            color="#b7c5c2"
          />
        </group>
      ))}
      <FurnitureBlock fixture={groomingBath} height={0.78} color={steel} />
      <Box at={[groomingBath.x, 0.79, groomingBath.z]} size={[2.98, 0.06, 1.25]} color="#5f8085" />
      <Box
        at={[groomingBath.x - 1.32, 1.07, groomingBath.z - 0.6]}
        size={[0.08, 0.51, 0.08]}
        color={steel}
      />
      <CanvasLabel text="PET SUPPLIES" position={[-7.9, 2.12, 2.1]} fontSize={0.79} color={ink} />
      <CanvasLabel
        text="RECEPTION"
        position={[reception.x, 0.59, reception.z + 0.595]}
        fontSize={0.66}
        color="#fff5df"
      />
      {clinicStops.slice(3, 6).map(({ id, label, point: [x] }) => (
        <group key={id}>
          <Box at={[x, 2.93, -1.368]} size={[2.55, 0.31, 0.15]} color={forest} />
          <CanvasLabel text={label.toUpperCase()} position={[x, 2.93, -1.287]} fontSize={0.6} />
        </group>
      ))}
      {[
        { id: "reception", ...reception },
        { id: "waiting", ...waiting },
        ...shelves.map((shelf) => ({ id: "supplies" as const, ...shelf })),
      ].map(({ id, x, z, width, depth }) => (
        <mesh
          key={x + "," + z}
          position={[x, 0.89, z]}
          onClick={(event) => click(event, () => onVisit(id as ClinicStop))}
        >
          <boxGeometry args={[width, 1.78, depth]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      ))}
    </>
  );
}

const ClinicArchitecture = memo(function ClinicArchitecture({
  inside,
  onVisit,
}: {
  inside: boolean;
  onVisit: (id: ClinicStop) => void;
}) {
  return (
    <>
      <Grounds onVisit={onVisit} />
      {inside ? <Interior onVisit={onVisit} /> : <Exterior />}
    </>
  );
});

export function VeterinaryClinicScene({
  inside,
  player,
  onWalk,
  onDoor,
  onVisit,
}: {
  inside: boolean;
  player: Point;
  onWalk: (point: WalkPoint) => void;
  onDoor: (door: ClinicDoor) => void;
  onVisit: (id: ClinicStop) => void;
}) {
  return (
    <>
      <color attach="background" args={[inside ? "#ded4bf" : "#c9d9d0"]} />
      <hemisphereLight args={["#fff1d8", "#92795e", 2.04]} />
      <directionalLight color="#fff1de" intensity={1.62} position={[-12, 22, 14]} />
      <mesh
        position={[3, -0.14, 2.5]}
        onClick={(event) => click(event, () => onWalk([event.point.x, event.point.z]))}
      >
        <boxGeometry args={[40, 0.28, 27]} />
        <meshStandardMaterial color="#b7a18b" roughness={0.98} />
      </mesh>
      <Box at={[0, 0.007, 0]} size={[22, 0.018, 14]} color="#dad0bd" />
      <ClinicArchitecture inside={inside} onVisit={onVisit} />
      {clinicRoomDoors.map(
        (door) =>
          (inside || door.id === "entry") && (
            <Door key={door.id} door={door} player={player} onDoor={onDoor} />
          ),
      )}
    </>
  );
}

export function VeterinaryClinicCamera({
  player,
  inside,
  inRun,
}: {
  player: Point;
  inside: boolean;
  inRun: boolean;
}) {
  const focus = useRef(new Vector3());
  const target = useRef(new Vector3());
  const eye = useRef(new Vector3());
  const first = useRef(true);
  useFrame(({ camera, size, invalidate }, delta) => {
    const aspect = Math.max(0.35, size.width / size.height);
    const portrait = Math.max(1, (inside || inRun ? 0.72 : 0.93) / aspect);
    const zoom = (inRun ? 0.84 : inside ? 1.05 : 1.68) * portrait;
    target.current.set(
      inRun ? player[0] * 0.81 + 3 : player[0] * (inside ? 0.48 : 0.43) + (inside ? 0 : 2),
      inside ? 0.63 : 1.13,
      inside || inRun ? player[2] * 0.49 : 2.8 + (player[2] - 11) * 0.25,
    );
    const blend =
      first.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : 1 - Math.exp(-7 * Math.min(delta, 0.1));
    focus.current.lerp(target.current, blend);
    eye.current.set(10.6 * zoom, 18 * zoom, 19.6 * zoom).add(focus.current);
    camera.position.lerp(eye.current, blend);
    camera.lookAt(focus.current);
    first.current = false;
    if (
      camera.position.distanceToSquared(eye.current) +
        focus.current.distanceToSquared(target.current) >
      0.0003
    )
      invalidate();
  });
  return null;
}
