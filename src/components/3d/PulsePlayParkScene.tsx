import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useRef } from "react";
import { Vector3 } from "three";
import { CanvasLabel } from "./CanvasLabel";
import { WorldInstances, WorldTrees } from "./WorldScene";
import {
  parkFeatures as f,
  parkStops,
  parkTrees,
  restroomWalls,
  pulsePlayPark,
  type ParkArea,
  type ParkStop,
} from "@/game/pulse-play-park";
import type { WalkPoint } from "@/game/grid-walk-path";

type Point = [number, number, number];
const timber = "#a46e43";
const dark = "#614734";
const green = "#346d56";
const sage = "#78957a";
const clay = "#bd684d";
const cream = "#f0ddbc";
const blue = "#83c1cc";
const metal = "#b5c9c6";

function Box({
  at,
  size,
  color,
  rotation = [0, 0, 0],
  alpha = 1,
}: {
  at: Point;
  size: Point;
  color: string;
  rotation?: Point;
  alpha?: number;
}) {
  return (
    <mesh position={at} rotation={rotation}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        roughness={0.8}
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

function Roof({ at, width, depth }: { at: Point; width: number; depth: number }) {
  return (
    <group position={at}>
      {[-1, 1].map((side) => (
        <group key={side} position={[0, 0, (side * depth) / 4]} rotation={[side * 0.25, 0, 0]}>
          <Box at={[0, 0, 0]} size={[width, 0.18, depth * 0.518]} color={clay} />
          <WorldInstances
            items={Array.from({ length: Math.floor(width / 0.42) }, (_, i) => ({
              position: [-width / 2 + (i + 0.5) * 0.42, 0.106, 0],
              scale: [0.06, 0.035, depth * 0.518],
            }))}
            color="#d58d67"
            tone="wall"
            castShadow={false}
          />
          <Box
            at={[0, -0.06, (side * depth) / 4]}
            size={[width + 0.07, 0.22, 0.12]}
            color={green}
          />
        </group>
      ))}
    </group>
  );
}

function PavilionDoor({ open, onDoor }: { open: boolean; onDoor: () => void }) {
  return (
    <group position={[f.pavilion.x, 0, pulsePlayPark.doorZ]} onClick={tap(onDoor)}>
      <Box at={[0, 2.33, 0]} size={[2.52, 0.18, 0.25]} color={green} />
      {[-1, 1].map((side) => (
        <group key={side} position={[side * (open ? 1.78 : 0.57), 1.08, 0]}>
          <Box at={[0, 0, 0]} size={[1.1, 2.16, 0.14]} color={timber} />
          <Box at={[0, 0.13, 0.085]} size={[0.86, 1.62, 0.045]} color={blue} />
          <Box at={[-side * 0.39, 0, 0.14]} size={[0.045, 0.24, 0.08]} color={dark} />
        </group>
      ))}
    </group>
  );
}

function Tower({ x, tall, onVisit }: { x: number; tall: boolean; onVisit: () => void }) {
  const platform = tall ? 2.3 : 1.7;
  const slideLength = Math.hypot(platform, 2.5);
  return (
    <group position={[x, 0, -4.8]} onClick={tap(onVisit)}>
      {[-0.9, 0.9].flatMap((dx) =>
        [-0.76, 0.76].map((z) => (
          <Box
            key={dx + ":" + z}
            at={[dx, (platform + 1.15) / 2, z]}
            size={[0.2, platform + 1.15, 0.2]}
            color={timber}
          />
        )),
      )}
      <Box at={[0, platform, 0]} size={[2, 0.19, 1.7]} color={dark} />
      <Box at={[0, platform + 0.53, -0.82]} size={[1.8, 0.82, 0.1]} color={sage} />
      <Roof at={[0, platform + 1.15, 0]} width={2.38} depth={2.15} />
      <group position={[0, platform / 2, 1.7]} rotation={[Math.atan2(platform, 2.5), 0, 0]}>
        <Box at={[0, 0, 0]} size={[0.65, 0.09, slideLength]} color={metal} />
        {[-0.35, 0.35].map((dx) => (
          <Box key={dx} at={[dx, 0.08, 0]} size={[0.06, 0.17, slideLength]} color={metal} />
        ))}
      </group>
    </group>
  );
}

function Grounds({ onVisit }: { onVisit: (stop: ParkStop) => void }) {
  const [playground, swings, splash, seating, football] = parkStops.grounds;
  return (
    <>
      <Box at={[0, -0.2, -0.75]} size={[31, 0.37, 32]} color="#829759" />
      <Box at={[0, 0.015, 0.6]} size={[3.3, 0.05, 28.2]} color={cream} />
      <Box at={[0, 0.022, -0.5]} size={[26.5, 0.05, 2.4]} color={cream} />
      <Box at={[5, 0.024, -4.4]} size={[11.6, 0.055, 2.7]} color={cream} />
      <Box at={[0, -0.01, 15]} size={[31, 0.15, 2]} color="#625a51" />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box at={[side * 2.75, 1.65, 12.6]} size={[0.62, 3.3, 0.7]} color={timber} />
          <Box at={[side * 9, 0.34, 12.65]} size={[9.4, 0.7, 0.52]} color={green} />
        </group>
      ))}
      <Box at={[0, 3.25, 12.6]} size={[6.4, 0.94, 0.55]} color={timber} />
      <Box at={[0, 3.25, 12.9]} size={[5.3, 0.68, 0.08]} color={green} />
      <CanvasLabel text="PULSE PLAY PARK" position={[0, 3.25, 12.95]} fontSize={0.74} />
      <WorldTrees
        positions={parkTrees.map((position, index) => ({
          position,
          height: 1.65 + (index % 3) * 0.23,
          canopyScale: 1.1,
        }))}
      />
      <WorldInstances
        items={parkTrees.map(([x, z]) => ({
          position: [x, 0.3, z],
          scale: [2.1, 0.6, 1.5],
        }))}
        tone="wall"
        color="#5b794d"
        castShadow={false}
      />
      <Box
        at={[f.towers.x, 0.018, f.towers.z]}
        size={[f.towers.width, 0.05, f.towers.depth]}
        color="#b99767"
      />
      <Tower x={-10.2} tall onVisit={() => onVisit(playground)} />
      <Tower x={-6.3} tall={false} onVisit={() => onVisit(playground)} />
      <Box at={[-8.25, 1.9, -4.8]} size={[2.3, 0.14, 0.75]} rotation={[0, 0, -0.15]} color={dark} />
      {[-5.18, -4.43].map((z) => (
        <Box
          key={z}
          at={[-8.25, 2.36, z]}
          size={[2.28, 0.09, 0.09]}
          rotation={[0, 0, -0.15]}
          color={metal}
        />
      ))}
      <group position={[f.swings.x, 0, f.swings.z]} onClick={tap(() => onVisit(swings))}>
        <Box at={[0, 0.018, 0]} size={[f.swings.width, 0.05, f.swings.depth]} color={clay} />
        {[-2.1, 2.1].flatMap((x) =>
          [-1, 1].map((side) => (
            <Box
              key={x + ":" + side}
              at={[x, 1.08, side * 0.6]}
              size={[0.15, 2.33, 0.17]}
              rotation={[side * 0.45, 0, 0]}
              color={timber}
            />
          )),
        )}
        <Box at={[0, 2.21, 0]} size={[4.55, 0.18, 0.2]} color={timber} />
        {[-1.2, 1.2].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            {[-0.23, 0.23].map((dx) => (
              <Box key={dx} at={[dx, 1.34, 0]} size={[0.028, 1.64, 0.028]} color={metal} />
            ))}
            <Box at={[0, 0.51, 0]} size={[0.64, 0.09, 0.43]} color={dark} />
          </group>
        ))}
      </group>
      <group position={[f.splash.x, 0, f.splash.z]} onClick={tap(() => onVisit(splash))}>
        {[-2, 0, 2].flatMap((x, col) =>
          [-1.8, 0, 1.8].map((z, row) => (
            <group key={x + ":" + z} position={[x, 0, z]}>
              <Box
                at={[0, 0.035, 0]}
                size={[1.97, 0.08, 1.77]}
                color={(col + row) % 2 ? "#82b7b1" : "#b6d2c9"}
              />
              <mesh position={[0, 0.4 + (row % 2) * 0.17, 0]}>
                <cylinderGeometry args={[0.028, 0.085, 0.72 + (row % 2) * 0.33, 8]} />
                <meshStandardMaterial
                  color="#d7fcff"
                  transparent
                  opacity={0.68}
                  depthWrite={false}
                />
              </mesh>
            </group>
          )),
        )}
      </group>
      <group position={[f.pergola.x, 0, f.pergola.z]} onClick={tap(() => onVisit(seating))}>
        <Box at={[0, 0.02, 0]} size={[4, 0.07, 3]} color={cream} />
        {[-1.75, 1.75].flatMap((x) =>
          [-1.25, 1.25].map((z) => (
            <Box key={x + ":" + z} at={[x, 1.31, z]} size={[0.17, 2.62, 0.17]} color={dark} />
          )),
        )}
        {[-1.25, 1.25].map((z) => (
          <Box key={z} at={[0, 2.48, z]} size={[4, 0.19, 0.16]} color={dark} />
        ))}
        <WorldInstances
          items={Array.from({ length: 11 }, (_, i) => ({
            position: [-1.9 + i * 0.38, 2.63, 0],
            scale: [0.19, 0.14, 3],
          }))}
          tone="timber"
          color={timber}
        />
        <Box at={[0, 0.37, 0.8]} size={[3.4, 0.65, 0.85]} color={green} />
        <Box at={[0, 0.71, 1.16]} size={[3.4, 0.62, 0.11]} color={sage} />
      </group>
      <group position={[f.pitch.x, 0, f.pitch.z]} onClick={tap(() => onVisit(football))}>
        <Box at={[0, 0.018, 0]} size={[10, 0.05, 6]} color="#5f873e" />
        {[-2.55, 2.55].map((z) => (
          <Box key={z} at={[0, 0.053, z]} size={[8.9, 0.014, 0.06]} color={cream} />
        ))}
        {[-4.45, 0, 4.45].map((x) => (
          <Box key={x} at={[x, 0.053, 0]} size={[0.06, 0.014, 5.16]} color={cream} />
        ))}
        <mesh position={[0, 0.064, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.83, 0.88, 28]} />
          <meshBasicMaterial color={cream} />
        </mesh>
        {[-4.6, 4.6].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <Box at={[0, 1.05, 0]} size={[0.08, 0.08, 2]} color={cream} />
            {[-0.96, 0.96].map((z) => (
              <Box key={z} at={[0, 0.53, z]} size={[0.08, 1.05, 0.08]} color={cream} />
            ))}
          </group>
        ))}
      </group>
      <Box at={[7, 1.31, -11.55]} size={[13, 2.62, 8.9]} color={timber} />
      <Box at={[7, 2.75, -10.8]} size={[13, 0.35, 10.4]} color={green} />
      <Roof at={[7, 3.1, -10.8]} width={13.8} depth={11} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box at={[7 + side * 3.85, 0.34, -6.12]} size={[5.25, 0.68, 0.26]} color={dark} />
          <Box at={[7 + side * 3.85, 1.39, -6.12]} size={[4.95, 1.45, 0.14]} color={blue} />
          <Box at={[7 + side * 3.85, 1.39, -6.02]} size={[0.1, 1.5, 0.1]} color={green} />
        </group>
      ))}
      <CanvasLabel text="PAVILION" position={[7, 2.76, -5.57]} fontSize={0.52} />
    </>
  );
}

function Pavilion({ onVisit }: { onVisit: (stop: ParkStop) => void }) {
  const [snack, lounge, restrooms] = parkStops.pavilion;
  return (
    <>
      <Box at={[7, -0.11, -11]} size={[13, 0.22, 10]} color={clay} />
      <WorldInstances
        items={Array.from({ length: 120 }, (_, i) => ({
          position: [1.05 + (i % 12) * 1.08, 0.008, -15.5 + Math.floor(i / 12)],
          scale: [1.064, 0.02, 0.982],
        }))}
        tone="wall"
        color="#c88465"
        castShadow={false}
      />
      <Box at={[7, 1.3, -16]} size={[13.2, 2.6, 0.2]} color={cream} />
      <Box at={[0.5, 1.3, -11]} size={[0.2, 2.6, 10]} color={cream} />
      <Box at={[13.5, 0.24, -11]} size={[0.19, 0.48, 10]} color={sage} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box at={[7 + side * 3.86, 0.29, -6]} size={[5.25, 0.58, 0.19]} color={sage} />
          <Box
            at={[7 + side * 3.86, 1.15, -6]}
            size={[4.96, 1.33, 0.08]}
            color={blue}
            alpha={0.26}
          />
        </group>
      ))}
      <group position={[f.counter.x, 0, f.counter.z]} onClick={tap(() => onVisit(snack))}>
        <Box at={[0, 0.55, 0]} size={[4, 1.1, 1.35]} color={timber} />
        <Box at={[0, 1.14, 0]} size={[4.13, 0.14, 1.48]} color={cream} />
        <Box at={[-0.4, 1.41, 0]} size={[1.95, 0.44, 0.85]} color={blue} alpha={0.59} />
        <Box at={[1.42, 1.31, 0]} size={[0.55, 0.22, 0.42]} color={dark} />
        <Box at={[0, 0.6, -2.72]} size={[4, 1.2, 0.62]} color={green} />
        <Box at={[0, 2.1, -3.15]} size={[3.8, 0.65, 0.1]} color={green} />
        <CanvasLabel text="SNACK BAR" position={[0, 2.1, -3.08]} fontSize={0.54} />
      </group>
      <group position={[f.lounge.x, 0, f.lounge.z]} onClick={tap(() => onVisit(lounge))}>
        <Box at={[0, 0.042, 0]} size={[3.2, 0.05, 3.2]} color={cream} />
        {[-1, 1].map((side) => (
          <group key={side} position={[0, 0, side * 1.14]}>
            <Box at={[0, 0.4, 0]} size={[2.65, 0.66, 0.77]} color={sage} />
            <Box at={[0, 0.73, side * 0.33]} size={[2.67, 0.62, 0.14]} color={green} />
            {[-0.72, 0.72].map((x) => (
              <Box key={x} at={[x, 0.78, side * 0.13]} size={[0.43, 0.43, 0.18]} color={cream} />
            ))}
          </group>
        ))}
        <Box at={[0, 0.34, 0]} size={[1.47, 0.55, 0.64]} color={timber} />
      </group>
      <group onClick={tap(() => onVisit(restrooms))}>
        {restroomWalls.map(({ x, z, width, depth }) => (
          <Box key={x + ":" + z} at={[x, 0.82, z]} size={[width, 1.64, depth]} color={sage} />
        ))}
        <Box at={[10.5, 2.16, -13.55]} size={[4.8, 0.3, 0.16]} color={green} />
        {[9.35, 11.7].map((x) => (
          <group key={x} position={[x, 0, -15.48]}>
            <Box at={[0, 0.44, -0.19]} size={[0.49, 0.66, 0.23]} color={cream} />
            <Box at={[0, 0.22, 0.1]} size={[0.57, 0.44, 0.47]} color={cream} />
            <Box at={[0, 0.46, 0.13]} size={[0.64, 0.06, 0.46]} color="#f6eee2" />
          </group>
        ))}
        <CanvasLabel text="RESTROOMS" position={[10.5, 2.16, -13.44]} fontSize={0.42} />
      </group>
    </>
  );
}

export function PulsePlayParkScene({
  area,
  doorOpen,
  onDoor,
  onWalk,
  onVisit,
}: {
  area: ParkArea;
  doorOpen: boolean;
  onDoor: () => void;
  onWalk: (point: WalkPoint) => void;
  onVisit: (stop: ParkStop) => void;
}) {
  const inside = area === "pavilion";
  return (
    <>
      {inside ? <Pavilion onVisit={onVisit} /> : <Grounds onVisit={onVisit} />}
      <mesh
        position={inside ? [7, 0.09, -11] : [0, 0.09, -0.5]}
        rotation={[-Math.PI / 2, 0, 0]}
        onClick={(event) => {
          if (event.delta < 6) onWalk([event.point.x, event.point.z]);
        }}
      >
        <planeGeometry args={inside ? [13, 10] : [30, 30]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <PavilionDoor open={doorOpen} onDoor={onDoor} />
    </>
  );
}

export function PulsePlayParkCamera({ area, player }: { area: ParkArea; player: Point }) {
  const focus = useRef(new Vector3());
  const target = useRef(new Vector3());
  const eye = useRef(new Vector3());
  const first = useRef(true);
  useFrame(({ camera, size, invalidate }, delta) => {
    const inside = area === "pavilion";
    const x = inside ? 7 : 0;
    const z = inside ? -11 : -0.75;
    const aspect = Math.max(1, 0.8 / Math.max(0.3, size.width / size.height));
    const scale = (inside ? 0.79 : 1.92) * aspect;
    target.current.set(x + (player[0] - x) * 0.17, inside ? 0.8 : 1.2, z + (player[2] - z) * 0.14);
    const blend =
      first.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : 1 - Math.exp(-7 * Math.min(delta, 0.1));
    focus.current.lerp(target.current, blend);
    eye.current.set(10.7 * scale, 17 * scale, 19 * scale).add(focus.current);
    camera.position.lerp(eye.current, blend);
    camera.lookAt(focus.current);
    first.current = false;
    if (
      focus.current.distanceToSquared(target.current) +
        camera.position.distanceToSquared(eye.current) >
      0.0002
    ) {
      invalidate();
    }
  });
  return null;
}
