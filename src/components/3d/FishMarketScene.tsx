import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useRef } from "react";
import { MathUtils, Vector3, type Group } from "three";
import { CanvasLabel } from "./CanvasLabel";
import { WorldVehicles, WorldInstances, WorldTrees, type WorldInstance } from "./WorldScene";
import {
  FISH_MARKET,
  fishMarketFixtures,
  fishMarketPlanters,
  type FishMarketFixture,
} from "@/game/fish-market-lot";
import type { WalkPoint } from "@/game/grid-walk-path";

type Point = [number, number, number];
const wood = "#ae845f";
const terracotta = "#b77d62";
const green = "#587a68";
const chalk = "#e8ddc8";
const steel = "#a6b6b6";
const glass = "#94bdc4";
const ink = "#3e5050";

function Block({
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
        roughness={0.81}
        transparent={alpha < 1}
        opacity={alpha}
        depthWrite={alpha === 1}
      />
    </mesh>
  );
}
function tap(action: () => void) {
  return (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta < 6) action();
  };
}
function Gate({ closed, onDoor }: { closed: boolean; onDoor: () => void }) {
  const gate = useRef<Group>(null);
  useFrame(({ invalidate }, delta) => {
    if (!gate.current) return;
    const target = closed ? 1 : 0.02;
    gate.current.scale.y = MathUtils.damp(gate.current.scale.y, target, 13, delta);
    if (Math.abs(gate.current.scale.y - target) > 0.003) invalidate();
  });
  return (
    <group position={[0, 0, FISH_MARKET.front]} onClick={tap(onDoor)}>
      <mesh position={[0, 1.4, 0]}>
        <boxGeometry args={[3.12, 2.8, 0.12]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <Block at={[0, 3.1, 0]} size={[3.55, 0.26, 0.32]} color={green} />
      {[-1.62, 1.62].map((x) => (
        <Block key={x} at={[x, 1.48, 0]} size={[0.16, 2.98, 0.22]} color={green} />
      ))}
      <group ref={gate} position-y={2.77} scale-y={closed ? 1 : 0.02}>
        <Block at={[0, -1.36, 0]} size={[3.1, 2.72, 0.12]} color={green} />
        {Array.from({ length: 10 }, (_, i) => (
          <Block
            key={i}
            at={[0, -0.11 - i * 0.275, 0.075]}
            size={[3.11, 0.044, 0.03]}
            color="#779181"
          />
        ))}
      </group>
    </group>
  );
}
const tileGrout: WorldInstance[] = [];
for (let i = 1; i < 18; i++)
  tileGrout.push({ position: [-9 + i, 0.016, 0], scale: [0.019, 0.016, 12] });
for (let i = 1; i < 12; i++)
  tileGrout.push({ position: [0, 0.016, -6 + i], scale: [18, 0.016, 0.019] });
const woodSlats: WorldInstance[] = Array.from({ length: 47 }, (_, i) => ({
  position: [(i - 23) * 0.37, 3.53, 6.145],
  scale: [0.025, 0.72, 0.029],
}));
const awningTiles: WorldInstance[] = [];
for (const center of [-5.08, 5.08]) {
  for (let i = 0; i < 24; i++)
    awningTiles.push({
      position: [center + (i - 11.5) * 0.26, 2.95, 6.6],
      scale: [0.21, 0.12, 1.29],
    });
}
function Crates({ at }: { at: Point }) {
  return (
    <group position={at}>
      {[0, 0.34].map((y) => (
        <group key={y} position-y={y}>
          <Block at={[0, 0.15, 0]} size={[0.99, 0.3, 0.76]} color={wood} />
          {[0.07, 0.22].map((y) => (
            <Block key={y} at={[0, y, 0.386]} size={[0.99, 0.025, 0.025]} color="#816348" />
          ))}
        </group>
      ))}
    </group>
  );
}
function Yard() {
  return (
    <>
      <Block at={[0, -0.2, -0.3]} size={[25.4, 0.33, 27]} color="#aeaa99" />
      <Block at={[0, -0.22, 14.1]} size={[28, 0.34, 2.1]} color="#626b68" />
      <Block at={[0, 0.008, -9.54]} size={[19.32, 0.09, 6.9]} color="#787d76" />
      <Block at={[0, 0.79, -13.32]} size={[19.65, 1.58, 0.2]} color={green} />
      {[-9.75, 9.75].map((x) => (
        <Block key={x} at={[x, 0.79, -9.58]} size={[0.23, 1.58, 7.59]} color={green} />
      ))}
      <Block at={[-6.1, 1.16, -10.6]} size={[4.91, 2.32, 3.51]} color={wood} />
      <Block at={[-6.1, 2.39, -10.6]} size={[5.07, 0.22, 3.71]} color={green} />
      <Block at={[-6.1, 1.03, -8.81]} size={[2.52, 1.95, 0.06]} color={ink} />
      <CanvasLabel text="DELIVERIES" position={[-6.1, 2.19, -8.766]} fontSize={0.49} />
      {[-2.8, -1.72, 7.65].map((x, i) => (
        <Crates key={x} at={[x, 0.053, -10.7 + (i % 2) * 0.66]} />
      ))}
      <WorldVehicles
        positions={[
          [3.1, -9.72, Math.PI / 2],
          [10.48, 4.52, Math.PI / 2],
        ]}
        size={3.8}
        colorOffset={2}
      />
    </>
  );
}
function Exterior() {
  return (
    <>
      <Yard />
      <Block at={[0, 4.04, 0]} size={[18.39, 0.26, 12.35]} color={chalk} />
      <Block at={[0, 4.23, 6.06]} size={[18.32, 0.23, 0.14]} color={green} />
      <Block at={[0, 4.23, -6.04]} size={[18.32, 0.23, 0.14]} color={green} />
      {[-9.07, 9.07].map((x) => (
        <Block key={x} at={[x, 4.23, 0]} size={[0.14, 0.23, 12.2]} color={green} />
      ))}
      {[-5.7, 2.1, 6.4].map((x, i) => (
        <Block
          key={x}
          at={[x, 4.22 + i * 0.08, -2.1 + i * 0.44]}
          size={[1.68, 0.39, 1.1]}
          color={i === 1 ? glass : steel}
        />
      ))}
      <Block at={[0, 3.54, 6]} size={[18.15, 0.82, 0.24]} color={wood} />
      <WorldInstances items={woodSlats} tone="wall" color="#82694e" castShadow={false} />
      <CanvasLabel text="FISH MARKET" position={[0, 3.57, 6.17]} fontSize={0.89} />
      <WorldInstances items={awningTiles} tone="wall" color={terracotta} castShadow={false} />
      {[-5.15, 5.15].map((x) => (
        <group key={x} position={[x, 1.45, 6.003]}>
          <Block at={[0, 0, 0]} size={[7.16, 2.79, 0.22]} color={wood} />
          <Block at={[0, 0.09, 0.12]} size={[6.39, 1.97, 0.14]} color={green} />
          <Block at={[0, 0.09, 0.21]} size={[6.18, 1.75, 0.078]} color={glass} />
          {[-1.54, 0, 1.54].map((x) => (
            <Block key={x} at={[x, 0.09, 0.267]} size={[0.09, 1.78, 0.12]} color={green} />
          ))}
        </group>
      ))}
      <Block at={[0, 1.96, -6]} size={[18, 3.91, 0.23]} color={wood} />
      {[-9, 9].map((x) => (
        <Block key={x} at={[x, 1.96, 0]} size={[0.23, 3.91, 12]} color={wood} />
      ))}
      {fishMarketPlanters.map(({ x, z, width, depth }) => (
        <group key={x}>
          <Block at={[x, 0.16, z]} size={[width, 0.32, depth]} color={green} />
          <Block at={[x, 0.37, 8.1]} size={[2.55, 0.16, 0.68]} color={wood} />
          {[-0.95, 0.95].map((dx) => (
            <Block key={dx} at={[x + dx, 0.18, 8.1]} size={[0.13, 0.35, 0.53]} color={ink} />
          ))}
        </group>
      ))}
      <WorldTrees
        positions={fishMarketPlanters.map(({ x, z }) => ({
          position: [x, z],
          height: 1.55,
          canopyScale: 1.29,
        }))}
      />
      <Block at={[-3.65, 1.09, 9.75]} size={[1.05, 2.18, 0.38]} color={green} />
      <CanvasLabel text="07:00–19:00" position={[-3.65, 1.46, 9.96]} fontSize={0.26} />
    </>
  );
}
const freshStock: WorldInstance[] = [];
const smokedStock: WorldInstance[] = [];
for (let i = 0; i < 10; i++) {
  for (const side of [-1, 1]) {
    freshStock.push({ position: [side * 0.38, 1.08, (i - 4.5) * 0.48], scale: [0.48, 0.105, 0.2] });
    smokedStock.push({
      position: [side * 0.33, 1.07, (i - 4.5) * 0.425],
      scale: [0.43, 0.1, 0.23],
    });
  }
}
function fishTails(stock: readonly WorldInstance[]): WorldInstance[] {
  return stock.map(({ position: [x, y, z] }, index) => ({
    position: [x + (index % 2 ? 0.21 : -0.21), y - 0.014, z],
    rotation: index % 2 ? 0.31 : -0.31,
    scale: [0.15, 0.06, 0.15],
  }));
}
const freshTails = fishTails(freshStock);
const smokedTails = fishTails(smokedStock);
const crushedIce: WorldInstance[] = Array.from({ length: 44 }, (_, i) => ({
  position: [((i % 7) - 3) * 0.19, 1.044, (Math.floor(i / 7) - 3) * 0.66 + (i % 2) * 0.13],
  rotation: i * 0.62,
  scale: [0.13, 0.055, 0.13],
}));

function DisplayFish({ smoked }: { smoked: boolean }) {
  const color = smoked ? "#77513f" : "#6d8fa2";
  return (
    <>
      {!smoked && (
        <WorldInstances items={crushedIce} tone="wall" color="#eff7f4" castShadow={false} />
      )}
      <WorldInstances
        items={smoked ? smokedStock : freshStock}
        tone="wall"
        shape="sphere"
        color={color}
        castShadow={false}
      />
      <WorldInstances
        items={smoked ? smokedTails : freshTails}
        tone="wall"
        color={color}
        castShadow={false}
      />
    </>
  );
}
function MarketFixture({ item }: { item: FishMarketFixture }) {
  if (item.id === "wash")
    return (
      <>
        <Block at={[0, 0.051, 0]} size={[item.width, 0.11, item.depth]} color={green} />
        <Block at={[0, 0.55, 0]} size={[2.54, 1.05, 0.85]} color={steel} />
        {[-0.66, 0.66].map((x) => (
          <group key={x}>
            <Block at={[x, 1.09, 0]} size={[0.93, 0.038, 0.59]} color={ink} />
            <Block at={[x, 1.28, -0.32]} size={[0.068, 0.35, 0.072]} color={glass} />
            <Block at={[x, 1.45, -0.22]} size={[0.071, 0.06, 0.23]} color={steel} />
          </group>
        ))}
        <CanvasLabel text="WASH-DOWN" position={[0, 1.82, 0.57]} fontSize={0.43} color={ink} />
      </>
    );
  if (item.id === "scale")
    return (
      <>
        <Block at={[0, 0.52, 0]} size={[item.width, 1.04, item.depth]} color={green} />
        <Block
          at={[0, 1.08, 0]}
          size={[item.width + 0.09, 0.14, item.depth + 0.07]}
          color={chalk}
        />
        <Block at={[0.46, 1.21, -0.06]} size={[0.59, 0.17, 0.57]} color={ink} />
        <Block at={[0.46, 1.36, -0.06]} size={[0.49, 0.1, 0.47]} color={steel} />
        <CanvasLabel text="WEIGHING COUNTER" position={[0, 0.61, 0.604]} fontSize={0.45} />
      </>
    );
  const smoked = item.id === "smoked";
  return (
    <>
      <Block at={[0, 0.45, 0]} size={[item.width, 0.9, item.depth]} color={wood} />
      <Block at={[0, 0.925, 0]} size={[item.width + 0.1, 0.16, item.depth + 0.09]} color={steel} />
      <Block
        at={[0, 1.012, 0]}
        size={[item.width - 0.2, 0.04, item.depth - 0.23]}
        color={smoked ? "#b99a74" : "#d5edef"}
      />
      <DisplayFish smoked={smoked} />
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[side * (item.width / 2 + 0.001), 1.055, 0]}
          size={[0.105, 0.2, item.depth]}
          color={steel}
        />
      ))}
      <CanvasLabel
        text={item.label.toUpperCase()}
        position={[0, 0.61, item.depth / 2 + 0.058]}
        fontSize={0.41}
      />
    </>
  );
}

function Hall({ onVisit }: { onVisit: (item: FishMarketFixture) => void }) {
  return (
    <>
      <Block at={[0, 1.44, -6]} size={[18, 2.9, 0.2]} color={chalk} />
      {[-9, 9].map((x) => (
        <Block key={x} at={[x, 0.23, 0]} size={[0.22, 0.46, 12]} color={green} />
      ))}
      {[-5.32, 5.32].map((x) => (
        <Block key={x} at={[x, 0.22, 6]} size={[7.3, 0.44, 0.23]} color={green} />
      ))}
      <WorldInstances items={tileGrout} tone="wall" color="#af8c78" castShadow={false} />
      {[-2.98, 2.93].map((x) => (
        <Block key={x} at={[x, 0.03, 0.11]} size={[0.12, 0.042, 7.57]} color="#617675" />
      ))}
      <Block at={[0, 0.91, -2.94]} size={[17.8, 1.82, 0.15]} color={green} />
      <Block at={[0, 1.52, -2.835]} size={[16.6, 0.81, 0.09]} color={glass} alpha={0.51} />
      <CanvasLabel
        text="COLD STORE • STAFF ONLY"
        position={[0, 2.14, -2.82]}
        fontSize={0.59}
        color={ink}
      />
      {[-5.4, -2.2, 1, 4.2, 7.35].map((x) => (
        <group key={x} position={[x, 0, -5.14]}>
          <Block at={[0, 1.14, 0]} size={[2.38, 2.28, 1.17]} color={steel} />
          <Block at={[0, 1.17, 0.594]} size={[0.06, 2.12, 0.035]} color={ink} />
          {[-0.2, 0.2].map((dx) => (
            <Block key={dx} at={[dx, 1.2, 0.637]} size={[0.07, 0.34, 0.08]} color={ink} />
          ))}
        </group>
      ))}
      {fishMarketFixtures.map((item) => (
        <group key={item.id} position={[item.x, 0, item.z]} onClick={tap(() => onVisit(item))}>
          <MarketFixture item={item} />
        </group>
      ))}
    </>
  );
}

export function FishMarketScene({
  inHall,
  closed,
  onDoor,
  onWalk,
  onVisit,
}: {
  inHall: boolean;
  closed: boolean;
  onDoor: () => void;
  onWalk: (point: WalkPoint) => void;
  onVisit: (item: FishMarketFixture) => void;
}) {
  return (
    <>
      <color attach="background" args={[inHall ? "#e7d7c3" : "#d4e0d6"]} />
      <hemisphereLight args={["#fff1da", "#839b95", 2.1]} />
      <directionalLight position={[-10, 18, 13]} intensity={1.57} color="#fff0d6" />
      <mesh
        position={[0, -0.09, inHall ? 0 : 9.5]}
        onClick={(event) => {
          event.stopPropagation();
          if (event.delta < 6) onWalk([event.point.x, event.point.z]);
        }}
      >
        <boxGeometry args={inHall ? [18, 0.18, 12] : [20, 0.18, 7]} />
        <meshStandardMaterial color={inHall ? "#c89f88" : "#b7aea0"} />
      </mesh>
      {inHall ? <Hall onVisit={onVisit} /> : <Exterior />}
      <Gate closed={closed && !inHall} onDoor={onDoor} />
    </>
  );
}

export function FishMarketCamera({
  inHall,
  inDepot = false,
  player,
  wide,
}: {
  inHall: boolean;
  inDepot?: boolean;
  player: Point;
  wide: boolean;
}) {
  const focus = useRef(new Vector3());
  const target = useRef(new Vector3());
  const eye = useRef(new Vector3());
  const first = useRef(true);
  useFrame(({ camera, size, invalidate }, delta) => {
    const portrait = Math.max(1, 0.98 / Math.max(0.3, size.width / size.height));
    const zoom = (inDepot ? 0.83 : inHall ? 1 : wide ? 2.05 : 1.51) * portrait;
    target.current.set(
      inDepot ? 16 + (player[0] - 16) * 0.24 : wide ? 6 : player[0] * (inHall ? 0.33 : 0.76),
      inHall || inDepot ? 0.71 : 1.16,
      inHall || inDepot ? player[2] * 0.34 : 1.18 + (wide ? 0 : (player[2] - 10) * 0.22),
    );
    const blend =
      first.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : 1 - Math.exp(-7 * Math.min(delta, 0.1));
    focus.current.lerp(target.current, blend);
    eye.current.set(9.4 * zoom, 14.2 * zoom, 15.7 * zoom).add(focus.current);
    camera.position.lerp(eye.current, blend);
    camera.lookAt(focus.current);
    first.current = false;
    if (
      focus.current.distanceToSquared(target.current) +
        camera.position.distanceToSquared(eye.current) >
      0.0002
    )
      invalidate();
  });
  return null;
}
