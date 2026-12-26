import {
  FISH_DEPOT_NAME,
  fishDepot,
  type FishDepotDoor,
  type FishDepotStop,
} from "@/game/fish-depot";
import type { WalkPoint } from "@/game/grid-walk-path";
import type { DepotFixture, DepotPoint } from "@/game/wholesale-depot";
import { Block } from "./WholesaleDepotScene";
import { CanvasLabel } from "./CanvasLabel";
import { depotTap as tap } from "./depot-tap";
import { WorldInstances, type WorldInstance } from "./WorldScene";

const navy = "#313449";
const ochre = "#c8a353";
const terracotta = "#a5654b";
const green = "#637f6a";
const metal = "#b8c0c2";
const blue = "#275a92";
const cream = "#ebe8de";
const { x, width, front, back } = fishDepot;
const depth = front - back;
const mid = (front + back) / 2;
const eave = 3.45;
const left = x - width / 2;
const right = x + width / 2;

function FishCrate({ at, iced = true }: { at: DepotPoint; iced?: boolean }) {
  const fill = iced ? "#c7dce1" : "#345469";
  return (
    <group position={at}>
      <Block at={[0, 0.098, 0]} size={[0.69, 0.19, 0.51]} color={blue} />
      <Block at={[0, 0.19, 0]} size={[0.59, 0.035, 0.41]} color={fill} />
      {iced &&
        [0, 1, 2, 3].map((i) => (
          <group
            key={i}
            position={[(i - 1.5) * 0.13, 0.224, 0]}
            rotation-y={(i % 2 ? -1 : 1) * 0.21}
          >
            <mesh scale={[0.047, 0.024, 0.133]}>
              <sphereGeometry args={[1, 7, 5]} />
              <meshStandardMaterial
                color={i % 2 ? "#566e7b" : "#8b9b9d"}
                metalness={0.21}
                roughness={0.54}
              />
            </mesh>
            <mesh position={[0, 0, -0.13]} rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.031, 0.057, 3]} />
              <meshStandardMaterial color="#5d6d78" />
            </mesh>
          </group>
        ))}
    </group>
  );
}

function StackedCrates({ fixture }: { fixture: DepotFixture }) {
  return (
    <group position={[fixture.x, 0, fixture.z]}>
      <Block at={[0, 0.075, 0]} size={[fixture.width, 0.15, fixture.depth]} color="#95775a" />
      {[0.15, 0.35, 0.55].map((y) => (
        <FishCrate key={y} at={[0, y, 0]} iced={y > 0.5} />
      ))}
    </group>
  );
}

function DepotRoof() {
  const angle = Math.atan2(1.05, width / 2);
  const panelWidth = Math.hypot(width / 2 + 0.22, 1.09);
  return (
    <>
      {[-1, 1].map((side) => (
        <group
          key={side}
          position={[x + (side * width) / 4, eave + 0.525, mid]}
          rotation-z={-side * angle}
        >
          <Block at={[0, 0, 0]} size={[panelWidth, 0.12, depth + 0.6]} color={metal} />
          <WorldInstances
            tone="wall"
            color="#9ca7aa"
            castShadow={false}
            items={Array.from({ length: 30 }, (_, i): WorldInstance => ({
              position: [(i / 29 - 0.5) * (panelWidth - 0.1), 0.078, 0],
              scale: [0.026, 0.05, depth + 0.58],
            }))}
          />
          {[-1, 1].map((end) => (
            <Block
              key={end}
              at={[0, -0.014, end * (depth / 2 + 0.23)]}
              size={[panelWidth, 0.22, 0.19]}
              color={green}
            />
          ))}
        </group>
      ))}
      <Block at={[x, 4.53, mid]} size={[0.21, 0.13, depth + 0.65]} color={green} />
    </>
  );
}

function AnnexDoor({
  door,
  open,
  onDoor,
}: {
  door: FishDepotDoor;
  open: boolean;
  onDoor: () => void;
}) {
  const market = door === "market";
  return (
    <group
      position={market ? [x, 0, front] : [right, 0, 2.9]}
      rotation-y={market ? 0 : Math.PI / 2}
      onClick={tap(onDoor)}
    >
      <Block at={[0, 2.87, 0]} size={[3.04, 0.24, 0.24]} color={market ? ochre : metal} />
      {[-1, 1].map((side) => (
        <Block key={side} at={[side * 1.48, 1.4, 0]} size={[0.16, 2.8, 0.22]} color={navy} />
      ))}
      {market ? (
        [-1, 1].map((side) => (
          <group key={side} position-x={side * (open ? 2.05 : 0.7)}>
            <Block at={[0, 1.395, 0.07]} size={[1.37, 2.77, 0.12]} color={navy} />
            <Block at={[-side * 0.5, 1.34, 0.16]} size={[0.07, 0.24, 0.07]} color={metal} />
          </group>
        ))
      ) : (
        <group position-y={open ? 2.53 : 0} scale-y={open ? 0.08 : 1}>
          <Block at={[0, 1.4, 0.04]} size={[2.78, 2.76, 0.14]} color={metal} />
          {Array.from({ length: 11 }, (_, i) => (
            <Block
              key={i}
              at={[0, 0.16 + i * 0.235, 0.13]}
              size={[2.78, 0.028, 0.037]}
              color="#8b969d"
            />
          ))}
        </group>
      )}
    </group>
  );
}

function RefrigeratedTruck() {
  const { x, z } = fishDepot.truck;
  return (
    <group position={[x, 0, z]}>
      <Block at={[-0.8, 1.73, 0]} size={[4.2, 2.04, 2.1]} color="#e1e5df" />
      <Block at={[1.98, 1.15, 0]} size={[1.35, 1.42, 2.05]} color={terracotta} />
      <Block at={[2.67, 1.47, 0]} size={[0.053, 0.56, 1.72]} color="#4a606e" />
      <Block at={[-2.91, 2.2, 0]} size={[0.08, 0.48, 1.35]} color="#a9b8b9" />
      {[-1.95, 1.96].flatMap((axle) =>
        [-1.04, 1.04].map((wheel) => (
          <mesh key={`${axle}-${wheel}`} position={[axle, 0.38, wheel]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.37, 0.37, 0.24, 12]} />
            <meshStandardMaterial color="#282c2f" />
          </mesh>
        )),
      )}
    </group>
  );
}

function MarketStalls() {
  const { x, z } = fishDepot.marketStalls;
  return (
    <group position={[x, 0, z]}>
      {[-2.55, 0, 2.55].map((x) => (
        <group key={x} position-x={x}>
          <Block at={[0, 0.82, 0]} size={[2.1, 0.14, 0.92]} color="#8a6b4c" />
          <Block at={[0, 2.38, 0]} size={[2.56, 0.12, 1.74]} color={metal} />
          {[-1.08, 1.08].map((side) => (
            <Block key={side} at={[side, 1.17, 0.38]} size={[0.11, 2.34, 0.11]} color="#6b5d4d" />
          ))}
          {[-0.64, 0, 0.64].map((stack) => (
            <FishCrate key={stack} at={[stack, 0.9, 0]} iced={x !== 0} />
          ))}
        </group>
      ))}
    </group>
  );
}

function Exterior() {
  return (
    <>
      <Block at={[17.5, -0.15, 5.8]} size={[23.1, 0.27, 16.1]} color="#b7aea0" />
      <Block at={[x, -0.04, mid]} size={[width + 0.5, 0.16, depth + 0.55]} color="#afafa7" />
      <Block at={[x, 1.69, back]} size={[width, 3.38, 0.2]} color={ochre} />
      <Block at={[left, 1.69, mid]} size={[0.2, 3.38, depth]} color={ochre} />
      {[x - 3.64, x + 3.64].map((fx) => (
        <group key={fx} position-x={fx}>
          <Block at={[0, 1.42, front]} size={[4.15, 2.84, 0.22]} color={ochre} />
          <Block at={[0, 0.51, front + 0.03]} size={[4.15, 1.03, 0.25]} color={terracotta} />
        </group>
      ))}
      <Block at={[right, 1.42, -1.65]} size={[0.22, 2.84, 6.25]} color={ochre} />
      <Block at={[right, 1.42, 5.18]} size={[0.22, 2.84, 1.6]} color={terracotta} />
      <Block at={[right, 0.46, -1.65]} size={[0.25, 0.92, 6.25]} color={navy} />
      <Block at={[right, 3.12, mid]} size={[0.24, 0.67, depth]} color={navy} />
      <Block at={[x, 3.12, front + 0.06]} size={[width + 0.1, 0.7, 0.26]} color={navy} />
      <CanvasLabel
        text={FISH_DEPOT_NAME.toUpperCase()}
        position={[x, 3.17, front + 0.204]}
        fontSize={1.05}
        color="#f4cc76"
      />
      <DepotRoof />
      <Block at={[x, 0.005, 6.76]} size={[3.05, 0.035, 1.5]} color={cream} />
      <Block at={[22.7, 0.006, 2.9]} size={[2.25, 0.036, 2.98]} color={cream} />
      <Block at={[22.8, 3.16, 2.9]} size={[2.14, 0.16, 3.25]} color="#7b8a84" />
      <MarketStalls />
      <RefrigeratedTruck />
      {fishDepot.yardStock.map((fixture) => (
        <StackedCrates key={fixture.x} fixture={fixture} />
      ))}
    </>
  );
}

function ColdRoom({ onVisit }: { onVisit: () => void }) {
  return (
    <group onClick={tap(onVisit)}>
      {fishDepot.freezer.slice(0, 3).map(({ x, z, width, depth }) => (
        <group key={`${x}-${z}`}>
          <Block at={[x, 1.28, z]} size={[width, 2.55, depth]} color="#8fb0bf" opacity={0.25} />
          {[-1, 1].map((side) => (
            <Block
              key={side}
              at={[x, side < 0 ? 0.045 : 2.53, z]}
              size={[width + 0.035, 0.09, depth + 0.035]}
              color="#6f8993"
            />
          ))}
        </group>
      ))}
      <Block at={[16.6, 1.15, -2.32]} size={[0.08, 2.3, 0.08]} color="#6d8d9d" />
      <Block at={[16.6, 2.42, -2.82]} size={[0.11, 0.17, 1.15]} color="#6d8d9d" />
      <Block at={[16.04, 1.17, -2.32]} size={[1.15, 2.33, 0.055]} color="#afd1dd" opacity={0.22} />
      {[-1, 0, 1].map((i) => (
        <group key={i} position={[13.55 + i * 1.35, 0, -4.03]}>
          <Block at={[0, 0.49, 0]} size={[1.24, 0.97, 0.91]} color="#c9dde2" />
          <Block at={[0, 1.005, 0]} size={[1.29, 0.065, 0.95]} color="#eff3f2" />
          <Block at={[0, 0.9, 0.47]} size={[0.16, 0.06, 0.07]} color="#75868d" />
        </group>
      ))}
      <CanvasLabel text="COLD ROOM" position={[14, 2.8, -2.17]} fontSize={0.62} />
    </group>
  );
}

function Interior({
  onWalk,
  onVisit,
}: {
  onWalk: (point: WalkPoint) => void;
  onVisit: (stop: FishDepotStop) => void;
}) {
  const { counter, displays, pallets, utility } = fishDepot;
  return (
    <>
      <mesh position={[x, -0.08, mid]} onClick={tap(({ point }) => onWalk([point.x, point.z]))}>
        <boxGeometry args={[width, 0.16, depth]} />
        <meshStandardMaterial color="#d9d7cc" />
      </mesh>
      <Block at={[x, 1.48, back]} size={[width, 2.96, 0.16]} color={cream} />
      <Block at={[left, 1.48, mid]} size={[0.16, 2.96, depth]} color={cream} />
      <Block at={[left + 0.08, 0.43, mid]} size={[0.13, 0.86, depth]} color={terracotta} />
      <Block at={[right, 1.48, -1.65]} size={[0.17, 2.96, 6.25]} color={cream} />
      {utility.slice(0, 2).map(({ x, z, width, depth }) => (
        <Block key={z} at={[x, 1.38, z]} size={[width, 2.77, depth]} color={cream} />
      ))}
      <Block at={[20.45, 1.12, -1.76]} size={[0.88, 2.24, 0.065]} color={terracotta} />
      <Block at={[21.03, 0.91, -3.7]} size={[0.85, 0.19, 1]} color={metal} />
      <ColdRoom onVisit={() => onVisit("cold")} />
      <group position={[counter.x, 0, counter.z]} onClick={tap(() => onVisit("orders"))}>
        <Block at={[0, 0.51, 0]} size={[counter.width, 1.02, counter.depth]} color="#8a9599" />
        <Block
          at={[0, 1.04, 0]}
          size={[counter.width + 0.09, 0.08, counter.depth + 0.1]}
          color="#e4e8e4"
        />
        <Block at={[0, 1.12, 0.88]} size={[0.56, 0.11, 0.58]} color={metal} />
        <Block at={[-0.21, 1.33, 0.88]} size={[0.16, 0.28, 0.32]} color={navy} />
        <Block at={[-0.18, 1.25, -0.78]} size={[0.18, 0.34, 0.54]} color={navy} />
      </group>
      {displays.map(({ x, z, width, depth }) => (
        <group key={x} position={[x, 0, z]} onClick={tap(() => onVisit("display"))}>
          <Block at={[0, 0.44, 0]} size={[width, 0.88, depth]} color="#aab5b6" />
          <Block at={[0, 0.9, 0]} size={[width, 0.06, depth]} color="#6b828c" />
          {Array.from({ length: 7 }, (_, i) => (
            <FishCrate key={i} at={[0, 0.93, (i - 3) * 0.625]} />
          ))}
        </group>
      ))}
      <group onClick={tap(() => onVisit("dispatch"))}>
        {pallets.map((fixture) => (
          <StackedCrates key={fixture.z} fixture={fixture} />
        ))}
      </group>
      <Block at={[19.05, 0.006, 2.9]} size={[4.55, 0.014, 0.048]} color={ochre} />
      <Block at={[18.48, 0.006, 0.82]} size={[0.048, 0.014, 4.18]} color={ochre} />
    </>
  );
}

export function FishDepotScene({
  inside,
  openDoor,
  onDoor,
  onVisit,
  onWalk,
}: {
  inside: boolean;
  openDoor: FishDepotDoor | null;
  onDoor: (door: FishDepotDoor) => void;
  onVisit: (stop: FishDepotStop) => void;
  onWalk: (point: WalkPoint) => void;
}) {
  return (
    <>
      {inside ? (
        <Interior onWalk={onWalk} onVisit={onVisit} />
      ) : (
        <>
          <Exterior />
          <mesh
            position={[17.7, 0.022, 7.15]}
            onClick={tap(({ point }) => onWalk([point.x, point.z]))}
          >
            <boxGeometry args={[16.6, 0.017, 11.4]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </>
      )}
      <AnnexDoor door="market" open={openDoor === "market"} onDoor={() => onDoor("market")} />
      <AnnexDoor door="dispatch" open={openDoor === "dispatch"} onDoor={() => onDoor("dispatch")} />
    </>
  );
}
