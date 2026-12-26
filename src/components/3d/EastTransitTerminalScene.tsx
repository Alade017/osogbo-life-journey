import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useRef } from "react";
import { Vector3 } from "three";
import { CanvasLabel } from "./CanvasLabel";
import { WorldInstances, WorldTrees, type WorldInstance } from "./WorldScene";
import {
  terminal,
  terminalBays,
  terminalBenches,
  terminalPlanters,
  terminalQueuePosts,
  terminalShelterPosts,
  terminalStations,
  type TerminalArea,
  type TerminalStop,
} from "@/game/east-transit-terminal";
import type { WalkPoint } from "@/game/grid-walk-path";

type Point = [number, number, number];
const timber = "#a77550";
const darkTimber = "#795338";
const emerald = "#326354";
const sage = "#708978";
const terracotta = "#b76648";
const cream = "#e5d5b8";
const glass = "#9bbcc0";
const asphalt = "#50595e";
const ink = "#293535";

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
        roughness={0.8}
        transparent={opacity < 1}
        opacity={opacity}
        depthWrite={opacity === 1}
      />
    </mesh>
  );
}

function hit(action: () => void) {
  return (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta < 6) action();
  };
}

function Roof({ at, width, depth }: { at: Point; width: number; depth: number }) {
  const pitch = 0.21;
  return (
    <group position={at}>
      {[-1, 1].map((side) => (
        <group key={side} position={[0, 0, (side * depth) / 4]} rotation={[side * pitch, 0, 0]}>
          <Box
            at={[0, 0, 0]}
            size={[width, 0.18, depth / (2 * Math.cos(pitch))]}
            color={terracotta}
          />
          <WorldInstances
            items={Array.from({ length: Math.ceil(width / 0.45) }, (_, index): WorldInstance => ({
              position: [-width / 2 + 0.23 + index * 0.44, 0.1, 0],
              scale: [0.04, 0.037, depth / (2 * Math.cos(pitch))],
            }))}
            color="#c9805f"
            tone="wall"
            castShadow={false}
          />
          <Box
            at={[0, -0.08, (side * depth) / 4]}
            size={[width + 0.12, 0.24, 0.15]}
            color={emerald}
          />
        </group>
      ))}
    </group>
  );
}

function TerminalDoor({ open, onDoor }: { open: boolean; onDoor: () => void }) {
  return (
    <group position={[0, 0, terminal.doorZ]} onClick={hit(onDoor)}>
      <Box at={[0, 2.72, 0]} size={[3.35, 0.19, 0.22]} color={emerald} />
      {[-1, 1].map((side) => (
        <group key={side} position={[side * (open ? 2.25 : 0.76), 1.32, 0]}>
          <Box at={[0, 0, 0]} size={[1.48, 2.63, 0.18]} color={emerald} />
          <Box at={[0, 0.06, 0.09]} size={[1.23, 2.22, 0.07]} color={glass} />
          <Box at={[-side * 0.48, 0, 0.16]} size={[0.06, 0.36, 0.08]} color={ink} />
        </group>
      ))}
    </group>
  );
}

function Minibus({ color }: { color: string }) {
  return (
    <>
      <Box at={[0, 0.96, 0]} size={[2.25, 1.25, 5.7]} color={color} />
      <Box at={[0, 1.76, -0.12]} size={[2.08, 0.62, 5.25]} color={ink} />
      <Box at={[0, 2.12, -0.12]} size={[2.2, 0.21, 5.3]} color={cream} />
      <Box at={[0, 1.78, 2.52]} size={[1.83, 0.52, 0.07]} color={glass} />
      {[-0.88, 0.88].map((x) => (
        <group key={x}>
          <Box at={[x, 0.75, 2.88]} size={[0.29, 0.15, 0.08]} color="#fff1c8" />
          {[-1.68, 1.6].map((z) => (
            <mesh key={z} position={[x, 0.44, z]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.43, 0.43, 0.36, 12]} />
              <meshStandardMaterial color={ink} />
            </mesh>
          ))}
        </group>
      ))}
      {[-1.65, -0.6, 0.45, 1.5].flatMap((z) =>
        [-1, 1].map((side) => (
          <Box
            key={`${side}:${z}`}
            at={[side * 1.05, 1.76, z]}
            size={[0.035, 0.46, 0.83]}
            color={glass}
          />
        )),
      )}
    </>
  );
}

function Forecourt({ onVisit }: { onVisit: (stop: TerminalStop) => void }) {
  return (
    <>
      <Box at={[0, -0.13, -2]} size={[31, 0.24, 33]} color={asphalt} />
      <Box at={[0, 0.008, -2.85]} size={[25, 0.04, 4.2]} color={cream} />
      <Box at={[0, 2.27, -12.3]} size={[24, 4.54, 9.4]} color={timber} />
      <Box at={[0, 3.83, -6.25]} size={[24, 1.42, 2.7]} color={timber} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box at={[side * 11.91, 1.5, -6.25]} size={[0.18, 3, 2.6]} color={darkTimber} />
          <Box at={[side * 6.89, 0.32, -5.08]} size={[10.21, 0.64, 0.28]} color={cream} />
        </group>
      ))}
      <Box at={[0, 0.02, -6.27]} size={[23.6, 0.065, 2.6]} color={cream} />
      <Roof at={[0, 4.75, -11]} width={25} depth={12.8} />
      <Box at={[0, 3.52, -4.78]} size={[16, 0.82, 0.28]} color={emerald} />
      <CanvasLabel text="EAST TRANSIT TERMINAL" position={[0, 3.52, -4.61]} fontSize={0.93} />
      {[-10, -7.5, -5, -2.5, 2.5, 5, 7.5, 10].map((x) => (
        <group key={x}>
          <Box at={[x, 1.61, -4.91]} size={[2.32, 2.34, 0.13]} color={emerald} />
          <Box at={[x, 1.64, -4.83]} size={[2.05, 2.05, 0.06]} color={glass} opacity={0.72} />
          <Box at={[x, 1.64, -4.78]} size={[0.065, 2.08, 0.04]} color={emerald} />
        </group>
      ))}
      {[-7.75, -2.75, 2.75, 7.75].map((x) => (
        <Roof key={x} at={[x, 3.18, 5.1]} width={4.85} depth={6.05} />
      ))}
      <WorldInstances
        tone="timber"
        color={darkTimber}
        items={terminalShelterPosts.map(({ x, z, width, depth }) => ({
          position: [x, 1.5, z],
          scale: [width, 3, depth],
        }))}
      />
      {terminalBays.map((bay) => (
        <group key={bay.id} position={[bay.x, 0, bay.z]} onClick={hit(() => onVisit(bay))}>
          <Minibus color={bay.color} />
          <Box at={[0, 2.93, 3.24]} size={[2.3, 0.49, 0.15]} color={emerald} />
          <CanvasLabel text={bay.label.toUpperCase()} position={[0, 2.93, 3.328]} fontSize={0.42} />
          {[-1.9, 1.9].map((side) => (
            <Box key={side} at={[side, 0.008, 0]} size={[0.075, 0.025, 6.5]} color="#ebdca4" />
          ))}
        </group>
      ))}
      {terminalPlanters.map(({ x, z, width, depth }) => (
        <group key={x + ":" + z}>
          <Box at={[x, 0.12, z]} size={[width, 0.24, depth]} color={cream} />
          <Box at={[x, 0.25, z]} size={[width - 0.22, 0.09, depth - 0.22]} color="#73905b" />
        </group>
      ))}
      <WorldTrees
        positions={terminalPlanters.map(({ x, z }) => ({
          position: [x, z],
          height: 2,
          canopyScale: 1.3,
        }))}
      />
      <group onClick={hit(() => onVisit(terminalStations.porter))}>
        <Box at={[-13.4, 0.42, 10]} size={[0.95, 0.84, 0.85]} color={timber} />
        <Box at={[-13.4, 1.47, 10]} size={[0.19, 2, 0.19]} color={darkTimber} />
        <Box at={[-13.4, 2.22, 10.1]} size={[2.35, 0.64, 0.13]} color={emerald} />
        <CanvasLabel text="LUGGAGE" position={[-13.4, 2.22, 10.18]} fontSize={0.53} />
      </group>
      <WorldInstances
        tone="wall"
        color="#f1e5cb"
        items={Array.from({ length: 7 }, (_, index) => ({
          position: [-1.65 + index * 0.55, 0.01, 10.4],
          scale: [0.3, 0.025, 2.7],
        }))}
        castShadow={false}
      />
    </>
  );
}

function Seat({ x, z, onClick }: { x: number; z: number; onClick: () => void }) {
  return (
    <group position={[x, 0, z]} onClick={hit(onClick)}>
      <Box at={[0, 0.45, 0]} size={[2.3, 0.13, 0.68]} color={timber} />
      <Box at={[0, 0.77, -0.34]} size={[2.3, 0.52, 0.09]} color={timber} />
      {[-0.86, 0.86].map((leg) => (
        <Box key={leg} at={[leg, 0.22, 0]} size={[0.09, 0.46, 0.64]} color={ink} />
      ))}
    </group>
  );
}

function Counter({ x, dispatch, onClick }: { x: number; dispatch: boolean; onClick: () => void }) {
  return (
    <group position={[x, 0, -15.35]} onClick={hit(onClick)}>
      <Box at={[0, 0.56, 0.6]} size={[6.6, 1.12, 0.92]} color={timber} />
      <Box at={[0, 1.16, 0.6]} size={[6.78, 0.12, 1.08]} color={cream} />
      <Box at={[0, 2.55, 0.65]} size={[6.7, 0.35, 0.2]} color={sage} />
      <CanvasLabel
        text={dispatch ? "DISPATCH" : "TICKETS & INFORMATION"}
        position={[0, 2.55, 0.765]}
        fontSize={0.62}
      />
      {[-2.15, 0, 2.15].map((offset) => (
        <group key={offset}>
          <Box at={[offset, 1.93, 0.57]} size={[1.94, 1.25, 0.09]} color={glass} opacity={0.42} />
          <Box at={[offset, 1.35, 0.46]} size={[0.55, 0.33, 0.15]} color={ink} />
        </group>
      ))}
      {[-3.23, 3.23].map((side) => (
        <Box key={side} at={[side, 1.31, 0.59]} size={[0.19, 2.62, 0.21]} color={emerald} />
      ))}
    </group>
  );
}

function Hall({ onVisit }: { onVisit: (stop: TerminalStop) => void }) {
  return (
    <>
      <Box at={[0, -0.12, -11]} size={[terminal.hallWidth, 0.24, 12]} color={cream} />
      <Box at={[0, 1.55, terminal.hallBack]} size={[24.2, 3.1, 0.22]} color="#ece2cf" />
      <Box at={[-12, 1.53, -11]} size={[0.22, 3.06, 12]} color="#ece2cf" />
      <Box at={[12, 0.2, -11]} size={[0.22, 0.4, 12]} color={sage} />
      <Box at={[0, 0.29, -16.86]} size={[24, 0.57, 0.15]} color={sage} />
      <Box at={[-11.86, 0.29, -11]} size={[0.15, 0.57, 12]} color={sage} />
      {[-9, -6, -3, 3, 6, 9].map((x) => (
        <group key={x}>
          <Box at={[x, 1.25, -5.02]} size={[2.35, 0.64, 0.12]} color={sage} />
          <Box at={[x, 1.52, -4.94]} size={[2.12, 1.74, 0.06]} color={glass} opacity={0.37} />
        </group>
      ))}
      <Counter x={-6.5} dispatch={false} onClick={() => onVisit(terminalStations.ticketing)} />
      <Counter x={7.5} dispatch onClick={() => onVisit(terminalStations.dispatch)} />
      <Box at={[0.4, 0.017, -10.8]} size={[2.25, 0.035, 10.6]} color="#ccbb9e" />
      <Box at={[0, 2.31, -16.8]} size={[5.75, 1.1, 0.12]} color={ink} />
      <CanvasLabel text="DEPARTURES" position={[0, 2.48, -16.724]} fontSize={0.63} />
      <CanvasLabel
        text="REGIONAL  •  LOCAL"
        position={[0, 2.09, -16.723]}
        fontSize={0.52}
        color="#e5cf8e"
      />
      {[4.05, 10.95].map((x) => (
        <group key={x}>
          <Box at={[x, 0.48, -15.55]} size={[0.12, 0.96, 2.85]} color={sage} />
          <Box at={[x, 1.64, -15.55]} size={[0.09, 1.36, 2.85]} color={glass} opacity={0.35} />
          <Box at={[x, 2.38, -15.55]} size={[0.16, 0.12, 2.85]} color={emerald} />
        </group>
      ))}
      {[5.7, 9.1].map((x) => (
        <group key={x}>
          <Box at={[x, 0.48, -16.45]} size={[2.65, 0.96, 0.63]} color={timber} />
          <Box at={[x, 1.12, -16.5]} size={[0.67, 0.31, 0.14]} color={ink} />
        </group>
      ))}
      <WorldInstances
        tone="wall"
        color={sage}
        items={terminalQueuePosts.map(({ x, z, width, depth }) => ({
          position: [x, 0.46, z],
          scale: [width, 0.9, depth],
        }))}
        castShadow={false}
      />
      {terminalBenches.map(({ x, z }) => (
        <Seat key={x + ":" + z} x={x} z={z} onClick={() => onVisit(terminalStations.waiting)} />
      ))}
      {[-11.2, -9.7, -8.2].map((z) => (
        <group
          key={z}
          position={[-10.8, 0, z]}
          onClick={hit(() => onVisit(terminalStations.ticketing))}
        >
          <Box at={[0, 0.68, 0]} size={[0.7, 1.36, 0.56]} color={sage} />
          <Box at={[0.31, 1.19, 0]} size={[0.12, 0.28, 0.43]} color={glass} />
        </group>
      ))}
    </>
  );
}

export function EastTransitTerminalScene({
  area,
  doorOpen,
  onDoor,
  onWalk,
  onVisit,
}: {
  area: TerminalArea;
  doorOpen: boolean;
  onDoor: () => void;
  onWalk: (point: WalkPoint) => void;
  onVisit: (stop: TerminalStop) => void;
}) {
  const inside = area === "hall";
  return (
    <>
      {inside ? <Hall onVisit={onVisit} /> : <Forecourt onVisit={onVisit} />}
      <mesh
        position={[0, 0.04, inside ? -11 : 4.3]}
        rotation={[-Math.PI / 2, 0, 0]}
        onClick={(event) => {
          if (event.delta < 6) onWalk([event.point.x, event.point.z]);
        }}
      >
        <planeGeometry args={[inside ? 24 : 29, inside ? 12 : 18.6]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <TerminalDoor open={doorOpen} onDoor={onDoor} />
    </>
  );
}

export function EastTransitTerminalCamera({ area, player }: { area: TerminalArea; player: Point }) {
  const focus = useRef(new Vector3());
  const target = useRef(new Vector3());
  const eye = useRef(new Vector3());
  const first = useRef(true);
  useFrame(({ camera, size, invalidate }, delta) => {
    const inside = area === "hall";
    const center = inside ? -11 : -2;
    const aspectFactor = Math.max(1, 0.94 / Math.max(0.3, size.width / size.height));
    const scale = (inside ? 1 : 1.52) * aspectFactor;
    target.current.set(player[0] * 0.16, inside ? 0.7 : 1.35, center + (player[2] - center) * 0.13);
    const blend =
      first.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : 1 - Math.exp(-7 * Math.min(delta, 0.1));
    focus.current.lerp(target.current, blend);
    eye.current.set(10.7 * scale, 18 * scale, 20 * scale).add(focus.current);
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
