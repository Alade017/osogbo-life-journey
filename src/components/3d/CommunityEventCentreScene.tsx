import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useRef } from "react";
import { MathUtils, type Group } from "three";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  centre,
  centreCanopyPosts,
  centrePlanters,
  centrePlazaBenches,
  centrePerformanceSeats,
  centreDividers,
  centreLoungeSeats,
  centreTerraceSeats,
  centreSteps,
  centreUpperGlazing,
  centreUpperPlanters,
  type CentreArea,
  type CentrePoint,
} from "@/game/community-event-centre";
import { BanquetFurniture, ChampagneSwag } from "./EventCentreBanquet";
import { CanvasLabel } from "./CanvasLabel";
import { WorldCamera, WorldTrees, type WorldTree } from "./WorldScene";

const palette = {
  cream: "#d9cabc",
  ivory: "#eee1cd",
  brick: "#b7a698",
  darkBrick: "#8e8177",
  teal: "#344755",
  steel: "#34434d",
  window: "#9ab9bf",
  stone: "#b3b1ab",
  wood: "#a68065",
  walnut: "#523b42",
  rust: "#453053",
  cushion: "#777784",
  turf: "#6e8357",
  brass: "#d8ba7c",
} as const;

const plazaTrees: WorldTree[] = [
  { position: [-12.7, 4.95], height: 2, canopyScale: 1.22 },
  { position: [-7, 7.4], height: 1.42, canopyScale: 0.87 },
  { position: [7.7, 7.25], height: 1.57, canopyScale: 0.94 },
  { position: [16.2, 2], height: 1.67, canopyScale: 0.84 },
];
function Box({
  at,
  size,
  color,
  roll = 0,
}: {
  at: CentrePoint;
  size: CentrePoint;
  color: string;
  roll?: number;
}) {
  return (
    <mesh position={at} rotation-z={roll}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.8} />
    </mesh>
  );
}

function pick(action: () => void) {
  return (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta <= 5) action();
  };
}

function WindowPanel({
  width,
  height,
  panes = 2,
}: {
  width: number;
  height: number;
  panes?: number;
}) {
  return (
    <>
      <mesh>
        <boxGeometry args={[width, height, 0.047]} />
        <meshStandardMaterial color={palette.window} transparent opacity={0.6} depthWrite={false} />
      </mesh>
      {Array.from({ length: panes + 1 }, (_, i) => (
        <Box
          key={i}
          at={[(i / panes - 0.5) * width, 0, 0.045]}
          size={[0.075, height, 0.09]}
          color={palette.teal}
        />
      ))}
      {[-1, 1].map((side) => (
        <Box
          key={side}
          at={[0, (side * height) / 2, 0.045]}
          size={[width, 0.075, 0.09]}
          color={palette.teal}
        />
      ))}
    </>
  );
}

function Doors({ open, onDoor }: { open: boolean; onDoor: () => void }) {
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  const panel = centre.doorWidth / 4;
  useFrame(({ invalidate }, delta) => {
    if (!left.current || !right.current) return;
    const target = open ? panel * 2.18 : panel;
    const x = MathUtils.damp(right.current.position.x, target, 19, delta);
    right.current.position.x = x;
    left.current.position.x = -x;
    if (Math.abs(x - target) > 0.005) invalidate();
  });
  return (
    <group onClick={pick(onDoor)}>
      <Box at={[0, 2.74, 0]} size={[centre.doorWidth + 0.16, 0.2, 0.26]} color={palette.teal} />
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? left : right} position={[side * panel, 1.32, 0.035]}>
          <WindowPanel width={panel * 2 - 0.035} height={2.64} panes={1} />
          <Box at={[-side * 0.55, -0.1, 0.075]} size={[0.055, 0.37, 0.069]} color={palette.brass} />
        </group>
      ))}
    </group>
  );
}

function Frontage() {
  return (
    <group name="glass-event-centre-frontage">
      <Box at={[0, 2.83, -16.92]} size={[34, 5.66, 0.19]} color={palette.cream} />
      <Box at={[0, 0.04, -8.54]} size={[34.1, 0.095, 16.97]} color={palette.stone} />
      <Box at={[-11.1, 6.08, -8.48]} size={[12.25, 0.35, 17.2]} color={palette.steel} />
      <Box at={[-11.1, 6.26, -8.48]} size={[11.91, 0.07, 16.85]} color={palette.cream} />
      <Box at={[5.88, 7.82, -9.37]} size={[22.35, 0.34, 15.28]} color={palette.steel} />
      <Box at={[5.88, 8.0, -9.37]} size={[21.99, 0.08, 14.96]} color={palette.cream} />
      <Box at={[5.82, 4.28, -0.65]} size={[22.15, 0.27, 6.25]} color={palette.ivory} />
      <Box at={[5.82, 4.27, 2.46]} size={[22.18, 0.34, 0.23]} color={palette.steel} />
      <Box at={[-11.09, 5.9, 0.022]} size={[12.14, 0.46, 0.3]} color={palette.ivory} />
      <Stage />
      <Box at={[-16.99, 2.89, -14.42]} size={[0.21, 5.77, 5.15]} color={palette.steel} />
      <group position={[-11.08, 2.89, 0.075]}>
        <WindowPanel width={11.76} height={5.72} panes={8} />
        <Box at={[0, 0.3, 0.065]} size={[11.76, 0.088, 0.13]} color={palette.steel} />
      </group>
      <group position={[-16.99, 2.89, -5.95]} rotation-y={-Math.PI / 2}>
        <WindowPanel width={11.85} height={5.74} panes={8} />
      </group>
      <BanquetFurniture />
      <pointLight
        position={[9.6, 2.68, -3.8]}
        color="#ffd6a3"
        intensity={43}
        distance={9}
        decay={2}
      />
      <group position={[9.59, 2.14, 0.028]}>
        <WindowPanel width={14.77} height={4.23} panes={9} />
      </group>
      {[4.73, 9.61, 14.48].map((x) => (
        <ChampagneSwag key={x} at={[x, 4.12, 0.135]} width={4.83} drop={1.08} />
      ))}
      <group position={[16.98, 2.16, -5.89]} rotation-y={Math.PI / 2}>
        <WindowPanel width={11.81} height={4.28} panes={8} />
      </group>
      <Box at={[16.94, 2.01, -14.43]} size={[0.21, 4.02, 5.16]} color={palette.cream} />
      <Box at={[-4.35, 2.17, 0.03]} size={[1.68, 4.34, 0.27]} color={palette.brick} />
      <Box at={[3.01, 2.16, 0.05]} size={[1.67, 4.32, 0.24]} color={palette.brick} />
      <Box at={[-0.3, 3.61, 0.98]} size={[6.91, 1.43, 1.95]} color={palette.steel} />
      <group position={[-0.3, 3.57, 1.969]} scale-x={2.28}>
        <CanvasLabel text="OSUN LIFE" fontSize={0.69} position={[0, 0, 0]} color="#d2f4ff" />
      </group>
      <group position={[-2.65, 1.35, 0.03]}>
        <WindowPanel width={1.35} height={2.68} panes={1} />
      </group>
      <group position={[1.91, 1.35, 0.03]}>
        <WindowPanel width={0.58} height={2.68} panes={1} />
      </group>
      {centreCanopyPosts.map(({ x, z, width, depth }) => (
        <Box key={x} at={[x, 1.43, z]} size={[width, 2.86, depth]} color={palette.steel} />
      ))}
      <mesh position={[0, 2.87, 1.16]}>
        <boxGeometry args={[6.27, 0.1, 2.46]} />
        <meshStandardMaterial
          color={palette.window}
          transparent
          opacity={0.55}
          depthWrite={false}
        />
      </mesh>
      <Box at={[0, 2.88, 2.34]} size={[6.32, 0.16, 0.16]} color={palette.steel} />
      {[-3.09, -1.545, 0, 1.545, 3.09].map((x) => (
        <Box key={x} at={[x, 2.89, 1.16]} size={[0.053, 0.095, 2.46]} color={palette.steel} />
      ))}
      <UpperLounge exterior />
    </group>
  );
}

function Bench({
  width,
  depth,
  upholstered = false,
}: {
  width: number;
  depth: number;
  upholstered?: boolean;
}) {
  const seatColor = upholstered ? palette.cushion : palette.wood;
  return (
    <>
      <Box at={[0, 0.46, 0]} size={[width, 0.12, depth - 0.09]} color={seatColor} />
      <Box at={[0, 0.71, (depth - 0.08) / 2]} size={[width, 0.51, 0.083]} color={seatColor} />
      {[-1, 1].map((side) => (
        <Box
          key={side}
          at={[side * width * 0.4, 0.21, 0]}
          size={[0.1, 0.42, depth * 0.76]}
          color={palette.steel}
        />
      ))}
    </>
  );
}

function Plaza({ onVisit }: { onVisit: Visit }) {
  const { x, z, width } = centre.board;
  return (
    <>
      <Box
        at={[0, -0.18, -4.26]}
        size={[centre.plazaWidth + 1.2, 0.25, 27.2]}
        color={palette.turf}
      />
      <Box at={[0, 0.012, 5.01]} size={[5.27, 0.026, 9.94]} color={palette.ivory} />
      <Box at={[0, 0.026, 2.43]} size={[6.44, 0.034, 0.13]} color={palette.stone} />
      {centrePlanters.map(({ x, z, width, depth }) => (
        <group key={x} position={[x, 0, z]}>
          <Box at={[0, 0.24, 0]} size={[width, 0.48, depth]} color={palette.cream} />
          <Box at={[0, 0.49, 0]} size={[width - 0.2, 0.043, depth - 0.2]} color={palette.turf} />
        </group>
      ))}
      <WorldTrees positions={plazaTrees} />
      <Box
        at={[centre.pool.x, 0.075, centre.pool.z]}
        size={[centre.pool.width, 0.15, centre.pool.depth]}
        color={palette.ivory}
      />
      <mesh position={[centre.pool.x, 0.154, centre.pool.z]}>
        <boxGeometry args={[centre.pool.width - 0.19, 0.018, centre.pool.depth - 0.19]} />
        <meshStandardMaterial color="#628994" roughness={0.24} metalness={0.13} />
      </mesh>
      {[-2.3, -1.1, 0.25, 1.7].map((offset, i) => (
        <Box
          key={offset}
          at={[centre.pool.x + offset, 0.166, centre.pool.z + (i % 2 ? 0.29 : -0.21)]}
          size={[0.78, 0.008, 0.021]}
          color="#a0b7b7"
        />
      ))}
      {centrePlazaBenches.map(({ x, z, width, depth }) => (
        <group
          key={x}
          position={[x, 0, z]}
          onClick={pick(() => onVisit("plaza-seating", [x, z + 1.1]))}
        >
          <Bench width={width} depth={depth} />
        </group>
      ))}
      <group position={[x, 0, z]} onClick={pick(() => onVisit("noticeboard"))}>
        {[-1, 1].map((side) => (
          <Box
            key={side}
            at={[side * width * 0.39, 0.8, 0]}
            size={[0.08, 1.6, 0.12]}
            color={palette.steel}
          />
        ))}
        <Box at={[0, 1.49, 0]} size={[width, 0.91, 0.15]} color={palette.teal} />
        <CanvasLabel text="VENUE NOTICES" position={[0, 1.73, 0.081]} fontSize={0.28} />
        <Box at={[0, 1.36, 0.086]} size={[width * 0.74, 0.39, 0.02]} color={palette.ivory} />
      </group>
    </>
  );
}

function Stage({ onVisit }: { onVisit?: Visit }) {
  const { x, z, width, depth } = centre.stage;
  return (
    <group
      position={[x, 0, z]}
      {...(onVisit && { onClick: pick(() => onVisit("stage-view")) })}
      name="performance-stage"
    >
      <Box at={[0, 0.29, 0]} size={[width, 0.58, depth]} color="#342937" />
      <Box at={[0, 0.588, 0]} size={[width, 0.045, depth]} color="#74516f" />
      <Box at={[0, 2.67, -2.21]} size={[width, 4.24, 0.21]} color="#3c2948" />
      {Array.from({ length: 23 }, (_, i) => (
        <Box
          key={i}
          at={[(i - 11) * 0.403, 2.67, -2.07]}
          size={[0.265, 4.17, 0.14]}
          color={i % 2 ? "#4d345a" : "#594063"}
        />
      ))}
      {[-0.9, 1.64].map((beam) => (
        <group key={beam} position-z={beam}>
          {[3.66, 3.98].map((height) => (
            <Box key={height} at={[0, height, 0]} size={[9.23, 0.069, 0.125]} color="#a4a0a0" />
          ))}
          {Array.from({ length: 15 }, (_, i) => (
            <Box
              key={i}
              at={[(i - 7) * 0.59, 3.82, 0.01]}
              size={[0.55, 0.055, 0.08]}
              color="#b9b3b0"
              roll={i % 2 ? -0.64 : 0.64}
            />
          ))}
          {[-3.4, -1.8, 0, 1.8, 3.4].map((lightX) => (
            <group key={lightX} position-x={lightX}>
              <mesh position-y={3.454}>
                <cylinderGeometry args={[0.115, 0.15, 0.25, 10]} />
                <meshStandardMaterial color="#3f3949" />
              </mesh>
              <mesh position-y={3.319}>
                <cylinderGeometry args={[0.13, 0.13, 0.035, 10]} />
                <meshStandardMaterial color="#e3adff" emissive="#c577fd" emissiveIntensity={1.5} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
      {[-3.94, 3.94].map((side) => (
        <group key={side} position={[side, 0.6, 1.77]}>
          <Box at={[0, 0.68, 0]} size={[0.56, 1.36, 0.53]} color="#29262c" />
          {[0.39, 0.86].map((y) => (
            <mesh key={y} position={[0, y, 0.27]}>
              <circleGeometry args={[0.145, 12]} />
              <meshStandardMaterial color="#56515a" />
            </mesh>
          ))}
        </group>
      ))}
      <group position={[-1.24, 0.61, -0.26]}>
        <mesh position={[0, 0.44, 0.42]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.45, 0.45, 0.49, 16]} />
          <meshStandardMaterial color="#b68178" />
        </mesh>
        <mesh position={[0, 0.44, 0.672]}>
          <circleGeometry args={[0.391, 16]} />
          <meshStandardMaterial color="#e6dfd5" />
        </mesh>
        {[-0.58, 0.58].map((side) => (
          <group key={side}>
            <mesh position={[side, 0.59, -0.04]}>
              <cylinderGeometry args={[0.255, 0.255, 0.28, 13]} />
              <meshStandardMaterial color="#a16774" />
            </mesh>
            <mesh position={[side * 1.44, 1.14, -0.02]}>
              <cylinderGeometry args={[0.36, 0.36, 0.028, 16]} />
              <meshStandardMaterial color="#d2af79" metalness={0.35} />
            </mesh>
            <Box at={[side * 1.44, 0.57, -0.02]} size={[0.047, 1.1, 0.047]} color="#b8b3b5" />
          </group>
        ))}
      </group>
      {[1.19, 2.42].map((x) => (
        <group key={x} position={[x, 0.6, 1.39]}>
          <Box at={[0, 0.56, 0]} size={[0.045, 1.12, 0.045]} color="#a6a0a8" />
          <Box at={[0, 1.15, 0.06]} size={[0.16, 0.06, 0.049]} color="#342b39" />
        </group>
      ))}
      <pointLight position={[0, 3.5, 1.32]} color="#b77af4" intensity={34} distance={8} decay={2} />
    </group>
  );
}

function Stairs({ onStairs }: { onStairs: () => void }) {
  const { x, z, width, depth } = centre.stairs;
  return (
    <group onClick={pick(onStairs)} name="lounge-staircase">
      {centreSteps.map((step) => (
        <Box
          key={step.z}
          at={[x, step.height / 2, step.z]}
          size={[width, step.height, step.depth]}
          color="#aa9690"
        />
      ))}
      {[-1, 1].map((side) => (
        <group
          key={side}
          position={[x + side * (width / 2 - 0.09), centre.upperHeight / 2 + 0.88, z]}
          rotation-x={Math.atan2(centre.upperHeight, depth)}
        >
          <Box
            at={[0, 0, 0]}
            size={[0.062, 0.061, Math.hypot(depth, centre.upperHeight)]}
            color={palette.steel}
          />
        </group>
      ))}
    </group>
  );
}

function UpperLounge({
  exterior = false,
  onVisit,
}: {
  exterior?: boolean;
  onVisit?: Visit | undefined;
}) {
  return (
    <group position-y={centre.upperHeight}>
      <Box at={[6.0, 0.018, 0.34]} size={[22.06, 0.03, 4.28]} color="#c7b8ad" />
      <group position={[5.82, 0.56, 2.44]}>
        <WindowPanel width={21.89} height={1.08} panes={11} />
      </group>
      {[-5.02, 16.72].map((x) => (
        <group key={x} position={[x, 0.56, 0.31]} rotation-y={Math.PI / 2}>
          <WindowPanel width={4.23} height={1.08} panes={3} />
        </group>
      ))}
      {centreUpperGlazing.map(({ x, z, width }) => (
        <group key={x} position={[x, 1.64, z]}>
          <WindowPanel width={width} height={3.22} panes={Math.round(width / 1.4)} />
        </group>
      ))}
      {exterior && (
        <>
          <Box at={[5.82, 0.8, -15.64]} size={[22.03, 1.6, 0.18]} color={palette.cream} />
          <group position={[16.78, 1.67, -8.65]} rotation-y={Math.PI / 2}>
            <WindowPanel width={13.93} height={3.22} panes={9} />
          </group>
        </>
      )}
      {!exterior && (
        <Box at={[5.82, 1.36, -15.64]} size={[21.85, 2.72, 0.19]} color={palette.cream} />
      )}
      {(exterior ? centreUpperPlanters.slice(0, 2) : centreUpperPlanters).map(
        ({ x, z, width, depth }) => (
          <group key={`${x}:${z}`} position={[x, 0, z]}>
            <Box at={[0, 0.23, 0]} size={[width, 0.46, depth]} color={palette.cream} />
            {[-0.23, 0.23].map((offset) => (
              <mesh key={offset} position={[offset, 0.64, 0]} scale={[0.3, 0.44, 0.34]}>
                <dodecahedronGeometry args={[1, 0]} />
                <meshStandardMaterial color={palette.turf} />
              </mesh>
            ))}
          </group>
        ),
      )}
      {(exterior ? centreTerraceSeats : [...centreLoungeSeats, ...centreTerraceSeats]).map(
        ({ x, z, width, depth }) => (
          <group
            key={`${x}:${z}`}
            position={[x, 0, z]}
            {...(onVisit && { onClick: pick(() => onVisit(z > -1 ? "terrace" : "lounge")) })}
          >
            <Box
              at={[0, 0.016, 0]}
              size={[width, 0.03, depth]}
              color={exterior || z > -1 ? "#a19591" : "#b7a8a2"}
            />
            <Box
              at={[0, 0.32, -depth * 0.32]}
              size={[width * 0.88, 0.54, depth * 0.31]}
              color="#a9a39e"
            />
            <Box at={[0, 0.64, -depth * 0.44]} size={[width * 0.88, 0.54, 0.22]} color="#88858c" />
            <Box
              at={[0, 0.42, depth * 0.27]}
              size={[width * 0.56, 0.1, depth * 0.35]}
              color="#8b6f62"
            />
            {[-1, 1].map((side) => (
              <Box
                key={side}
                at={[side * width * 0.22, 0.206, depth * 0.27]}
                size={[0.087, 0.42, 0.23]}
                color={palette.steel}
              />
            ))}
          </group>
        ),
      )}
    </group>
  );
}

function Hall({ onVisit }: { onVisit: Visit }) {
  const { desk } = centre;
  return (
    <>
      <Box at={[0, 2.04, -17]} size={[34, 4.08, 0.23]} color={palette.cream} />
      <Box at={[-17, 1.67, -8.5]} size={[0.22, 3.34, 17]} color="#655663" />
      <Box at={[17, 0.31, -8.5]} size={[0.19, 0.62, 17]} color="#a89688" />
      <Box at={[-11.05, 0.012, -8.56]} size={[11.65, 0.025, 16.78]} color="#5f4b61" />
      {centreDividers.map(({ x, z, width, depth }) => (
        <group key={`${x}:${z}`}>
          <Box at={[x, 0.57, z]} size={[width, 1.14, depth]} color={palette.cream} />
          <Box at={[x, 1.15, z]} size={[width + 0.059, 0.075, depth]} color={palette.steel} />
        </group>
      ))}
      <Stage onVisit={onVisit} />
      {centrePerformanceSeats.map(({ x, z, width, depth }) => (
        <group key={z} position={[x, 0, z]} onClick={pick(() => onVisit("seating", [-8.45, z]))}>
          {Array.from({ length: 5 }, (_, i) => (
            <group key={i} position-x={((i + 0.5) * width) / 5 - width / 2}>
              <Bench width={width / 5 - 0.08} depth={depth} upholstered />
            </group>
          ))}
        </group>
      ))}
      <group position={[desk.x, 0, desk.z]} onClick={pick(() => onVisit("check-in"))}>
        <Box at={[0, 0.52, 0]} size={[desk.width, 1.04, desk.depth]} color={palette.wood} />
        <Box at={[0, 1.07, 0]} size={[desk.width, 0.13, desk.depth]} color={palette.ivory} />
        <Box
          at={[0, 0.57, desk.depth / 2 + 0.02]}
          size={[desk.width - 0.14, 0.48, 0.045]}
          color={palette.steel}
        />
        <CanvasLabel text="CHECK-IN" position={[0, 0.57, desk.depth / 2 + 0.047]} fontSize={0.36} />
        <Box at={[0.36, 1.28, -0.12]} size={[0.47, 0.33, 0.13]} color={palette.steel} />
      </group>
      <BanquetFurniture onVisit={onVisit} />
      {[4.7, 9.55, 14.4].map((x) => (
        <group key={x}>
          <ChampagneSwag at={[x, 4.05, -16.72]} width={4.85} drop={0.94} />
          {[-2.27, 2.27].map((end) => (
            <Box
              key={end}
              at={[x + end, 1.78, -16.68]}
              size={[0.235, 3.56, 0.16]}
              color="#d9bb9d"
            />
          ))}
        </group>
      ))}
      {[-14.5, -9.76, -5.02].map((z) => (
        <ChampagneSwag
          key={z}
          at={[16.72, 4.09, z]}
          width={4.72}
          drop={1.18}
          rotation={-Math.PI / 2}
        />
      ))}
      <ChampagneSwag at={[9.66, 4.11, -13.07]} width={13.4} drop={0.67} />
      <pointLight
        position={[11.89, 3.1, -10.8]}
        color="#ffd0a0"
        intensity={30}
        distance={9}
        decay={2}
      />
    </>
  );
}

type Visit = (id: string, point?: WalkPoint) => void;
export function CommunityEventCentreScene({
  area,
  doorOpen,
  onDoor,
  onStairs,
  onWalk,
  onVisit,
}: {
  area: CentreArea;
  doorOpen: boolean;
  onDoor: () => void;
  onStairs: () => void;
  onWalk: (point: WalkPoint) => void;
  onVisit: Visit;
}) {
  const outside = area === "plaza";
  const upstairs = area === "upper";
  const height = upstairs ? centre.upperHeight : 0;
  const upper = centre.upperBounds;
  function floor(left: number, right: number, back: number, front: number) {
    return (
      <mesh
        position={[(left + right) / 2, height - 0.052, (front + back) / 2]}
        onClick={(event) => {
          event.stopPropagation();
          if (event.delta <= 5) onWalk([event.point.x, event.point.z]);
        }}
      >
        <boxGeometry args={[right - left, 0.104, front - back]} />
        <meshStandardMaterial color={outside ? palette.stone : palette.ivory} />
      </mesh>
    );
  }
  return (
    <group name="community-event-centre">
      {outside && (
        <>
          {floor(-centre.plazaWidth / 2, centre.plazaWidth / 2, 0, centre.plazaDepth)}
          <Frontage />
          <Plaza onVisit={onVisit} />
        </>
      )}
      {area === "hall" && (
        <>
          {floor(-centre.hallWidth / 2, centre.hallWidth / 2, -centre.hallDepth, 0)}
          <Hall onVisit={onVisit} />
        </>
      )}
      {upstairs && (
        <>
          {floor(upper.left, centre.stairs.x - centre.stairs.width / 2, upper.back, upper.front)}
          {floor(centre.stairs.x + centre.stairs.width / 2, upper.right, upper.back, upper.front)}
          {floor(
            centre.stairs.x - centre.stairs.width / 2,
            centre.stairs.x + centre.stairs.width / 2,
            upper.back,
            centre.stairs.z - centre.stairs.depth / 2,
          )}
          {floor(
            centre.stairs.x - centre.stairs.width / 2,
            centre.stairs.x + centre.stairs.width / 2,
            centre.stairs.z + centre.stairs.depth / 2,
            upper.front,
          )}
          <UpperLounge onVisit={onVisit} />
        </>
      )}
      {!outside && <Stairs onStairs={onStairs} />}
      {!upstairs && <Doors open={doorOpen} onDoor={onDoor} />}
    </group>
  );
}

export function EventCentreCamera({ area, player }: { area: CentreArea; player: CentrePoint }) {
  const outside = area === "plaza";
  const upper = area === "upper";
  return (
    <WorldCamera
      stage
      width={outside ? 39 : upper ? 22 : centre.hallWidth}
      depth={outside ? 25 : centre.hallDepth}
      zoom={outside ? 1.3 : 1.35}
      minZoom={0.86}
      maxZoom={2}
      target={[
        upper ? 5.6 + (player[0] - 5.6) * 0.22 : player[0] * (outside ? 0.07 : 0.23),
        outside ? 2.5 : upper ? centre.upperHeight + 0.65 : 0.62,
        outside ? -1.35 : (upper ? -6.5 : -8.1) + (player[2] + 7) * 0.17,
      ]}
      polarAngle={outside ? 0.88 : 0.73}
    />
  );
}
