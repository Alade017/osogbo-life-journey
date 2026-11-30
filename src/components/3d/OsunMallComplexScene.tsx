import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { memo, useRef } from "react";
import { Path, Shape, Vector3 } from "three";
import { CanvasLabel } from "./CanvasLabel";
import { MallGroceryShelves } from "./MallGroceryShelves";
import { WorldCars, WorldInstances, WorldTrees, type WorldInstance } from "./WorldScene";
import {
  MALL_COMPLEX,
  MALL_ESCALATOR_WIDTH,
  MALL_LEVELS,
  MALL_PARKED_CARS,
  mallDeckFront,
  mallEntryPanels,
  mallEscalators,
  mallLoadingBay,
  mallParkingColumns,
  mallPlanters,
  mallShopFixtures,
  mallStops,
  mallUnderCoverCars,
  type MallEscalator,
  type MallFootprint,
  type MallLevel,
  type MallStop,
} from "@/game/osun-mall-complex";
import type { WalkPoint } from "@/game/grid-walk-path";
import type { RoomPoint } from "@/game/house-navigation";

type Point = [number, number, number];
const cream = "#d9c8ad";
const travertine = "#c0a483";
const bronze = "#79614b";
const stone = "#8e9189";
const glass = "#93bac5";
const rail = "#4b5759";
const dark = "#342c43";
const levels = [0, 1, 2, 3] as const;

function Box({
  at,
  size,
  color,
  opacity = 1,
}: {
  at: Point;
  size: Point;
  color: string;
  opacity?: number;
}) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        roughness={0.76}
        transparent={opacity < 1}
        opacity={opacity}
        depthWrite={opacity === 1}
      />
    </mesh>
  );
}

function pick(event: ThreeEvent<MouseEvent>, action: () => void) {
  event.stopPropagation();
  if (event.delta < 6) action();
}

function outline(path: Path, x: number, z: number, width: number, depth: number, hole = false) {
  const left = x - width / 2,
    right = x + width / 2;
  const low = -z - depth / 2,
    high = -z + depth / 2;
  path.moveTo(left, low);
  path.lineTo(hole ? left : right, hole ? high : low);
  path.lineTo(right, high);
  path.lineTo(hole ? right : left, hole ? low : high);
  path.closePath();
}

const floorShapes = levels.map((level) => {
  const shape = new Shape();
  const { width, depth, wingInnerEdge, wingFront } = MALL_COMPLEX;
  const edge = width / 2;
  const front = mallDeckFront(level);
  if (level === 0) {
    outline(shape, 0, 0, width, depth);
  } else {
    shape.moveTo(-edge, depth / 2);
    for (const [x, z] of [
      [edge, -depth / 2],
      [edge, wingFront],
      [wingInnerEdge, wingFront],
      [wingInnerEdge, front],
      [-wingInnerEdge, front],
      [-wingInnerEdge, wingFront],
      [-edge, wingFront],
    ] as const) {
      shape.lineTo(x, -z);
    }
    shape.closePath();
  }
  const holes: MallFootprint[] = mallEscalators
    .filter((flight) => flight.to === level)
    .map((flight) => ({
      x: flight.x,
      z: (flight.lowerZ + flight.upperZ) / 2,
      width: MALL_ESCALATOR_WIDTH + 0.17,
      depth: Math.abs(flight.lowerZ - flight.upperZ) + 0.04,
    }));
  if (level >= 2)
    holes.push({ x: 0, z: 0, width: MALL_COMPLEX.atriumWidth, depth: MALL_COMPLEX.atriumDepth });
  for (const { x, z, width, depth } of holes) {
    const hole = new Path();
    outline(hole, x, z, width, depth, true);
    shape.holes.push(hole);
  }
  return shape;
});
const floorOptions = { depth: 0.28, bevelEnabled: false };
const levelColors = ["#95928a", "#d6c9b3", "#d3bb9c", "#ddceb6"] as const;
const pavingLines: WorldInstance[] = Array.from({ length: 24 }, (_, i) => ({
  position: [(i - 11.5) * 1.5, 0.009, 15.55],
  scale: [0.026, 0.018, 6.9],
}));

function Floor({
  level,
  active,
  onWalk,
}: {
  level: MallLevel;
  active: boolean;
  onWalk: (point: WalkPoint) => void;
}) {
  const y = MALL_LEVELS[level].y;
  const walk = active
    ? (event: ThreeEvent<MouseEvent>) => pick(event, () => onWalk([event.point.x, event.point.z]))
    : undefined;
  return (
    <>
      <mesh position={[0, y - 0.28, 0]} rotation-x={-Math.PI / 2} {...(walk && { onClick: walk })}>
        <extrudeGeometry args={[floorShapes[level]!, floorOptions]} />
        <meshStandardMaterial color={levelColors[level]} roughness={0.91} />
      </mesh>
      {level === 0 && (
        <mesh position={[0, -0.15, 15.5]} {...(walk && { onClick: walk })}>
          <boxGeometry args={[MALL_COMPLEX.width, 0.3, 7.03]} />
          <meshStandardMaterial color="#b5afa4" roughness={0.91} />
        </mesh>
      )}
    </>
  );
}

const postPositions: WorldInstance[] = mallParkingColumns.map(({ x, z, width, depth }) => ({
  position: [x, 2.1, z],
  scale: [width, 4.2, depth],
}));
const columnGuards: WorldInstance[] = mallParkingColumns
  .filter(({ z }) => z > 0)
  .flatMap(({ x, z }) =>
    [0.14, 0.38, 0.62].map((y): WorldInstance => ({
      position: [x, y, z],
      scale: [0.53, 0.11, 0.53],
    })),
  );
const parkingCars = MALL_PARKED_CARS.map(({ x, z }): Point => [x, z, Math.PI / 2]);
const coveredCars = mallUnderCoverCars.map(({ x, z }): Point => [x, z, Math.PI / 2]);
const trees = mallPlanters.map(({ x, z }) => ({
  position: [x, z] as [number, number],
  height: 2.35,
  canopyScale: 1.4,
}));
const bayStripes: WorldInstance[] = [
  ...[-17, -13, -9, 9, 13, 17].map((x): Point => [x, 0.024, 15.1]),
  ...[-17.6, -14.4, -11.2, -8].map((x): Point => [x, 0.024, 8.2]),
].map((position) => ({ position, scale: [0.085, 0.017, 4.95] }));

function LoadingBay() {
  const { x, z, width, depth } = mallLoadingBay;
  return (
    <group position={[x, 0, z]}>
      <Box at={[0, 0.014, 0]} size={[width, 0.02, depth]} color="#55595b" />
      <Box at={[0, 1.61, -depth / 2 + 0.2]} size={[width, 3.22, 0.35]} color="#454b4b" />
      <CanvasLabel text="DELIVERIES" position={[0, 2.78, -depth / 2 + 0.4]} fontSize={1.05} />
      <Box at={[0.6, 0.63, 0.3]} size={[1.98, 0.43, 4.8]} color="#373f41" />
      <Box at={[0.6, 1.69, -0.42]} size={[2.13, 1.92, 3.42]} color="#d9d7cd" />
      <Box at={[0.6, 1.25, 2.02]} size={[1.92, 1.31, 1.53]} color="#efe9da" />
      <Box at={[0.6, 1.63, 2.8]} size={[1.65, 0.48, 0.035]} color="#344d57" />
      {[-0.38, 1.58].flatMap((wheelX) =>
        [-1.03, 2.12].map((wheelZ) => (
          <mesh
            key={wheelX + "," + wheelZ}
            position={[wheelX, 0.48, wheelZ]}
            rotation-z={Math.PI / 2}
          >
            <cylinderGeometry args={[0.43, 0.43, 0.21, 12]} />
            <meshStandardMaterial color="#22282a" />
          </mesh>
        )),
      )}
      {[-1.8, -1.1].map((crateX) => (
        <Box key={crateX} at={[crateX, 0.38, -2.8]} size={[0.6, 0.76, 0.65]} color="#a58458" />
      ))}
    </group>
  );
}

function Parking({ onVisit, active }: { onVisit: (id: MallStop) => void; active: boolean }) {
  return (
    <>
      <WorldInstances items={postPositions} tone="wall" color={stone} castShadow={false} />
      <WorldInstances items={columnGuards} tone="wall" color="#ba861d" castShadow={false} />
      <WorldInstances items={pavingLines} tone="wall" color="#9f9c94" castShadow={false} />
      <WorldInstances items={bayStripes} tone="wall" color="#e6d8bb" castShadow={false} />
      <WorldTrees positions={trees} />
      <WorldCars positions={parkingCars} size={4.6} colorOffset={1} />
      <WorldCars positions={coveredCars} size={4.15} colorOffset={5} />
      <LoadingBay />
      {mallPlanters.map(({ x, z, width, depth }) => (
        <group key={x + "," + z}>
          <Box at={[x, 0.2, z]} size={[width, 0.4, depth]} color="#a59d8b" />
          <Box at={[x, 0.41, z]} size={[width - 0.22, 0.04, depth - 0.22]} color="#526044" />
        </group>
      ))}
      <Box at={[0, 0.014, 14.2]} size={[5.1, 0.022, 9.3]} color="#d7c5a9" />
      <Box at={[0, 3.55, 12.68]} size={[7.8, 0.29, 3.15]} color={cream} />
      <Box at={[0, 3.5, 14.27]} size={[7.85, 0.31, 0.1]} color={bronze} />
      <CanvasLabel text="MALL ENTRANCE" position={[0, 3.49, 14.34]} fontSize={0.66} />
      {mallEntryPanels.map(({ x, z, width, depth }) => (
        <group key={x}>
          <Box at={[x, 1.66, z]} size={[width, 3.32, depth]} color={glass} opacity={0.28} />
          <Box at={[x - Math.sign(x) * 0.53, 1.64, z]} size={[0.12, 3.28, 0.29]} color={rail} />
        </group>
      ))}
      {active && (
        <mesh
          position={[0, 1.48, 11.61]}
          onClick={(event) => pick(event, () => onVisit("entrance"))}
        >
          <boxGeometry args={[4.8, 2.97, 0.17]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      )}
    </>
  );
}

function Glazing({ x, y, z, width }: { x: number; y: number; z: number; width: number }) {
  const panes = Math.max(2, Math.round(width / 1.65));
  return (
    <group position={[x, y, z]}>
      <Box at={[0, 1.84, 0]} size={[width, 3.66, 0.11]} color="#83a5af" opacity={0.24} />
      <Box at={[0, 0.15, 0]} size={[width + 0.065, 0.3, 0.24]} color="#c8c1b2" />
      <Box at={[0, 3.67, 0.035]} size={[width + 0.065, 0.17, 0.24]} color="#6b7472" />
      <WorldInstances
        items={Array.from({ length: panes + 1 }, (_, index) => ({
          position: [(index / panes - 0.5) * width, 1.83, 0.055],
          scale: [0.065, 3.62, 0.12],
        }))}
        tone="wall"
        color="#686e67"
        castShadow={false}
      />
    </group>
  );
}

function RoofWing({ x }: { x: number }) {
  const width = MALL_COMPLEX.width / 2 - MALL_COMPLEX.wingInnerEdge;
  const z = (MALL_COMPLEX.wingFront - MALL_COMPLEX.depth / 2) / 2;
  const depth = MALL_COMPLEX.wingFront + MALL_COMPLEX.depth / 2;
  return (
    <group position={[x, 17.02, z]}>
      <Box at={[0, 0, 0]} size={[width, 0.36, depth]} color="#9b9c92" />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box
            at={[(side * width) / 2, 0.21, 0]}
            size={[0.39, 0.56, depth + 0.24]}
            color={travertine}
          />
          <Box
            at={[0, 0.21, (side * depth) / 2]}
            size={[width + 0.39, 0.56, 0.39]}
            color={travertine}
          />
        </group>
      ))}
      {[-8, -5].map((offset) => (
        <group key={offset}>
          <Box at={[0, 0.46, offset]} size={[5.8, 0.54, 1.6]} color={cream} />
          <Box at={[0, 0.75, offset]} size={[5.45, 0.08, 1.25]} color="#537048" />
        </group>
      ))}
      {[3.6, 6].map((offset) => (
        <group key={offset}>
          <Box at={[0.9, 0.51, offset]} size={[1.75, 0.67, 1.6]} color="#c5c6bc" />
          <Box at={[0.9, 0.86, offset]} size={[1.31, 0.049, 1.14]} color="#5c6768" />
        </group>
      ))}
    </group>
  );
}

function Exterior() {
  const { width, depth, wingInnerEdge, wingFront } = MALL_COMPLEX;
  const wingWidth = width / 2 - wingInnerEdge;
  const wingCenter = wingInnerEdge + wingWidth / 2;
  return (
    <>
      {levels.slice(1).map((level) => {
        const y = MALL_LEVELS[level].y;
        const centerFront = mallDeckFront(level);
        return (
          <group key={level}>
            <Glazing x={0} y={y} z={centerFront} width={wingInnerEdge * 2} />
            <Box
              at={[0, y + 3.89, centerFront]}
              size={[wingInnerEdge * 2, 0.45, 0.37]}
              color={cream}
            />
            {[-1, 1].map((side) => (
              <group key={side}>
                <Glazing x={side * wingCenter} y={y} z={wingFront} width={wingWidth} />
                <Box
                  at={[side * wingCenter, y + 3.92, wingFront]}
                  size={[wingWidth + 0.36, 0.56, 0.65]}
                  color={travertine}
                />
                <Box
                  at={[(side * width) / 2, y + 3.92, (wingFront - depth / 2) / 2]}
                  size={[0.6, 0.56, wingFront + depth / 2]}
                  color={travertine}
                />
                <group position={[(side * width) / 2, 0, 6.65]} rotation-y={(side * Math.PI) / 2}>
                  <Glazing x={0} y={y} z={0} width={13.7} />
                </group>
                <Box
                  at={[(side * width) / 2, y + 1.82, -6.04]}
                  size={[0.38, 3.66, 11.9]}
                  color={cream}
                />
                <group
                  position={[side * wingInnerEdge, 0, (centerFront + wingFront) / 2]}
                  rotation-y={(-side * Math.PI) / 2}
                >
                  <Glazing x={0} y={y} z={0} width={wingFront - centerFront} />
                </group>
                <Box
                  at={[side * wingInnerEdge, y + 1.8, wingFront]}
                  size={[0.64, 3.65, 0.66]}
                  color={stone}
                />
              </group>
            ))}
          </group>
        );
      })}
      <Box at={[0, 9.6, 11.42]} size={[7.56, 3.19, 0.82]} color={travertine} />
      <Box at={[0, 9.78, 11.87]} size={[6.95, 1.86, 0.09]} color="#62503d" />
      <CanvasLabel text="OSUN MALL" position={[0, 9.8, 11.93]} fontSize={1.58} color="#f6d9a1" />
      <Box at={[0, 16.89, -8.9]} size={[wingInnerEdge * 2, 0.45, 6.2]} color={stone} />
      {[-1, 1].map((side) => (
        <RoofWing key={side} x={side * wingCenter} />
      ))}
      <Box at={[0, 17.25, 0.3]} size={[13.4, 0.33, 12.1]} color={cream} />
      <Box at={[0, 17.48, 0.3]} size={[11.96, 0.16, 10.85]} color="#769caf" />
      {[-4.7, -2.35, 0, 2.35, 4.7].map((x) => (
        <Box key={x} at={[x, 17.59, 0.3]} size={[0.11, 0.08, 10.86]} color="#e0d8c7" />
      ))}
      {[-3.3, 0.3, 3.9].map((z) => (
        <Box key={z} at={[0, 17.6, z]} size={[12, 0.08, 0.11]} color="#e0d8c7" />
      ))}
    </>
  );
}

const balustrades = [
  { x: 0, z: -5.35, width: 11.2, depth: 0.12 },
  { x: 0, z: 5.35, width: 11.2, depth: 0.12 },
  { x: -5.56, z: 0, width: 0.12, depth: 10.75 },
  { x: 5.56, z: 0, width: 0.12, depth: 10.75 },
];

function InteriorShell({ level }: { level: MallLevel }) {
  const y = MALL_LEVELS[level].y;
  return (
    <>
      <Box at={[0, y + 1.62, -11.9]} size={[37, 3.24, 0.2]} color={cream} />
      <Box at={[-18.4, y + 1.1, 0]} size={[0.2, 2.2, 23.7]} color={travertine} />
      <Box at={[18.4, y + 0.47, 0]} size={[0.2, 0.94, 23.7]} color={travertine} />
      {level >= 2 &&
        balustrades.map(({ x, z, width, depth }) => (
          <group key={x + "," + z}>
            <Box at={[x, y + 0.62, z]} size={[width, 1.24, depth]} color={glass} opacity={0.46} />
            <Box at={[x, y + 1.24, z]} size={[width, 0.065, depth]} color={rail} />
          </group>
        ))}
      {level === 2 && (
        <CanvasLabel text="FIRST FLOOR MEZZANINE" position={[0, y + 0.84, 5.43]} fontSize={1.65} />
      )}
    </>
  );
}

function Escalator({
  flight,
  level,
  transitionLevel,
  onRide,
}: {
  flight: MallEscalator;
  level: MallLevel;
  transitionLevel: MallLevel | null;
  onRide: (flight: MallEscalator) => void;
}) {
  const { x, lowerZ, upperZ, from, to } = flight;
  const lowerY = MALL_LEVELS[from].y,
    upperY = MALL_LEVELS[to].y;
  const rise = upperY - lowerY,
    run = Math.abs(upperZ - lowerZ);
  const middleZ = (upperZ + lowerZ) / 2;
  const middleY = (lowerY + upperY) / 2;
  const angle = Math.atan2(rise, lowerZ - upperZ);
  const direction = Math.sign(lowerZ - upperZ);
  const steps: WorldInstance[] = Array.from({ length: 30 }, (_, i) => {
    const t = (i + 0.5) / 30;
    return {
      position: [x, lowerY + rise * t - 0.06, lowerZ + (upperZ - lowerZ) * t],
      scale: [1.81, 0.14, run / 30 + 0.025],
    };
  });
  const active = level === from || level === to;
  const stop = level === to ? upperZ : lowerZ;
  const landingY = level === to ? upperY : lowerY;
  const running = active && transitionLevel === (level === from ? to : from);
  return (
    <>
      <WorldInstances
        items={steps}
        tone="wall"
        color="#595e60"
        castShadow={false}
        animate={
          running
            ? (step, index, elapsed) => {
                const shift = (elapsed * (level === from ? 0.18 : -0.18)) % 1;
                const t = ((index + 0.5) / 30 + shift + 1) % 1;
                step.position.set(x, lowerY + rise * t - 0.06, lowerZ + (upperZ - lowerZ) * t);
              }
            : undefined
        }
      />
      {[-1, 1].map((side) => (
        <group key={side} position={[x + side * 0.98, middleY, middleZ]} rotation-x={angle}>
          <Box
            at={[0, 0.35, 0]}
            size={[0.09, 0.99, Math.hypot(rise, run)]}
            color={glass}
            opacity={0.54}
          />
          <Box at={[0, 0.87, 0]} size={[0.13, 0.105, Math.hypot(rise, run) + 0.47]} color={rail} />
        </group>
      ))}
      {active && (
        <group onClick={(event) => pick(event, () => onRide(flight))}>
          <mesh position={[x, middleY + 0.25, middleZ]} rotation-x={angle}>
            <boxGeometry args={[2.15, 1.25, Math.hypot(rise, run)]} />
            <meshBasicMaterial visible={false} />
          </mesh>
          <Box
            at={[x, landingY + 0.05, stop + (level === to ? -1 : 1) * direction * 0.37]}
            size={[2.11, 0.095, 0.68]}
            color="#ad8761"
          />
        </group>
      )}
    </>
  );
}

function Counter({
  fixture,
  y,
  kind = "wood",
}: {
  fixture: MallFootprint;
  y: number;
  kind?: "wood" | "dark";
}) {
  return (
    <>
      <Box
        at={[fixture.x, y + 0.48, fixture.z]}
        size={[fixture.width, 0.96, fixture.depth]}
        color={kind === "wood" ? bronze : rail}
      />
      <Box
        at={[fixture.x, y + 0.99, fixture.z]}
        size={[fixture.width + 0.1, 0.11, fixture.depth + 0.1]}
        color={cream}
      />
    </>
  );
}

function MallSign({
  label,
  x,
  z,
  y,
  color = bronze,
}: {
  label: string;
  x: number;
  z: number;
  y: number;
  color?: string;
}) {
  return (
    <>
      <Box at={[x, y + 2.38, z]} size={[5.5, 0.63, 0.12]} color={color} />
      <CanvasLabel text={label} position={[x, y + 2.38, z + 0.07]} fontSize={1.11} />
    </>
  );
}

const stockColors = ["#b46446", "#668856", "#e5bf6c", "#6b96a7", "#d9d4bc"];

function FloorFinish({
  x,
  y,
  z,
  width,
  depth,
  color,
}: MallFootprint & { y: number; color: string }) {
  const grout = "#a99d89";
  const tile = 1.4;
  const across = Math.floor(width / tile);
  const down = Math.floor(depth / tile);
  return (
    <group position={[x, y, z]}>
      <Box at={[0, 0.014, 0]} size={[width, 0.025, depth]} color={color} />
      <WorldInstances
        items={[
          ...Array.from({ length: across }, (_, i): WorldInstance => ({
            position: [(i + 0.5 - across / 2) * tile, 0.028, 0],
            scale: [0.014, 0.008, depth],
          })),
          ...Array.from({ length: down }, (_, i): WorldInstance => ({
            position: [0, 0.028, (i + 0.5 - down / 2) * tile],
            scale: [width, 0.008, 0.014],
          })),
        ]}
        tone="wall"
        color={grout}
        castShadow={false}
      />
    </group>
  );
}

function DisplayMonitor({
  at,
  width = 0.9,
  screen,
}: {
  at: Point;
  width?: number;
  screen: string;
}) {
  return (
    <group position={at}>
      <Box at={[0, 0.055, 0]} size={[width * 0.48, 0.09, 0.34]} color="#464847" />
      <Box at={[0, 0.22, -0.05]} size={[0.1, 0.33, 0.11]} color="#464847" />
      <Box at={[0, 0.49, -0.07]} size={[width, width * 0.6, 0.09]} color="#303b42" />
      <Box at={[0, 0.49, -0.012]} size={[width * 0.91, width * 0.52, 0.027]} color={screen} />
      <Box
        at={[-width * 0.23, 0.52, 0.006]}
        size={[width * 0.26, width * 0.16, 0.011]}
        color="#bad6d7"
      />
    </group>
  );
}

function SupermarketFront({
  y,
  active,
  onVisit,
}: {
  y: number;
  active: boolean;
  onVisit: (id: MallStop) => void;
}) {
  const { groceryCheckout, groceryDisplays } = mallShopFixtures;
  return (
    <>
      <FloorFinish x={-13.4} y={y} z={0.15} width={9.6} depth={22.3} color="#ece0c8" />
      <Box at={[-14.1, y + 1.68, -11.67]} size={[8.4, 3.15, 0.22]} color="#a58a68" />
      {groceryDisplays.map((fixture, i) => (
        <group key={fixture.x} position={[fixture.x, y, fixture.z]}>
          <MallGroceryShelves width={fixture.width} length={fixture.depth} assortment={i} />
        </group>
      ))}
      <Counter fixture={groceryCheckout} y={y} />
      <DisplayMonitor at={[-16.45, y + 1.04, 2.95]} width={0.55} screen="#82a6a0" />
      <Box at={[-15.1, y + 1.105, 3.04]} size={[1.36, 0.055, 0.61]} color="#363b3b" />
      <MallSign label="SUPERMARKET" x={-14.25} z={-1.7} y={y} />
      {active && (
        <mesh
          position={[-13.8, y + 1.23, -1.9]}
          onClick={(event) => pick(event, () => onVisit("supermarket"))}
        >
          <boxGeometry args={[5.3, 2.43, 0.25]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      )}
    </>
  );
}

function RetailFloor({ active, onVisit }: { active: boolean; onVisit: (id: MallStop) => void }) {
  const y = MALL_LEVELS[1].y;
  const [backCounter, carStage, sideCounter, laptopIsland, displayCase] =
    mallShopFixtures.electronics;
  return (
    <>
      <SupermarketFront y={y} active={active} onVisit={onVisit} />
      <FloorFinish x={14.55} y={y} z={1.35} width={7.2} depth={22.9} color="#e0d3ba" />
      <Counter fixture={mallShopFixtures.directory} y={y} />
      <DisplayMonitor at={[-0.82, y + 1.04, 4.95]} width={0.62} screen="#6f9a9d" />
      <Box at={[0, y + 0.59, 5.542]} size={[2.58, 0.36, 0.05]} color="#9f6f4e" />
      <CanvasLabel text="INFORMATION" position={[0, y + 0.59, 5.574]} fontSize={0.68} />
      {[backCounter!, sideCounter!, laptopIsland!, displayCase!].map((fixture) => (
        <Counter key={fixture.z} fixture={fixture} y={y} kind="dark" />
      ))}
      {[
        { at: [14.1, y + 1.04, -4.8] as Point, width: 1.05, screen: "#427186" },
        { at: [15.55, y + 1.04, -4.8] as Point, width: 1.22, screen: "#578da1" },
        { at: [16.8, y + 1.04, -4.8] as Point, width: 0.83, screen: "#556790" },
        { at: [17.3, y + 1.04, -1.45] as Point, width: 0.68, screen: "#56798c" },
        { at: [17.3, y + 1.04, 0.05] as Point, width: 0.63, screen: "#5d8497" },
        { at: [12, y + 1.04, -1.85] as Point, width: 0.67, screen: "#668a9e" },
      ].map((monitor) => (
        <DisplayMonitor key={monitor.at.join(",")} {...monitor} />
      ))}
      <Box at={[16.4, y + 1.23, 9.75]} size={[2.6, 0.36, 1.31]} color={glass} opacity={0.43} />
      <Box
        at={[carStage!.x, y + 0.14, carStage!.z]}
        size={[carStage!.width, 0.28, carStage!.depth]}
        color={travertine}
      />
      <group position-y={y + 0.29}>
        <WorldCars positions={[[carStage!.x, carStage!.z, 0]]} size={3.38} colorOffset={2} />
      </group>
      <MallSign label="ELECTRONICS" x={14.85} z={-4.29} y={y} />
    </>
  );
}

function FoodCourt({ y }: { y: number }) {
  const { foodCounter, foodTables } = mallShopFixtures;
  return (
    <>
      <FloorFinish x={-13.5} y={y} z={0.6} width={9.15} depth={23.9} color="#dac3a6" />
      <Counter fixture={foodCounter} y={y} />
      <Box at={[-13.8, y + 1.68, -11.64]} size={[8.35, 3.11, 0.31]} color="#815f4d" />
      {["JOLLOF", "AMALA", "SMALL CHOPS"].map((dish, i) => {
        const x = -16.3 + i * 2.5;
        return (
          <group key={dish}>
            <Box at={[x, y + 2.49, -11.43]} size={[2.16, 0.89, 0.105]} color="#f0dac1" />
            <CanvasLabel
              text={dish}
              position={[x, y + 2.49, -11.36]}
              fontSize={0.52}
              color="#553529"
            />
            <Box at={[x, y + 1.18, -9.1]} size={[1.14, 0.27, 0.79]} color="#b7a089" />
            <Box at={[x, y + 1.35, -9.1]} size={[1.18, 0.12, 0.82]} color={glass} opacity={0.47} />
          </group>
        );
      })}
      <MallSign label="FOOD COURT" x={-13.8} z={-8.27} y={y} />
      <WorldInstances
        items={foodTables.map(({ x, z }) => ({
          position: [x, y + 0.71, z],
          scale: [1.16, 0.09, 0.91],
        }))}
        tone="wall"
        color={cream}
        castShadow={false}
      />
      <WorldInstances
        items={foodTables.flatMap(({ x, z }) => [
          { position: [x, y + 0.34, z], scale: [0.19, 0.67, 0.2] },
          { position: [x, y + 0.049, z], scale: [0.63, 0.09, 0.53] },
          ...[-1, 1].flatMap((side): WorldInstance[] => [
            { position: [x, y + 0.32, z + side * 0.76], scale: [0.08, 0.62, 0.08] },
            { position: [x, y + 0.62, z + side * 0.99], scale: [0.52, 0.55, 0.085] },
          ]),
        ])}
        tone="wall"
        color={bronze}
        castShadow={false}
      />
      <WorldInstances
        items={foodTables.flatMap(({ x, z }) =>
          [-1, 1].map((side): WorldInstance => ({
            position: [x, y + 0.39, z + side * 0.76],
            scale: [0.52, 0.12, 0.51],
          })),
        )}
        tone="wall"
        color={travertine}
        castShadow={false}
      />
    </>
  );
}

const garmentColors = ["#a35b64", "#c39063", "#5f8080", "#dacbb7", "#706180"];

function FashionShop({ y }: { y: number }) {
  const { fashion, fashionDisplays } = mallShopFixtures;
  return (
    <>
      <FloorFinish x={14.4} y={y} z={-5.1} width={7.5} depth={12.6} color="#e8d6bf" />
      <MallSign label="FASHION" x={14.05} z={-7.54} y={y} />
      {fashion.map(({ x, z, width }, index) => (
        <group key={x} position={[x, y, z]}>
          <Box at={[0, 0.08, 0]} size={[width, 0.16, 0.88]} color={travertine} />
          <Box at={[0, 1.61, 0]} size={[width, 0.065, 0.1]} color={bronze} />
          {[-1, 1].map((side) => (
            <Box
              key={side}
              at={[side * (width / 2 - 0.11), 0.82, 0]}
              size={[0.07, 1.57, 0.1]}
              color={bronze}
            />
          ))}
          <WorldInstances
            items={Array.from({ length: 8 }, (_, item) => ({
              position: [(item - 3.5) * 0.27, 1.53, 0],
              scale: [0.068, 0.15, 0.053],
            }))}
            tone="wall"
            color="#9f8764"
            castShadow={false}
          />
          {garmentColors.map((color, paletteIndex) => (
            <WorldInstances
              key={color}
              items={Array.from({ length: 8 }, (_, item): WorldInstance => ({
                position: [(item - 3.5) * 0.27, 1.16, 0],
                scale: [0.15, 0.63, 0.58],
              })).filter((_, item) => (item + index) % garmentColors.length === paletteIndex)}
              tone="wall"
              color={color}
              castShadow={false}
            />
          ))}
        </group>
      ))}
      {fashionDisplays.map(({ x, z, width, depth }, index) => (
        <group key={x} position={[x, y, z]}>
          <Box at={[0, 0.115, 0]} size={[width, 0.23, depth]} color="#a27b62" />
          {(index === 0 ? [0] : [-0.65, 0.65]).map((offset, i) => (
            <group key={offset} position={[offset, 0.23, 0]}>
              <Box at={[0, 0.9, 0]} size={[0.37, 0.61, 0.24]} color={garmentColors[index + i]!} />
              <Box at={[-0.105, 0.36, 0]} size={[0.14, 0.68, 0.16]} color="#584e50" />
              <Box at={[0.105, 0.36, 0]} size={[0.14, 0.68, 0.16]} color="#584e50" />
              <mesh position={[0, 1.35, 0]}>
                <sphereGeometry args={[0.14, 10, 8]} />
                <meshStandardMaterial color="#dac9ab" />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </>
  );
}

function ArcadeLounge({ y }: { y: number }) {
  const { arcade, arcadeScreen, arcadeSeats } = mallShopFixtures;
  return (
    <>
      <Box at={[14.26, y + 0.025, 7.77]} size={[8.03, 0.046, 10.91]} color="#393147" />
      <MallSign label="ARCADE LOUNGE" x={14} z={9.25} y={y} color={dark} />
      <group position={[arcadeScreen.x, y, arcadeScreen.z]}>
        <Box
          at={[0, 1.63, 0]}
          size={[arcadeScreen.width, 3.26, arcadeScreen.depth]}
          color="#262238"
        />
        <Box at={[0, 1.91, 0.29]} size={[4.31, 1.94, 0.06]} color="#0e1018" />
        <Box at={[0, 1.91, 0.336]} size={[3.99, 1.64, 0.05]} color="#b9b7c6" />
        {[-2.34, 2.34].map((x) => (
          <Box key={x} at={[x, 1.64, 0.303]} size={[0.12, 2.97, 0.075]} color="#bd4269" />
        ))}
      </group>
      {arcadeSeats.map(({ x, z, width, depth }) => (
        <group key={z} position={[x, y, z]}>
          <Box at={[0, 0.29, 0]} size={[width, 0.56, depth]} color="#342635" />
          <Box at={[0, 0.68, depth / 2 - 0.09]} size={[width, 0.6, 0.17]} color="#64344c" />
        </group>
      ))}
      {arcade.map(({ x, z, width, depth }, i) => {
        const accent = ["#ba666c", "#5dadbb", "#8269ad"][i]!;
        return (
          <group key={x} position={[x, y, z]}>
            <Box at={[0, 0.87, 0]} size={[width, 1.74, depth - 0.16]} color={dark} />
            <Box
              at={[0, 1.29, depth / 2 - 0.035]}
              size={[width * 0.74, 0.58, 0.055]}
              color={accent}
            />
            <Box
              at={[0, 0.88, depth / 2 - 0.13]}
              size={[width * 0.84, 0.1, 0.28]}
              color="#8c6874"
            />
            <Box at={[-0.28, 0.983, depth / 2 - 0.1]} size={[0.07, 0.1, 0.07]} color="#f0bdaa" />
            <Box at={[0, 1.74, 0]} size={[width, 0.17, depth - 0.1]} color={accent} />
          </group>
        );
      })}
    </>
  );
}

function TopFloor() {
  const y = MALL_LEVELS[3].y;
  return (
    <>
      <FoodCourt y={y} />
      <FashionShop y={y} />
      <ArcadeLounge y={y} />
    </>
  );
}

export const OsunMallComplexScene = memo(function OsunMallComplexScene({
  level,
  exterior,
  transitionLevel,
  onWalk,
  onVisit,
  onRide,
}: {
  level: MallLevel;
  exterior: boolean;
  transitionLevel: MallLevel | null;
  onWalk: (point: WalkPoint) => void;
  onVisit: (id: MallStop) => void;
  onRide: (flight: MallEscalator) => void;
}) {
  const shown = exterior ? 3 : Math.max(level, transitionLevel ?? level);
  return (
    <>
      <color attach="background" args={[exterior ? "#c6d6d0" : "#dcd3c0"]} />
      <hemisphereLight args={["#fff2d8", "#776258", 1.96]} />
      <directionalLight position={[-11, 27, 17]} intensity={1.4} color="#ffe9c3" />
      {levels
        .filter((entry) => entry <= shown)
        .map((entry) => (
          <Floor
            key={entry}
            active={level === entry && transitionLevel === null}
            level={entry}
            onWalk={onWalk}
          />
        ))}
      <Parking onVisit={onVisit} active={level === 0 && transitionLevel === null} />
      {shown >= 1 && (
        <RetailFloor active={level === 1 && transitionLevel === null} onVisit={onVisit} />
      )}
      {shown >= 2 &&
        mallShopFixtures.mezzanine.map(({ x, z, width, depth }) => (
          <group key={x} position={[x, MALL_LEVELS[2].y, z]}>
            <Box at={[0, 0.28, 0]} size={[width, 0.5, depth - 0.12]} color="#5e5b4e" />
            <Box at={[0, 0.58, 0]} size={[width, 0.17, depth - 0.12]} color="#9c8062" />
            <Box at={[0, 0.86, -depth / 2 + 0.1]} size={[width, 0.66, 0.2]} color="#9c8062" />
            {[-1, 1].map((side) => (
              <Box
                key={side}
                at={[side * 1.36, 0.72, -0.22]}
                size={[0.43, 0.3, 0.32]}
                color="#c2ad83"
              />
            ))}
          </group>
        ))}
      {shown >= 3 && <TopFloor />}
      {levels
        .filter((entry) => entry > 0 && entry <= shown)
        .map((entry) => (
          <InteriorShell key={entry} level={entry} />
        ))}
      {mallEscalators
        .filter((flight) => flight.from <= shown)
        .map((flight) => (
          <Escalator
            key={flight.from}
            flight={flight}
            level={level}
            transitionLevel={transitionLevel}
            onRide={onRide}
          />
        ))}
      {exterior && <Exterior />}
      {/* Store labels are part of the geometry; this carries the active floor's directory entry. */}
      {level === 1 && (
        <CanvasLabel
          text={mallStops[2].label.toUpperCase()}
          position={[0, 6.05, 5.54]}
          fontSize={0.67}
          color={bronze}
        />
      )}
    </>
  );
});

export function OsunMallComplexCamera({
  player,
  exterior,
}: {
  player: RoomPoint;
  exterior: boolean;
}) {
  const focus = useRef(new Vector3());
  const target = useRef(new Vector3());
  const eye = useRef(new Vector3());
  const started = useRef(false);
  useFrame(({ camera, size, invalidate }, delta) => {
    const ratio = Math.max(0.35, size.width / size.height);
    const zoom = (exterior ? 1.87 : 1.06) * Math.max(1, (exterior ? 0.97 : 0.71) / ratio);
    target.current.set(
      player[0] * (exterior ? 0.23 : 0.52),
      exterior ? 7.3 : player[1] + 1.2,
      exterior ? 3.2 : player[2] * 0.53,
    );
    const ease =
      !started.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : 1 - Math.exp(-7 * Math.min(delta, 0.1));
    focus.current.lerp(target.current, ease);
    eye.current
      .set((exterior ? 15.1 : 12.4) * zoom, (exterior ? 10.8 : 18.8) * zoom, 22 * zoom)
      .add(focus.current);
    camera.position.lerp(eye.current, ease);
    camera.lookAt(focus.current);
    started.current = true;
    if (
      focus.current.distanceToSquared(target.current) +
        camera.position.distanceToSquared(eye.current) >
      0.00025
    )
      invalidate();
  });
  return null;
}
