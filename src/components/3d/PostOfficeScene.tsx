import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useRef } from "react";
import { MathUtils, Vector3, type Group } from "three";
import { CanvasLabel } from "./CanvasLabel";
import { WorldInstances, WorldTrees, type WorldInstance } from "./WorldScene";
import {
  POST_OFFICE,
  postalFixtures,
  postalPlanters,
  postalQueue,
  type PostalFixture,
} from "@/game/post-office-lot";
import type { WalkPoint } from "@/game/grid-walk-path";

type Point = [number, number, number];
const brick = "#a36148";
const sage = "#5d715d";
const oak = "#ba8c60";
const plaster = "#e9dfcc";
const ink = "#303a37";
const glass = "#acccc5";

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

function pick(action: () => void) {
  return (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta < 6) action();
  };
}

function Glazing({ width, height, panes }: { width: number; height: number; panes: number }) {
  return (
    <>
      <Block at={[0, 0, 0]} size={[width, height, 0.07]} color={glass} alpha={0.58} />
      {Array.from({ length: panes + 1 }, (_, i) => (
        <Block
          key={i}
          at={[width * (i / panes - 0.5), 0, 0]}
          size={[0.075, height, 0.125]}
          color={sage}
        />
      ))}
      {[-1, 1].map((edge) => (
        <Block
          key={edge}
          at={[0, (edge * height) / 2, 0]}
          size={[width, 0.08, 0.14]}
          color={sage}
        />
      ))}
    </>
  );
}

function Door({ open, onDoor }: { open: boolean; onDoor: () => void }) {
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  useFrame(({ invalidate }, delta) => {
    if (!left.current || !right.current) return;
    const target = open ? 1.1 : 0;
    const offset = MathUtils.damp(right.current.position.x - 0.66, target, 14, delta);
    left.current.position.x = -0.66 - offset;
    right.current.position.x = 0.66 + offset;
    if (Math.abs(offset - target) > 0.003) invalidate();
  });
  return (
    <group position={[0, 0, POST_OFFICE.front]} onClick={pick(onDoor)}>
      <Block at={[0, 2.65, 0]} size={[2.8, 0.14, 0.25]} color={sage} />
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? left : right} position={[side * 0.66, 1.29, 0]}>
          <Glazing width={1.29} height={2.55} panes={1} />
          <Block at={[-side * 0.49, -0.08, 0.12]} size={[0.07, 0.31, 0.11]} color={ink} />
        </group>
      ))}
    </group>
  );
}

function Parcel({ at, size }: { at: Point; size: Point }) {
  return (
    <>
      <Block at={at} size={size} color="#ae875e" />
      <Block
        at={[at[0], at[1] + size[1] / 2 + 0.005, at[2]]}
        size={[size[0] * 0.23, 0.012, size[2]]}
        color="#e2c896"
      />
    </>
  );
}

function Bench({ width }: { width: number }) {
  return (
    <>
      <Block at={[0, 0.46, 0]} size={[width, 0.12, 0.64]} color={oak} />
      <Block at={[0, 0.77, -0.3]} size={[width, 0.32, 0.12]} color={sage} />
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[side * (width / 2 - 0.23), 0.22, 0]}
          size={[0.13, 0.44, 0.54]}
          color={ink}
        />
      ))}
    </>
  );
}

const boxFaces: WorldInstance[] = [];
const boxHandles: WorldInstance[] = [];
for (let row = 0; row < 6; row++) {
  for (let col = 0; col < 9; col++) {
    boxFaces.push({
      position: [0.29, 0.38 + row * 0.25, -1.45 + col * 0.36],
      scale: [0.025, 0.22, 0.325],
    });
    boxHandles.push({
      position: [0.312, 0.36 + row * 0.25, -1.45 + col * 0.36],
      scale: [0.017, 0.027, 0.11],
    });
  }
}
const mortar: WorldInstance[] = Array.from({ length: 8 }, (_, i) => ({
  position: [0, 2.85 + i * 0.15, 5.625],
  scale: [16, 0.016, 0.026],
}));

function Fixture({ fixture }: { fixture: PostalFixture }) {
  switch (fixture.id) {
    case "mail":
      return (
        <>
          <Block at={[0, 0.58, 0]} size={[0.83, 1.16, 0.7]} color={sage} />
          <Block at={[0, 1.15, 0]} size={[0.93, 0.16, 0.79]} color={sage} />
          <Block at={[0, 0.91, 0.358]} size={[0.57, 0.095, 0.025]} color={ink} />
          <CanvasLabel text="MAIL" position={[0, 0.66, 0.374]} fontSize={0.2} />
        </>
      );
    case "bench":
    case "waiting":
      return <Bench width={fixture.width} />;
    case "boxes":
      return (
        <>
          <Block at={[0, 1, 0]} size={[0.55, 2, fixture.depth]} color={oak} />
          <WorldInstances items={boxFaces} tone="wall" color={sage} castShadow={false} />
          <WorldInstances items={boxHandles} tone="wall" color={plaster} castShadow={false} />
        </>
      );
    case "packing":
      return (
        <>
          <Block at={[0, 0.44, 0]} size={[2.6, 0.88, 0.91]} color={oak} />
          <Block at={[0, 0.91, 0]} size={[2.65, 0.13, 0.99]} color={plaster} />
          <Parcel at={[-0.63, 1.1, 0.03]} size={[0.52, 0.25, 0.45]} />
          <Parcel at={[0.05, 1.1, -0.08]} size={[0.61, 0.25, 0.44]} />
          <Block at={[0.87, 1.02, 0.02]} size={[0.38, 0.09, 0.34]} color={ink} />
        </>
      );
    case "counter":
    case "parcels":
      return (
        <>
          <Block at={[0, 0.51, 0]} size={[fixture.width, 1.02, fixture.depth]} color={oak} />
          <Block
            at={[0, 1.055, 0]}
            size={[fixture.width, 0.14, fixture.depth + 0.1]}
            color={plaster}
          />
          <Block at={[0, 0.63, 0.53]} size={[4.8, 0.42, 0.06]} color={sage} />
          <CanvasLabel
            text={fixture.label.toUpperCase()}
            position={[0, 0.65, 0.572]}
            fontSize={0.52}
          />
          {[-1.53, 1.53].map((x) => (
            <group key={x}>
              <Block at={[x, 1.32, -0.18]} size={[0.57, 0.36, 0.11]} color={ink} />
              <Block
                at={[x * 0.65, 1.54, -0.32]}
                size={[1.75, 0.65, 0.06]}
                color={glass}
                alpha={0.39}
              />
            </group>
          ))}
        </>
      );
  }
}

function Exterior() {
  return (
    <>
      <Block at={[0, -0.2, 3.1]} size={[21, 0.36, 18]} color="#b18570" />
      <Block at={[0, -0.21, 12.95]} size={[25, 0.33, 1.95]} color="#606664" />
      <Block at={[0, 4.02, 0]} size={[16.28, 0.22, 11.28]} color={plaster} />
      {[-5.57, 5.57].map((z) => (
        <Block key={z} at={[0, 4.18, z]} size={[16.24, 0.23, 0.15]} color={sage} />
      ))}
      {[-8.07, 8.07].map((x) => (
        <Block key={x} at={[x, 4.18, 0]} size={[0.15, 0.23, 11.2]} color={sage} />
      ))}
      {[-3.8, 2.45].map((x) => (
        <Block key={x} at={[x, 4.23, -0.7]} size={[1.65, 0.22, 1.11]} color={glass} />
      ))}
      <Block at={[4.8, 4.42, -3.5]} size={[1.64, 0.63, 0.95]} color="#9b9e93" />
      <Block at={[0, 3.36, 5.5]} size={[16, 1.14, 0.23]} color={brick} />
      <WorldInstances items={mortar} tone="wall" color="#bb866c" castShadow={false} />
      <CanvasLabel text="POST OFFICE" position={[0, 3.36, 5.65]} fontSize={1.1} />
      <Block at={[0, 2.79, 6.18]} size={[11.7, 0.16, 1.65]} color={sage} />
      {[-5.68, 5.68].map((x) => (
        <Block key={x} at={[x, 1.4, 6.8]} size={[0.16, 2.8, 0.16]} color={oak} />
      ))}
      {[-4.67, 4.67].map((x) => (
        <group key={x} position={[x, 1.39, 5.51]}>
          <Glazing width={6.4} height={2.57} panes={4} />
        </group>
      ))}
      <Block at={[-8, 1.95, 0]} size={[0.23, 3.9, 11]} color={brick} />
      <Block at={[0, 1.95, -5.5]} size={[16, 3.9, 0.23]} color={brick} />
      <Block at={[8, 1.95, -2.42]} size={[0.23, 3.9, 6.2]} color={oak} />
      <Block at={[8, 3.32, 3.08]} size={[0.23, 1.16, 4.86]} color={brick} />
      <group position={[8, 1.39, 3.06]} rotation-y={Math.PI / 2}>
        <Glazing width={4.83} height={2.6} panes={3} />
      </group>
      {postalPlanters.map(({ x, z, width, depth }) => (
        <Block key={x} at={[x, 0.16, z]} size={[width, 0.32, depth]} color={sage} />
      ))}
      <WorldTrees
        positions={postalPlanters.map(({ x, z }) => ({
          position: [x, z],
          height: 1.48,
          canopyScale: 1.29,
        }))}
      />
    </>
  );
}

function Lobby() {
  return (
    <>
      <Block at={[0, 1.48, -5.5]} size={[16, 2.96, 0.2]} color={plaster} />
      <Block at={[-8, 0.16, 0]} size={[0.18, 0.32, 11]} color={sage} />
      <Block at={[8, 0.16, 0]} size={[0.18, 0.32, 11]} color={sage} />
      {[-4.7, 4.7].map((x) => (
        <Block key={x} at={[x, 0.15, 5.5]} size={[6.65, 0.3, 0.2]} color={sage} />
      ))}
      <Block at={[0, 1.26, -2.05]} size={[2.8, 2.52, 0.17]} color={sage} />
      <CanvasLabel text="SORTING • STAFF ONLY" position={[0, 1.76, -1.952]} fontSize={0.49} />
      <Block at={[0, 0.83, -3.72]} size={[0.16, 1.66, 3.28]} color={sage} />
      {[-3.95, 3.95].map((x) => (
        <group key={x} position={[x, 0, -4.8]}>
          <Block at={[0, 0.85, 0]} size={[5.4, 1.7, 0.12]} color={sage} />
          {[0.34, 0.82, 1.3].map((y) => (
            <group key={y} position-y={y}>
              <Block at={[0, 0, 0.33]} size={[5.5, 0.08, 0.75]} color={oak} />
              {[-2, -1.28, -0.51, 0.31, 1.07, 1.92].map((x, i) => (
                <Parcel key={x} at={[x, 0.2, 0.31]} size={[0.45 + (i % 3) * 0.067, 0.3, 0.47]} />
              ))}
            </group>
          ))}
        </group>
      ))}
      {postalQueue.map(({ x, z, depth }) => (
        <group key={x} position={[x, 0, z]}>
          <Block at={[0, 0.8, 0]} size={[0.05, 0.063, depth]} color={ink} />
          {[-1, 1].map((side) => (
            <group key={side}>
              <Block at={[0, 0.41, (side * depth) / 2]} size={[0.085, 0.82, 0.085]} color={sage} />
              <Block at={[0, 0.04, (side * depth) / 2]} size={[0.22, 0.08, 0.22]} color={ink} />
            </group>
          ))}
        </group>
      ))}
    </>
  );
}

export function PostOfficeScene({
  inside,
  doorOpen,
  onDoor,
  onWalk,
  onVisit,
}: {
  inside: boolean;
  doorOpen: boolean;
  onDoor: () => void;
  onWalk: (point: WalkPoint) => void;
  onVisit: (fixture: PostalFixture) => void;
}) {
  return (
    <>
      <color attach="background" args={[inside ? "#e4dac7" : "#d5ddcd"]} />
      <hemisphereLight args={["#fff4dd", "#879486", 2.05]} />
      <directionalLight position={[-10, 17, 11]} intensity={1.85} color="#ffebd5" />
      <mesh
        position={[0, -0.079, inside ? 0 : 8.75]}
        onClick={(event) => {
          event.stopPropagation();
          if (event.delta < 6) onWalk([event.point.x, event.point.z]);
        }}
      >
        <boxGeometry args={[POST_OFFICE.width, 0.15, inside ? POST_OFFICE.depth : 6.5]} />
        <meshStandardMaterial color={inside ? plaster : "#bb9075"} />
      </mesh>
      {inside ? <Lobby /> : <Exterior />}
      <Door open={doorOpen} onDoor={onDoor} />
      {postalFixtures[inside ? "lobby" : "courtyard"].map((fixture) => (
        <group
          key={fixture.id}
          position={[fixture.x, 0, fixture.z]}
          onClick={pick(() => onVisit(fixture))}
        >
          <Fixture fixture={fixture} />
        </group>
      ))}
    </>
  );
}

export function PostOfficeCamera({
  inside,
  player,
  establishing,
}: {
  inside: boolean;
  player: Point;
  establishing: boolean;
}) {
  const focus = useRef(new Vector3());
  const desired = useRef(new Vector3());
  const eye = useRef(new Vector3());
  const initial = useRef(true);
  useFrame(({ camera, size, invalidate }, delta) => {
    const portrait = Math.max(1, 0.99 / Math.max(0.3, size.width / size.height));
    const distance = (inside ? 1 : 1.48) * portrait;
    desired.current.set(
      establishing ? 0 : player[0] * 0.38,
      inside ? 0.75 : 1.6,
      inside ? player[2] * 0.38 : 3.7 + (establishing ? 0 : (player[2] - 10) * 0.24),
    );
    const snap = initial.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const blend = snap ? 1 : 1 - Math.exp(-7 * Math.min(delta, 0.1));
    focus.current.lerp(desired.current, blend);
    eye.current.set(7.7 * distance, 12.05 * distance, 13.2 * distance).add(focus.current);
    camera.position.lerp(eye.current, blend);
    camera.lookAt(focus.current);
    initial.current = false;
    if (
      focus.current.distanceToSquared(desired.current) +
        camera.position.distanceToSquared(eye.current) >
      0.0002
    )
      invalidate();
  });
  return null;
}
