import { memo, useEffect, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Vector3 } from "three";
import { CanvasLabel } from "./CanvasLabel";
import { WorldCharacter } from "./WorldCharacter";
import { WorldInstances, WorldTrees, type WorldInstance } from "./WorldScene";
import {
  OJA_OBA_MARKET,
  ojaObaLandscaping,
  ojaObaSectors,
  ojaObaServiceBuildings,
  ojaObaStalls,
  type OjaObaSector,
} from "@/game/oja-oba-market";
import type { WalkPoint } from "@/game/grid-walk-path";

type Point = [number, number, number];
type Stall = (typeof ojaObaStalls)[number];
const wall = "#ad6b4b";
const wood = "#68452f";
const trim = "#f0c28a";
const roof: Record<OjaObaSector, string> = {
  produce: "#58734b",
  staples: "#b16b46",
  household: "#537f82",
  textiles: "#995456",
};
const displays: Record<OjaObaSector, string[]> = {
  produce: ["#dd4b2e", "#e4ad38", "#73913d", "#43654e"],
  staples: ["#cbb48b", "#b9874b", "#f1d9aa", "#945737"],
  household: ["#b06446", "#3c747a", "#b5b4a1", "#a98a55"],
  textiles: ["#2c5a80", "#e48248", "#7e3b57", "#c5a147"],
};

function Box({ at, size, color }: { at: Point; size: Point; color: string }) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.88} />
    </mesh>
  );
}

function pick(event: ThreeEvent<MouseEvent>, action: () => void) {
  event.stopPropagation();
  if (event.delta < 6) action();
}

function stallGoods(sector: OjaObaSector, colorIndex: number): WorldInstance[] {
  return ojaObaStalls
    .filter((stall) => stall.sector === sector)
    .flatMap(({ x, z }) =>
      Array.from({ length: 12 }, (_, i) => ({
        position: [
          x - 1.5 + colorIndex + ((i % 3) - 1) * 0.2,
          1.02 + (i % 2) * 0.06,
          z + 0.28 + Math.floor(i / 3) * 0.26,
        ],
        scale: sector === "textiles" ? [0.28, 0.09, 0.31] : [0.26, 0.21, 0.24],
      })),
    );
}
const sectorKeys = Object.keys(ojaObaSectors) as OjaObaSector[];
const merchandise = sectorKeys.flatMap((sector) =>
  displays[sector].map((color, index) => ({
    color,
    items: stallGoods(sector, index),
    rounded: sector === "produce" || sector === "staples",
  })),
);

const stallPosts = ojaObaStalls.flatMap(({ x, z }): WorldInstance[] =>
  [-1.84, 1.84].flatMap((dx) =>
    [-1.53, 1.53].map((dz) => ({
      position: [x + dx, 1.35, z + dz],
      scale: [0.16, 2.7, 0.16],
    })),
  ),
);
const counters = ojaObaStalls.flatMap(({ x, z }): WorldInstance[] => [
  { position: [x, 0.48, z + 0.7], scale: [3.55, 0.94, 1.34] },
  ...[-1.5, -0.5, 0.5, 1.5].map((dx): WorldInstance => ({
    position: [x + dx, 0.97, z + 0.7],
    scale: [0.92, 0.12, 1.1],
  })),
]);
const awnings = sectorKeys.map((sector) => ({
  sector,
  items: ojaObaStalls
    .filter((stall) => stall.sector === sector)
    .flatMap(({ x, z }): WorldInstance[] =>
      Array.from({ length: 19 }, (_, i) => ({
        position: [x + (i - 9) * 0.224, 2.77 + (i % 2) * 0.036, z - 0.43],
        scale: [0.225, 0.13, 3.18],
      })),
    ),
}));
const ridgePanels = ojaObaStalls.map(({ x, z }): WorldInstance => ({
  position: [x, 2.71, z - 1.05],
  scale: [4.3, 0.19, 1.76],
}));
const trees = ojaObaLandscaping.slice(0, 4).map(({ x, z }) => ({
  position: [x, z] as [number, number],
  height: 2.38,
  canopyScale: 1.42,
}));
const pavers: WorldInstance[] = Array.from({ length: 36 }, (_, row) =>
  Array.from({ length: 4 }, (_, column): WorldInstance => ({
    position: [(column - 1.5) * 1.19, 0.025, -21.6 + row * 1.25],
    scale: [1.16, 0.035, 1.22],
  })),
).flat();
const stallsPaving = ojaObaStalls.map(({ x, z }): WorldInstance => ({
  position: [x, 0.018, z + 0.68],
  scale: [4.9, 0.028, 6.1],
}));
const shrubs = ojaObaLandscaping.flatMap(({ x, z, width, depth }, index) =>
  Array.from({ length: 7 }, (_, i): WorldInstance => ({
    position: [x + ((i % 4) - 1.5) * width * 0.22, 0.45, z + (i < 4 ? -1 : 1) * depth * 0.32],
    scale: [0.88, 0.57 + ((i + index) % 3) * 0.1, 0.8],
  })),
);
const boundaryPiers = [-1, 1].flatMap((side) =>
  [-21, -14, -7, 0, 7, 14, 21].map((z): WorldInstance => ({
    position: [side * (OJA_OBA_MARKET.width / 2 - 0.55), 1.12, z],
    scale: [0.73, 2.24, 0.76],
  })),
);
const crates: WorldInstance[] = ojaObaServiceBuildings.flatMap(({ x, z }) =>
  Array.from({ length: 9 }, (_, i): WorldInstance => ({
    position: [x + ((i % 5) - 2) * 1.5, i < 5 ? 0.32 : 0.82, z + 2.52],
    scale: [1.26, 0.47, 0.79],
  })),
);

function Compound() {
  const { width, gateZ, gateWidth } = OJA_OBA_MARKET;
  const wallWidth = (width - gateWidth) / 2;
  return (
    <>
      <Box at={[0, 1, -25]} size={[width, 2, 0.45]} color={wall} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box at={[side * (width / 2 - 0.55), 0.98, -1]} size={[0.4, 1.96, 48.1]} color={wall} />
          <Box
            at={[(side * (gateWidth + wallWidth)) / 2, 0.86, gateZ]}
            size={[wallWidth, 1.72, 0.46]}
            color={wall}
          />
          <Box
            at={[side * (gateWidth / 2 + 0.34), 1.83, gateZ]}
            size={[0.72, 3.66, 1.05]}
            color={trim}
          />
          <Box at={[side * 21, 0.49, 20]} size={[7, 0.98, 2.5]} color={wood} />
          <Box at={[side * 21, 1.02, 20]} size={[7.15, 0.13, 2.61]} color={trim} />
        </group>
      ))}
      <Box at={[0, 3.65, gateZ]} size={[9.35, 0.72, 0.64]} color={wood} />
      <CanvasLabel
        text="OJA-OBA CENTRAL MARKET"
        position={[0, 3.63, gateZ + 0.33]}
        fontSize={1.7}
      />
      {ojaObaLandscaping.map(({ x, z, width, depth }) => (
        <Box key={x + "," + z} at={[x, 0.13, z]} size={[width, 0.26, depth]} color="#817454" />
      ))}
      <WorldTrees positions={trees} />
      <WorldInstances
        items={shrubs}
        tone="foliage"
        color="#687446"
        shape="sphere"
        castShadow={false}
      />
      <WorldInstances items={boundaryPiers} tone="clay" color="#c18c66" castShadow={false} />
      {ojaObaServiceBuildings.map(({ x, z, width, depth }, i) => (
        <group key={x}>
          <Box at={[x, 1.74, z]} size={[width, 3.48, depth]} color={wall} />
          <Box
            at={[x, 3.52, z]}
            size={[width + 0.8, 0.24, depth + 0.66]}
            color={i ? "#72534b" : "#915b43"}
          />
          {[-4.5, 0, 4.5].map((offset) => (
            <Box
              key={offset}
              at={[x + offset, 1.42, z + depth / 2 + 0.01]}
              size={[3.5, 2.68, 0.09]}
              color="#534233"
            />
          ))}
          <CanvasLabel
            text={i ? "DELIVERY DEPOT" : "MARKET STORES"}
            position={[x, 3.19, z + depth / 2 + 0.085]}
            fontSize={1.35}
          />
        </group>
      ))}
      <WorldInstances items={crates} tone="timber" color="#a6794e" castShadow={false} />
      <WorldInstances items={pavers} tone="clay" color="#d7af85" castShadow={false} />
      <WorldInstances items={stallsPaving} tone="clay" color="#bc875f" castShadow={false} />
    </>
  );
}

export const OjaObaMarketScene = memo(function OjaObaMarketScene({
  onWalk,
  onStall,
}: {
  onWalk: (point: WalkPoint) => void;
  onStall: (stall: Stall) => void;
}) {
  return (
    <>
      <color attach="background" args={["#c9d8cf"]} />
      <fog attach="fog" args={["#c9d8cf", 125, 170]} />
      <hemisphereLight args={["#fff6df", "#936c52", 2.2]} />
      <directionalLight position={[-22, 32, 20]} intensity={1.4} color="#ffdeb6" />
      <mesh
        position={[0, -0.12, 0]}
        onClick={(event) => pick(event, () => onWalk([event.point.x, event.point.z]))}
      >
        <boxGeometry args={[OJA_OBA_MARKET.width + 4, 0.24, OJA_OBA_MARKET.depth + 4]} />
        <meshStandardMaterial color="#bc9471" roughness={0.99} />
      </mesh>
      <Compound />
      <WorldInstances items={stallPosts} tone="timber" color={wood} castShadow={false} />
      <WorldInstances items={counters} tone="timber" color="#aa7850" castShadow={false} />
      <WorldInstances items={ridgePanels} tone="timber" color="#624a3e" castShadow={false} />
      {awnings.map(({ sector, items }) => (
        <WorldInstances
          key={sector}
          items={items}
          tone="wall"
          color={roof[sector]}
          castShadow={false}
        />
      ))}
      {merchandise.map(({ color, items, rounded }) => (
        <WorldInstances
          key={color}
          items={items}
          tone="clay"
          color={color}
          shape={rounded ? "sphere" : "box"}
          castShadow={false}
        />
      ))}
      {ojaObaStalls.map((stall) => (
        <mesh
          key={stall.id}
          position={[stall.x, 1.4, stall.z]}
          onClick={(event) => pick(event, () => onStall(stall))}
        >
          <boxGeometry args={[stall.width + 0.3, 2.9, stall.depth + 0.3]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      ))}
      {sectorKeys.map((sector) => {
        const [x, z] = ojaObaSectors[sector].approach;
        return (
          <group key={sector}>
            <Box at={[x, 2.91, z - 1.03]} size={[4.13, 0.49, 0.13]} color={wood} />
            <CanvasLabel
              text={ojaObaSectors[sector].label.toUpperCase()}
              position={[x, 2.91, z - 0.951]}
              fontSize={0.83}
            />
          </group>
        );
      })}
    </>
  );
});

const shoppers = [
  { name: "Kemi", gender: "female", x: 0.75, z: 12, length: 22, phase: 4 },
  { name: "Tunde", gender: "male", x: -1.25, z: 16, length: 18, phase: 12 },
  { name: "Aisha", gender: "female", x: 18, z: 17, length: 25, phase: 20 },
] as const;

export function OjaObaShoppers() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const started = performance.now();
    const timer = window.setInterval(() => {
      if (!document.hidden && !motion.matches) setSeconds((performance.now() - started) / 1000);
    }, 250);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <>
      {shoppers.map(({ name, gender, x, z, length, phase }) => {
        const leg = (seconds * 1.2 + phase) % (length * 2);
        return (
          <WorldCharacter
            key={name}
            name={name}
            gender={gender}
            position={[x, 0.03, z - (leg < length ? leg : length * 2 - leg)]}
            facing={leg < length ? "north" : "south"}
            animation={seconds ? "walk" : "idle"}
            poseUpdateInterval={0.06}
          />
        );
      })}
    </>
  );
}

export function OjaObaCamera({ player, overview }: { player: Point; overview: boolean }) {
  const focus = useRef(new Vector3());
  const target = useRef(new Vector3());
  const eye = useRef(new Vector3());
  const initialized = useRef(false);
  useFrame(({ camera, size, invalidate }, delta) => {
    const ratio = Math.max(0.35, size.width / size.height);
    const zoom = overview ? 2.75 * Math.max(1, 0.88 / ratio) : Math.max(1, 0.66 / ratio);
    target.current.set(overview ? 0 : player[0], 0.85, overview ? 0.5 : player[2] - 1.8);
    const follow =
      initialized.current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const blend = follow ? 1 - Math.exp(-7 * Math.min(delta, 0.1)) : 1;
    focus.current.lerp(target.current, blend);
    eye.current.set(10 * zoom, 24 * zoom, 25 * zoom).add(focus.current);
    camera.position.lerp(eye.current, blend);
    camera.lookAt(focus.current);
    initialized.current = true;
    if (
      camera.position.distanceToSquared(eye.current) +
        focus.current.distanceToSquared(target.current) >
      0.001
    ) {
      invalidate();
    }
  });
  return null;
}
