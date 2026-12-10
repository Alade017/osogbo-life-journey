import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useRef, type ReactNode } from "react";
import { MathUtils, Vector3, type Group } from "three";
import { CanvasLabel } from "./CanvasLabel";
import { WorldVehicles, WorldInstances, WorldTrees, type WorldInstance } from "./WorldScene";
import {
  LIBRARY,
  LIBRARY_FOOT_CLEARANCE,
  libraryFixtures,
  libraryPlanters,
  libraryStairs,
  libraryStudyPartitions,
  type LibraryArea,
  type LibraryPosition,
} from "@/game/library-lot";
import type { WalkPoint } from "@/game/grid-walk-path";

const oak = "#b58a5c";
const sage = "#667c63";
const light = "#e9dfc8";
const brick = "#99563e";
const glass = "#91bcc3";
const ink = "#34403a";

function Block({
  at,
  size,
  color,
  opacity = 1,
}: {
  at: LibraryPosition;
  size: LibraryPosition;
  color: string;
  opacity?: number;
}) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        roughness={0.85}
        opacity={opacity}
        transparent={opacity < 1}
        depthWrite={opacity === 1}
      />
    </mesh>
  );
}

function Windows({
  at,
  width,
  height,
  rotation = 0,
  door = false,
}: {
  at: LibraryPosition;
  width: number;
  height: number;
  rotation?: number;
  door?: boolean;
}) {
  return (
    <group position={at} rotation-y={rotation}>
      <Block at={[0, 0, 0]} size={[width, height, 0.06]} color={glass} opacity={0.49} />
      {(door ? [-0.5, 0.5] : [-0.5, -0.25, 0, 0.25, 0.5]).map((x) => (
        <Block key={x} at={[x * width, 0, 0.05]} size={[0.09, height + 0.08, 0.15]} color={sage} />
      ))}
      {(door ? [-0.5, 0.5] : [-0.5, 0.15, 0.5]).map((y) => (
        <Block key={y} at={[0, y * height, 0.05]} size={[width + 0.08, 0.09, 0.15]} color={sage} />
      ))}
    </group>
  );
}

function FrontDoors({ open, onClick }: { open: boolean; onClick: () => void }) {
  const doors = useRef<Group>(null);
  useFrame(({ invalidate }, delta) => {
    if (!doors.current) return;
    const offset = doors.current.children[1]!.position.x - 0.66;
    const target = open ? 1.24 : 0;
    const next = MathUtils.damp(offset, target, 14, delta);
    doors.current.children[0]!.position.x = -0.66 - next;
    doors.current.children[1]!.position.x = 0.66 + next;
    if (Math.abs(next - target) > 0.003) invalidate();
  });
  return (
    <group position={[0, 0, LIBRARY.front]} onClick={activate(onClick)}>
      <Block at={[0, 2.68, 0]} size={[2.78, 0.14, 0.22]} color={sage} />
      <group ref={doors}>
        {[-0.66, 0.66].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <Windows at={[0, 1.31, 0]} width={1.25} height={2.48} door />
            <Block at={[-Math.sign(x) * 0.46, 1.24, 0.16]} size={[0.09, 0.28, 0.08]} color={ink} />
          </group>
        ))}
      </group>
    </group>
  );
}

function activate(action: () => void) {
  return (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta < 6) action();
  };
}

const bookColors = ["#ac6c47", "#748270", "#b9a46f", "#dbd0ae", "#536e79"];
function Bookcase({ depth }: { depth: number }) {
  const rows = Array.from({ length: 5 }, (_, index) => 0.24 + index * 0.34);
  const books: WorldInstance[][] = bookColors.map(() => []);
  for (const [i, y] of rows.entries()) {
    for (let slot = 0; slot < Math.floor(depth / 0.23); slot++) {
      const height = 0.16 + ((slot + 2 * i) % 4) * 0.035;
      for (const side of [-1, 1]) {
        books[(slot + i) % books.length]!.push({
          position: [side * 0.26, y + height / 2 + 0.045, -depth / 2 + 0.16 + slot * 0.23],
          scale: [0.32, height, 0.16 + (slot % 2) * 0.035],
        });
      }
    }
  }
  return (
    <>
      <Block at={[0, 0.99, 0]} size={[0.15, 1.98, depth]} color={oak} />
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[0, 0.99, side * (depth / 2 - 0.06)]}
          size={[0.98, 1.98, 0.12]}
          color={oak}
        />
      ))}
      {[...rows, 1.97].map((y) => (
        <Block key={y} at={[0, y, 0]} size={[0.92, 0.09, depth]} color={oak} />
      ))}
      {books.map((items, i) => (
        <WorldInstances
          key={i}
          items={items}
          tone="wall"
          color={bookColors[i]}
          castShadow={false}
        />
      ))}
    </>
  );
}

function StudyTable({ width }: { width: number }) {
  return (
    <>
      <Block at={[0, 0.78, 0]} size={[width - 0.15, 0.14, 0.92]} color={oak} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Block at={[side * (width / 2 - 0.23), 0.37, 0]} size={[0.13, 0.74, 0.7]} color={ink} />
          {[-0.62, 0.62].map((x) => (
            <group key={x} position={[x, 0, side * 0.73]}>
              <Block at={[0, 0.43, 0]} size={[0.48, 0.14, 0.44]} color={sage} />
              <Block at={[0, 0.72, side * 0.17]} size={[0.48, 0.53, 0.09]} color={sage} />
              <Block at={[0, 0.2, 0]} size={[0.29, 0.4, 0.28]} color={ink} />
            </group>
          ))}
        </group>
      ))}
      <Block at={[-0.5, 0.861, 0.1]} size={[0.44, 0.022, 0.3]} color="#fbf1d6" />
    </>
  );
}

function FixtureModels({ area, onVisit }: { area: LibraryArea; onVisit: (id: string) => void }) {
  return libraryFixtures[area].map((item) => {
    let model: ReactNode;
    switch (item.kind) {
      case "books":
        model = <Bookcase depth={item.depth} />;
        break;
      case "study":
        model = <StudyTable width={item.width} />;
        break;
      case "desk":
        model = (
          <>
            <Block at={[0, 0.53, 0]} size={[item.width, 1.06, item.depth]} color={oak} />
            <Block at={[0, 1.09, 0]} size={[item.width + 0.16, 0.14, 1.17]} color={light} />
            <Block at={[0, 0.72, 0.57]} size={[item.width - 0.4, 0.42, 0.1]} color={sage} />
            <CanvasLabel text="CIRCULATION" position={[0, 0.73, 0.63]} fontSize={0.43} />
            {[-0.82, 0.82].map((x) => (
              <Block key={x} at={[x, 1.37, -0.22]} size={[0.47, 0.36, 0.1]} color={ink} />
            ))}
          </>
        );
        break;
      case "carrels":
        model = [-1.52, 0, 1.52].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <Block at={[0, 0.39, -0.13]} size={[1.34, 0.78, 0.74]} color={oak} />
            <Block at={[0, 1.17, -0.46]} size={[1.34, 0.78, 0.1]} color={sage} />
            <Block at={[0, 1.03, -0.22]} size={[0.46, 0.31, 0.08]} color={ink} />
            <Block at={[0, 0.36, 0.56]} size={[0.48, 0.72, 0.49]} color={sage} />
          </group>
        ));
        break;
      case "lounge":
        model = [-1.6, 0, 1.6].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <Block at={[0, 0.28, 0]} size={[1.34, 0.56, 0.82]} color={sage} />
            <Block at={[0, 0.76, -0.34]} size={[1.34, 0.64, 0.15]} color={sage} />
            <Block at={[0, 0.59, 0.04]} size={[1.17, 0.13, 0.67]} color={light} />
          </group>
        ));
    }
    return (
      <group
        key={item.id}
        position={[item.x, 0, item.z]}
        onClick={activate(() => onVisit(item.id))}
      >
        {model}
      </group>
    );
  });
}

function Staircase({ onClick }: { onClick: () => void }) {
  return (
    <group onClick={activate(onClick)}>
      {[
        [libraryStairs[0], libraryStairs[1]],
        [libraryStairs[2], libraryStairs[3]],
      ].map(([from, to], flight) => {
        if (!from || !to) return null;
        const run = (from[2] - to[2]) / 9;
        return (
          <group key={flight}>
            {Array.from({ length: 9 }, (_, i) => {
              const top = from[1] + (i + 1) * 0.2 - LIBRARY_FOOT_CLEARANCE;
              return (
                <Block
                  key={i}
                  at={[from[0], top / 2, from[2] - (i + 0.5) * run]}
                  size={[1.55, top, run + 0.01]}
                  color={oak}
                />
              );
            })}
            {[-0.77, 0.77].map((side) => (
              <group key={side}>
                {Array.from({ length: 5 }, (_, i) => (
                  <Block
                    key={i}
                    at={[from[0] + side, from[1] + 0.51 + i * 0.45, from[2] - run * i * 2.25]}
                    size={[0.06, 0.91, 0.06]}
                    color={sage}
                  />
                ))}
                <group
                  position={[from[0] + side, from[1] + 1.84, (from[2] + to[2]) / 2]}
                  rotation-x={Math.atan2(1.8, from[2] - to[2])}
                >
                  <Block
                    at={[0, 0, 0]}
                    size={[0.1, 0.08, Math.hypot(from[2] - to[2], 1.8)]}
                    color={sage}
                  />
                </group>
              </group>
            ))}
          </group>
        );
      })}
      <Block at={[4.9, 1.7, -2.1]} size={[3.75, 0.2, 1.08]} color={oak} />
      <Block at={[3.8, 3.5, -3.79]} size={[1.55, 0.2, 1.64]} color={oak} />
    </group>
  );
}

const brickBands: WorldInstance[] = Array.from({ length: 16 }, (_, i) => ({
  position: [0, 3.1 + i * 0.24, 6.121],
  scale: [16.1, 0.018, 0.024],
}));

function Exterior() {
  return (
    <>
      <Block at={[0, -0.2, 2.8]} size={[25, 0.38, 19]} color="#aa8068" />
      <Block at={[0, -0.24, 13.1]} size={[29, 0.4, 2.4]} color="#555d5b" />
      <Block at={[10.3, -0.17, 2.3]} size={[4.6, 0.29, 17.9]} color="#626761" />
      {[0, 4.2, 8.4].map((z) => (
        <Block key={z} at={[10.65, -0.012, z]} size={[3.2, 0.02, 0.07]} color={light} />
      ))}
      <WorldVehicles
        positions={[
          [10.8, 2.1, Math.PI / 2],
          [10.8, 6.3, Math.PI / 2],
        ]}
        size={4.4}
        colorOffset={1}
      />
      <Block at={[0, 7.15, 0]} size={[16.4, 0.25, 12.4]} color={light} />
      <Block at={[0, 7.38, -5.95]} size={[16.3, 0.27, 0.2]} color={sage} />
      <Block at={[0, 7.38, 6.06]} size={[16.3, 0.27, 0.2]} color={sage} />
      {[-8.1, 8.1].map((x) => (
        <Block key={x} at={[x, 7.38, 0]} size={[0.2, 0.27, 12]} color={sage} />
      ))}
      <Block at={[0, 7.47, -1.2]} size={[7.2, 0.28, 1.36]} color={sage} />
      {[-2.9, -1.75, -0.6, 0.55, 1.7, 2.85].map((x) => (
        <Block key={x} at={[x, 7.63, -1.2]} size={[1.06, 0.14, 1.2]} color={glass} />
      ))}
      {[
        [-5.15, -3.8],
        [4.2, -3.2],
        [5.9, -0.2],
      ].map(([x, z]) => (
        <Block key={x} at={[x!, 7.48, z!]} size={[1.3, 0.43, 0.91]} color="#969d97" />
      ))}
      <Block at={[0, 5, 6]} size={[16, 4, 0.24]} color={brick} />
      <WorldInstances items={brickBands} tone="wall" color="#b78268" castShadow={false} />
      <Block at={[0, 3.05, 6.36]} size={[15.1, 0.24, 1.02]} color={sage} />
      <CanvasLabel text="OLD TOWN LIBRARY" position={[0, 3.65, 6.15]} fontSize={1.25} />
      {[-4.6, 4.6].map((x) => (
        <Windows key={x} at={[x, 1.53, 6]} width={6.1} height={2.76} />
      ))}
      <Block at={[8, 4.67, 0]} size={[0.24, 4.67, 12]} color={brick} />
      <Block at={[8, 1.2, -3.2]} size={[0.24, 2.4, 5.7]} color={brick} />
      <Windows at={[8.04, 1.45, 2.83]} width={6.1} height={2.6} rotation={Math.PI / 2} />
      <Block at={[-8, 3.5, 0]} size={[0.24, 7, 12]} color={brick} />
      <Block at={[0, 3.5, -6]} size={[16, 7, 0.24]} color={brick} />
      {libraryPlanters.map(({ x, z, width, depth }) => (
        <group key={x}>
          <Block at={[x, 0.15, z]} size={[width, 0.3, depth]} color={sage} />
          <Block at={[x, 0.38, z - 1.58]} size={[2.35, 0.19, 0.59]} color={oak} />
          <Block at={[x, 0.2, z - 1.58]} size={[1.9, 0.39, 0.4]} color={ink} />
        </group>
      ))}
      <WorldTrees
        positions={[
          { position: [-5.5, 9.2], height: 1.65, canopyScale: 1.3 },
          { position: [5.5, 9.2], height: 1.4, canopyScale: 1.1 },
        ]}
      />
    </>
  );
}

export function OldTownLibraryScene({
  area,
  doorOpen,
  onDoor,
  onStairs,
  onWalk,
  onVisit,
}: {
  area: LibraryArea;
  doorOpen: boolean;
  onDoor: () => void;
  onStairs: () => void;
  onWalk: (point: WalkPoint) => void;
  onVisit: (id: string) => void;
}) {
  const outside = area === "courtyard";
  const upper = area === "archives";
  const level = upper ? LIBRARY.upperHeight : 0;
  return (
    <>
      <color attach="background" args={[outside ? "#d5ddcb" : "#e4dac6"]} />
      <hemisphereLight args={["#fff1d8", "#858c80", 2.05]} />
      <directionalLight position={[-11, 16, 12]} intensity={outside ? 2 : 1.6} color="#fff0da" />
      <mesh
        position={[0, level - 0.075, outside ? 9 : 0]}
        onClick={(event) => {
          if (event.delta < 6) {
            event.stopPropagation();
            onWalk([event.point.x, event.point.z]);
          }
        }}
      >
        <boxGeometry args={outside ? [16, 0.15, 6] : [LIBRARY.width, 0.15, LIBRARY.depth]} />
        <meshStandardMaterial color={outside ? "#b8886c" : upper ? "#aca990" : light} />
      </mesh>
      {outside && <Exterior />}
      {!upper && <FrontDoors open={doorOpen} onClick={onDoor} />}
      {!outside && (
        <group position-y={level}>
          <Block at={[0, 1.55, -6]} size={[16, 3.1, 0.2]} color={upper ? sage : oak} />
          <Block at={[-8, 0.47, 0]} size={[0.2, 0.94, 12]} color={upper ? sage : oak} />
          <Block at={[8, 0.18, 0]} size={[0.18, 0.36, 12]} color={sage} />
          {[-4.65, 4.65].map((x) => (
            <Block key={x} at={[x, 0.15, 6]} size={[6.65, 0.3, 0.2]} color={sage} />
          ))}
          <Windows at={[-7.94, 1.83, 0.5]} width={6.25} height={1.85} rotation={Math.PI / 2} />
          <Windows at={[-4.4, 1.9, -5.87]} width={5.7} height={1.63} />
          <FixtureModels area={area} onVisit={onVisit} />
          {upper ? (
            <>
              {libraryStudyPartitions.map(({ x, z, depth }) => (
                <Windows
                  key={x}
                  at={[x, 1.38, z]}
                  width={depth}
                  height={2.12}
                  rotation={Math.PI / 2}
                />
              ))}
              <group onClick={activate(onStairs)}>
                <Block at={[5, 0.05, -4.55]} size={[3.4, 0.13, 1.8]} color={oak} />
                <Block at={[5.35, 0.57, -5.55]} size={[4, 1.13, 0.12]} color={sage} />
                <CanvasLabel text="STAIRS DOWN" position={[5.3, 1.18, -5.47]} fontSize={0.55} />
              </group>
            </>
          ) : (
            <Staircase onClick={onStairs} />
          )}
        </group>
      )}
    </>
  );
}

export function LibraryCamera({
  area,
  player,
  wide,
}: {
  area: LibraryArea;
  player: LibraryPosition;
  wide: boolean;
}) {
  const focus = useRef(new Vector3());
  const desired = useRef(new Vector3());
  const eye = useRef(new Vector3());
  const initialized = useRef(false);
  useFrame(({ camera, size, invalidate }, delta) => {
    const outside = area === "courtyard";
    const portrait = Math.max(1, 0.84 / Math.max(0.3, size.width / size.height));
    const distance = portrait * (outside ? 1.65 : 1);
    desired.current.set(
      wide ? 0 : player[0] * 0.48,
      outside ? 2.5 : player[1] + 0.8,
      outside ? 3.2 + (wide ? 0 : (player[2] - 9) * 0.2) : player[2] * 0.46,
    );
    const snap =
      !initialized.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const blend = snap ? 1 : 1 - Math.exp(-7 * Math.min(delta, 0.1));
    focus.current.lerp(desired.current, blend);
    eye.current.set(9 * distance, 12 * distance, 13.4 * distance).add(focus.current);
    camera.position.lerp(eye.current, blend);
    camera.lookAt(focus.current);
    initialized.current = true;
    if (
      focus.current.distanceToSquared(desired.current) +
        camera.position.distanceToSquared(eye.current) >
      0.0002
    )
      invalidate();
  });
  return null;
}
