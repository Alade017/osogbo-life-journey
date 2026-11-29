import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useRef } from "react";
import { MathUtils, Vector3, type Group } from "three";
import { CanvasLabel } from "./CanvasLabel";
import { WorldInstances, WorldTrees, type WorldInstance } from "./WorldScene";
import {
  ARTS_CENTRE,
  artsFixtures,
  artsPartitions,
  artsPlanters,
  artsStairFlights,
  artsStairOpening,
  type ArtsArea,
} from "@/game/arts-centre-lot";
import type { WalkPoint } from "@/game/grid-walk-path";

type Point = [number, number, number];
const brick = "#97583f";
const sage = "#637960";
const oak = "#b18456";
const plaster = "#e9dfc9";
const ink = "#333b38";
const glass = "#a2c3c0";

function Block({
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
        roughness={0.82}
        transparent={opacity < 1}
        opacity={opacity}
        depthWrite={opacity === 1}
      />
    </mesh>
  );
}

function Glazing({
  at,
  width,
  height,
  panes = 3,
}: {
  at: Point;
  width: number;
  height: number;
  panes?: number;
}) {
  return (
    <group position={at}>
      <Block at={[0, 0, 0]} size={[width, height, 0.08]} color={glass} opacity={0.48} />
      {Array.from({ length: panes + 1 }, (_, i) => (
        <Block
          key={i}
          at={[width * (i / panes - 0.5), 0, 0]}
          size={[0.085, height, 0.13]}
          color={sage}
        />
      ))}
      {[-1, 1].map((edge) => (
        <Block
          key={edge}
          at={[0, (edge * height) / 2, 0]}
          size={[width, 0.09, 0.14]}
          color={sage}
        />
      ))}
    </group>
  );
}

function onPick(action: () => void) {
  return (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta < 6) action();
  };
}

function Entrance({ open, onDoor }: { open: boolean; onDoor: () => void }) {
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  useFrame(({ invalidate }, delta) => {
    if (!left.current || !right.current) return;
    const target = open ? 1.18 : 0;
    const offset = MathUtils.damp(right.current.position.x - 0.68, target, 14, delta);
    left.current.position.x = -0.68 - offset;
    right.current.position.x = 0.68 + offset;
    if (Math.abs(offset - target) > 0.003) invalidate();
  });
  return (
    <group position={[0, 0, ARTS_CENTRE.front]} onClick={onPick(onDoor)}>
      <Block at={[0, 2.76, 0]} size={[2.85, 0.17, 0.23]} color={sage} />
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? left : right} position={[side * 0.68, 0, 0]}>
          <Glazing at={[0, 1.33, 0]} width={1.31} height={2.66} panes={1} />
          <Block at={[-side * 0.49, 1.16, 0.12]} size={[0.07, 0.32, 0.09]} color={ink} />
        </group>
      ))}
    </group>
  );
}

function Artwork({ at, color }: { at: Point; color: string }) {
  return (
    <group position={at}>
      <Block at={[0, 0, 0]} size={[0.82, 0.67, 0.08]} color={oak} />
      <Block at={[0, 0, 0.047]} size={[0.72, 0.56, 0.018]} color={color} />
      <group rotation-z={0.33}>
        <Block at={[-0.08, 0, 0.06]} size={[0.15, 0.48, 0.01]} color="#e4bd75" />
      </group>
      <Block at={[0.14, -0.09, 0.064]} size={[0.22, 0.17, 0.012]} color="#f7e7c9" />
    </group>
  );
}

function Sculpture({ x, tint }: { x: number; tint: string }) {
  return (
    <group position-x={x}>
      <Block at={[0, 0.3, 0]} size={[0.74, 0.6, 0.72]} color={plaster} />
      <mesh position={[0, 1.1, 0]} rotation={[0.3, 0.36, 0.45]} scale={[0.38, 0.7, 0.31]}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color={tint} metalness={0.27} roughness={0.58} />
      </mesh>
    </group>
  );
}

function Fixture({
  kind,
}: {
  kind: (typeof artsFixtures)[keyof typeof artsFixtures][number]["kind"];
}) {
  switch (kind) {
    case "stage":
      return (
        <>
          <Block at={[0, 0.16, 0]} size={[5.2, 0.32, 3]} color={oak} />
          <Block at={[0, 1.7, -1.41]} size={[5.2, 3, 0.16]} color={sage} />
          <Block at={[0, 3.25, -0.1]} size={[5.2, 0.15, 2.68]} color={sage} />
          <CanvasLabel text="COURTYARD STAGE" position={[0, 2.5, -1.31]} fontSize={0.65} />
          {[-2, 2].map((x) => (
            <Block key={x} at={[x, 0.73, -0.85]} size={[0.48, 0.82, 0.45]} color={ink} />
          ))}
        </>
      );
    case "sculpture":
      return (
        <>
          <Sculpture x={-0.85} tint="#a77953" />
          <Sculpture x={0.85} tint="#456b62" />
        </>
      );
    case "reception":
      return (
        <>
          <Block at={[0, 0.52, 0]} size={[3.8, 1.04, 1.2]} color={oak} />
          <Block at={[0, 1.08, 0]} size={[3.87, 0.13, 1.23]} color={plaster} />
          <Block at={[0, 0.62, 0.61]} size={[2.85, 0.39, 0.07]} color={sage} />
          <CanvasLabel text="RECEPTION" position={[0, 0.63, 0.66]} fontSize={0.43} />
          <Block at={[-0.8, 1.28, 0.05]} size={[0.59, 0.29, 0.13]} color={ink} />
        </>
      );
    case "exhibit":
      return (
        <>
          <Block at={[0, 1.03, -0.45]} size={[4.6, 2.06, 0.2]} color={plaster} />
          <Artwork at={[-1.4, 1.34, -0.31]} color="#4b7c76" />
          <Artwork at={[0, 1.34, -0.31]} color="#b15540" />
          <Artwork at={[1.4, 1.34, -0.31]} color="#53677b" />
          <group position-z={0.18}>
            <Sculpture x={-1.75} tint="#786049" />
            <Sculpture x={1.75} tint="#667f73" />
          </group>
        </>
      );
    case "workshop":
      return (
        <>
          <Block at={[0, 0.78, 0]} size={[3.05, 0.14, 1.17]} color={oak} />
          {[-1.2, 1.2].map((x) => (
            <Block key={x} at={[x, 0.37, 0]} size={[0.12, 0.74, 0.75]} color={ink} />
          ))}
          {[-0.93, 0, 0.93].map((x) => (
            <group key={x} position-x={x}>
              <Block at={[0, 0.42, 0.81]} size={[0.43, 0.16, 0.36]} color={sage} />
              <Block at={[0, 0.2, 0.81]} size={[0.21, 0.41, 0.21]} color={ink} />
              <Block at={[0, 0.86, 0.1]} size={[0.49, 0.02, 0.37]} color="#f6ebce" />
              <Block at={[0.18, 0.92, -0.2]} size={[0.12, 0.14, 0.12]} color={brick} />
            </group>
          ))}
          {[-2, 2].map((x) => (
            <group key={x} position-x={x}>
              <Block at={[0, 0.74, -0.34]} size={[0.07, 1.48, 0.13]} color={oak} />
              <Artwork at={[0, 1.31, -0.23]} color="#66786c" />
            </group>
          ))}
        </>
      );
    case "design":
      return (
        <>
          <Block at={[0, 0.78, 0]} size={[4.52, 0.14, 1.2]} color={oak} />
          {[-1.5, 0, 1.5].map((x) => (
            <group key={x} position-x={x}>
              <Block at={[0, 0.39, -0.17]} size={[0.12, 0.78, 0.91]} color={ink} />
              <Block at={[0, 1.08, -0.32]} size={[0.69, 0.43, 0.12]} color={ink} />
              <Block at={[0, 1.08, -0.249]} size={[0.57, 0.32, 0.015]} color="#7b9e9b" />
              <Block at={[0, 0.41, 0.79]} size={[0.48, 0.82, 0.38]} color={sage} />
            </group>
          ))}
        </>
      );
    case "supplies":
      return (
        <>
          <Block at={[0, 0.66, 0]} size={[2.3, 1.32, 0.88]} color={sage} />
          {[-0.75, 0, 0.75].map((x) => (
            <group key={x} position-x={x}>
              <Block at={[0, 0.65, -0.445]} size={[0.68, 1.18, 0.07]} color={oak} />
              <Block at={[0.22, 0.75, -0.492]} size={[0.1, 0.15, 0.045]} color={ink} />
            </group>
          ))}
        </>
      );
    case "music":
      return (
        <>
          <Block at={[0, 0.84, 0.11]} size={[2.33, 0.2, 0.57]} color={ink} />
          <Block at={[0, 0.949, 0.24]} size={[2.14, 0.025, 0.26]} color={plaster} />
          {Array.from({ length: 23 }, (_, i) => (
            <Block
              key={i}
              at={[(i - 11) * 0.092, 0.974, 0.17]}
              size={[0.039, 0.038, 0.15]}
              color={ink}
            />
          ))}
          {[-0.95, 0.95].map((x) => (
            <Block key={x} at={[x, 0.42, 0.11]} size={[0.09, 0.84, 0.46]} color={ink} />
          ))}
          {[-1.75, 1.75].map((x) => (
            <group key={x} position={[x, 0, -0.31]}>
              <mesh position={[0, 0.57, 0]} scale={[0.32, 0.44, 0.12]}>
                <sphereGeometry args={[1, 10, 6]} />
                <meshStandardMaterial color={oak} />
              </mesh>
              <Block at={[0, 1.13, 0]} size={[0.09, 0.63, 0.09]} color={ink} />
              <Block at={[0, 0.11, 0]} size={[0.39, 0.22, 0.3]} color={ink} />
            </group>
          ))}
        </>
      );
  }
}

const mortar: WorldInstance[] = Array.from({ length: 7 }, (_, i) => ({
  position: [0, 3.12 + i * 0.19, 6.122],
  scale: [20, 0.018, 0.025],
}));

function Exterior() {
  const upper = ARTS_CENTRE.upperHeight;
  return (
    <>
      <Block at={[0, -0.15, 3]} size={[25, 0.25, 21]} color="#9f7964" />
      <Block at={[0, -0.2, 14.15]} size={[27, 0.29, 2.1]} color="#5b635d" />
      <Block at={[0, upper + 4.35, 0]} size={[20.35, 0.23, 12.38]} color={plaster} />
      {[-6.1, 6.1].map((z) => (
        <Block key={z} at={[0, upper + 4.56, z]} size={[20.4, 0.25, 0.15]} color={sage} />
      ))}
      {[-10.1, 10.1].map((x) => (
        <Block key={x} at={[x, upper + 4.56, 0]} size={[0.15, 0.25, 12.2]} color={sage} />
      ))}
      <Block at={[0, 3.58, 6]} size={[20, 1.45, 0.23]} color={brick} />
      <Block at={[0, 4.24 + upper / 2, 6]} size={[20, upper, 0.23]} color={brick} />
      <WorldInstances items={mortar} tone="wall" color="#ba896e" castShadow={false} />
      <group position-y={upper}>
        <WorldInstances items={mortar} tone="wall" color="#ba896e" castShadow={false} />
      </group>
      {[-5.65, 5.65].map((x) => (
        <group key={x} position={[x, 5.62, 6.18]}>
          <Block at={[0, 0, -0.025]} size={[6.84, 2.12, 0.1]} color={oak} />
          <Glazing at={[0, 0, 0.064]} width={6.6} height={1.93} panes={4} />
        </group>
      ))}
      <Block at={[0, 2.9, 6.38]} size={[19.7, 0.17, 0.87]} color={sage} />
      <CanvasLabel text="YOUTH ARTS CENTRE" position={[0, 3.57, 6.145]} fontSize={1.18} />
      {[-5.67, 5.67].map((x) => (
        <Glazing key={x} at={[x, 1.43, 6]} width={8.47} height={2.79} panes={4} />
      ))}
      <Block at={[0, 2.12 + upper / 2, -6]} size={[20, 4.24 + upper, 0.23]} color={brick} />
      <Block at={[-10, 2.12 + upper / 2, 0]} size={[0.23, 4.24 + upper, 12]} color={brick} />
      <Block at={[10, 2.12 + upper / 2, -2.9]} size={[0.23, 4.24 + upper, 6.2]} color={brick} />
      <Block at={[10, 3.56 + upper / 2, 3.05]} size={[0.23, 1.42 + upper, 5.9]} color={brick} />
      <group position={[10, 1.45, 3.05]} rotation-y={Math.PI / 2}>
        <Glazing at={[0, 0, 0]} width={5.9} height={2.76} />
      </group>
      <Block at={[-0.8, upper + 4.56, -0.8]} size={[7.3, 0.21, 1.45]} color={sage} />
      {[-3.75, -2.57, -1.39, -0.21, 0.97, 2.15].map((x) => (
        <Block key={x} at={[x, upper + 4.73, -0.8]} size={[1.1, 0.16, 1.25]} color={glass} />
      ))}
      {[-7, 6.4].map((x) => (
        <Block key={x} at={[x, upper + 4.6, -3.9]} size={[1.42, 0.51, 1.1]} color="#a1a49a" />
      ))}
      {artsPlanters.map(({ x, z, width, depth }) => (
        <Block key={x} at={[x, 0.18, z]} size={[width, 0.36, depth]} color={sage} />
      ))}
      <WorldTrees
        positions={artsPlanters.map(({ x, z }) => ({
          position: [x, z],
          height: 1.52,
          canopyScale: 1.4,
        }))}
      />
    </>
  );
}

function Staircase({ onStairs, upperView = false }: { onStairs: () => void; upperView?: boolean }) {
  const rise = ARTS_CENTRE.upperHeight / 2;
  const [lower, upper] = artsStairFlights;
  return (
    <group onClick={onPick(onStairs)}>
      {(upperView ? [upper] : artsStairFlights).map(({ x, startZ, endZ, bottom }) => {
        const run = endZ - startZ;
        return (
          <group key={x}>
            {Array.from({ length: 9 }, (_, index) => {
              const top = bottom + (rise * (index + 1)) / 9;
              return (
                <Block
                  key={index}
                  at={[x, top / 2, startZ + (run * (index + 0.5)) / 9]}
                  size={[1.55, top, Math.abs(run) / 9 + 0.01]}
                  color={oak}
                />
              );
            })}
            {!upperView &&
              [-0.77, 0.77].map((side) => (
                <group key={side}>
                  {[0, 0.5, 1].map((progress) => (
                    <Block
                      key={progress}
                      at={[x + side, bottom + rise * progress + 0.44, startZ + run * progress]}
                      size={[0.065, 0.88, 0.065]}
                      color={sage}
                    />
                  ))}
                  <group
                    position={[x + side, bottom + rise / 2 + 0.88, (startZ + endZ) / 2]}
                    rotation-x={-Math.atan(rise / run)}
                  >
                    <Block at={[0, 0, 0]} size={[0.09, 0.08, Math.hypot(run, rise)]} color={sage} />
                  </group>
                </group>
              ))}
          </group>
        );
      })}
      {!upperView && (
        <>
          <Block
            at={[(lower.x + upper.x) / 2, rise - 0.095, lower.endZ]}
            size={[4.55, 0.19, 0.84]}
            color={oak}
          />
          <Block
            at={[upper.x, ARTS_CENTRE.upperHeight - 0.085, 1.76]}
            size={[1.55, 0.17, 0.82]}
            color={oak}
          />
          <CanvasLabel
            text="UP TO STUDIOS"
            position={[lower.x, 2.1, lower.startZ + 0.19]}
            fontSize={0.5}
          />
        </>
      )}
    </group>
  );
}

const { xMin, xMax, zMin, zMax } = artsStairOpening;

export function YouthArtsCentreScene({
  area,
  doorOpen,
  onDoor,
  onStairs,
  onWalk,
  onVisit,
}: {
  area: ArtsArea;
  doorOpen: boolean;
  onDoor: () => void;
  onStairs: () => void;
  onWalk: (point: WalkPoint) => void;
  onVisit: (label: string, point: WalkPoint) => void;
}) {
  const outside = area === "courtyard";
  const upstairs = area === "studios";
  const level = upstairs ? ARTS_CENTRE.upperHeight : 0;
  const floor: [number, number, number, number][] = upstairs
    ? [
        [-10, xMin, -6, 6],
        [xMax, 10, -6, 6],
        [xMin, xMax, -6, zMin],
        [xMin, xMax, zMax, 6],
      ]
    : [[-10, 10, outside ? 6 : -6, outside ? 13 : 6]];
  return (
    <>
      <color attach="background" args={[outside ? "#d1dcc9" : "#e6daca"]} />
      <hemisphereLight args={["#fff1da", "#8d9684", 2.05]} />
      <directionalLight position={[-10, 17, 12]} intensity={1.8} color="#fff1dd" />
      {floor.map(([left, right, near, far]) => (
        <mesh
          key={left + ":" + near}
          position={[(left + right) / 2, level - 0.077, (near + far) / 2]}
          onClick={(event) => {
            if (event.delta < 6) {
              event.stopPropagation();
              onWalk([event.point.x, event.point.z]);
            }
          }}
        >
          <boxGeometry args={[right - left, 0.15, far - near]} />
          <meshStandardMaterial color={outside ? "#b8876d" : upstairs ? "#c1b79d" : plaster} />
        </mesh>
      ))}
      {outside && <Exterior />}
      {upstairs && <Staircase upperView onStairs={onStairs} />}
      {!upstairs && <Entrance open={doorOpen} onDoor={onDoor} />}
      {!outside && (
        <group position-y={level}>
          <Block at={[0, 1.6, -6]} size={[20, 3.2, 0.21]} color={upstairs ? sage : oak} />
          <Block at={[-10, 0.42, 0]} size={[0.18, 0.84, 12]} color={sage} />
          <Block at={[10, 0.18, 0]} size={[0.18, 0.36, 12]} color={sage} />
          {[-5.67, 5.67].map((x) => (
            <Block key={x} at={[x, 0.17, 6]} size={[8.47, 0.34, 0.2]} color={sage} />
          ))}
          <Glazing at={[-5.45, 1.98, -5.87]} width={6.5} height={1.73} />
          {upstairs ? (
            <>
              {artsPartitions.map(({ x, z, width, depth }) => (
                <group key={x} position={[x, 1.04, z]} rotation-y={depth > width ? Math.PI / 2 : 0}>
                  <Glazing at={[0, 0, 0]} width={Math.max(width, depth)} height={2.08} />
                  <Block
                    at={[0, -0.78, 0]}
                    size={[Math.max(width, depth), 0.52, 0.14]}
                    color={sage}
                  />
                </group>
              ))}
              <CanvasLabel
                text="ART WORKSHOP"
                position={[-5.35, 2.52, -1.07]}
                fontSize={0.54}
                color={ink}
              />
              <CanvasLabel
                text="MUSIC STUDIO"
                position={[6.5, 2.52, -1.07]}
                fontSize={0.54}
                color={ink}
              />
              {[3, 4, 5, 6, 7, 8].map((x) => (
                <Block
                  key={x}
                  at={[x, 2.02, -5.86]}
                  size={[0.74, 1.28, 0.14]}
                  color={x % 2 ? oak : ink}
                />
              ))}
              <group onClick={onPick(onStairs)}>
                {[xMin, xMax].map((x) => (
                  <Block
                    key={x}
                    at={[x, 0.51, (zMin + zMax) / 2]}
                    size={[0.07, 1.02, zMax - zMin]}
                    color={sage}
                    opacity={0.74}
                  />
                ))}
                <Block
                  at={[(xMin + xMax) / 2, 0.51, zMin]}
                  size={[xMax - xMin, 1.02, 0.075]}
                  color={sage}
                />
                <Block at={[4.5, -0.04, 1.78]} size={[1.55, 0.08, 0.78]} color={oak} />
                <CanvasLabel
                  text="STAIRS DOWN"
                  position={[4.5, 1.1, zMin + 0.08]}
                  fontSize={0.53}
                />
              </group>
            </>
          ) : (
            <>
              <CanvasLabel
                text="EXHIBITION HALL"
                position={[-5.5, 3.01, -5.87]}
                fontSize={0.61}
                color={plaster}
              />
              {[-8, -6.4, -4.8, -3.2, -1.6].map((x, i) => (
                <Artwork key={x} at={[x, 1.01, -5.84]} color={i % 2 ? sage : brick} />
              ))}
              <Staircase onStairs={onStairs} />
            </>
          )}
        </group>
      )}
      {artsFixtures[area].map((item) => (
        <group
          key={item.kind}
          position={[item.x, level, item.z]}
          onClick={onPick(() => onVisit(item.label, item.approach))}
        >
          <Fixture kind={item.kind} />
        </group>
      ))}
    </>
  );
}

export function ArtsCentreCamera({
  area,
  player,
  wide,
}: {
  area: ArtsArea;
  player: Point;
  wide: boolean;
}) {
  const focus = useRef(new Vector3());
  const desired = useRef(new Vector3());
  const eye = useRef(new Vector3());
  const ready = useRef(false);
  useFrame(({ camera, size, invalidate }, delta) => {
    const portrait = Math.max(1, 0.98 / Math.max(0.3, size.width / size.height));
    const inside = area !== "courtyard";
    const distance = (inside ? 1.08 : 1.52) * portrait;
    desired.current.set(
      wide ? 0 : player[0] * 0.34,
      inside ? player[1] + 0.65 : 2.7,
      inside ? player[2] * 0.4 : 3.85 + (wide ? 0 : player[2] - 10) * 0.22,
    );
    const blend =
      !ready.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : 1 - Math.exp(-7 * Math.min(delta, 0.1));
    focus.current.lerp(desired.current, blend);
    eye.current.set(9.2 * distance, 13.2 * distance, 14.6 * distance).add(focus.current);
    camera.position.lerp(eye.current, blend);
    camera.lookAt(focus.current);
    ready.current = true;
    if (
      focus.current.distanceToSquared(desired.current) +
        camera.position.distanceToSquared(eye.current) >
      0.0002
    )
      invalidate();
  });
  return null;
}
