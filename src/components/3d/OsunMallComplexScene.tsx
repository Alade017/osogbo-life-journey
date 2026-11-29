import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { memo, useRef } from "react";
import { Path, Shape, Vector3 } from "three";
import { CanvasLabel } from "./CanvasLabel";
import { WorldCars, WorldInstances, WorldTrees, type WorldInstance } from "./WorldScene";
import {
  MALL_COMPLEX,
  MALL_ESCALATOR_WIDTH,
  MALL_LEVELS,
  MALL_PARKED_CARS,
  mallEscalators,
  mallPlanters,
  mallShopFixtures,
  mallStops,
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
  outline(shape, 0, 0, MALL_COMPLEX.width, MALL_COMPLEX.depth);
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

const postPositions: WorldInstance[] = [-16.9, -10.3, -4.6, 4.6, 10.3, 16.9].flatMap((x) =>
  [-10.8, 10.8].map((z) => ({ position: [x, 2.1, z], scale: [0.45, 4.2, 0.53] })),
);
const parkingCars = MALL_PARKED_CARS.map(({ x, z }): [number, number, number] => [
  x,
  z,
  Math.PI / 2,
]);
const trees = mallPlanters.map(({ x, z }) => ({
  position: [x, z] as [number, number],
  height: 2.12,
  canopyScale: 1.25,
}));
const bayStripes: WorldInstance[] = [-17, -13, -9, 9, 13, 17].map((x) => ({
  position: [x, 0.024, 15.1],
  scale: [0.09, 0.017, 5.3],
}));

function Parking({ onVisit, active }: { onVisit: (id: MallStop) => void; active: boolean }) {
  return (
    <>
      <WorldInstances items={postPositions} tone="wall" color={stone} castShadow={false} />
      <WorldInstances items={pavingLines} tone="wall" color="#9f9c94" castShadow={false} />
      <WorldInstances items={bayStripes} tone="wall" color="#e6d8bb" castShadow={false} />
      <WorldTrees positions={trees} />
      <WorldCars positions={parkingCars} size={4.6} colorOffset={1} />
      {mallPlanters.map(({ x, z, width, depth }) => (
        <Box key={x + "," + z} at={[x, 0.22, z]} size={[width, 0.44, depth]} color="#8e9375" />
      ))}
      <Box at={[0, 0.017, 14.9]} size={[5.35, 0.026, 7.9]} color="#d7c5a9" />
      <Box at={[0, 3.25, 12.12]} size={[5.65, 0.32, 1.58]} color={cream} />
      <Box at={[0, 3.14, 12.94]} size={[5.72, 0.54, 0.08]} color={bronze} />
      <CanvasLabel text="MALL ENTRANCE" position={[0, 3.17, 12.99]} fontSize={1.08} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box
            at={[side * 10.59, 1.49, 11.7]}
            size={[15.8, 2.97, 0.14]}
            color={glass}
            opacity={0.45}
          />
          <Box at={[side * 2.68, 1.57, 11.73]} size={[0.15, 3.14, 0.24]} color={rail} />
          <Box at={[side * 10.59, 0.11, 11.74]} size={[15.8, 0.22, 0.18]} color={stone} />
        </group>
      ))}
      {active && (
        <mesh
          position={[0, 1.48, 11.75]}
          onClick={(event) => pick(event, () => onVisit("entrance"))}
        >
          <boxGeometry args={[5.05, 2.97, 0.17]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      )}
    </>
  );
}

const frontagePosts: WorldInstance[] = levels.slice(1).flatMap((level) =>
  Array.from({ length: 19 }, (_, i): WorldInstance => ({
    position: [(i - 9) * 2.01, MALL_LEVELS[level].y + 1.91, 12.035],
    scale: [0.069, 3.52, 0.14],
  })),
);

function Exterior() {
  return (
    <>
      {levels.slice(1).map((level) => {
        const y = MALL_LEVELS[level].y;
        return (
          <group key={level}>
            <Box at={[0, y + 1.81, 12]} size={[36.9, 3.45, 0.13]} color={glass} opacity={0.67} />
            <Box at={[0, y + 3.82, 12.05]} size={[37.15, 0.55, 0.32]} color={travertine} />
            {[-1, 1].map((side) => (
              <group key={side}>
                <Box at={[side * 18.43, y + 1.8, 0]} size={[0.24, 3.74, 23.93]} color={cream} />
                <Box at={[side * 11.65, y + 1.72, 12.13]} size={[0.72, 3.55, 0.34]} color={stone} />
              </group>
            ))}
          </group>
        );
      })}
      <WorldInstances items={frontagePosts} tone="wall" color={rail} castShadow={false} />
      <Box at={[0, 8.07, 12.53]} size={[8.65, 4.31, 1.22]} color={travertine} />
      <Box at={[0, 8.48, 13.156]} size={[7.89, 2.29, 0.18]} color={bronze} />
      <CanvasLabel text="OSUN MALL" position={[0, 8.51, 13.26]} fontSize={1.78} />
      <Box at={[0, 17.14, 0]} size={[37.47, 0.39, 24.1]} color={stone} />
      <Box at={[0, 17.4, 0]} size={[12.8, 0.35, 11.65]} color={cream} />
      <Box at={[0, 17.62, 0]} size={[11.26, 0.15, 10.21]} color="#759dac" />
      {[-4.45, -2.23, 0, 2.23, 4.45].map((x) => (
        <Box key={x} at={[x, 17.727, 0]} size={[0.09, 0.07, 10.38]} color={cream} />
      ))}
      {[-3.5, 0, 3.5].map((z) => (
        <Box key={z} at={[0, 17.741, z]} size={[11.4, 0.07, 0.09]} color={cream} />
      ))}
      {[-13, 12.5].map((x) => (
        <group key={x}>
          <Box at={[x, 17.46, -4.5]} size={[4.2, 0.44, 2.26]} color={cream} />
          <Box at={[x, 17.68, -4.5]} size={[3.8, 0.07, 1.83]} color="#657e56" />
        </group>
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

const stockColors = ["#b8734d", "#75936d", "#e0bf88", "#77959c"];
function SupermarketFront({
  y,
  active,
  onVisit,
}: {
  y: number;
  active: boolean;
  onVisit: (id: MallStop) => void;
}) {
  return (
    <>
      {mallShopFixtures.groceryDisplays.map(({ x, z, depth }) => (
        <group key={x}>
          {[0.36, 0.76, 1.16].map((tier) => (
            <Box key={tier} at={[x, y + tier, z]} size={[1.24, 0.115, depth]} color={travertine} />
          ))}
          {stockColors.map((color, index) => (
            <WorldInstances
              key={color}
              items={Array.from({ length: 12 }, (_, i): WorldInstance => ({
                position: [
                  x + ((index % 2) - 0.5) * 0.53,
                  y + 0.54 + Math.floor(i / 4) * 0.4,
                  z + ((i % 4) - 1.5) * 0.86 + (index < 2 ? -0.22 : 0.22),
                ],
                scale: [0.36, 0.24, 0.32],
              }))}
              tone="wall"
              color={color}
              castShadow={false}
            />
          ))}
        </group>
      ))}
      <MallSign label="SUPERMARKET" x={-14.2} z={-1.7} y={y} />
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
  return (
    <>
      <SupermarketFront y={y} active={active} onVisit={onVisit} />
      <Counter fixture={mallShopFixtures.directory} y={y} />
      <CanvasLabel text="INFORMATION" position={[0, y + 0.57, 5.551]} fontSize={0.79} />
      <Counter fixture={mallShopFixtures.electronics[0]!} y={y} kind="dark" />
      {[14.1, 15.4, 16.7].map((x, i) => (
        <Box
          key={x}
          at={[x, y + 1.41, -4.94]}
          size={[1.0, 0.59, 0.13]}
          color={["#37465a", "#76aeb6", "#597c9e"][i]!}
        />
      ))}
      <Box at={[15.4, y + 0.14, 5.15]} size={[3.65, 0.28, 2.25]} color={travertine} />
      <group position-y={y + 0.29}>
        <WorldCars positions={[[15.4, 5.15, 0]]} size={3.38} colorOffset={2} />
      </group>
      <MallSign label="ELECTRONICS" x={14.85} z={-4.3} y={y} />
    </>
  );
}

function TopFloor() {
  const y = MALL_LEVELS[3].y;
  const { foodCounter, foodTables, fashion, arcade } = mallShopFixtures;
  return (
    <>
      <Counter fixture={foodCounter} y={y} />
      <MallSign label="FOOD COURT" x={-13.8} z={-8.3} y={y} />
      {foodTables.map(({ x, z }) => (
        <group key={x + "," + z}>
          <Box at={[x, y + 0.71, z]} size={[1.17, 0.1, 0.9]} color={cream} />
          <Box at={[x, y + 0.34, z]} size={[0.22, 0.67, 0.2]} color={bronze} />
          {[-1, 1].map((side) => (
            <group key={side}>
              <Box
                at={[x, y + 0.38, z + side * 0.75]}
                size={[0.48, 0.17, 0.49]}
                color={travertine}
              />
              <Box at={[x, y + 0.59, z + side * 0.96]} size={[0.48, 0.56, 0.095]} color={bronze} />
            </group>
          ))}
        </group>
      ))}
      <MallSign label="FASHION" x={14.05} z={-7.54} y={y} />
      {fashion.map(({ x, z, width }) => (
        <group key={x}>
          <Box at={[x, y + 1.55, z]} size={[width, 0.084, 0.1]} color={bronze} />
          {[-1.22, 1.22].map((offset) => (
            <Box
              key={offset}
              at={[x + offset, y + 0.74, z]}
              size={[0.07, 1.49, 0.1]}
              color={bronze}
            />
          ))}
          <WorldInstances
            tone="wall"
            items={Array.from({ length: 8 }, (_, i): WorldInstance => ({
              position: [x + (i - 3.5) * 0.28, y + 1.06, z],
              scale: [0.19, 0.82, 0.67],
            }))}
            color={x < 14 ? "#b2767a" : "#699393"}
            castShadow={false}
          />
        </group>
      ))}
      <Box at={[14, y + 0.018, 7.35]} size={[8.7, 0.03, 7.3]} color={dark} />
      <MallSign label="ARCADE LOUNGE" x={14} z={9.25} y={y} color={dark} />
      {arcade.map(({ x, z, width, depth }, i) => (
        <group key={x}>
          <Box at={[x, y + 0.91, z]} size={[width, 1.82, depth]} color={dark} />
          <Box
            at={[x, y + 1.3, z + depth / 2 + 0.032]}
            size={[width * 0.76, 0.61, 0.06]}
            color={["#ba666c", "#5dadbb", "#8269ad"][i]!}
          />
          <Box at={[x, y + 0.88, z + depth / 2]} size={[width * 0.87, 0.1, 0.59]} color="#a58468" />
        </group>
      ))}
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
        mallShopFixtures.mezzanine.map((fixture) => (
          <Counter key={fixture.x} fixture={fixture} y={MALL_LEVELS[2].y} />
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
    const zoom = (exterior ? 1.85 : 1) * Math.max(1, (exterior ? 0.97 : 0.71) / ratio);
    target.current.set(
      player[0] * (exterior ? 0.23 : 0.52),
      exterior ? 7 : player[1] + 1.2,
      exterior ? 3.2 : player[2] * 0.53,
    );
    const ease =
      !started.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : 1 - Math.exp(-7 * Math.min(delta, 0.1));
    focus.current.lerp(target.current, ease);
    eye.current.set(12.4 * zoom, 18.8 * zoom, 22 * zoom).add(focus.current);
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
