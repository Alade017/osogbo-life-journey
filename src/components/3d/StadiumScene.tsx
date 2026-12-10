import { memo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Path, Shape, Vector3 } from "three";
import { CanvasLabel } from "./CanvasLabel";
import { WorldVehicles, WorldInstances, WorldTrees, type WorldInstance } from "./WorldScene";
import type { RoomPoint } from "@/game/house-navigation";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  STADIUM,
  stadiumBenches,
  stadiumLockers,
  stadiumParking,
  stadiumRoomWalls,
  stadiumRooms,
  stadiumTowers,
  standTop,
  type StadiumStop,
} from "@/game/stadium-lot";

type Point = [number, number, number];
const terra = "#ad6247";
const sand = "#c1a17d";
const cream = "#e8cda8";
const dark = "#434241";
const green = "#28644e";
const white = "#e8ebd7";

function Box({ at, size, color }: { at: Point; size: Point; color: string }) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.88} />
    </mesh>
  );
}

function capsule(path: Path, r: number, clockwise = false) {
  const x = STADIUM.trackHalfStraight;
  if (clockwise) {
    path.moveTo(-x, -r);
    path.absarc(-x, 0, r, -Math.PI / 2, -Math.PI * 1.5, true);
    path.absarc(x, 0, r, Math.PI / 2, -Math.PI / 2, true);
  } else {
    path.moveTo(x, -r);
    path.absarc(x, 0, r, -Math.PI / 2, Math.PI / 2, false);
    path.absarc(-x, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  }
  path.closePath();
}

function trackShape(outer: number, inner?: number) {
  const shape = new Shape();
  capsule(shape, outer);
  if (inner) {
    const hole = new Path();
    capsule(hole, inner, true);
    shape.holes.push(hole);
  }
  return shape;
}

const outsideRadius = STADIUM.trackInnerRadius + STADIUM.trackLanes * STADIUM.trackLaneWidth;
const infield = trackShape(STADIUM.trackInnerRadius);
const track = trackShape(outsideRadius, STADIUM.trackInnerRadius);
const laneLines = Array.from({ length: STADIUM.trackLanes + 1 }, (_, lane) => {
  const radius = STADIUM.trackInnerRadius + lane * STADIUM.trackLaneWidth;
  return trackShape(radius + 0.072, radius - 0.072);
});
const grassStripes = Array.from({ length: 12 }, (_, i): WorldInstance => ({
  position: [((i - 5.5) * STADIUM.pitchWidth) / 12, 0.022, 0],
  scale: [STADIUM.pitchWidth / 12 + 0.002, 0.022, STADIUM.pitchDepth],
}));

const grassBands = grassStripes.filter((_, index) => index % 2 === 0);
const { pitchWidth: fieldWidth, pitchDepth: fieldDepth } = STADIUM;
const fieldLines: WorldInstance[] = [
  ...[-1, 1].flatMap((side): WorldInstance[] => [
    { position: [0, 0.055, (side * fieldDepth) / 2], scale: [fieldWidth, 0.017, 0.24] },
    { position: [(side * fieldWidth) / 2, 0.055, 0], scale: [0.24, 0.017, fieldDepth] },
    { position: [side * (fieldWidth / 2 - 13), 0.055, 0], scale: [0.24, 0.017, 28] },
    ...[-14, 14].map((z): WorldInstance => ({
      position: [side * (fieldWidth / 2 - 6.5), 0.055, z],
      scale: [13, 0.017, 0.24],
    })),
    { position: [side * (fieldWidth / 2 - 4.6), 0.055, 0], scale: [0.24, 0.017, 13.4] },
    ...[-6.7, 6.7].map((z): WorldInstance => ({
      position: [side * (fieldWidth / 2 - 2.3), 0.055, z],
      scale: [4.6, 0.017, 0.24],
    })),
    { position: [side * (fieldWidth / 2 - 9.5), 0.059, 0], scale: [0.28, 0.02, 0.28] },
  ]),
  { position: [0, 0.055, 0], scale: [0.24, 0.017, fieldDepth] },
  { position: [0, 0.059, 0], scale: [0.28, 0.02, 0.28] },
];

function FloorShape({ shape, y, color }: { shape: Shape; y: number; color: string }) {
  return (
    <mesh position-y={y} rotation-x={-Math.PI / 2}>
      <shapeGeometry args={[shape, 48]} />
      <meshStandardMaterial color={color} roughness={0.97} />
    </mesh>
  );
}

const netting: WorldInstance[] = [
  ...Array.from({ length: 15 }, (_, i): WorldInstance => ({
    position: [1.8, 1.15, (i - 7) * 0.5],
    scale: [0.04, 2.22, 0.034],
  })),
  ...Array.from({ length: 5 }, (_, i): WorldInstance => ({
    position: [1.8, 0.42 * (i + 1), 0],
    scale: [0.04, 0.03, 7],
  })),
];

function Goal({ side }: { side: number }) {
  return (
    <group position={[(side * fieldWidth) / 2, 0, 0]} rotation-y={side === 1 ? 0 : Math.PI}>
      <Box at={[0, 2.37, 0]} size={[0.15, 0.15, 7.35]} color={white} />
      {[-3.63, 3.63].map((z) => (
        <group key={z}>
          <Box at={[0, 1.19, z]} size={[0.15, 2.38, 0.15]} color={white} />
          <Box at={[1.8, 1.19, z]} size={[0.06, 2.38, 0.08]} color="#bccbbf" />
          <Box at={[0.9, 2.36, z]} size={[1.8, 0.05, 0.06]} color="#bccbbf" />
        </group>
      ))}
      <WorldInstances items={netting} tone="wall" color="#c2d5c3" castShadow={false} />
    </group>
  );
}

function Pitch() {
  return (
    <>
      <FloorShape shape={infield} y={0.01} color="#577b44" />
      <FloorShape shape={track} y={0.013} color="#aa5545" />
      {laneLines.map((shape, i) => (
        <FloorShape key={i} shape={shape} y={0.025} color="#e3b9a4" />
      ))}
      <Box at={[0, 0.017, 0]} size={[fieldWidth, 0.019, fieldDepth]} color="#5c8a4c" />
      <WorldInstances items={grassBands} tone="foliage" color="#699556" castShadow={false} />
      <WorldInstances items={fieldLines} tone="wall" color={white} castShadow={false} />
      <mesh rotation-x={-Math.PI / 2} position-y={0.063}>
        <ringGeometry args={[7.48, 7.72, 48]} />
        <meshBasicMaterial color={white} />
      </mesh>
      <Goal side={1} />
      <Goal side={-1} />
    </>
  );
}

const terraces = Array.from({ length: STADIUM.standRows }, (_, index) => ({
  y: (index + 1) * STADIUM.rise,
  z: STADIUM.standFront - (index + 0.5) * STADIUM.tread,
}));
const seats: WorldInstance[] = terraces.flatMap(({ y, z }) =>
  Array.from({ length: 76 }, (_, i) => (i - 37.5) * 0.83)
    .filter((x) => STADIUM.standAisles.every((aisle) => Math.abs(aisle - x) > 2.05))
    .map((x) => ({ position: [x, y + 0.26, z - 0.3], scale: [0.63, 0.42, 0.57] })),
);
const seatBacks: WorldInstance[] = seats.map(({ position: [x, y, z] }) => ({
  position: [x, y + 0.24, z - 0.269],
  scale: [0.62, 0.52, 0.085],
}));
const stairTreads: WorldInstance[] = terraces.flatMap(({ y, z }) =>
  STADIUM.standAisles.flatMap((x) =>
    [1, 2].map((step): WorldInstance => {
      const top = y - STADIUM.rise + (STADIUM.rise * step) / 3;
      const front = z + STADIUM.tread / 2;
      return {
        position: [x, top / 2, front + (2.5 - step) * 0.29],
        scale: [STADIUM.aisleWidth, top, 0.29],
      };
    }),
  ),
);
const awning: WorldInstance[] = Array.from({ length: 61 }, (_, i) => ({
  position: [(i - 30) * 1.1, 10.3 + (i % 2) * 0.07, -45.9],
  scale: [1.087, 0.18, 12.9],
}));

function Grandstand({ onWalk, cutaway }: { onWalk: (point: WalkPoint) => void; cutaway: boolean }) {
  const width = STADIUM.standWidth;
  const height = STADIUM.standRows * STADIUM.rise;
  function walk(event: ThreeEvent<MouseEvent>) {
    event.stopPropagation();
    if (event.delta < 6) onWalk([event.point.x, event.point.z]);
  }
  return (
    <>
      {terraces.map(({ y, z }) => (
        <mesh key={z} position={[0, y / 2, z]} onClick={walk}>
          <boxGeometry args={[width, y, STADIUM.tread + 0.009]} />
          <meshStandardMaterial color={sand} roughness={0.9} />
        </mesh>
      ))}
      <mesh position={[0, height / 2, standTop - 1.5]} onClick={walk}>
        <boxGeometry args={[width, height, 3.02]} />
        <meshStandardMaterial color={sand} roughness={0.9} />
      </mesh>
      <WorldInstances items={stairTreads} tone="wall" color="#ddd1b9" castShadow={false} />
      <WorldInstances items={seats} tone="foliage" color={green} castShadow={false} />
      <WorldInstances items={seatBacks} tone="foliage" color="#397761" castShadow={false} />
      {!cutaway && <WorldInstances items={awning} tone="clay" color={terra} castShadow={false} />}
      {[-31.9, -16, 16, 31.9].map((x) => (
        <group key={x}>
          <Box at={[x, 5.25, standTop - 2.6]} size={[0.42, 10.5, 0.5]} color={dark} />
          <Box at={[x, 8.6, -45.8]} size={[0.29, 0.3, 12.6]} color={dark} />
        </group>
      ))}
      <Box at={[0, height + 0.62, standTop - 2.91]} size={[width, 1.24, 0.22]} color={terra} />
      <CanvasLabel
        text="MAIN GRANDSTAND"
        position={cutaway ? [0, height + 0.64, standTop - 2.78] : [0, 9.63, -39.38]}
        fontSize={cutaway ? 0.95 : 2.5}
      />
    </>
  );
}

const lamps: WorldInstance[] = Array.from({ length: 24 }, (_, i) => ({
  position: [((i % 6) - 2.5) * 0.69, 20.2 + Math.floor(i / 6) * 0.68, 0.35],
  scale: [0.52, 0.49, 0.17],
}));

function Floodlight({ at }: { at: WalkPoint }) {
  return (
    <group position={[at[0], 0, at[1]]} rotation-y={Math.atan2(-at[0], -at[1])}>
      <Box at={[0, 0.17, 0]} size={[3.65, 0.34, 3.65]} color={sand} />
      <Box at={[0, 10.25, 0]} size={[0.38, 20.5, 0.44]} color={dark} />
      <Box at={[0, 21.25, 0.22]} size={[4.5, 2.9, 0.31]} color="#515f63" />
      <WorldInstances items={lamps} tone="wall" color="#fff0c4" castShadow={false} />
    </group>
  );
}

const lockerDoors: WorldInstance[] = stadiumLockers.flatMap(({ x, z }) =>
  Array.from({ length: 10 }, (_, i) => ({
    position: [x + (i - 4.5) * 0.87, 1.09, z + 0.71],
    scale: [0.8, 1.99, 0.1],
  })),
);
function ChangingRooms({ onVisit }: { onVisit: (id: StadiumStop) => void }) {
  return (
    <>
      {stadiumRoomWalls.map(({ x, z, width, depth }) => {
        const front = z === 49;
        return (
          <Box
            key={x + "," + z}
            at={[x, front ? 0.38 : 1.32, z]}
            size={[width, front ? 0.76 : 2.64, depth]}
            color={front ? green : cream}
          />
        );
      })}
      {stadiumRooms.map(({ x, name, accent }, i) => (
        <group key={x}>
          <Box at={[x, 0.009, 42]} size={[11.6, 0.018, 13.6]} color="#c4b498" />
          <Box at={[x, 2.37, 36.64]} size={[9.4, 0.55, 0.09]} color={accent} />
          <CanvasLabel text={name.toUpperCase()} position={[x, 2.37, 36.692]} fontSize={1.9} />
          <mesh
            position={[x, 1.25, 36.4]}
            onClick={(event) => {
              event.stopPropagation();
              if (event.delta < 6) onVisit(i ? "away" : "home");
            }}
          >
            <boxGeometry args={[9, 2.4, 1.8]} />
            <meshBasicMaterial visible={false} />
          </mesh>
        </group>
      ))}
      {stadiumLockers.map(({ x, z, width, depth }) => (
        <Box key={x} at={[x, 1.12, z]} size={[width, 2.24, depth]} color={dark} />
      ))}
      <WorldInstances items={lockerDoors} tone="wall" color="#557168" castShadow={false} />
      {stadiumBenches.map(({ x, z, width, depth }) => (
        <group key={x + "," + z}>
          <Box at={[x, 0.53, z]} size={[width, 0.16, depth]} color="#a57854" />
          {[-2.25, 2.25].map((dx) => (
            <Box key={dx} at={[x + dx, 0.23, z]} size={[0.25, 0.46, 0.45]} color={dark} />
          ))}
        </group>
      ))}
      <Box at={[0, 0.017, 42]} size={[7.6, 0.034, 14]} color="#6c7966" />
      <Box at={[0, 3.14, 35.15]} size={[8, 0.63, 0.64]} color={green} />
      <CanvasLabel text="PLAYERS’ TUNNEL" position={[0, 3.13, 35.481]} fontSize={1.58} />
      <Box at={[0, 3.45, 48]} size={[8.3, 0.2, 2.5]} color={green} />
    </>
  );
}

const courtLines: WorldInstance[] = [
  ...[-1, 1].flatMap((side): WorldInstance[] => [
    { position: [0, 0.06, side * 5.78], scale: [18, 0.02, 0.08] },
    { position: [side * 8.96, 0.06, 0], scale: [0.08, 0.02, 11.6] },
    { position: [side * 5.6, 0.06, 0], scale: [0.08, 0.02, 4.2] },
    ...[-2.1, 2.1].map((z): WorldInstance => ({
      position: [side * 7.3, 0.06, z],
      scale: [3.4, 0.02, 0.08],
    })),
  ]),
  { position: [0, 0.06, 0], scale: [0.08, 0.02, 11.6] },
];

function PracticeCourt() {
  const [x, z] = STADIUM.practiceCourt;
  return (
    <group position={[x, 0, z]}>
      <Box at={[0, 0.025, 0]} size={[18.8, 0.05, 12.4]} color="#769481" />
      <WorldInstances items={courtLines} tone="wall" color={white} castShadow={false} />
      <mesh rotation-x={-Math.PI / 2} position-y={0.063}>
        <ringGeometry args={[1.78, 1.86, 32]} />
        <meshBasicMaterial color={white} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box at={[side * 9.25, 1.75, 0]} size={[0.12, 3.5, 0.12]} color={dark} />
          <Box at={[side * 8.62, 3.45, 0]} size={[0.09, 0.85, 1.66]} color={white} />
          <mesh position={[side * 8.36, 3.07, 0]} rotation-x={-Math.PI / 2}>
            <ringGeometry args={[0.24, 0.272, 24]} />
            <meshBasicMaterial color="#b05037" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

const trees = [-68, -62, -54, -44, -34, -24, -14, 14, 24, 34, 44, 54, 62, 68].map((x, i) => ({
  position: [x, -59 + (i % 2) * 3] as [number, number],
  height: 2.55 + (i % 3) * 0.27,
  canopyScale: 1.65 + (i % 3) * 0.12,
}));
const cars = stadiumParking.map(([x, z]): [number, number, number] => [x, z, Math.PI]);

function Forecourt() {
  const { gateWidth, width, gateZ } = STADIUM;
  const wallWidth = (width - gateWidth) / 2;
  return (
    <>
      <Box at={[0, 0.016, 57.7]} size={[width, 0.026, 11.5]} color="#b29980" />
      <Box at={[0, 0.016, 51.5]} size={[8, 0.028, 7]} color={cream} />
      <Box at={[-39, 0.016, 45]} size={[29, 0.026, 14]} color="#73716b" />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box
            at={[(side * (gateWidth + wallWidth)) / 2, 0.99, gateZ]}
            size={[wallWidth, 1.98, 0.44]}
            color={terra}
          />
          <Box
            at={[side * (gateWidth / 2 + 0.29), 2.55, gateZ]}
            size={[0.7, 5.1, 0.9]}
            color={terra}
          />
          <Box
            at={[side * (gateWidth / 2 + 0.29), 5.19, gateZ]}
            size={[1.06, 0.24, 1.24]}
            color={cream}
          />
          <Box at={[side * (width / 2 - 0.6), 0.56, -4]} size={[0.35, 1.12, 116]} color={terra} />
        </group>
      ))}
      <Box at={[0, 4.75, gateZ]} size={[10.8, 0.94, 0.76]} color={green} />
      <CanvasLabel
        text="OSOGBO TOWNSHIP STADIUM"
        position={[0, 4.75, gateZ + 0.39]}
        fontSize={2.17}
      />
      <WorldTrees positions={trees} />
      <WorldVehicles positions={cars} size={6.2} />
    </>
  );
}

export const StadiumScene = memo(function StadiumScene({
  onWalk,
  onVisit,
  cutaway,
}: {
  cutaway: boolean;
  onWalk: (point: WalkPoint) => void;
  onVisit: (id: StadiumStop) => void;
}) {
  return (
    <>
      <color attach="background" args={["#c1d4cf"]} />
      <fog attach="fog" args={["#c1d4cf", 240, 400]} />
      <hemisphereLight args={["#fff3dd", "#8a6a55", 2.05]} />
      <directionalLight position={[-28, 55, 32]} intensity={1.5} color="#fff0db" />
      <mesh
        position={[0, -0.16, 0]}
        onClick={(event) => {
          event.stopPropagation();
          if (event.delta < 6) onWalk([event.point.x, event.point.z]);
        }}
      >
        <boxGeometry args={[STADIUM.width, 0.32, STADIUM.depth]} />
        <meshStandardMaterial color="#b7a183" roughness={0.94} />
      </mesh>
      <Pitch />
      <Grandstand onWalk={onWalk} cutaway={cutaway} />
      <ChangingRooms onVisit={onVisit} />
      <PracticeCourt />
      <Forecourt />
      {stadiumTowers.map((at) => (
        <Floodlight key={at.join(",")} at={at} />
      ))}
    </>
  );
});

export function StadiumCamera({ player, overview }: { player: RoomPoint; overview: boolean }) {
  const focus = useRef(new Vector3());
  const target = useRef(new Vector3());
  const eye = useRef(new Vector3());
  const initialized = useRef(false);
  useFrame(({ camera, size, invalidate }, delta) => {
    const ratio = Math.max(0.35, size.width / size.height);
    const zoom = overview ? Math.max(1, 1.12 / ratio) : Math.max(1, 0.77 / ratio);
    target.current.set(
      overview ? 0 : player[0],
      overview ? 0 : player[1] + 0.6,
      overview ? 0 : player[2] - 2.5,
    );
    const blend =
      initialized.current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1 - Math.exp(-6 * Math.min(delta, 0.1))
        : 1;
    focus.current.lerp(target.current, blend);
    if (overview) eye.current.set(57 * zoom, 142 * zoom, 151 * zoom);
    else eye.current.set(9 * zoom, 18 * zoom, 22 * zoom);
    eye.current.add(focus.current);
    camera.position.lerp(eye.current, blend);
    camera.lookAt(focus.current);
    initialized.current = true;
    if (
      camera.position.distanceToSquared(eye.current) +
        focus.current.distanceToSquared(target.current) >
      0.001
    )
      invalidate();
  });
  return null;
}
