import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useRef } from "react";
import { MathUtils, Vector3, type Group } from "three";
import { CanvasLabel } from "./CanvasLabel";
import { WorldVehicles, WorldInstances, WorldTrees, type WorldInstance } from "./WorldScene";
import {
  FUEL_AND_GO,
  fuelIslands,
  fuelPlanters,
  fuelParking,
  martFixtures,
  type MartFixture,
} from "@/game/fuel-and-go-lot";
import type { WalkPoint } from "@/game/grid-walk-path";

type Point = [number, number, number];
const emerald = "#32675a";
const wood = "#aa7853";
const stone = "#e1d1b9";
const asphalt = "#535d60";
const glass = "#8bb5ba";
const ink = "#283b3a";
const paint = "#e8c47d";

function Block({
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
        roughness={0.82}
        transparent={opacity < 1}
        opacity={opacity}
        depthWrite={opacity === 1}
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

function Doors({ open, onDoor }: { open: boolean; onDoor: () => void }) {
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  useFrame(({ invalidate }, delta) => {
    if (!left.current || !right.current) return;
    const target = open ? 1.25 : 0;
    const offset = MathUtils.damp(right.current.position.x - 0.68, target, 14, delta);
    left.current.position.x = -0.68 - offset;
    right.current.position.x = 0.68 + offset;
    if (Math.abs(offset - target) > 0.003) invalidate();
  });
  return (
    <group position={[0, 0, FUEL_AND_GO.entrance]} onClick={tap(onDoor)}>
      <Block at={[0, 2.61, 0]} size={[2.86, 0.19, 0.23]} color={emerald} />
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? left : right} position={[side * 0.68, 1.27, 0]}>
          <Block at={[0, 0, 0]} size={[1.32, 2.48, 0.13]} color={emerald} />
          <Block at={[0, 0.04, 0.075]} size={[1.09, 2.08, 0.04]} color={glass} opacity={0.84} />
          <Block at={[-side * 0.48, -0.12, 0.13]} size={[0.06, 0.27, 0.08]} color={ink} />
        </group>
      ))}
    </group>
  );
}

const solar: WorldInstance[] = [];
const solarStrips: WorldInstance[] = [];
for (const z of [2.34, 4.17]) {
  for (let column = 0; column < 10; column++) {
    const x = -7.17 + column * 1.58;
    solar.push({ position: [x, 4.56, z], scale: [1.45, 0.07, 1.55] });
    for (const offset of [-0.48, 0, 0.48])
      solarStrips.push({ position: [x + offset, 4.603, z], scale: [0.021, 0.012, 1.47] });
  }
}
const laneLines: WorldInstance[] = [-7.35, 7.35].flatMap((x) =>
  [-1, 1.6, 4.2, 6.8, 9.4].map((z) => ({ position: [x, 0.007, z], scale: [0.08, 0.025, 1.3] })),
);
const crossingLines: WorldInstance[] = Array.from({ length: 6 }, (_, i) => ({
  position: [0, 0.013, -2.75 + i * 0.51],
  scale: [2.65, 0.03, 0.22],
}));

function Canopy() {
  return (
    <>
      <Block at={[0, 4.34, 3.23]} size={[16.76, 0.37, 5.21]} color={emerald} />
      <Block at={[0, 4.49, 3.23]} size={[16.41, 0.1, 4.94]} color={stone} />
      <Block at={[0, 4.32, 5.855]} size={[16.75, 0.17, 0.045]} color={paint} />
      <CanvasLabel text="FUEL & GO" position={[0, 4.26, 5.89]} fontSize={0.39} />
      <WorldInstances items={solar} color="#365277" tone="wall" castShadow={false} />
      <WorldInstances items={solarStrips} color="#92a5aa" tone="wall" castShadow={false} />
    </>
  );
}
function Pump({ index }: { index: number }) {
  return (
    <>
      <Block at={[0, 0.105, 0]} size={[1.45, 0.21, 3.5]} color={stone} />
      <Block at={[0, 2.23, -1.09]} size={[0.4, 4.46, 0.4]} color={wood} />
      <Block at={[0, 0.96, 0.23]} size={[0.84, 1.63, 1.13]} color={emerald} />
      <Block at={[0, 1.86, 0.23]} size={[0.89, 0.17, 1.2]} color={stone} />
      <Block at={[0, 1.48, 0.805]} size={[0.56, 0.35, 0.055]} color={ink} />
      <Block at={[-0.56, 0.99, 0.22]} size={[0.08, 1.27, 0.09]} color={ink} />
      <Block at={[-0.48, 1.37, 0.48]} size={[0.16, 0.25, 0.12]} color={paint} />
      <CanvasLabel text={String(index + 1)} position={[0, 1.47, 0.842]} fontSize={0.21} />
      {[-1.51, 1.55].map((z) => (
        <Block key={z} at={[0, 0.39, z]} size={[0.16, 0.77, 0.16]} color={paint} />
      ))}
    </>
  );
}
function Exterior({ onPump }: { onPump: (index: number) => void }) {
  return (
    <>
      <Block at={[0, -0.19, -0.4]} size={[25, 0.33, 29.1]} color={asphalt} />
      <Block at={[0, -0.205, 14.1]} size={[29, 0.31, 2.18]} color="#404b51" />
      <Block at={[0, 0.007, -3.55]} size={[18.25, 0.045, 1.25]} color={stone} />
      <Block at={[0, 3.52, -9]} size={[17.35, 0.32, 10.36]} color={emerald} />
      <Block at={[0, 3.72, -9]} size={[16.85, 0.15, 9.84]} color={stone} />
      <Block at={[4.5, 3.92, -11]} size={[1.28, 0.35, 0.97]} color="#9ba299" />
      <Block at={[0, 3.09, -3.95]} size={[17, 0.61, 0.22]} color={wood} />
      <Block at={[0, 2.77, -3.7]} size={[16.9, 0.18, 0.66]} color={emerald} />
      <CanvasLabel text="FUEL & GO MINI-MART" position={[0, 3.12, -3.804]} fontSize={0.8} />
      <Block at={[0, 1.67, -14]} size={[17, 3.34, 0.23]} color={wood} />
      {[-8.5, 8.5].map((x) => (
        <Block key={x} at={[x, 1.67, -9]} size={[0.23, 3.34, 10]} color={wood} />
      ))}
      {[-4.93, 4.93].map((x) => (
        <group key={x} position={[x, 1.43, -4.01]}>
          <Block at={[0, 0, 0]} size={[6.9, 2.53, 0.14]} color={ink} />
          <Block at={[0, 0, 0.085]} size={[6.73, 2.31, 0.064]} color={glass} />
          {[-2.23, 0, 2.23].map((pos) => (
            <Block key={pos} at={[pos, 0, 0.135]} size={[0.09, 2.42, 0.16]} color={emerald} />
          ))}
        </group>
      ))}
      <Block at={[-9.87, 2.1, 10.1]} size={[1.34, 4.2, 0.23]} color={emerald} />
      <Block at={[-9.87, 3.22, 10.23]} size={[1.14, 1.27, 0.07]} color={stone} />
      <CanvasLabel text="FUEL & GO" position={[-9.87, 3.23, 10.28]} fontSize={0.28} color={ink} />
      <CanvasLabel text="MINI-MART" position={[-9.87, 1.9, 10.24]} fontSize={0.26} />
      {fuelPlanters.map(({ x, z, width, depth }) => (
        <Block key={x} at={[x, 0.16, z]} size={[width, 0.32, depth]} color={emerald} />
      ))}
      <WorldTrees
        positions={fuelPlanters.flatMap(({ x, z }) =>
          [-1.6, 1.6].map((offset) => ({
            position: [x, z + offset] as [number, number],
            height: 1.45,
            canopyScale: 1.1,
          })),
        )}
      />
      <WorldVehicles positions={fuelParking} size={3.05} colorOffset={1} />
      <WorldInstances items={laneLines} color={paint} tone="wall" castShadow={false} />
      <WorldInstances items={crossingLines} color={stone} tone="wall" castShadow={false} />
      <Canopy />
      {fuelIslands.map((pump, i) => (
        <group key={pump.id} position={[pump.x, 0, pump.z]} onClick={tap(() => onPump(i))}>
          <Pump index={i} />
        </group>
      ))}
    </>
  );
}

const products: WorldInstance[][] = [[], [], [], []];
for (let tier = 0; tier < 4; tier++) {
  for (let item = 0; item < 9; item++) {
    for (const side of [-1, 1]) {
      products[(item + tier) % products.length]!.push({
        position: [side * 0.3, 0.32 + tier * 0.34, -1.4 + item * 0.35],
        scale: [0.27, 0.24, 0.25],
      });
    }
  }
}
function MartItem({ item }: { item: MartFixture }) {
  if (item.id === "checkout")
    return (
      <>
        <Block at={[0, 0.51, 0]} size={[item.width, 1.02, item.depth]} color={wood} />
        <Block
          at={[0, 1.06, 0]}
          size={[item.width + 0.12, 0.14, item.depth + 0.08]}
          color={stone}
        />
        <Block at={[0, 0.66, 0.6]} size={[3.37, 0.48, 0.045]} color={emerald} />
        <CanvasLabel text="CHECKOUT" position={[0, 0.68, 0.65]} fontSize={0.44} />
        <Block at={[0.65, 1.37, 0.17]} size={[0.57, 0.36, 0.13]} color={ink} />
      </>
    );
  if (item.id === "drinks")
    return (
      <>
        <Block at={[0, 1.03, 0]} size={[5.4, 2.06, 1]} color={emerald} />
        {[-1.75, 0, 1.75].map((x) => (
          <group key={x} position={[x, 0, 0.505]}>
            <Block at={[0, 1.03, 0]} size={[1.56, 1.77, 0.12]} color={ink} />
            {[0.45, 0.85, 1.25, 1.65].map((y) => (
              <Block
                key={y}
                at={[0, y, 0.07]}
                size={[1.43, 0.22, 0.03]}
                color={y < 1 ? glass : paint}
              />
            ))}
            <Block at={[0, 1.03, 0.125]} size={[1.53, 1.72, 0.03]} color={glass} opacity={0.38} />
          </group>
        ))}
      </>
    );
  const colors =
    item.id === "essentials"
      ? ["#e6c48c", "#729991", "#d9d7ba", "#9673a0"]
      : ["#d98c73", "#dfb763", "#83a29d", "#d9d3bc"];
  return (
    <>
      <Block at={[0, 0.82, 0]} size={[0.19, 1.64, item.depth]} color={wood} />
      {[0.19, 0.53, 0.87, 1.21, 1.57].map((y) => (
        <Block key={y} at={[0, y, 0]} size={[1.05, 0.085, item.depth]} color={wood} />
      ))}
      {products.map((items, i) => (
        <WorldInstances key={i} items={items} color={colors[i]} tone="wall" castShadow={false} />
      ))}
    </>
  );
}

export function FuelAndGoScene({
  inMart,
  doorOpen,
  onDoor,
  onWalk,
  onPump,
  onVisit,
}: {
  inMart: boolean;
  doorOpen: boolean;
  onDoor: () => void;
  onWalk: (point: WalkPoint) => void;
  onPump: (index: number) => void;
  onVisit: (fixture: MartFixture) => void;
}) {
  return (
    <>
      <color attach="background" args={[inMart ? "#ded5c3" : "#d0ded5"]} />
      <hemisphereLight args={["#fff3dc", "#829695", 2.2]} />
      <directionalLight position={[-9, 17, 11]} intensity={1.73} color="#ffe9d1" />
      <mesh
        position={[0, -0.089, inMart ? -9 : 4.5]}
        onClick={(event) => {
          event.stopPropagation();
          if (event.delta < 6) onWalk([event.point.x, event.point.z]);
        }}
      >
        <boxGeometry args={inMart ? [17, 0.18, 10] : [23, 0.18, 17]} />
        <meshStandardMaterial color={inMart ? stone : asphalt} />
      </mesh>
      {!inMart ? (
        <Exterior onPump={onPump} />
      ) : (
        <>
          <Block at={[0, 1.48, -14]} size={[17, 2.97, 0.23]} color="#d9cfbc" />
          <Block at={[-8.5, 0.2, -9]} size={[0.21, 0.41, 10]} color={emerald} />
          <Block at={[8.5, 0.2, -9]} size={[0.21, 0.41, 10]} color={emerald} />
          {[-4.93, 4.93].map((x) => (
            <Block key={x} at={[x, 0.18, -4]} size={[6.9, 0.36, 0.23]} color={emerald} />
          ))}
          <Block at={[5.4, 1.08, -9.83]} size={[4.1, 2.16, 0.14]} color={emerald} />
          <Block at={[3.32, 0.78, -11.75]} size={[0.15, 1.56, 3.85]} color={emerald} />
          <Block at={[5.4, 1.47, -9.739]} size={[3.53, 0.96, 0.079]} color={glass} opacity={0.68} />
          <CanvasLabel
            text="STATION OFFICE"
            position={[5.4, 2.36, -9.73]}
            fontSize={0.49}
            color={ink}
          />
          <Block at={[5.61, 0.56, -12.17]} size={[2.65, 1.12, 1.1]} color={wood} />
          <Block at={[5.61, 1.3, -12.23]} size={[0.66, 0.36, 0.1]} color={ink} />
          {martFixtures.map((item) => (
            <group key={item.id} position={[item.x, 0, item.z]} onClick={tap(() => onVisit(item))}>
              <MartItem item={item} />
            </group>
          ))}
        </>
      )}
      <Doors open={doorOpen} onDoor={onDoor} />
    </>
  );
}

export function FuelAndGoCamera({
  inMart,
  player,
  wide,
}: {
  inMart: boolean;
  player: Point;
  wide: boolean;
}) {
  const focus = useRef(new Vector3());
  const target = useRef(new Vector3());
  const eye = useRef(new Vector3());
  const first = useRef(true);
  useFrame(({ camera, size, invalidate }, delta) => {
    const portrait = Math.max(1, 0.93 / Math.max(0.3, size.width / size.height));
    const scale = (inMart ? 1 : 1.63) * portrait;
    const center = inMart ? -9 : 0;
    target.current.set(
      wide ? 0 : player[0] * 0.29,
      inMart ? 0.78 : 1.76,
      center + (wide ? 0 : (player[2] - (inMart ? center : 7)) * 0.19),
    );
    const blend =
      first.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : 1 - Math.exp(-7 * Math.min(delta, 0.1));
    focus.current.lerp(target.current, blend);
    eye.current.set((inMart ? 8.9 : 10.5) * scale, 15.2 * scale, 16.7 * scale).add(focus.current);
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
