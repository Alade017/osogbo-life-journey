import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useRef } from "react";
import { DoubleSide, MathUtils, type Group } from "three";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  riverside,
  riversideBooths,
  riversideCanopyPosts,
  riversideCounters,
  riversideHallTables,
  riversidePergolas,
  riversidePergolaPosts,
  riversidePergolaTables,
  riversidePlanters,
  riversideUmbrellas,
  type RiversideArea,
  type RiversidePoint,
} from "@/game/riverside-food-court";
import { CanvasLabel } from "./CanvasLabel";
import {
  WorldCamera,
  WorldInstances,
  WorldTrees,
  WorldVehicles,
  type WorldInstance,
  type WorldTree,
} from "./WorldScene";

const colors = {
  navy: "#25374e",
  steel: "#374b60",
  slate: "#526373",
  glass: "#91b9bb",
  concrete: "#b7b6ac",
  roof: "#b9b9b0",
  plaster: "#e6e4d9",
  oak: "#ad845f",
  timber: "#84684c",
  brass: "#b09967",
  water: "#417e88",
  foam: "#72a5a9",
  leaves: "#57734d",
  light: "#faf4d6",
  grill: "#292a2d",
} as const;

type Visit = (id: string, point?: WalkPoint) => void;
const boardwalkPlanks: WorldInstance[] = Array.from({ length: 45 }, (_, index) => ({
  position: [-17.6 + index * 0.8, -0.009, 11.2],
  scale: [0.77, 0.025, 3.57],
}));
const bankTrees: WorldTree[] = [-16.2, -12.5, -8, -3.2, 2.1, 7.7, 12.55, 17.1].map((x, index) => ({
  position: [x, -14.25 - (index % 3) * 1.3],
  height: 2 + (index % 3) * 0.33,
  canopyScale: 1.09,
}));
const parkedCars: [number, number, number][] = [
  [20.25, -7.75, Math.PI / 2],
  [20.25, -3.65, Math.PI / 2],
];

function Box({
  at,
  size,
  color,
  angle = 0,
}: {
  at: RiversidePoint;
  size: RiversidePoint;
  color: string;
  angle?: number;
}) {
  return (
    <mesh position={at} rotation-z={angle}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.82} />
    </mesh>
  );
}

function pick(action: () => void) {
  return (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta <= 5) action();
  };
}

function Glazing({ width, height, panes = 2 }: { width: number; height: number; panes?: number }) {
  return (
    <>
      <mesh>
        <boxGeometry args={[width, height, 0.048]} />
        <meshStandardMaterial
          color={colors.glass}
          transparent
          opacity={0.37}
          depthWrite={false}
          roughness={0.2}
        />
      </mesh>
      {Array.from({ length: panes + 1 }, (_, index) => (
        <Box
          key={index}
          at={[(index / panes - 0.5) * width, 0, 0.035]}
          size={[0.075, height, 0.09]}
          color={colors.navy}
        />
      ))}
      {[-1, 1].map((side) => (
        <Box
          key={side}
          at={[0, (side * height) / 2, 0.035]}
          size={[width, 0.075, 0.09]}
          color={colors.navy}
        />
      ))}
    </>
  );
}

function Entrance({ open, onDoor }: { open: boolean; onDoor: () => void }) {
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  const halfLeaf = riverside.doorWidth / 4;
  useFrame(({ invalidate }, delta) => {
    if (!left.current || !right.current) return;
    const target = open ? halfLeaf * 2.2 : halfLeaf;
    const x = MathUtils.damp(right.current.position.x, target, 18, delta);
    right.current.position.x = x;
    left.current.position.x = -x;
    if (Math.abs(x - target) > 0.005) invalidate();
  });
  return (
    <group onClick={pick(onDoor)}>
      <Box at={[0, 2.63, 0]} size={[3.17, 0.16, 0.23]} color={colors.navy} />
      {[-1, 1].map((side) => (
        <group key={side} position={[side * halfLeaf, 1.28, 0.035]} ref={side < 0 ? left : right}>
          <Glazing width={1.47} height={2.53} panes={1} />
          <Box at={[-side * 0.47, -0.17, 0.08]} size={[0.056, 0.28, 0.08]} color={colors.brass} />
        </group>
      ))}
    </group>
  );
}

function Pavilion() {
  const halfWidth = riverside.hallWidth / 2;
  return (
    <group name="single-storey-navy-pavilion">
      <Box at={[0, 2.01, -12]} size={[26.22, 4.02, 0.24]} color={colors.navy} />
      <Box at={[0, 3.99, -6]} size={[26.35, 0.42, 12.35]} color={colors.navy} />
      <Box at={[0, 4.21, -6]} size={[25.6, 0.08, 11.58]} color={colors.roof} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box at={[side * halfWidth, 4.28, -6]} size={[0.23, 0.6, 12.3]} color={colors.navy} />
          <Box at={[0, 4.28, -6 + side * 6.05]} size={[26.22, 0.6, 0.24]} color={colors.navy} />
          <group position={[side * halfWidth, 1.73, -3.4]} rotation-y={(side * Math.PI) / 2}>
            <Glazing width={6.8} height={3.45} panes={5} />
          </group>
          <Box at={[side * halfWidth, 1.99, -9.36]} size={[0.24, 3.98, 5.15]} color={colors.navy} />
          {[3.2, 6.85, 10.5].map((x) => (
            <group key={x} position={[side * x, 1.7, 0]}>
              <Glazing width={x === 3.2 ? 3.35 : 3.72} height={3.4} panes={2} />
            </group>
          ))}
          <Box at={[side * 12.91, 1.86, 0.07]} size={[0.27, 3.72, 0.34]} color={colors.navy} />
        </group>
      ))}
      <Box at={[0, 3.57, 0.1]} size={[26, 0.23, 0.3]} color={colors.brass} />
      <Box at={[0, 4.33, 0.28]} size={[12.55, 0.93, 0.35]} color={colors.navy} />
      <group position={[0, 4.34, 0.47]} scale-x={3.8}>
        <CanvasLabel text="RIVERSIDE FOOD COURT" fontSize={0.73} position={[0, 0, 0]} />
      </group>
      {riversideCanopyPosts.map(({ x, z, width, depth }) => (
        <group key={x}>
          <Box at={[x, 1.66, z]} size={[width, 3.32, depth]} color={colors.navy} />
          <Box at={[x, 3.29, 1.16]} size={[0.17, 0.19, 2.34]} color={colors.steel} />
        </group>
      ))}
      <Box at={[0, 3.33, 2.25]} size={[24.25, 0.17, 0.22]} color={colors.navy} />
      <Box at={[0, 2.91, 2.25]} size={[24.25, 0.12, 0.17]} color={colors.steel} />
      {Array.from({ length: 16 }, (_, index) => (
        <Box
          key={index}
          at={[-11.35 + index * 1.51, 3.13, 2.25]}
          size={[1.57, 0.078, 0.095]}
          angle={(index % 2 ? -1 : 1) * 0.26}
          color={colors.slate}
        />
      ))}
      <mesh position={[0, 3.38, 1.12]}>
        <boxGeometry args={[24.2, 0.045, 2.24]} />
        <meshStandardMaterial color={colors.glass} opacity={0.31} transparent depthWrite={false} />
      </mesh>
    </group>
  );
}

function Table({
  width,
  depth,
  stools = false,
}: {
  width: number;
  depth: number;
  stools?: boolean;
}) {
  return (
    <>
      <Box at={[0, 0.84, 0]} size={[width, 0.12, depth]} color={colors.oak} />
      {[-1, 1].map((side) => (
        <Box
          key={side}
          at={[side * width * 0.38, 0.39, 0]}
          size={[0.1, 0.79, depth * 0.82]}
          color={colors.navy}
        />
      ))}
      {stools &&
        [-1, 1].flatMap((side) =>
          [-0.32, 0, 0.32].map((seat) => (
            <group key={`${side}:${seat}`} position={[seat * width, 0, side * (depth / 2 + 0.27)]}>
              <mesh position-y={0.49}>
                <cylinderGeometry args={[0.21, 0.21, 0.085, 9]} />
                <meshStandardMaterial color={colors.oak} />
              </mesh>
              <Box at={[0, 0.22, 0]} size={[0.1, 0.44, 0.1]} color={colors.navy} />
              <Box at={[0, 0.06, 0]} size={[0.34, 0.065, 0.34]} color={colors.steel} />
            </group>
          )),
        )}
    </>
  );
}

function UmbrellaTable() {
  return (
    <>
      <mesh position-y={0.78}>
        <cylinderGeometry args={[0.67, 0.67, 0.095, 18]} />
        <meshStandardMaterial color={colors.oak} />
      </mesh>
      <Box at={[0, 1.28, 0]} size={[0.075, 2.56, 0.075]} color={colors.steel} />
      {Array.from({ length: 8 }, (_, index) => (
        <mesh key={index} position-y={2.49}>
          <coneGeometry args={[1.36, 0.52, 1, 1, true, (index * Math.PI) / 4, Math.PI / 4]} />
          <meshStandardMaterial
            color={index % 2 ? colors.plaster : colors.navy}
            side={DoubleSide}
          />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <group key={side} position-x={side * 0.91}>
          <Box at={[0, 0.39, 0]} size={[0.44, 0.52, 0.51]} color={colors.navy} />
          <Box at={[side * 0.2, 0.81, 0]} size={[0.07, 0.42, 0.51]} color={colors.navy} />
        </group>
      ))}
    </>
  );
}

function Waterfront() {
  const half = riverside.deckWidth / 2;
  return (
    <>
      <Box at={[0, -0.76, 2]} size={[64, 0.12, 46]} color={colors.water} />
      {Array.from({ length: 23 }, (_, index) => {
        const x = (index % 2 ? -1 : 1) * (4 + (index % 6) * 4.3);
        const z = 14 + Math.floor(index / 5) * 2.24 + (index % 3) * 0.3;
        return (
          <Box
            key={index}
            at={[x, -0.693, z]}
            size={[1.1 + (index % 4) * 0.35, 0.007, 0.075]}
            color={colors.foam}
          />
        );
      })}
      <Box at={[0, -0.26, -5.8]} size={[35.95, 0.49, 12.43]} color={colors.concrete} />
      <Box at={[1.4, -0.23, -15.15]} size={[40.8, 0.45, 6.4]} color="#718b58" />
      <Box at={[21, -0.14, -3.85]} size={[6.1, 0.27, 15.3]} color={colors.slate} />
      {[-10.3, -6.1, -1.9, 2.25].map((z) => (
        <Box key={z} at={[20.1, 0.006, z]} size={[4.1, 0.018, 0.053]} color={colors.plaster} />
      ))}
      <WorldTrees positions={bankTrees} />
      <WorldVehicles positions={parkedCars} size={4} colorOffset={2} />
      <WorldInstances tone="timber" color={colors.oak} castShadow={false} items={boardwalkPlanks} />
      {Array.from({ length: 15 }, (_, index) => -17.5 + index * 2.5).map((x) => (
        <group key={x}>
          <Box at={[x, 0.39, 12.92]} size={[0.09, 0.88, 0.09]} color={colors.navy} />
          <Box at={[x, -0.43, 12.66]} size={[0.18, 0.82, 0.2]} color={colors.steel} />
        </group>
      ))}
      {[0.3, 0.58, 0.85].map((height) => (
        <Box key={height} at={[0, height, 12.92]} size={[36, 0.044, 0.064]} color={colors.navy} />
      ))}
      {[-1, 1].map((side) => (
        <group key={side}>
          {Array.from({ length: 6 }, (_, index) => 0.4 + index * 2.5).map((z) => (
            <Box
              key={z}
              at={[side * half, 0.39, z]}
              size={[0.09, 0.88, 0.09]}
              color={colors.navy}
            />
          ))}
          {[0.3, 0.58, 0.85].map((height) => (
            <Box
              key={height}
              at={[side * half, height, 6.67]}
              size={[0.06, 0.044, 12.5]}
              color={colors.navy}
            />
          ))}
        </group>
      ))}
    </>
  );
}

function Deck({ onVisit }: { onVisit: Visit }) {
  return (
    <>
      <Box at={[0, -0.15, 4.72]} size={[36, 0.27, 9.45]} color={colors.concrete} />
      <Box at={[0, 0.012, 1.18]} size={[24, 0.026, 2.34]} color={colors.oak} />
      {riversideUmbrellas.map(({ x, z }, index) => (
        <group key={x} position={[x, 0, z]} onClick={pick(() => onVisit("terrace", [x, z + 1.85]))}>
          <UmbrellaTable />
          <Box
            at={[0, 0.015, 0]}
            size={[2.42, 0.028, 2.55]}
            color={index % 2 ? "#bebdb4" : "#c4c0b6"}
          />
        </group>
      ))}
      {riversidePlanters.map(({ x, z, width, depth }) => (
        <group key={`${x}:${z}`} position={[x, 0, z]}>
          <Box at={[0, 0.25, 0]} size={[width, 0.5, depth]} color={colors.plaster} />
          <Box at={[0, 0.51, 0]} size={[width * 0.93, 0.035, depth * 0.83]} color={colors.leaves} />
          {[-0.28, 0, 0.28].map((offset) => (
            <mesh key={offset} position={[offset * width, 0.67, 0]} scale={[0.51, 0.29, 0.39]}>
              <dodecahedronGeometry args={[1, 0]} />
              <meshStandardMaterial color={offset ? colors.leaves : "#6c8757"} />
            </mesh>
          ))}
        </group>
      ))}
      {riversidePergolaPosts.map(({ x, z, width, depth }) => (
        <Box key={`${x}:${z}`} at={[x, 1.43, z]} size={[width, 2.86, depth]} color={colors.navy} />
      ))}
      {riversidePergolas.map(({ x, z, width, depth }) => (
        <group key={x} position={[x, 0, z]}>
          {[-1, 1].map((side) => (
            <Box
              key={side}
              at={[(side * width) / 2, 2.83, 0]}
              size={[0.13, 0.15, depth]}
              color={colors.steel}
            />
          ))}
          {Array.from({ length: 9 }, (_, index) => (index / 8 - 0.5) * depth).map((lath) => (
            <group key={lath} position-z={lath}>
              <Box at={[0, 2.9, 0]} size={[width + 0.25, 0.075, 0.14]} color={colors.steel} />
              {[-1, 0, 1].map((side) => (
                <mesh key={side} position={[side * width * 0.38, 2.8, 0.025]}>
                  <sphereGeometry args={[0.053, 7, 5]} />
                  <meshStandardMaterial
                    color={colors.light}
                    emissive="#c69650"
                    emissiveIntensity={0.3}
                  />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      ))}
      {riversidePergolaTables.map(({ x, z, width }) => (
        <group
          key={`${x}:${z}`}
          position={[x, 0, z]}
          onClick={pick(() => onVisit("terrace", [x - Math.sign(x) * 1.72, z]))}
        >
          <Table width={width} depth={1.02} stools />
        </group>
      ))}
    </>
  );
}

function Vendor({
  counter,
  onVisit,
}: {
  counter: (typeof riversideCounters)[number];
  onVisit?: Visit | undefined;
}) {
  const { id, x, z, label, width, depth } = counter;
  return (
    <group position={[x, 0, z]} {...(onVisit && { onClick: pick(() => onVisit(id)) })}>
      <Box at={[0, 0.5, 0]} size={[width, 1, depth]} color={colors.navy} />
      <Box at={[0, 1.04, 0]} size={[width + 0.17, 0.11, depth + 0.12]} color={colors.plaster} />
      <Box
        at={[0, 0.53, depth / 2 + 0.019]}
        size={[width * 0.9, 0.54, 0.036]}
        color={colors.brass}
      />
      <Box at={[0, 2.73, -0.24]} size={[width + 0.13, 0.53, 0.16]} color={colors.navy} />
      <group position={[0, 2.74, -0.15]} scale-x={2.7}>
        <CanvasLabel text={label.toUpperCase()} position={[0, 0, 0]} fontSize={0.47} />
      </group>
      {[-1, 1].map((side) => (
        <Box
          key={side}
          at={[(side * width) / 2, 1.74, -0.27]}
          size={[0.14, 1.49, 0.18]}
          color={colors.steel}
        />
      ))}
      {id === "grill" ? (
        <>
          <Box at={[-2.24, 0.54, -1.72]} size={[2.09, 1.08, 1.25]} color={colors.grill} />
          <Box at={[-2.24, 2.05, -1.8]} size={[2.15, 0.43, 1.21]} color={colors.grill} />
          <Box at={[-2.24, 2.7, -2.1]} size={[0.67, 1.18, 0.63]} color={colors.slate} />
          {Array.from({ length: 7 }, (_, index) => (
            <Box
              key={index}
              at={[-3.03 + 0.25 * index, 1.105, -1.73]}
              size={[0.055, 0.05, 1.04]}
              color={colors.slate}
            />
          ))}
        </>
      ) : id === "shawarma" ? (
        <>
          <Box at={[-1.9, 1.05, -1.9]} size={[1.18, 1.09, 0.77]} color={colors.slate} />
          <mesh position={[-1.9, 1.5, -1.46]}>
            <cylinderGeometry args={[0.31, 0.21, 0.76, 11]} />
            <meshStandardMaterial color="#986545" />
          </mesh>
          <Box at={[1.3, 1.135, -0.14]} size={[1.68, 0.075, 0.56]} color={colors.oak} />
          {[-0.4, 0, 0.4].map((offset) => (
            <Box
              key={offset}
              at={[1.3 + offset, 1.29, -0.15]}
              size={[0.31, 0.24, 0.28]}
              color="#c1a17b"
            />
          ))}
        </>
      ) : (
        <>
          <Box at={[2.25, 1.14, -1.95]} size={[1.28, 2.28, 0.86]} color={colors.navy} />
          <Box at={[2.25, 1.39, -1.51]} size={[1.15, 1.61, 0.05]} color={colors.glass} />
          {[-1.3, -0.91, -0.52, -0.13].map((cup, index) => (
            <mesh key={cup} position={[cup, 1.29, -0.06]}>
              <cylinderGeometry args={[0.11, 0.075, 0.34, 10]} />
              <meshStandardMaterial color={["#91aa5a", "#ca8b52", "#b96764", "#d6bd78"][index]!} />
            </mesh>
          ))}
        </>
      )}
      <Box at={[2.55, 1.25, 0.08]} size={[0.42, 0.3, 0.27]} color={colors.grill} />
    </group>
  );
}

function Hall({ onVisit }: { onVisit?: Visit }) {
  return (
    <>
      {onVisit && (
        <>
          <Box at={[0, 1.89, -12]} size={[26, 3.78, 0.19]} color={colors.plaster} />
          <Box at={[0, 3.74, -11.88]} size={[26.2, 0.28, 0.29]} color={colors.navy} />
          <Box at={[-13, 1.83, -6]} size={[0.2, 3.66, 12]} color={colors.plaster} />
          <Box at={[-12.92, 3.67, -6]} size={[0.25, 0.24, 12.05]} color={colors.navy} />
          <Box at={[13, 0.29, -6]} size={[0.2, 0.58, 12]} color={colors.navy} />
          <Box at={[12.95, 3.12, -6]} size={[0.21, 0.22, 12.03]} color={colors.navy} />
          {[-8.5, 0, 8.5].map((x) => (
            <group key={x} position={[x, 2.66, -11.87]}>
              <Box at={[0, 0, -0.013]} size={[4.87, 1.19, 0.035]} color={colors.slate} />
              <Glazing width={4.85} height={1.19} panes={3} />
            </group>
          ))}
        </>
      )}
      {[-4.3, 4.3].map((x) => (
        <group key={x}>
          <Box at={[x, 1.1, -10.4]} size={[0.14, 2.2, 3.18]} color={colors.steel} />
          <Box at={[x, 3.32, -10.3]} size={[0.16, 0.26, 3.5]} color={colors.navy} />
        </group>
      ))}
      <Box at={[0, 3.34, -8.5]} size={[26, 0.24, 0.17]} color={colors.navy} />
      {onVisit &&
        [2.7, 6.08, 9.46].map((z) => (
          <group key={z} position={[13.02, 1.81, -z]} rotation-y={-Math.PI / 2}>
            <Glazing width={3.33} height={2.3} panes={2} />
          </group>
        ))}
      {riversideCounters.map((counter) => (
        <Vendor key={counter.id} counter={counter} onVisit={onVisit} />
      ))}
      {riversideHallTables.map(({ x, z, width }) => (
        <group
          key={`${x}:${z}`}
          position={[x, 0, z]}
          {...(onVisit && { onClick: pick(() => onVisit("communal", [x + width / 2 + 0.65, z])) })}
        >
          <Table width={width} depth={0.83} stools />
        </group>
      ))}
      {riversideBooths.map(({ x, z, width }) => (
        <group
          key={z}
          position={[x, 0, z]}
          {...(onVisit && { onClick: pick(() => onVisit("booths", [x - width / 2 - 0.65, z])) })}
        >
          <Table width={width * 0.84} depth={0.73} />
          {[-1, 1].map((side) => (
            <group key={side} position-x={side * 1.26}>
              <Box at={[0, 0.37, 0]} size={[0.58, 0.52, 1.48]} color={colors.steel} />
              <Box at={[side * 0.26, 0.68, 0]} size={[0.14, 0.91, 1.48]} color={colors.navy} />
            </group>
          ))}
        </group>
      ))}
    </>
  );
}

export function RiversideFoodCourtScene({
  area,
  doorOpen,
  onDoor,
  onWalk,
  onVisit,
}: {
  area: RiversideArea;
  doorOpen: boolean;
  onDoor: () => void;
  onWalk: (point: WalkPoint) => void;
  onVisit: Visit;
}) {
  const outside = area === "deck";
  return (
    <group name="riverside-food-court">
      {outside ? (
        <>
          <Waterfront />
          <Deck onVisit={onVisit} />
          <Pavilion />
          <Hall />
        </>
      ) : (
        <Hall onVisit={onVisit} />
      )}
      <mesh
        position={[0, -0.062, outside ? riverside.deckDepth / 2 : -riverside.hallDepth / 2]}
        onClick={(event) => {
          event.stopPropagation();
          if (event.delta <= 5) onWalk([event.point.x, event.point.z]);
        }}
      >
        <boxGeometry
          args={[
            outside ? riverside.deckWidth : riverside.hallWidth,
            0.115,
            outside ? riverside.deckDepth : riverside.hallDepth,
          ]}
        />
        <meshStandardMaterial color={colors.concrete} />
      </mesh>
      <Entrance open={doorOpen} onDoor={onDoor} />
    </group>
  );
}

export function RiversideCamera({ area, player }: { area: RiversideArea; player: RiversidePoint }) {
  const outside = area === "deck";
  return (
    <WorldCamera
      stage
      width={outside ? 37 : 26}
      depth={outside ? 24 : 12}
      target={[
        outside ? player[0] * 0.08 : player[0] * 0.2,
        outside ? 1.5 : 0.5,
        outside ? 0.7 : -5.9 + (player[2] + 5.9) * 0.15,
      ]}
      zoom={outside ? 1.31 : 1.23}
      minZoom={0.88}
      maxZoom={2}
      polarAngle={outside ? 0.83 : 0.74}
    />
  );
}
