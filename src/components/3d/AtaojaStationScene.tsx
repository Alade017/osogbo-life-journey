import type { ThreeEvent } from "@react-three/fiber";
import { ataojaStation as plan, type AtaojaArea } from "@/game/ataoja-station";
import type { WalkPoint } from "@/game/grid-walk-path";
import { CanvasLabel } from "./CanvasLabel";
import { WorldCamera, WorldVehicles } from "./WorldScene";

type Point = [number, number, number];
const navy = "#20304e";
const blue = "#385371";
const silver = "#9daeb8";
const concrete = "#cfd5d5";
const asphalt = "#49545e";
const tile = "#adb9c3";
const charcoal = "#303944";
const green = "#398451";
const screen = "#5dabd9";

function Block({
  at,
  size,
  color,
  glass,
}: {
  at: Point;
  size: Point;
  color: string;
  glass?: boolean;
}) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        roughness={glass ? 0.22 : 0.72}
        transparent={Boolean(glass)}
        opacity={glass ? 0.27 : 1}
        depthWrite={!glass}
      />
    </mesh>
  );
}

function tap(action: () => void) {
  return (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta <= 5) action();
  };
}

function Windows({ width, height, panes }: { width: number; height: number; panes: number }) {
  return (
    <>
      <Block at={[0, 0, 0]} size={[width, height, 0.065]} color="#a2c5d8" glass />
      {Array.from({ length: panes + 1 }, (_, i) => (
        <Block
          key={i}
          at={[(i / panes - 0.5) * width, 0, 0.055]}
          size={[0.105, height, 0.12]}
          color={blue}
        />
      ))}
      <Block at={[0, 0, 0.058]} size={[width, 0.1, 0.12]} color={blue} />
    </>
  );
}

function Wing({
  x,
  z,
  width,
  depth,
  height,
}: {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
}) {
  return (
    <group position={[x, 0, z]}>
      <Block at={[0, height / 2, -0.06]} size={[width, height, depth - 0.12]} color={navy} />
      <Block
        at={[0, height + 0.12, 0]}
        size={[width + 0.35, 0.28, depth + 0.35]}
        color={concrete}
      />
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[0, height + 0.3, (side * depth) / 2]}
          size={[width + 0.31, 0.19, 0.16]}
          color={blue}
        />
      ))}
      {[1.35, 3.8, 6.25]
        .filter((y) => y < height - 0.8)
        .map((y) => (
          <group key={y} position={[0, y, depth / 2 + 0.015]}>
            <Block at={[0, 0, -0.035]} size={[width - 0.56, 1.6, 0.05]} color="#576d83" />
            <Windows width={width - 0.5} height={1.6} panes={Math.ceil(width / 2.1)} />
          </group>
        ))}
    </group>
  );
}

function FleetVan({ z, van }: { z: number; van: boolean }) {
  return (
    <group position={[plan.fleet.x, 0, z]} rotation-y={Math.PI / 2}>
      <Block at={[0, 0.67, 0]} size={[1.9, 0.78, 4.22]} color={concrete} />
      <Block
        at={[0, van ? 1.35 : 1.16, -0.22]}
        size={[1.81, van ? 1.14 : 0.74, van ? 3.62 : 2.3]}
        color={concrete}
      />
      <Block at={[0, 1.32, van ? 1.61 : 0.96]} size={[1.63, 0.39, 0.06]} color={charcoal} />
      {[-1, 1].flatMap((side) => [
        <Block
          key={`stripe${side}`}
          at={[side * 0.96, 0.88, 0]}
          size={[0.07, 0.27, 4.15]}
          color="#345f8a"
        />,
        <Block
          key={`window${side}`}
          at={[side * 0.92, 1.33, 0.66]}
          size={[0.05, 0.42, 0.81]}
          color={charcoal}
        />,
        ...[-1.23, 1.23].map((wheelZ) => (
          <mesh
            key={`${side}:${wheelZ}`}
            position={[side * 0.94, 0.34, wheelZ]}
            rotation-z={Math.PI / 2}
          >
            <cylinderGeometry args={[0.34, 0.34, 0.19, 12]} />
            <meshStandardMaterial color={charcoal} />
          </mesh>
        )),
      ])}
      <Block at={[0, van ? 1.99 : 1.58, 0.44]} size={[1.24, 0.12, 0.21]} color={screen} />
    </group>
  );
}

function Compound({ onVisit }: { onVisit: (id: string) => void }) {
  const {
    width,
    depth,
    compoundWidth,
    compoundDepth,
    fleet,
    flagIsland,
    gatehouse,
    tower,
    leftWing,
  } = plan;
  return (
    <>
      <Block
        at={[0, -0.2, 4.4]}
        size={[compoundWidth + 4, 0.26, compoundDepth + depth + 5]}
        color={asphalt}
      />
      <Wing x={-8.5} z={-depth / 2} width={10} depth={depth} height={6.85} />
      <Wing x={8.5} z={-depth / 2} width={10} depth={depth} height={6.85} />
      <Wing {...leftWing} height={5.65} />
      <Block at={[0, 4.18, -13.92]} size={[7, 8.36, 0.27]} color={navy} />
      <Block at={[0, 7.44, -0.02]} size={[7, 1.68, 0.45]} color={navy} />
      {[-1, 1].map((side) => (
        <Block key={side} at={[side * 3.18, 4.18, 0.01]} size={[0.61, 8.36, 0.5]} color={navy} />
      ))}
      <Block at={[0, 8.42, -7.12]} size={[7.4, 0.32, 14.46]} color={concrete} />
      <group position={[0, 4.25, 0.12]}>
        <Windows width={5.46} height={4.85} panes={4} />
      </group>
      <CanvasLabel text="ATAOJA POLICE STATION" position={[0, 7.36, 0.22]} fontSize={1.11} />
      <Block at={[0, 2.98, 1.02]} size={[7, 0.3, 2.36]} color={silver} />
      <Block at={[0, 0.018, 2.2]} size={[6.25, 0.038, 4.3]} color={concrete} />
      <Block at={[0, -0.015, -depth + 0.1]} size={[width, 0.04, 0.2]} color={concrete} />
      <group position={[flagIsland.x, 0, flagIsland.z]} onClick={tap(() => onVisit("forecourt"))}>
        <Block
          at={[0, 0.18, 0]}
          size={[flagIsland.width, 0.36, flagIsland.depth]}
          color={concrete}
        />
        <Block
          at={[0, 0.36, 0]}
          size={[flagIsland.width - 0.45, 0.12, flagIsland.depth - 0.45]}
          color="#66815e"
        />
        <Block at={[0, 0.5, 0]} size={[1.34, 0.21, 1.34]} color={silver} />
        <Block at={[0, 2.83, 0]} size={[0.085, 4.67, 0.085]} color={concrete} />
        {[green, "#f5f6f2", green].map((color, i) => (
          <Block key={i} at={[0.35 + i * 0.56, 4.72, 0]} size={[0.56, 0.89, 0.045]} color={color} />
        ))}
      </group>
      <group position={[gatehouse.x, 0, gatehouse.z]} onClick={tap(() => onVisit("gatehouse"))}>
        <Block at={[0, 1.15, 0]} size={[gatehouse.width, 2.3, gatehouse.depth]} color={navy} />
        <Block
          at={[0, 2.35, 0]}
          size={[gatehouse.width + 0.34, 0.28, gatehouse.depth + 0.37]}
          color={concrete}
        />
        <group position={[0, 1.47, gatehouse.depth / 2 + 0.035]}>
          <Windows width={2.75} height={0.84} panes={3} />
        </group>
      </group>
      <group position={[plan.barrier.x, 0, plan.barrier.z]}>
        <Block at={[3.28, 0.54, 0]} size={[0.31, 1.08, 0.38]} color={blue} />
        {Array.from({ length: 10 }, (_, i) => (
          <Block
            key={i}
            at={[-2.93 + i * 0.64, 0.87, 0]}
            size={[0.64, 0.11, 0.11]}
            color={i % 2 ? "#be5954" : concrete}
          />
        ))}
      </group>
      <group position={[fleet.x, 0, fleet.z]} onClick={tap(() => onVisit("patrol"))}>
        <Block at={[0, 0.008, 0]} size={[fleet.width, 0.035, fleet.depth]} color={concrete} />
        <Block
          at={[0, 3.08, 0]}
          size={[fleet.width + 0.48, 0.28, fleet.depth + 0.38]}
          color={blue}
        />
        {[-1, 1].flatMap((side) =>
          [-6.8, -2.3, 2.3, 6.8].map((z) => (
            <Block
              key={`${side}:${z}`}
              at={[side * (fleet.width / 2 - 0.22), 1.53, z]}
              size={[0.16, 3.06, 0.2]}
              color={silver}
            />
          )),
        )}
      </group>
      {fleet.stalls.map((z, index) => (
        <FleetVan key={z} z={z} van={index % 2 === 0} />
      ))}
      <group position={[tower.x, 0, tower.z]}>
        {[-1, 1].flatMap((side) =>
          [-1, 1].map((other) => (
            <Block
              key={`${side}:${other}`}
              at={[side * 0.72, 4.35, other * 0.72]}
              size={[0.11, 8.7, 0.11]}
              color={silver}
            />
          )),
        )}
        {[0.4, 2.35, 4.45, 6.55, 8.65].flatMap((y) =>
          [-1, 1].map((side) => (
            <group key={`${y}:${side}`}>
              <Block at={[0, y, side * 0.72]} size={[1.49, 0.09, 0.09]} color={silver} />
              <Block at={[side * 0.72, y, 0]} size={[0.09, 0.09, 1.49]} color={silver} />
            </group>
          )),
        )}
        <Block at={[0, 9.46, 0]} size={[0.085, 1.65, 0.085]} color={silver} />
      </group>
      {[-1, 1].map((side) => (
        <group key={side}>
          <Block
            at={[side * (compoundWidth / 2 - 0.18), 0.79, 10.9]}
            size={[0.18, 1.58, 23.6]}
            color={blue}
          />
          <Block
            at={[side * 14.9, 0.75, compoundDepth - 0.3]}
            size={[10.85, 1.5, 0.16]}
            color={navy}
          />
        </group>
      ))}
      {plan.facadePlanters.map(({ x, z, width, depth }) => (
        <group key={x} position={[x, 0, z]}>
          <Block at={[0, 0.14, 0]} size={[width, 0.28, depth]} color={silver} />
          <Block at={[0, 0.29, 0]} size={[width - 0.18, 0.045, depth - 0.14]} color="#687a56" />
          {[-0.34, -0.17, 0, 0.17, 0.34].map((fraction) => (
            <mesh key={fraction} position={[fraction * width, 0.59, 0]} scale={[0.62, 0.52, 0.48]}>
              <dodecahedronGeometry args={[1, 0]} />
              <meshStandardMaterial color={fraction ? "#637e5f" : "#49664c"} />
            </mesh>
          ))}
        </group>
      ))}
      <WorldVehicles
        positions={[
          [11.5, 24.7, 0],
          [-12.5, 24.7, 0],
        ]}
        size={4.1}
        colorOffset={2}
      />
    </>
  );
}

function Display({
  at,
  width = 0.6,
  height = 0.38,
}: {
  at: Point;
  width?: number;
  height?: number;
}) {
  return (
    <group position={at}>
      <Block at={[0, 0, 0]} size={[width, height, 0.1]} color={charcoal} />
      <mesh position={[0, 0, 0.055]}>
        <boxGeometry args={[width * 0.91, height * 0.83, 0.013]} />
        <meshStandardMaterial color={screen} emissive={screen} emissiveIntensity={0.32} />
      </mesh>
      {[-0.25, 0, 0.25].map((offset) => (
        <Block
          key={offset}
          at={[0, height * offset, 0.065]}
          size={[width * 0.58, 0.012, 0.015]}
          color="#d0ecf7"
        />
      ))}
    </group>
  );
}

function Cabinets({ at, width }: { at: Point; width: number }) {
  return (
    <group position={at}>
      <Block at={[0, 0.95, 0]} size={[width, 1.9, 0.64]} color={charcoal} />
      {[0.4, 0.85, 1.3, 1.72].flatMap((y) =>
        [-0.33, 0, 0.33].map((x) => (
          <group key={`${y}:${x}`}>
            <Block
              at={[x * width, y, 0.34]}
              size={[width / 3 - 0.07, 0.39, 0.045]}
              color={silver}
            />
            <Block at={[x * width, y + 0.09, 0.38]} size={[0.16, 0.035, 0.05]} color={charcoal} />
          </group>
        )),
      )}
    </group>
  );
}

function Bench({ at, width }: { at: Point; width: number }) {
  return (
    <group position={at}>
      <Block at={[0, 0.44, 0]} size={[width, 0.16, 0.76]} color={blue} />
      <Block at={[0, 0.71, -0.33]} size={[width, 0.47, 0.15]} color={navy} />
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[side * (width / 2 - 0.15), 0.21, 0]}
          size={[0.11, 0.4, 0.69]}
          color={silver}
        />
      ))}
    </group>
  );
}

const counterKeys = ["complaints", "reports", "clearances"] as const;
const counterLabels = ["COMPLAINTS", "INCIDENT REPORTS", "CIVIC CLEARANCES"] as const;

function Intake({ onVisit }: { onVisit: (id: string) => void }) {
  return (
    <>
      <Block at={[0, 1.7, -14]} size={[plan.width, 3.4, 0.16]} color={navy} />
      <Block at={[-plan.width / 2, 1.66, -7]} size={[0.18, 3.32, 14]} color={concrete} />
      <Block at={[plan.width / 2, 0.26, -7]} size={[0.18, 0.52, 14]} color={concrete} />
      <Block at={[0, 0.013, -3]} size={[3.85, 0.025, 6]} color="#bcc7cd" />
      {plan.counters.map(({ x, z, width, depth }, i) => (
        <group key={x} position={[x, 0, z]} onClick={tap(() => onVisit(counterKeys[i]!))}>
          <Block at={[0, 0.47, 0]} size={[width, 0.94, depth]} color={blue} />
          <Block at={[0, 0.99, 0]} size={[width + 0.12, 0.1, depth + 0.12]} color={concrete} />
          <CanvasLabel
            text={counterLabels[i]!}
            position={[0, 0.57, depth / 2 + 0.02]}
            fontSize={0.49}
          />
          <Display at={[-0.76, 1.3, -0.39]} />
          <Block at={[1, 1.053, 0.14]} size={[0.7, 0.027, 0.46]} color="#f3f6f4" />
        </group>
      ))}
      {plan.counters.map(({ x }) => (
        <Display key={x} at={[x, 2.36, -13.87]} width={3.54} height={1.12} />
      ))}
      {plan.benches.map(({ x, z, width }) => (
        <group key={`${x}:${z}`} onClick={tap(() => onVisit("waiting"))}>
          <Bench at={[x, 0, z]} width={width} />
        </group>
      ))}
      <group position={[plan.records.x, 0, plan.records.z]}>
        <Cabinets at={[0, 0, -0.8]} width={plan.records.width} />
        <Block at={[0, 0.49, 1.05]} size={[plan.records.width, 0.98, 0.8]} color={silver} />
        <CanvasLabel text="RECORDS" position={[0, 0.55, 1.471]} fontSize={0.42} color={navy} />
      </group>
      <group position={[0, 0, plan.staffLineZ]} onClick={tap(() => onVisit("staff"))}>
        <Block at={[0, 1.19, 0]} size={[2.24, 2.38, 0.16]} color={blue} />
        <Block at={[0, 1.69, 0.087]} size={[0.48, 0.67, 0.035]} color="#9eb9ca" />
        <CanvasLabel text="STAFF ONLY" position={[0, 2.29, 0.094]} fontSize={0.31} />
      </group>
      {[-1, 1].map((sign) => (
        <group key={sign} position={[sign * 7.23, 1.39, plan.staffLineZ]}>
          <Windows width={12.15} height={2.78} panes={6} />
        </group>
      ))}
    </>
  );
}

function DetectiveDesk({ at }: { at: Point }) {
  return (
    <group position={at}>
      <Block at={[0, 0.73, 0]} size={[2.78, 0.12, 1.2]} color={silver} />
      {[-1, 1].map((s) => (
        <Block key={s} at={[s * 1.18, 0.36, 0]} size={[0.19, 0.72, 0.99]} color={blue} />
      ))}
      <Display at={[-0.55, 1.06, -0.28]} />
      <Block at={[0.78, 0.81, 0.11]} size={[0.59, 0.028, 0.43]} color={concrete} />
      <Bench at={[0, 0, 1.12]} width={0.7} />
    </group>
  );
}

function StaffWing() {
  return (
    <>
      <Block at={[0, -0.09, -7]} size={[27, 0.18, 14]} color={tile} />
      <Block at={[0, 1.5, -14]} size={[27, 3, 0.19]} color={navy} />
      <Block at={[-13.5, 1.5, -7]} size={[0.18, 3, 14]} color={concrete} />
      <Block at={[-3.2, 1.32, -10]} size={[0.18, 2.64, 7.8]} color={blue} />
      <Block at={[4.25, 1.35, -10.6]} size={[0.19, 2.7, 6.65]} color={navy} />
      {[-10.5, -6.2].flatMap((x) =>
        [-8.4, -4.8].map((z) => <DetectiveDesk key={`${x}:${z}`} at={[x, 0, z]} />),
      )}
      <Block at={[-8.65, 2.02, -13.84]} size={[8, 1.67, 0.13]} color={charcoal} />
      {[-11, -9.45, -7.85, -6.15].map((x, index) => (
        <Block
          key={x}
          at={[x, 1.9 + (index % 2) * 0.29, -13.75]}
          size={[0.84, 0.78, 0.045]}
          color={index % 2 ? "#b1c5cf" : concrete}
        />
      ))}
      <CanvasLabel text="INVESTIGATIONS" position={[-8.55, 2.58, -13.74]} fontSize={0.64} />
      <Cabinets at={[0.5, 0, -13.53]} width={5.85} />
      <CanvasLabel text="EVIDENCE STORAGE" position={[0.5, 2.43, -13.88]} fontSize={0.52} />
      <group position={[0.55, 1.24, -3.85]}>
        <Windows width={6.65} height={2.48} panes={3} />
      </group>
      <group position={[-2.77, 1.24, -5.45]} rotation-y={Math.PI / 2}>
        <Windows width={3.2} height={2.48} panes={2} />
      </group>
      <Block at={[0.55, 0.7, -5.57]} size={[2.48, 0.15, 1.12]} color={silver} />
      <Block at={[0.55, 0.34, -5.57]} size={[0.27, 0.68, 0.48]} color={blue} />
      <Bench at={[0.55, 0, -4.62]} width={0.87} />
      <group position={[0.55, 0, -6.57]} rotation-y={Math.PI}>
        <Bench at={[0, 0, 0]} width={0.87} />
      </group>
      <CanvasLabel
        text="INTERVIEW ROOM"
        position={[0.55, 2.36, -3.77]}
        fontSize={0.48}
        color={navy}
      />
      {[6.5, 10.95].map((x) => (
        <group key={x} position={[x, 0, -10.07]}>
          <Block at={[2.18, 1.34, -0.2]} size={[0.17, 2.68, 7.35]} color={concrete} />
          <Block at={[0, 0.015, 0]} size={[4.23, 0.04, 7.31]} color="#8f9ca7" />
          <Block at={[0, 2.37, 3.65]} size={[4.3, 0.12, 0.14]} color={charcoal} />
          <Block at={[0, 0.07, 3.65]} size={[4.3, 0.14, 0.14]} color={charcoal} />
          {Array.from({ length: 15 }, (_, i) => (
            <Block
              key={i}
              at={[-2.1 + i * 0.3, 1.2, 3.65]}
              size={[0.07, 2.32, 0.067]}
              color={charcoal}
            />
          ))}
          <Bench at={[0, 0, -2.95]} width={3} />
        </group>
      ))}
      <CanvasLabel text="HOLDING" position={[8.7, 2.67, -6.35]} fontSize={0.65} color={navy} />
    </>
  );
}

export function AtaojaStationScene({
  area,
  doorOpen,
  onDoor,
  onWalk,
  onVisit,
}: {
  area: AtaojaArea;
  doorOpen: boolean;
  onDoor: () => void;
  onWalk: (point: WalkPoint) => void;
  onVisit: (id: string) => void;
}) {
  if (area === "operations") return <StaffWing />;
  const outside = area === "compound";
  const width = outside ? plan.compoundWidth : plan.width;
  const depth = outside ? plan.compoundDepth : plan.depth;
  return (
    <group name={`ataoja-station-${area}`}>
      <mesh
        position={[0, -0.055, outside ? depth / 2 : -depth / 2]}
        onClick={(event) => {
          event.stopPropagation();
          if (event.delta <= 5) onWalk([event.point.x, event.point.z]);
        }}
      >
        <boxGeometry args={[width, 0.109, depth]} />
        <meshStandardMaterial color={outside ? concrete : tile} />
      </mesh>
      {outside ? <Compound onVisit={onVisit} /> : <Intake onVisit={onVisit} />}
      <group position={[0, 0, 0.11]} onClick={tap(onDoor)}>
        <Block at={[0, 2.51, 0]} size={[3.83, 0.17, 0.24]} color={navy} />
        {[-1, 1].map((s) => (
          <group key={s} position={[s * (doorOpen ? 2.34 : 0.91), 1.22, 0.01]}>
            <Windows width={1.81} height={2.43} panes={1} />
            <Block at={[-s * 0.6, -0.06, 0.12]} size={[0.055, 0.33, 0.09]} color={silver} />
          </group>
        ))}
      </group>
    </group>
  );
}

export function AtaojaStationCamera({ area, player }: { area: AtaojaArea; player: Point }) {
  const outside = area === "compound";
  return (
    <WorldCamera
      stage
      width={outside ? 43 : plan.width}
      depth={outside ? 37 : plan.depth}
      target={outside ? [player[0] * 0.1, 1.6, 5.6] : [player[0] * 0.2, 0.6, -7]}
      polarAngle={outside ? 0.91 : 0.76}
      zoom={outside ? 1.09 : 1.17}
      minZoom={0.78}
      maxZoom={2.4}
    />
  );
}
