import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { memo, useRef } from "react";
import { Path, Shape, Vector3 } from "three";
import { CanvasLabel } from "./CanvasLabel";
import { WorldCars, WorldInstances, WorldTrees, type WorldInstance } from "./WorldScene";
import {
  MALL_BACK_SHIFT_Z,
  MALL_COMPLEX,
  MALL_LEVELS,
  MALL_PARKED_CARS,
  mallEntryPanels,
  mallLoadingBay,
  mallPlanters,
  mallShopFixtures,
  type MallFootprint,
  type MallStop,
} from "@/game/osun-mall-complex";
import type { WalkPoint } from "@/game/grid-walk-path";
import type { RoomPoint } from "@/game/house-navigation";

type Point = [number, number, number];
const cream = "#d9c8ad";
const travertine = "#c0a483";
const bronze = "#79614b";
const glass = "#93bac5";
const rail = "#4b5759";
const dark = "#342c43";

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

const floorShape = new Shape();
outline(floorShape, 0, MALL_COMPLEX.centerZ, MALL_COMPLEX.width, MALL_COMPLEX.depth);
const floorOptions = { depth: 0.28, bevelEnabled: false };
const floorColor = "#95928a";
const pavingLines: WorldInstance[] = Array.from({ length: 24 }, (_, i) => ({
  position: [(i - 11.5) * 1.5, 0.009, 15.55],
  scale: [0.026, 0.018, 6.9],
}));

function Floor({ active, onWalk }: { active: boolean; onWalk: (point: WalkPoint) => void }) {
  const walk = active
    ? (event: ThreeEvent<MouseEvent>) => pick(event, () => onWalk([event.point.x, event.point.z]))
    : undefined;
  return (
    <>
      <mesh position={[0, -0.28, 0]} rotation-x={-Math.PI / 2} {...(walk && { onClick: walk })}>
        <extrudeGeometry args={[floorShape, floorOptions]} />
        <meshStandardMaterial color={floorColor} roughness={0.91} />
      </mesh>
      <mesh position={[0, -0.15, 15.5]} {...(walk && { onClick: walk })}>
        <boxGeometry args={[MALL_COMPLEX.width, 0.3, 7.03]} />
        <meshStandardMaterial color="#b5afa4" roughness={0.91} />
      </mesh>
    </>
  );
}

const parkingCars = MALL_PARKED_CARS.map(({ x, z }): Point => [x, z, Math.PI / 2]);
const trees = mallPlanters.map(({ x, z }) => ({
  position: [x, z] as [number, number],
  height: 2.35,
  canopyScale: 1.4,
}));
const bayStripes: WorldInstance[] = [-17, -13, -9, 9, 13, 17].map((x) => ({
  position: [x, 0.024, 15.1],
  scale: [0.085, 0.017, 4.95],
}));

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
      <WorldInstances items={pavingLines} tone="wall" color="#9f9c94" castShadow={false} />
      <WorldInstances items={bayStripes} tone="wall" color="#e6d8bb" castShadow={false} />
      <WorldTrees positions={trees} />
      <WorldCars positions={parkingCars} size={4.6} colorOffset={1} />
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

function Exterior() {
  const { width, depth, centerZ, frontEdge, backEdge } = MALL_COMPLEX;
  const roofTop = 6.4;
  return (
    <>
      <Glazing x={-10} y={0} z={frontEdge} width={16} />
      <Glazing x={10} y={0} z={frontEdge} width={16} />
      <Box at={[0, 5.35, frontEdge]} size={[width, 2.1, 0.4]} color={cream} />
      <Box at={[0, 3.2, backEdge]} size={[width, roofTop, 0.4]} color={cream} />
      {[-1, 1].map((side) => (
        <Box
          key={side}
          at={[side * (width / 2), 3.2, centerZ]}
          size={[0.4, roofTop, depth]}
          color={travertine}
        />
      ))}
      <Box at={[0, 5.35, frontEdge + 0.25]} size={[7.56, 1.6, 0.3]} color={travertine} />
      <Box at={[0, 5.35, frontEdge + 0.42]} size={[6.95, 1.2, 0.05]} color="#62503d" />
      <CanvasLabel
        text="OSUN MALL"
        position={[0, 5.35, frontEdge + 0.47]}
        fontSize={1.2}
        color="#f6d9a1"
      />
      <Box
        at={[0, roofTop - 0.18, centerZ]}
        size={[width + 0.6, 0.36, depth + 0.6]}
        color="#9b9c92"
      />
      <Box at={[0, roofTop + 0.2, frontEdge + 0.2]} size={[width + 0.7, 0.4, 0.2]} color={cream} />
      <Box at={[0, roofTop + 0.2, centerZ - 1]} size={[16, 0.24, 26]} color="#769caf" />
      {[-6, -3, 0, 3, 6].map((x) => (
        <Box key={x} at={[x, roofTop + 0.42, centerZ - 1]} size={[0.1, 0.1, 26]} color="#e0d8c7" />
      ))}
    </>
  );
}

function InteriorShell() {
  const { width, depth, centerZ, backEdge } = MALL_COMPLEX;
  return (
    <>
      <Box at={[0, 1.62, backEdge + 0.1]} size={[width, 3.24, 0.2]} color={cream} />
      <Box at={[-18.4, 1.1, centerZ]} size={[0.2, 2.2, depth]} color={travertine} />
      <Box at={[18.4, 0.47, centerZ]} size={[0.2, 0.94, depth]} color={travertine} />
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

function RetailFloor() {
  const y = MALL_LEVELS[0].y;
  const [backCounter, carStage, sideCounter, laptopIsland, displayCase] =
    mallShopFixtures.electronics;
  return (
    <>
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

function BackSections() {
  return (
    <group position={[0, 0, MALL_BACK_SHIFT_Z]}>
      <FoodCourt y={MALL_LEVELS[0].y} />
      <FashionShop y={MALL_LEVELS[0].y} />
      <ArcadeLounge y={MALL_LEVELS[0].y} />
    </group>
  );
}

export const OsunMallComplexScene = memo(function OsunMallComplexScene({
  exterior,
  onWalk,
  onVisit,
}: {
  exterior: boolean;
  onWalk: (point: WalkPoint) => void;
  onVisit: (id: MallStop) => void;
}) {
  return (
    <>
      <color attach="background" args={[exterior ? "#c6d6d0" : "#dcd3c0"]} />
      <hemisphereLight args={["#fff2d8", "#776258", 1.96]} />
      <directionalLight position={[-11, 27, 17]} intensity={1.4} color="#ffe9c3" />
      <Floor active onWalk={onWalk} />
      <Parking onVisit={onVisit} active />
      <RetailFloor />
      <BackSections />
      {!exterior && <InteriorShell />}
      {exterior && <Exterior />}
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
    const zoom = (exterior ? 2.1 : 1.06) * Math.max(1, (exterior ? 0.97 : 0.71) / ratio);
    target.current.set(
      player[0] * (exterior ? 0.23 : 0.52),
      exterior ? 7.3 : player[1] + 1.2,
      exterior ? -4 : player[2] * 0.53,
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
