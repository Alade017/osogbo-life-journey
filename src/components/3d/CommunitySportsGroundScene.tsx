import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useRef } from "react";
import { Vector3 } from "three";
import { CanvasLabel } from "./CanvasLabel";
import { WorldInstances, type WorldInstance } from "./WorldScene";
import {
  SPORTS_GROUND,
  court,
  gym,
  gymMachines,
  gymWalls,
  pitch,
  sportsDestinations,
  sportsFences,
  type SportsDestination,
} from "@/game/sports-ground-lot";
import type { WalkPoint } from "@/game/grid-walk-path";

type Point = [number, number, number];
const green = "#345d46";
const enamel = "#f4f0d8";
const slate = "#465356";
const metal = "#8f9a99";
const stone = "#c9b7a0";

function Block({
  at,
  size,
  color,
  glow = false,
}: {
  at: Point;
  size: Point;
  color: string;
  glow?: boolean;
}) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        roughness={0.82}
        emissive={glow ? color : "#000000"}
        emissiveIntensity={glow ? 0.35 : 0}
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
function minMax(box: typeof pitch) {
  return {
    x: (box.minX + box.maxX) / 2,
    z: (box.minZ + box.maxZ) / 2,
    width: box.maxX - box.minX,
    depth: box.maxZ - box.minZ,
  };
}

const fencePosts: WorldInstance[] = [];
const fenceWires: WorldInstance[] = [];
for (const { from, to, height } of sportsFences) {
  const dx = to[0] - from[0],
    dz = to[1] - from[1];
  const length = Math.hypot(dx, dz);
  const posts = Math.ceil(length / 2.9);
  for (let i = 0; i <= posts; i++)
    fencePosts.push({
      position: [from[0] + (dx * i) / posts, height / 2, from[1] + (dz * i) / posts],
      scale: [0.09, height, 0.09],
    });
  for (let i = 1; i < Math.ceil(length / 0.63); i++) {
    const count = Math.ceil(length / 0.63);
    fenceWires.push({
      position: [from[0] + (dx * i) / count, height / 2, from[1] + (dz * i) / count],
      scale: [0.018, height, 0.018],
    });
  }
  for (let i = 1; i <= Math.ceil(height / 0.48); i++) {
    fenceWires.push({
      position: [
        (from[0] + to[0]) / 2,
        (i * height) / Math.ceil(height / 0.48),
        (from[1] + to[1]) / 2,
      ],
      scale: [Math.abs(dx) || 0.025, 0.023, Math.abs(dz) || 0.025],
    });
  }
}

function Fences() {
  return (
    <>
      <WorldInstances items={fencePosts} tone="wall" color={green} castShadow={false} />
      <WorldInstances items={fenceWires} tone="wall" color="#68846e" castShadow={false} />
    </>
  );
}

const pitchSpec = minMax(pitch);
function Marking({
  x,
  z,
  width,
  depth,
  color = enamel,
}: {
  x: number;
  z: number;
  width: number;
  depth: number;
  color?: string;
}) {
  return <Block at={[x, 0.03, z]} size={[width, 0.022, depth]} color={color} />;
}
function Goal({ z, side }: { z: number; side: number }) {
  return (
    <group position={[pitchSpec.x, 0, z]} scale-z={side}>
      {[-2.88, 2.88].map((x) => (
        <group key={x}>
          <Block at={[x, 0.96, 0]} size={[0.13, 1.92, 0.13]} color={enamel} />
          <Block at={[x, 0.2, -0.45]} size={[0.087, 0.4, 0.86]} color={enamel} />
        </group>
      ))}
      <Block at={[0, 1.91, 0]} size={[5.89, 0.13, 0.13]} color={enamel} />
      {Array.from({ length: 15 }, (_, i) => (
        <Block
          key={i}
          at={[(i - 7) * 0.407, 0.95, -0.42]}
          size={[0.025, 1.9, 0.028]}
          color="#c6d5be"
        />
      ))}
      {[0.38, 0.76, 1.14, 1.52, 1.9].map((y) => (
        <Block key={y} at={[0, y, -0.42]} size={[5.85, 0.023, 0.034]} color="#c6d5be" />
      ))}
    </group>
  );
}
function Pitch() {
  const { x, z, width, depth } = pitchSpec;
  return (
    <>
      {Array.from({ length: 12 }, (_, i) => (
        <Block
          key={i}
          at={[x, 0.006, pitch.minZ + (depth * (i + 0.5)) / 12]}
          size={[width - 0.19, 0.025, depth / 12]}
          color={i % 2 ? "#69844b" : "#5c7943"}
        />
      ))}
      {[-1, 1].map((side) => (
        <group key={side}>
          <Marking x={x + side * (width / 2 - 0.56)} z={z} width={0.075} depth={depth - 1.4} />
          <Marking x={x} z={z + side * (depth / 2 - 0.7)} width={width - 1.12} depth={0.075} />
          <Marking x={x} z={z + side * (depth / 2 - 4.56)} width={10.4} depth={0.074} />
          {[-5.2, 5.2].map((offset) => (
            <Marking
              key={offset}
              x={x + offset}
              z={z + side * (depth / 2 - 2.62)}
              width={0.075}
              depth={3.86}
            />
          ))}
          <Goal z={z + side * (depth / 2 - 0.51)} side={-side} />
        </group>
      ))}
      <Marking x={x} z={z} width={width - 1.12} depth={0.075} />
      <mesh position={[x, 0.043, z]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[2.25, 2.33, 40]} />
        <meshBasicMaterial color={enamel} />
      </mesh>
      <Marking x={x} z={z} width={0.14} depth={0.14} />
    </>
  );
}

function Court() {
  const { x, z, width, depth } = minMax(court);
  return (
    <>
      <Block at={[x, 0.01, z]} size={[width - 0.2, 0.035, depth - 0.2]} color="#b8806c" />
      <Block at={[x, 0.028, z]} size={[width - 1.61, 0.019, depth - 1.7]} color="#6e9985" />
      {[court.minX + 0.83, court.maxX - 0.83].map((x) => (
        <Marking key={x} x={x} z={z} width={0.071} depth={depth - 1.67} />
      ))}
      {[court.minZ + 0.84, court.maxZ - 0.84, z - 3.62, z + 3.62].map((z) => (
        <Marking key={z} x={x} z={z} width={width - 1.66} depth={0.067} />
      ))}
      {[x - 2.6, x + 2.6].map((x) => (
        <Marking key={x} x={x} z={z} width={0.068} depth={7.26} />
      ))}
      <Marking x={x} z={z} width={5.2} depth={0.061} />
      <Block at={[12.9, 0.49, -7]} size={[0.055, 0.075, 10.85]} color={enamel} />
      <Block at={[12.9, 0.225, -7]} size={[0.059, 0.39, 10.85]} color="#475f59" />
      {[-12.42, -1.58].map((z) => (
        <Block key={z} at={[12.9, 0.285, z]} size={[0.1, 0.57, 0.1]} color={enamel} />
      ))}
    </>
  );
}

function Floodlight({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <Block at={[0, 2.47, 0]} size={[0.16, 4.95, 0.16]} color={metal} />
      <Block at={[0, 4.76, 0]} size={[1.28, 0.72, 0.24]} color={slate} />
      {[4.58, 4.9].flatMap((y) =>
        [-0.44, 0, 0.44].map((dx) => (
          <Block
            key={y + ":" + dx}
            at={[dx, y, 0.14]}
            size={[0.27, 0.18, 0.11]}
            color={enamel}
            glow
          />
        )),
      )}
    </group>
  );
}

function Machine({ item }: { item: (typeof gymMachines)[number] }) {
  if (item.kind === "treadmill")
    return (
      <>
        <Block at={[0, 0.14, 0]} size={[0.88, 0.27, 1.99]} color={metal} />
        <Block at={[0, 0.291, 0.18]} size={[0.67, 0.051, 1.59]} color={slate} />
        {[-0.39, 0.39].map((x) => (
          <Block key={x} at={[x, 0.68, -0.62]} size={[0.07, 1.17, 0.08]} color={metal} />
        ))}
        <Block at={[0, 1.26, -0.68]} size={[0.74, 0.18, 0.27]} color={slate} />
        <Block at={[0, 1.355, -0.64]} size={[0.28, 0.037, 0.12]} color="#82b8a4" />
      </>
    );
  if (item.kind === "bench")
    return (
      <>
        <Block at={[0, 0.41, 0]} size={[0.66, 0.18, 1.73]} color={slate} />
        {[-0.62, 0.62].map((z) => (
          <Block key={z} at={[0, 0.18, z]} size={[0.77, 0.36, 0.1]} color={metal} />
        ))}
        <Block at={[0, 0.86, -0.76]} size={[1.08, 0.08, 0.09]} color={metal} />
        {[-0.45, 0.45].map((x) => (
          <Block key={x} at={[x, 0.84, -0.76]} size={[0.13, 0.98, 0.17]} color={slate} />
        ))}
      </>
    );
  return (
    <>
      {[-0.66, 0.66].map((x) => (
        <Block key={x} at={[x, 0.91, -0.48]} size={[0.12, 1.82, 0.15]} color={metal} />
      ))}
      <Block at={[0, 1.8, -0.48]} size={[1.43, 0.13, 0.16]} color={metal} />
      <Block at={[0, 0.78, -0.44]} size={[0.6, 1.17, 0.21]} color={slate} />
      <Block at={[0, 0.46, 0.38]} size={[0.66, 0.16, 0.66]} color={slate} />
      <Block at={[0, 0.23, 0.38]} size={[0.1, 0.46, 0.12]} color={metal} />
    </>
  );
}

function Gym({ inside }: { inside: boolean }) {
  const { x, z, width, depth } = minMax(gym);
  return (
    <>
      <Block at={[x, 0.024, z]} size={[width, 0.07, depth]} color="#596266" />
      {!inside && (
        <Block at={[x, 2.92, z]} size={[width + 0.22, 0.27, depth + 0.22]} color="#749285" />
      )}
      {gymWalls.map(({ from, to, height }, i) => {
        const visibleHeight = inside && i > 0 && i < 3 ? 0.31 : height;
        return (
          <Block
            key={i}
            at={[(from[0] + to[0]) / 2, visibleHeight / 2, (from[1] + to[1]) / 2]}
            size={[
              Math.abs(to[0] - from[0]) || 0.16,
              visibleHeight,
              Math.abs(to[1] - from[1]) || 0.16,
            ]}
            color={stone}
          />
        );
      })}
      {!inside && (
        <CanvasLabel
          text="GYM CENTRE"
          position={[x, 2.65, gym.maxZ + 0.118]}
          fontSize={0.64}
          color={green}
        />
      )}
      {inside &&
        gymMachines.map((item) => (
          <group key={item.x + ":" + item.z} position={[item.x, 0.06, item.z]}>
            <Machine item={item} />
          </group>
        ))}
      <group position={[6, 0, 8.5]} rotation-y={-Math.PI / 2}>
        <Block at={[0, 2.51, 0]} size={[3, 0.22, 0.25]} color={green} />
        <CanvasLabel text="GYM" position={[0, 2.51, 0.145]} fontSize={0.29} />
      </group>
    </>
  );
}

function Structures() {
  return (
    <>
      <Block at={[2, -0.035, 1.7]} size={[3.5, 0.086, 30]} color="#baaea0" />
      <Block at={[3.9, -0.03, -7.2]} size={[4.31, 0.087, 2.5]} color="#baaea0" />
      <Block at={[3.9, -0.029, 8.5]} size={[4.31, 0.087, 2.5]} color="#baaea0" />
      <Block at={[-8.8, -0.031, 12.5]} size={[17.71, 0.088, 1.14]} color="#baaea0" />
      <Block at={[2, 2.42, 16.5]} size={[3.59, 0.32, 0.23]} color={green} />
      <CanvasLabel text="COMMUNITY SPORTS GROUND" position={[2, 2.43, 16.63]} fontSize={0.39} />
      {[0.25, 3.75].map((x) => (
        <Block key={x} at={[x, 1.28, 16.5]} size={[0.24, 2.56, 0.24]} color={green} />
      ))}
      {[0, 1, 2].map((row) => (
        <group key={row}>
          <Block
            at={[-14, 0.21 + row * 0.17, 13.65 + row * 0.52]}
            size={[7.5, 0.42 + row * 0.34, 0.54]}
            color={stone}
          />
          <Block
            at={[-14, 0.46 + row * 0.34, 13.65 + row * 0.52]}
            size={[7.3, 0.09, 0.38]}
            color={green}
          />
        </group>
      ))}
      <Block at={[-14, 2.35, 14.39]} size={[7.82, 0.18, 2.28]} color={green} />
      {[-17.62, -10.38].map((x) => (
        <Block key={x} at={[x, 1.16, 15.22]} size={[0.14, 2.32, 0.14]} color={slate} />
      ))}
      <Block at={[-0.15, 1.84, -5.8]} size={[1.6, 0.13, 3.14]} color={green} />
      <Block at={[-0.3, 0.41, -5.8]} size={[0.71, 0.13, 2.91]} color={stone} />
      {[-7.26, -4.34].map((z) => (
        <Block key={z} at={[-0.66, 0.93, z]} size={[0.11, 1.82, 0.11]} color={slate} />
      ))}
      <Block at={[-7.14, 1.73, -14.15]} size={[3.74, 1.11, 0.17]} color={slate} />
      <CanvasLabel text="SPORTS GROUND" position={[-7.14, 1.72, -14.04]} fontSize={0.47} />
    </>
  );
}

export function CommunitySportsGroundScene({
  inGym,
  onWalk,
  onDestination,
}: {
  inGym: boolean;
  onWalk: (point: WalkPoint) => void;
  onDestination: (id: SportsDestination) => void;
}) {
  return (
    <>
      <color attach="background" args={["#d3dfd7"]} />
      <hemisphereLight args={["#fff2d9", "#879e8d", 2.1]} />
      <directionalLight position={[9, 19, 15]} intensity={1.43} color="#fff1dc" />
      <mesh
        position={[0, -0.09, 0]}
        onClick={(event) => {
          event.stopPropagation();
          if (event.delta < 6) onWalk([event.point.x, event.point.z]);
        }}
      >
        <boxGeometry args={[SPORTS_GROUND.width, 0.18, SPORTS_GROUND.depth]} />
        <meshStandardMaterial color="#a59f86" />
      </mesh>
      <Structures />
      <Pitch />
      <Court />
      <Gym inside={inGym} />
      <Fences />
      <Floodlight x={-18.4} z={-11.9} />
      <Floodlight x={-18.4} z={10.9} />
      {sportsDestinations.map(({ id, label, point }) => (
        <group key={id} position={[point[0], 0, point[1]]} onClick={pick(() => onDestination(id))}>
          <Block at={[0, 0.045, 0]} size={[0.78, 0.048, 0.66]} color="#f4d693" />
          <CanvasLabel
            text={label.toUpperCase()}
            position={[0, 0.93, 0]}
            fontSize={0.52}
            color="#28473c"
          />
        </group>
      ))}
    </>
  );
}

export function SportsGroundCamera({
  player,
  overview,
  inGym,
}: {
  player: Point;
  overview: boolean;
  inGym: boolean;
}) {
  const focus = useRef(new Vector3());
  const desired = useRef(new Vector3());
  const eye = useRef(new Vector3());
  const first = useRef(true);
  useFrame(({ camera, size, invalidate }, delta) => {
    const portrait = Math.max(
      1,
      (overview ? 1.12 : 0.92) / Math.max(0.3, size.width / size.height),
    );
    const zoom = (overview ? 1 : inGym ? 0.49 : 0.77) * portrait;
    desired.current.set(
      overview ? 0 : inGym ? player[0] * 0.42 + 7.4 : player[0] * 0.73,
      0.86,
      overview ? 0 : inGym ? player[2] * 0.4 + 5.1 : player[2] * 0.69,
    );
    const blend =
      first.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : 1 - Math.exp(-6 * Math.min(delta, 0.1));
    focus.current.lerp(desired.current, blend);
    eye.current.set(23.3 * zoom, 33.3 * zoom, 33.3 * zoom).add(focus.current);
    camera.position.lerp(eye.current, blend);
    camera.lookAt(focus.current);
    first.current = false;
    if (
      focus.current.distanceToSquared(desired.current) +
        camera.position.distanceToSquared(eye.current) >
      0.0002
    )
      invalidate();
  });
  return null;
}
