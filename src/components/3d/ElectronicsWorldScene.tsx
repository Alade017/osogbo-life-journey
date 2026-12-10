import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useRef } from "react";
import { MathUtils, type Group } from "three";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  showroom,
  showroomComputerTables,
  showroomParkedCars,
  showroomPlanters,
  type ElectronicsWorldArea,
  type ElectronicsWorldPoint,
} from "@/game/electronics-world";
import { CanvasLabel } from "./CanvasLabel";
import { WorldCamera, WorldVehicles } from "./WorldScene";

const palette = {
  navy: "#28384f",
  dark: "#27313d",
  steel: "#758796",
  silver: "#bbc8ce",
  paint: "#e1e5e4",
  tile: "#b6bec3",
  white: "#f2f3ee",
  glass: "#9fc9d5",
  screen: "#73bde9",
  asphalt: "#4e545d",
  leaf: "#73915b",
  cardboard: "#b7a084",
} as const;

function Block({
  at,
  size,
  color,
}: {
  at: ElectronicsWorldPoint;
  size: ElectronicsWorldPoint;
  color: string;
}) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.77} />
    </mesh>
  );
}

function pick(action: () => void) {
  return (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta <= 5) action();
  };
}

function Windows({ width, height, panes }: { width: number; height: number; panes: number }) {
  return (
    <>
      <mesh>
        <boxGeometry args={[width, height, 0.052]} />
        <meshStandardMaterial
          color={palette.glass}
          opacity={0.35}
          transparent
          depthWrite={false}
          roughness={0.18}
        />
      </mesh>
      {Array.from({ length: panes + 1 }, (_, i) => (
        <Block
          key={i}
          at={[width * (i / panes - 0.5), 0, 0.026]}
          size={[0.073, height, 0.12]}
          color={palette.steel}
        />
      ))}
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[0, (side * height) / 2, 0.025]}
          size={[width, 0.078, 0.13]}
          color={palette.steel}
        />
      ))}
    </>
  );
}

function Doors({ open, onDoor }: { open: boolean; onDoor: () => void }) {
  const left = useRef<Group>(null),
    right = useRef<Group>(null);
  const panel = showroom.doorWidth / 4;
  useFrame(({ invalidate }, dt) => {
    if (!left.current || !right.current) return;
    const target = open ? panel * 2.15 : panel;
    const x = MathUtils.damp(right.current.position.x, target, 19, dt);
    left.current.position.x = -x;
    right.current.position.x = x;
    if (Math.abs(x - target) > 0.006) invalidate();
  });
  return (
    <group onClick={pick(onDoor)}>
      <Block at={[0, 2.66, 0]} size={[3.1, 0.19, 0.26]} color={palette.navy} />
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? left : right} position={[side * panel, 1.28, 0.047]}>
          <Windows width={panel * 2 - 0.026} height={2.55} panes={1} />
          <Block at={[-side * 0.47, -0.12, 0.07]} size={[0.06, 0.32, 0.08]} color={palette.dark} />
        </group>
      ))}
    </group>
  );
}

function LoadingBay() {
  return (
    <>
      <group position={[9.14, 1.73, -12.65]} rotation-y={Math.PI / 2}>
        <Block at={[0, 0, 0]} size={[3.66, 3.41, 0.16]} color={palette.steel} />
        {Array.from({ length: 14 }, (_, i) => (
          <Block
            key={i}
            at={[0, -1.54 + i * 0.23, 0.092]}
            size={[3.54, 0.046, 0.042]}
            color={palette.silver}
          />
        ))}
      </group>
      <group position={[11.05, 0, -12.46]}>
        <Block at={[0, 0.47, 0]} size={[1.72, 0.28, 4.74]} color={palette.dark} />
        <Block at={[0, 1.59, -0.6]} size={[1.78, 1.96, 3.52]} color={palette.white} />
        <Block at={[0, 1.09, 1.73]} size={[1.72, 1.15, 1.19]} color={palette.silver} />
        <Block at={[0, 1.28, 2.338]} size={[1.38, 0.48, 0.042]} color={palette.glass} />
        {[-1, 1].flatMap((side) =>
          [-1.49, 1.38].map((z) => (
            <mesh key={`${side}:${z}`} position={[side * 0.87, 0.36, z]} rotation-z={Math.PI / 2}>
              <cylinderGeometry args={[0.33, 0.33, 0.18, 12]} />
              <meshStandardMaterial color={palette.dark} />
            </mesh>
          )),
        )}
      </group>
    </>
  );
}

function Forecourt() {
  return (
    <>
      <Block at={[0, -0.19, -5.1]} size={[27.4, 0.26, 28.3]} color={palette.asphalt} />
      <Block at={[0, -0.036, 2.31]} size={[20.1, 0.11, 4.67]} color={palette.tile} />
      <Block at={[0, -0.035, 6.68]} size={[3.1, 0.104, 4.6]} color={palette.tile} />
      {showroomPlanters.map(({ x, z, width, depth }) => (
        <group key={x} position={[x, 0, z]}>
          <Block at={[0, 0.18, 0]} size={[width, 0.36, depth]} color={palette.white} />
          <Block
            at={[0, 0.37, 0]}
            size={[width - 0.16, 0.044, depth - 0.16]}
            color={palette.leaf}
          />
          {[-0.32, 0, 0.32].map((n) => (
            <mesh key={n} position={[n * width, 0.57, 0]} scale={[0.54, 0.48, 0.42]}>
              <dodecahedronGeometry args={[1, 0]} />
              <meshStandardMaterial color={n ? "#688752" : "#4f734c"} />
            </mesh>
          ))}
        </group>
      ))}
      {showroomParkedCars.flatMap(({ x, z }) =>
        [-1, 1].map((side) => (
          <Block
            key={`${x}:${side}`}
            at={[x + side * 1.27, 0.003, z]}
            size={[0.056, 0.016, 3.54]}
            color={palette.white}
          />
        )),
      )}
      <WorldVehicles
        positions={showroomParkedCars.map(({ x, z }) => [x, z, Math.PI / 2])}
        size={4}
        colorOffset={2}
      />
      <LoadingBay />
    </>
  );
}

function Shell() {
  return (
    <>
      <Block at={[0, 2.31, -17]} size={[18, 4.62, 0.21]} color={palette.navy} />
      <Block at={[-9, 2.28, -8.49]} size={[0.23, 4.56, 17.0]} color={palette.navy} />
      <Block at={[9, 2.34, -10.09]} size={[0.23, 4.68, 13.72]} color={palette.navy} />
      <group position={[9.02, 1.7, -1.68]} rotation-y={Math.PI / 2}>
        <Windows width={3.31} height={3.41} panes={2} />
      </group>
      <Block at={[0, 4.36, -8.5]} size={[18.28, 0.28, 17.26]} color={palette.navy} />
      <Block at={[0, 4.52, -8.5]} size={[17.8, 0.075, 16.78]} color={palette.white} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Block at={[side * 9.02, 4.6, -8.48]} size={[0.26, 0.38, 17.11]} color={palette.steel} />
          <Block at={[side * 8.95, 1.77, 0.051]} size={[0.21, 3.54, 0.22]} color={palette.steel} />
          <group position={[side * 5.22, 1.69, 0.026]}>
            <Windows width={7.48} height={3.38} panes={5} />
          </group>
        </group>
      ))}
      <Block at={[0, 3.91, 0.055]} size={[18.13, 1.21, 0.31]} color={palette.navy} />
      <Block at={[0, 4.56, 0.05]} size={[18.35, 0.16, 0.45]} color={palette.silver} />
      <Block at={[0, 3.29, 0.05]} size={[18.35, 0.12, 0.32]} color={palette.silver} />
      <group position={[0, 3.93, 0.218]} scale-x={3.2}>
        <CanvasLabel text="ELECTRONICS WORLD" position={[0, 0, 0]} fontSize={0.72} />
      </group>
      <Block at={[0, 2.84, 0.64]} size={[3.82, 0.16, 1.31]} color={palette.steel} />
      <Block at={[0, 2.93, 0.58]} size={[3.61, 0.06, 1.22]} color={palette.silver} />
    </>
  );
}

function Screen({
  width,
  height,
  bright = true,
}: {
  width: number;
  height: number;
  bright?: boolean;
}) {
  return (
    <>
      <Block at={[0, 0, 0]} size={[width, height, 0.075]} color={palette.dark} />
      <mesh position={[0, 0, 0.042]}>
        <boxGeometry args={[width * 0.918, height * 0.874, 0.014]} />
        <meshStandardMaterial
          color={bright ? palette.screen : "#477eaa"}
          emissive="#4e8cbc"
          emissiveIntensity={bright ? 0.37 : 0.16}
        />
      </mesh>
      <Block
        at={[0, -height / 2 - 0.045, -0.016]}
        size={[width * 0.3, 0.067, 0.15]}
        color={palette.steel}
      />
    </>
  );
}

function TelevisionWall() {
  const wall = showroom.tvWall;
  return (
    <group position={[wall.x, 0, wall.z]} rotation-y={Math.PI / 2}>
      <Block at={[0, 1.73, -0.215]} size={[wall.depth, 3.46, 0.13]} color={palette.navy} />
      <Block
        at={[0, 0.49, -0.064]}
        size={[wall.depth, 0.98, wall.width - 0.14]}
        color={palette.silver}
      />
      <Block at={[0, 1.03, 0.01]} size={[wall.depth, 0.13, wall.width]} color={palette.white} />
      {[-2.91, -0.99, 0.99, 2.91].map((x, i) => (
        <group key={x} position={[x, 2.75, -0.126]}>
          <Screen width={1.62} height={0.89} bright={i % 2 === 0} />
        </group>
      ))}
      {[-2.65, 0, 2.65].map((x, i) => (
        <group key={x}>
          <group position={[x, 1.88, -0.118]}>
            <Screen width={i === 1 ? 2.28 : 1.97} height={1.08} bright={i !== 1} />
          </group>
          <Block at={[x, 1.13, 0.13]} size={[1.35, 0.09, 0.17]} color={palette.dark} />
        </group>
      ))}
    </group>
  );
}

function Island({ width, depth }: { width: number; depth: number }) {
  return (
    <>
      <Block at={[0, 0.88, 0]} size={[width, 0.105, depth]} color={palette.white} />
      <Block at={[0, 0.25, 0]} size={[width - 0.13, 0.08, depth * 0.7]} color={palette.navy} />
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[side * (width / 2 - 0.09), 0.43, 0]}
          size={[0.11, 0.86, depth * 0.86]}
          color={palette.steel}
        />
      ))}
    </>
  );
}

function Computers() {
  return showroomComputerTables.map(({ x, z, width, depth }, row) => (
    <group key={z} position={[x, 0, z]}>
      <Island width={width} depth={depth} />
      {[-0.86, 0, 0.86].map((x, index) => (
        <group key={x} position={[x, 0.943, 0.03]}>
          <group position={[0, row === 1 ? 0.34 : 0.225, -0.21]}>
            <Screen
              width={row === 1 ? 0.71 : 0.58}
              height={row === 1 ? 0.45 : 0.34}
              bright={index % 2 === 1}
            />
          </group>
          <Block
            at={[0, 0.026, 0.08]}
            size={[row === 1 ? 0.55 : 0.58, 0.052, 0.42]}
            color={palette.dark}
          />
          {row === 1 && (
            <Block at={[0.13, -0.48, -0.092]} size={[0.24, 0.43, 0.39]} color={palette.navy} />
          )}
        </group>
      ))}
    </group>
  ));
}

function Appliances() {
  const fridges = showroom.fridges;
  const washers = showroom.washers;
  return (
    <>
      <group position={[fridges.x, 0, fridges.z]}>
        {Array.from({ length: 6 }, (_, i) => (i - 2.5) * 1.16).map((x, i) => (
          <group key={x} position-x={x}>
            <Block
              at={[0, 1.07, 0]}
              size={[1.04, 2.14, 1.26]}
              color={i % 3 ? palette.silver : palette.white}
            />
            <Block at={[0, 0.7, 0.646]} size={[1.03, 0.052, 0.031]} color={palette.steel} />
            <Block at={[0.36, 1.28, 0.66]} size={[0.06, 0.41, 0.065]} color={palette.dark} />
            <Block at={[0.36, 0.43, 0.66]} size={[0.06, 0.21, 0.065]} color={palette.dark} />
          </group>
        ))}
      </group>
      <group position={[washers.x, 0, washers.z]}>
        {[-1.64, -0.55, 0.55, 1.64].map((x) => (
          <group key={x} position-x={x}>
            <Block at={[0, 0.59, 0]} size={[0.99, 1.18, 1.03]} color={palette.white} />
            <Block at={[0, 1.014, 0.526]} size={[0.84, 0.095, 0.027]} color={palette.silver} />
            {[
              { r: 0.365, z: 0.543, c: palette.steel },
              { r: 0.278, z: 0.568, c: palette.navy },
            ].map(({ r, z, c }) => (
              <mesh key={r} position={[0, 0.525, z]} rotation-x={Math.PI / 2}>
                <cylinderGeometry args={[r, r, 0.042, 18]} />
                <meshStandardMaterial color={c} />
              </mesh>
            ))}
          </group>
        ))}
      </group>
    </>
  );
}

function Stockroom({ inside }: { inside: boolean }) {
  const { x, z, width, depth } = showroom.stockroom;
  return (
    <group position={[x, 0, z]}>
      {inside && (
        <>
          <group position={[0, 1.31, depth / 2]}>
            <Windows width={width} height={2.62} panes={3} />
          </group>
          <Block at={[-width / 2, 1.36, 0]} size={[0.125, 2.72, depth]} color={palette.paint} />
        </>
      )}
      {[0.28, 0.9, 1.52, 2.14].map((y) => (
        <Block
          key={y}
          at={[0, y, -depth / 2 + 0.74]}
          size={[width - 0.35, 0.094, 0.9]}
          color={palette.navy}
        />
      ))}
      {[-1.24, -0.42, 0.42, 1.24].flatMap((x) =>
        [0.57, 1.16, 1.8].map((y) => (
          <Block
            key={`${x}:${y}`}
            at={[x, y, -depth / 2 + 0.78]}
            size={[0.52, 0.43, 0.64]}
            color={palette.cardboard}
          />
        )),
      )}
      <Block at={[0, 0.39, 0.32]} size={[1.52, 0.78, 1.25]} color={palette.cardboard} />
      <Block at={[0.26, 0.22, 1.43]} size={[1.59, 0.44, 0.87]} color={palette.cardboard} />
    </group>
  );
}

function Interior({ onVisit }: { onVisit?: ((id: string) => void) | undefined }) {
  const desk = showroom.checkout;
  const audio = showroom.audio;
  const gaming = showroom.gaming;
  const clicks = (id: string) => (onVisit ? { onClick: pick(() => onVisit(id)) } : {});
  return (
    <>
      {onVisit && (
        <>
          <Block at={[0, 1.75, -17]} size={[18, 3.5, 0.22]} color={palette.paint} />
          <Block at={[-9, 1.75, -8.5]} size={[0.22, 3.5, 17]} color={palette.paint} />
          <Block at={[9, 0.24, -8.5]} size={[0.22, 0.48, 17]} color={palette.navy} />
          <Block at={[0, 3.38, -16.86]} size={[18, 0.15, 0.13]} color={palette.navy} />
        </>
      )}
      <group {...clicks("tv")}>
        <TelevisionWall />
      </group>
      <group {...clicks("appliances")}>
        <Appliances />
      </group>
      <group {...clicks("computing")}>
        <Computers />
      </group>
      <Stockroom inside={!!onVisit} />
      <group position={[audio.x, 0, audio.z]} {...clicks("audio")}>
        <Island width={audio.width} depth={audio.depth} />
        {[-0.96, 0.96].map((x) => (
          <group key={x} position={[x, 0.935, 0]}>
            <Block at={[0, 0.42, 0]} size={[0.49, 0.84, 0.49]} color={palette.navy} />
            {[0.24, 0.58].map((y) => (
              <mesh key={y} position={[0, y, 0.249]}>
                <circleGeometry args={[0.14, 12]} />
                <meshStandardMaterial color={palette.steel} />
              </mesh>
            ))}
          </group>
        ))}
        <Block at={[0, 1.006, 0.2]} size={[1.25, 0.13, 0.24]} color={palette.dark} />
      </group>
      <group position={[gaming.x, 0, gaming.z]} {...clicks("gaming")}>
        <Island width={gaming.width} depth={gaming.depth} />
        <group position={[0, 1.325, -0.25]}>
          <Screen width={1.15} height={0.64} />
        </group>
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.93, 0.94, 0.19]}>
            <Block
              at={[0, 0.08, -0.12]}
              size={[0.47, 0.16, 0.38]}
              color={side < 0 ? palette.white : palette.navy}
            />
            <mesh position={[0, 0.028, 0.25]} scale={[0.2, 0.043, 0.092]}>
              <sphereGeometry args={[1, 9, 7]} />
              <meshStandardMaterial color={palette.dark} />
            </mesh>
          </group>
        ))}
      </group>
      <group position={[desk.x, 0, desk.z]} {...clicks("checkout")}>
        <Block at={[0, 0.46, -0.4]} size={[desk.width, 0.92, 0.79]} color={palette.navy} />
        <Block at={[0, 0.96, -0.4]} size={[desk.width + 0.04, 0.11, 0.91]} color={palette.white} />
        <Block
          at={[desk.width / 2 - 0.36, 0.46, 0.38]}
          size={[0.72, 0.92, 0.9]}
          color={palette.navy}
        />
        <Block
          at={[desk.width / 2 - 0.36, 0.96, 0.39]}
          size={[0.76, 0.11, 0.96]}
          color={palette.white}
        />
        <group position={[-0.72, 1.29, -0.35]}>
          <Screen width={0.59} height={0.39} bright={false} />
        </group>
        <CanvasLabel text="SERVICE DESK" position={[0, 0.495, 0.006]} fontSize={0.32} />
      </group>
    </>
  );
}

export function ElectronicsWorldScene({
  area,
  doorOpen,
  onDoor,
  onWalk,
  onVisit,
}: {
  area: ElectronicsWorldArea;
  doorOpen: boolean;
  onDoor: () => void;
  onWalk: (point: WalkPoint) => void;
  onVisit: (id: string) => void;
}) {
  const outside = area === "forecourt";
  return (
    <group name="electronics-world-showroom">
      {outside && (
        <>
          <Forecourt />
          <Shell />
        </>
      )}
      <mesh
        position={[0, -0.055, outside ? showroom.forecourtDepth / 2 : -showroom.depth / 2]}
        onClick={(event) => {
          event.stopPropagation();
          if (event.delta <= 5) onWalk([event.point.x, event.point.z]);
        }}
      >
        <boxGeometry
          args={[
            outside ? showroom.lotWidth : showroom.width,
            0.108,
            outside ? showroom.forecourtDepth : showroom.depth,
          ]}
        />
        <meshStandardMaterial color={outside ? palette.asphalt : palette.tile} />
      </mesh>
      {outside && (
        <Block
          at={[0, -0.052, -showroom.depth / 2]}
          size={[showroom.width, 0.104, showroom.depth]}
          color={palette.tile}
        />
      )}
      <Interior onVisit={outside ? undefined : onVisit} />
      <Doors open={doorOpen} onDoor={onDoor} />
    </group>
  );
}

export function ElectronicsWorldCamera({
  area,
  player,
}: {
  area: ElectronicsWorldArea;
  player: ElectronicsWorldPoint;
}) {
  const outside = area === "forecourt";
  return (
    <WorldCamera
      stage
      width={outside ? showroom.lotWidth : showroom.width}
      depth={outside ? 25 : showroom.depth}
      zoom={outside ? 1.3 : 1.36}
      minZoom={0.86}
      maxZoom={2}
      target={[
        player[0] * (outside ? 0.08 : 0.22),
        outside ? 1.85 : 0.6,
        outside ? -1.25 : -8.25 + (player[2] + 8.25) * 0.16,
      ]}
      polarAngle={outside ? 0.86 : 0.75}
    />
  );
}
