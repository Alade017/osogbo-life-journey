import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useRef } from "react";
import { MathUtils, Vector3, type Group } from "three";
import { CanvasLabel } from "./CanvasLabel";
import { LanternDiscoLights } from "./LanternDiscoLights";
import { WorldInstances, type WorldInstance } from "./WorldScene";
import {
  CLUB,
  clubFixtures,
  clubStairs,
  type ClubArea,
  type ClubFixture,
} from "@/game/lantern-club-lot";
import type { WalkPoint } from "@/game/grid-walk-path";

type Point = [number, number, number];
const wall = "#29344b";
const navy = "#1d263e";
const edge = "#546079";
const wine = "#5d3e60";
const teal = "#a5e9fb";
const warm = "#ffd093";
const neon = "#c8c4ff";

function Block({
  at,
  size,
  color,
  shine = false,
  alpha = 1,
}: {
  at: Point;
  size: Point;
  color: string;
  shine?: boolean;
  alpha?: number;
}) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        roughness={0.79}
        emissive={shine ? color : "#000000"}
        emissiveIntensity={shine ? 0.68 : 0}
        transparent={alpha < 1}
        opacity={alpha}
        depthWrite={alpha === 1}
      />
    </mesh>
  );
}

function pick(action: () => void) {
  return (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta < 6) action();
  };
}

function Entry({ open, onDoor }: { open: boolean; onDoor: () => void }) {
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  useFrame(({ invalidate }, dt) => {
    if (!left.current || !right.current) return;
    const target = open ? 1.25 : 0;
    const offset = MathUtils.damp(right.current.position.x - 0.74, target, 14, dt);
    left.current.position.x = -0.74 - offset;
    right.current.position.x = 0.74 + offset;
    if (Math.abs(target - offset) > 0.003) invalidate();
  });
  return (
    <group position={[0, 0, CLUB.front]} onClick={pick(onDoor)}>
      <Block at={[0, 2.77, 0]} size={[3.08, 0.22, 0.34]} color={edge} />
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? left : right} position={[side * 0.74, 1.31, 0]}>
          <Block at={[0, 0, 0]} size={[1.45, 2.61, 0.16]} color={navy} />
          <Block at={[0, 0.06, 0.093]} size={[0.99, 2.2, 0.055]} color="#545979" />
          <Block at={[-side * 0.51, 0, 0.145]} size={[0.075, 0.36, 0.12]} color={warm} />
        </group>
      ))}
    </group>
  );
}

function Exterior() {
  return (
    <>
      <Block at={[0, -0.19, 1.85]} size={[25, 0.35, 24]} color="#4a5362" />
      <Block at={[0, -0.2, 14.0]} size={[27, 0.28, 2.1]} color="#363d4c" />
      <Block at={[0, 6.77, 0]} size={[21.45, 0.3, 16.45]} color={edge} />
      <Block at={[0, 6.94, 0]} size={[20.86, 0.16, 15.86]} color="#414966" />
      {[-7, 6.8].map((x) => (
        <Block key={x} at={[x, 7.14, -4.9]} size={[2.1, 0.38, 1.2]} color="#64717c" />
      ))}
      <Block at={[0, 3.34, -8]} size={[21, 6.67, 0.25]} color={wall} />
      {[-10.5, 10.5].map((x) => (
        <Block key={x} at={[x, 3.34, 0]} size={[0.25, 6.67, 16]} color={wall} />
      ))}
      {[-6.03, 6.03].map((x) => (
        <group key={x} position-x={x}>
          <Block at={[0, 3.31, 8]} size={[8.94, 6.62, 0.24]} color={navy} />
          <Block at={[0, 4.33, 8.15]} size={[5.65, 1.71, 0.09]} color={wine} />
          <Block at={[0, 4.33, 8.21]} size={[5.35, 1.51, 0.042]} color="#303955" />
          <Block at={[0, 3.57, 8.246]} size={[5.39, 0.045, 0.035]} color={teal} shine />
          <Block at={[0, 5.09, 8.246]} size={[5.39, 0.045, 0.035]} color={teal} shine />
          <Block at={[0, 1.92, 8.19]} size={[0.105, 0.81, 0.09]} color={warm} shine />
        </group>
      ))}
      <Block at={[0, 4.76, 8]} size={[3.12, 3.94, 0.26]} color={wall} />
      <Block at={[0, 3.38, 8.7]} size={[7.45, 0.3, 1.72]} color={wine} />
      <Block at={[0, 3.39, 9.577]} size={[7.38, 0.065, 0.04]} color={neon} shine />
      <CanvasLabel text="LANTERN CLUB" position={[0, 4.06, 8.185]} fontSize={0.91} />
      {[-5.8, 5.8].map((x) => (
        <group key={x} position={[x, 0, 10.2]}>
          <Block at={[0, 0.17, 0]} size={[2.6, 0.34, 1.3]} color={wall} />
          {[-0.88, 0, 0.88].map((x) => (
            <mesh key={x} position={[x, 0.52, 0]}>
              <icosahedronGeometry args={[0.49, 0]} />
              <meshStandardMaterial color="#495c63" />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

function Booth({ long = 2.0 }: { long?: number }) {
  return (
    <>
      <Block at={[0, 0.31, -0.37]} size={[long, 0.6, 0.77]} color={wine} />
      <Block at={[0, 0.66, -0.63]} size={[long, 0.61, 0.25]} color={navy} />
      {[-0.37, 0.37].map((x) => (
        <Block key={x} at={[x, 0.64, -0.41]} size={[0.37, 0.3, 0.18]} color="#956e76" />
      ))}
      <Block at={[0, 0.26, 0.41]} size={[0.89, 0.52, 0.49]} color={edge} />
      <Block at={[0, 0.57, 0.42]} size={[0.13, 0.115, 0.12]} color={warm} shine />
    </>
  );
}

const bottles: WorldInstance[][] = [[], [], []];
for (let row = 0; row < 3; row++) {
  for (let i = 0; i < 14; i++)
    bottles[(i + row) % 3]!.push({
      position: [0.96, 1.39 + row * 0.43, -2.52 + i * 0.37],
      scale: [0.2, 0.34, 0.16 + (i % 3) * 0.022],
    });
}
const bottleColors = ["#c4956c", "#8ab8b6", "#a47493"];

function Fixture({ item }: { item: ClubFixture }) {
  if (item.id === "bar")
    return (
      <>
        <Block at={[0.84, 1.42, 0]} size={[0.21, 2.83, 5.6]} color={navy} />
        <Block at={[0.68, 1.86, 0]} size={[0.11, 1.31, 5.31]} color="#bf835c" shine />
        {[1.2, 1.65, 2.08].map((y) => (
          <Block key={y} at={[0.78, y, 0]} size={[0.63, 0.072, 5.4]} color={wine} />
        ))}
        {bottles.map((items, i) => (
          <WorldInstances
            key={i}
            items={items}
            color={bottleColors[i]}
            tone="wall"
            castShadow={false}
          />
        ))}
        <Block at={[-0.56, 0.56, 0]} size={[0.92, 1.12, 5.57]} color={wine} />
        <Block at={[-0.56, 1.16, 0]} size={[1.07, 0.15, 5.68]} color={edge} />
        <Block at={[-1.033, 0.68, 0]} size={[0.066, 0.25, 5.34]} color={warm} shine />
      </>
    );
  if (item.id === "dj")
    return (
      <>
        <Block at={[0, 0.18, 0]} size={[4.8, 0.36, 2.3]} color={navy} />
        <Block at={[0, 0.7, -0.1]} size={[3.4, 0.94, 1.25]} color={wine} />
        <Block at={[0, 1.18, -0.1]} size={[3.44, 0.11, 1.28]} color={edge} />
        <Block at={[0, 0.72, 0.548]} size={[3.21, 0.54, 0.04]} color={teal} shine />
        <CanvasLabel text="DJ BOOTH" position={[0, 0.72, 0.587]} fontSize={0.48} color={navy} />
        {[-0.97, 0.97].map((x) => (
          <group key={x} position-x={x}>
            <Block at={[0, 1.26, 0]} size={[0.83, 0.13, 0.69]} color={navy} />
            <mesh position={[0, 1.34, 0]}>
              <cylinderGeometry args={[0.25, 0.25, 0.038, 12]} />
              <meshStandardMaterial color="#747f9c" />
            </mesh>
          </group>
        ))}
        {[-2.01, 2.01].map((x) => (
          <Block key={x} at={[x, 0.68, -0.12]} size={[0.51, 1.02, 0.56]} color={navy} />
        ))}
      </>
    );
  if (item.id === "back-booths")
    return (
      <>
        {[-4.1, -1.36, 1.36, 4.1].map((x) => (
          <group key={x} position-x={x}>
            <Booth long={2.1} />
          </group>
        ))}
      </>
    );
  if (item.id === "right-booths")
    return (
      <>
        {[-2.05, 0, 2.05].map((z) => (
          <group key={z} position-z={z} rotation-y={-Math.PI / 2}>
            <Booth long={1.8} />
          </group>
        ))}
      </>
    );
  return (
    <>
      {[-1, 1].map((x) => (
        <group key={x} position-x={x}>
          <Booth long={1.55} />
        </group>
      ))}
    </>
  );
}

const danceTiles: WorldInstance[][] = [[], []];
for (let x = 0; x < 8; x++)
  for (let z = 0; z < 8; z++)
    danceTiles[(x + z) % 2]!.push({
      position: [(x - 3.5) * 0.93, 0.021, 1 + (z - 3.5) * 0.83],
      scale: [0.905, 0.029, 0.805],
    });

function DanceFloor({ onDance }: { onDance: () => void }) {
  return (
    <group onClick={pick(onDance)}>
      {danceTiles.map((items, i) => (
        <WorldInstances
          key={i}
          items={items}
          tone="wall"
          color={i ? "#555471" : "#484768"}
          castShadow={false}
        />
      ))}
      <mesh position={[0, 0.045, 1]}>
        <boxGeometry args={[7.53, 0.03, 6.66]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <Block at={[side * 3.76, 0.042, 1]} size={[0.067, 0.032, 6.67]} color={neon} shine />
          <Block at={[0, 0.042, 1 + side * 3.335]} size={[7.54, 0.034, 0.067]} color={neon} shine />
        </group>
      ))}
    </group>
  );
}

function Staircase({ onStairs }: { onStairs: () => void }) {
  const { x, from, to, width, steps } = clubStairs;
  const run = to - from;
  return (
    <group onClick={pick(onStairs)}>
      {Array.from({ length: steps }, (_, i) => {
        const y = ((i + 1) * CLUB.rise) / steps;
        return (
          <Block
            key={i}
            at={[x, y / 2, from + (run * (i + 0.5)) / steps]}
            size={[width, y, Math.abs(run) / steps + 0.008]}
            color={edge}
          />
        );
      })}
      {[-1, 1].map((side) => (
        <group key={side}>
          {[0, 0.25, 0.5, 0.75, 1].map((t) => (
            <Block
              key={t}
              at={[x + (side * width) / 2, CLUB.rise * t + 0.45, from + run * t]}
              size={[0.065, 0.9, 0.065]}
              color={teal}
            />
          ))}
          <group
            position={[x + (side * width) / 2, CLUB.rise / 2 + 0.9, (from + to) / 2]}
            rotation-x={-Math.atan(CLUB.rise / run)}
          >
            <Block at={[0, 0, 0]} size={[0.085, 0.061, Math.hypot(run, CLUB.rise)]} color={teal} />
          </group>
        </group>
      ))}
    </group>
  );
}

const balconyDecks: { at: Point; size: Point }[] = [
  { at: [0, CLUB.rise - 0.125, -6.4], size: [21, 0.25, 3.2] },
  { at: [8.85, CLUB.rise - 0.125, -0.09], size: [3.3, 0.25, 9.42] },
];
const balconyRails: [number, number, number, number][] = [
  [-0.225, -4.79, 14.85, 0.09],
  [7.2, -0.08, 0.09, 9.41],
  [8.85, 4.65, 3.31, 0.09],
  [-9.94, -4.79, 1.13, 0.09],
];

function Balcony({
  onWalk,
  active,
  onFixture,
}: {
  onWalk: (point: WalkPoint) => void;
  active: boolean;
  onFixture: (fixture: ClubFixture) => void;
}) {
  return (
    <>
      {balconyDecks.map(({ at, size }) => (
        <mesh
          key={at[0]}
          position={at}
          onClick={(event) => {
            if (!active) return;
            event.stopPropagation();
            if (event.delta < 6) onWalk([event.point.x, event.point.z]);
          }}
        >
          <boxGeometry args={size} />
          <meshStandardMaterial color="#424c67" />
        </mesh>
      ))}
      {balconyRails.map(([x, z, w, d]) => (
        <group key={x + ":" + z}>
          <Block at={[x, CLUB.rise + 0.47, z]} size={[w, 0.93, d]} color="#a4b8d7" alpha={0.29} />
          <Block at={[x, CLUB.rise + 0.93, z]} size={[w, 0.07, d]} color={teal} />
          <Block at={[x, CLUB.rise - 0.101, z]} size={[w, 0.055, d]} color={teal} shine />
        </group>
      ))}
      {[-6.6, 1.8, 7.2].map((x) => (
        <Block key={x} at={[x, CLUB.rise / 2, -4.92]} size={[0.26, CLUB.rise, 0.26]} color={navy} />
      ))}
      <Block at={[7.44, CLUB.rise / 2, 4.3]} size={[0.27, CLUB.rise, 0.27]} color={navy} />
      {clubFixtures.mezzanine.map((item) => (
        <group
          key={item.id}
          position={[item.x, CLUB.rise, item.z]}
          {...(active && { onClick: pick(() => onFixture(item)) })}
        >
          <Fixture item={item} />
        </group>
      ))}
    </>
  );
}

export function LanternClubScene({
  area,
  doorOpen,
  onDoor,
  onWalk,
  onDance,
  onStairs,
  onFixture,
}: {
  area: ClubArea;
  doorOpen: boolean;
  onDoor: () => void;
  onWalk: (point: WalkPoint) => void;
  onDance: () => void;
  onStairs: () => void;
  onFixture: (fixture: ClubFixture) => void;
}) {
  const outside = area === "forecourt";
  return (
    <>
      <color attach="background" args={[outside ? "#7b8292" : "#827e93"]} />
      <hemisphereLight args={["#cbd5f4", "#646181", outside ? 2.12 : 1.52]} />
      <directionalLight position={[3, 14, 12]} intensity={outside ? 1.24 : 0.95} color="#c3d0ff" />
      {!outside && (
        <>
          <pointLight position={[6.5, 4, -3.9]} color="#f6ab72" intensity={29} distance={11} />
          <pointLight position={[0, 4.3, 1.15]} color="#9c81ef" intensity={35} distance={11} />
        </>
      )}
      <mesh
        position={[0, -0.08, outside ? 10.75 : 0]}
        onClick={(event) => {
          event.stopPropagation();
          if (event.delta < 6 && area !== "mezzanine") onWalk([event.point.x, event.point.z]);
        }}
      >
        <boxGeometry args={outside ? [21, 0.16, 5.5] : [21, 0.16, 16]} />
        <meshStandardMaterial color={outside ? "#4d5665" : "#36384e"} />
      </mesh>
      {outside ? (
        <Exterior />
      ) : (
        <>
          <Block at={[0, 3.31, -8]} size={[21, 6.62, 0.22]} color={wall} />
          <Block at={[10.5, 3.31, -1.67]} size={[0.22, 6.62, 12.64]} color={wall} />
          <Block at={[-10.5, 0.25, 0]} size={[0.21, 0.5, 16]} color={navy} />
          {[-6.02, 6.02].map((x) => (
            <Block key={x} at={[x, 0.16, 8]} size={[8.92, 0.32, 0.22]} color={navy} />
          ))}
          <Block at={[0, 6.32, -7.84]} size={[20.59, 0.071, 0.073]} color={teal} shine />
          <Block at={[10.32, 6.32, -1.65]} size={[0.072, 0.071, 12.28]} color={teal} shine />
          {[-7.66, -4.98, -2.48, 0.15, 2.78, 5.47, 8.21].map((x) => (
            <group key={x}>
              <Block at={[x, 5.08, -7.805]} size={[0.15, 0.43, 0.13]} color={warm} shine />
              <Block at={[x, 1.86, -7.805]} size={[0.12, 0.25, 0.13]} color={warm} shine />
            </group>
          ))}
          <LanternDiscoLights />
          <DanceFloor
            onDance={() => {
              if (area === "club") onDance();
            }}
          />
          {clubFixtures.club.map((item) => (
            <group
              key={item.id}
              position={[item.x, 0, item.z]}
              {...(area === "club" && { onClick: pick(() => onFixture(item)) })}
            >
              <Fixture item={item} />
            </group>
          ))}
          <Staircase onStairs={onStairs} />
          <Balcony onWalk={onWalk} active={area === "mezzanine"} onFixture={onFixture} />
        </>
      )}
      <Entry open={doorOpen} onDoor={onDoor} />
    </>
  );
}

export function LanternClubCamera({
  area,
  player,
  wide,
}: {
  area: ClubArea;
  player: Point;
  wide: boolean;
}) {
  const focus = useRef(new Vector3());
  const target = useRef(new Vector3());
  const eye = useRef(new Vector3());
  const first = useRef(true);
  useFrame(({ camera, size, invalidate }, delta) => {
    const outside = area === "forecourt";
    const portrait = Math.max(1, 0.88 / Math.max(0.3, size.width / size.height));
    const scale = (outside ? 1.43 : 1.24) * portrait;
    target.current.set(
      wide ? 0 : player[0] * 0.21,
      outside ? 2.5 : 1.6 + player[1] * 0.48,
      outside ? 3.4 : wide ? 0 : player[2] * 0.25,
    );
    // Look from the open side of the mezzanine cutaway.
    const blend =
      first.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : 1 - Math.exp(-7 * Math.min(delta, 0.1));
    focus.current.lerp(target.current, blend);
    eye.current.set(-11.6 * scale, 16.2 * scale, 18.1 * scale).add(focus.current);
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
