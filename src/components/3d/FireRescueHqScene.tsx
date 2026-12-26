import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useRef } from "react";
import { MathUtils, Vector3, type Group } from "three";
import {
  fireHq,
  fireHqBays,
  fireHqPlanters,
  fireHqPorchPosts,
  fireHqSteps,
  fireHqStops,
  type FireHqArea,
} from "@/game/fire-rescue-hq";
import type { WalkPoint } from "@/game/grid-walk-path";
import { CanvasLabel } from "./CanvasLabel";
import { Block, FireEngine, RescueVan } from "./FireHqModels";
import { WORLD_PALETTE } from "./world-theme";

type Point = [number, number, number];
const brick = "#9c543d";
const roof = "#a64d35";
const red = "#a9342c";
const dark = "#443832";
const plaster = "#e2d6bf";
const apron = "#a69d90";
const glass = "#b3d5d6";

function pick(action: () => void) {
  return (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta <= 5) action();
  };
}

function Glazing({ width, height }: { width: number; height: number }) {
  return (
    <>
      <mesh>
        <boxGeometry args={[width, height, 0.055]} />
        <meshStandardMaterial color={glass} transparent opacity={0.38} depthWrite={false} />
      </mesh>
      {[-1, 0, 1].map((i) => (
        <Block key={i} at={[(i * width) / 2, 0, 0]} size={[0.065, height, 0.1]} color={dark} />
      ))}
      {[-1, 1].map((i) => (
        <Block key={i} at={[0, (i * height) / 2, 0]} size={[width, 0.065, 0.1]} color={dark} />
      ))}
    </>
  );
}

function Entrance({ open, onDoor }: { open: boolean; onDoor: () => void }) {
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  const halfLeaf = fireHq.doorWidth / 4;
  useFrame(({ invalidate }, delta) => {
    if (!left.current || !right.current) return;
    const target = open ? halfLeaf * 2 : halfLeaf;
    const next = MathUtils.damp(right.current.position.x, target, 24, delta);
    right.current.position.x = next;
    left.current.position.x = -next;
    if (Math.abs(next - target) > 0.005) invalidate();
  });
  return (
    <group position={[fireHq.doorX, 0, fireHq.front]} onClick={pick(onDoor)}>
      <Block at={[0, 2.63, 0]} size={[fireHq.doorWidth + 0.3, 0.15, 0.33]} color={dark} />
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? left : right} position={[side * halfLeaf, 1.27, 0]}>
          <Glazing width={halfLeaf * 2 - 0.035} height={2.53} />
          <Block at={[-side * 0.4, -0.08, 0.06]} size={[0.075, 0.26, 0.08]} color={dark} />
        </group>
      ))}
    </group>
  );
}

function RearAndSideWalls({ exterior }: { exterior: boolean }) {
  const wallHeight = exterior ? fireHq.upperHeight * 2 : 3.1;
  return (
    <>
      <Block
        at={[0, wallHeight / 2, -fireHq.depth]}
        size={[fireHq.width, wallHeight, 0.24]}
        color={brick}
      />
      <Block
        at={[-fireHq.width / 2, wallHeight / 2, -5]}
        size={[0.24, wallHeight, fireHq.depth]}
        color={plaster}
      />
      <Block
        at={[fireHq.width / 2, exterior ? wallHeight / 2 : 0.22, -5]}
        size={[0.24, exterior ? wallHeight : 0.44, fireHq.depth]}
        color={plaster}
      />
    </>
  );
}

function ApplianceBays({ exterior }: { exterior: boolean }) {
  return (
    <group name="appliance-bays">
      <Block at={[-5.5, 0.012, -4.98]} size={[16.8, 0.022, 9.85]} tone="concrete" />
      {fireHqBays.map(({ x, width, z, depth }, index) => (
        <group key={x} position-x={x}>
          {[-1, 1].map((side) => (
            <Block
              key={side}
              at={[(side * width) / 2, 0.025, z]}
              size={[0.055, 0.014, depth]}
              tone="roadMarking"
            />
          ))}
          {index === fireHqBays.length - 1 ? (
            <RescueVan position={[0, 0.04, -3.2]} />
          ) : (
            <FireEngine position={[0, 0.04, index % 2 ? -3.1 : -3.8]} accent={red} />
          )}
          <Block at={[1.86, 1.55, -0.12]} size={[0.24, 3.1, 0.42]} color={plaster} />
          {exterior && (
            <>
              <Block at={[0, 2.91, 0.02]} size={[width, 0.5, 0.18]} color={red} />
              {[2.77, 2.9, 3.03].map((y) => (
                <Block key={y} at={[0, y, 0.12]} size={[width, 0.02, 0.03]} tone="metal" />
              ))}
            </>
          )}
          <Block at={[-0.9, 1, -9.65]} size={[1.55, 1.98, 0.61]} color={red} />
          <Block at={[-0.9, 1.3, -9.33]} size={[1.34, 1.07, 0.04]} color={dark} />
          {[-1.22, -0.56].map((x) => (
            <group key={x} position={[x, 1.55, -9.2]}>
              <mesh>
                <sphereGeometry args={[0.16, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshStandardMaterial color={WORLD_PALETTE.jerrycan} />
              </mesh>
              <Block at={[0, 0, 0]} size={[0.35, 0.035, 0.35]} tone="jerrycan" />
              <Block at={[0, -0.36, 0]} size={[0.34, 0.5, 0.14]} tone="sign" />
              <Block at={[0, -0.29, 0.08]} size={[0.34, 0.045, 0.02]} tone="roadMarking" />
            </group>
          ))}
          <mesh position={[0.78, 1.12, -9.7]}>
            <torusGeometry args={[0.29, 0.07, 8, 18]} />
            <meshStandardMaterial color={red} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function StationExterior() {
  const height = fireHq.upperHeight;
  const tower = fireHq.tower;
  return (
    <>
      <RearAndSideWalls exterior />
      <Block at={[-13.85, 1.65, 0]} size={[0.28, 3.3, 0.43]} color={plaster} />
      <Block at={[5.65, 1.8, 0]} size={[6.4, 3.6, 0.28]} color={brick} />
      <Block at={[12.96, 1.8, 0]} size={[2.08, 3.6, 0.28]} color={brick} />
      <group position={[5.6, 1.65, 0.17]}>
        <Block at={[0, 0, -0.025]} size={[4.8, 1.62, 0.08]} color={dark} />
        <Glazing width={4.76} height={1.58} />
        <Block at={[0, -0.83, 0]} size={[4.96, 0.12, 0.37]} tone="concrete" />
      </group>
      <Block at={[0, height + 0.06, -0.09]} size={[fireHq.width, 0.68, 0.45]} color={plaster} />
      <Block at={[0, 5.05, -0.28]} size={[fireHq.width, 2.45, 0.26]} color={plaster} />
      <Block at={[0, 6.61, 0.06]} size={[fireHq.width, 0.92, 0.22]} color={plaster} />
      <group position={[-4.85, 6.62, 0.19]} scale-x={4.25}>
        <CanvasLabel
          position={[0, 0, 0]}
          fontSize={0.72}
          text="OSUN STATE FIRE AND RESCUE SERVICE"
          color={dark}
        />
      </group>
      <group position={[-12.65, 6.59, 0.2]}>
        {["#197047", "#f5f1e7", "#197047"].map((color, i) => (
          <Block key={i} at={[(i - 1) * 0.28, 0, 0]} size={[0.28, 0.53, 0.04]} color={color} />
        ))}
      </group>
      {[-11.3, -7.25, -3.2, 0.85, 4.9, 8.95, 12.2].map((x) => (
        <group key={x} position={[x, 5.04, 0.005]}>
          <Block at={[0, 0, -0.08]} size={[3, 2.1, 0.1]} color={dark} />
          <Glazing width={2.97} height={2.04} />
        </group>
      ))}
      <Block at={[0, 7.2, -5]} size={[28.65, 0.5, 10.65]} color={roof} />
      <Block at={[0, 7.462, -5]} size={[27.5, 0.025, 9.55]} tone="concrete" />
      <group position={[tower.x, 0, tower.z]}>
        <Block at={[0, 5.07, 0]} size={[tower.width, 10.14, tower.depth]} color={brick} />
        {Array.from({ length: 4 }, (_, index) => 1.65 + index * 2.42).map((y) => (
          <group key={y} position={[0, y, tower.depth / 2 + 0.02]}>
            <Block at={[0, 0, -0.025]} size={[1.45, 1.53, 0.08]} color={dark} />
            <Glazing width={1.45} height={1.53} />
            <Block at={[0, -0.79, 0]} size={[tower.width, 0.12, 0.32]} tone="concrete" />
          </group>
        ))}
        <Block
          at={[0, 10.25, 0]}
          size={[tower.width + 0.54, 0.26, tower.depth + 0.55]}
          color={roof}
        />
      </group>
    </>
  );
}

function Forecourt() {
  return (
    <>
      <Block at={[0, -0.14, 0]} size={[fireHq.lotWidth, 0.26, fireHq.lotDepth]} color={apron} />
      <Block at={[0, -0.19, 13.15]} size={[fireHq.lotWidth + 6, 0.26, 4.32]} tone="road" />
      <Block at={[0, -0.08, 10.82]} size={[fireHq.lotWidth, 0.17, 0.43]} tone="concrete" />
      {[-12, -6, 0, 6, 12].map((x) => (
        <Block key={x} at={[x, -0.048, 13]} size={[2.5, 0.021, 0.095]} tone="roadMarking" />
      ))}
      {fireHqBays.map(({ x }) => (
        <Block key={x} at={[x, 0.017, 2.1]} size={[3.28, 0.025, 0.075]} tone="roadMarking" />
      ))}
      {fireHqPlanters.map(({ x, z, width, depth }) => (
        <group key={x} position={[x, 0, z]}>
          <Block at={[0, 0.16, 0]} size={[width, 0.32, depth]} tone="concrete" />
          {[-0.3, 0, 0.3].map((offset) => (
            <mesh key={offset} position={[offset * width, 0.49, 0]}>
              <dodecahedronGeometry args={[0.55, 0]} />
              <meshStandardMaterial color="#637657" />
            </mesh>
          ))}
        </group>
      ))}
      {fireHqPorchPosts.map(({ x, z, width, depth }) => (
        <Block key={x} at={[x, 1.43, z]} size={[width, 2.86, depth]} tone="concrete" />
      ))}
      <Block at={[fireHq.doorX, 2.93, 1.23]} size={[3.85, 0.27, 2.87]} color={roof} />
      <Block at={[fireHq.doorX, 2.94, 2.69]} size={[3.33, 0.26, 0.06]} color={dark} />
      <CanvasLabel text="PUBLIC RECEPTION" position={[fireHq.doorX, 2.94, 2.73]} fontSize={0.34} />
    </>
  );
}

function Workstation({ width, depth }: { width: number; depth: number }) {
  return (
    <>
      <Block at={[0, 0.48, 0]} size={[width * 0.92, 0.96, depth * 0.87]} tone="timber" />
      <Block at={[0, 1.01, 0]} size={[width, 0.12, depth]} tone="concrete" />
      <Block at={[width * 0.2, 1.22, -0.08]} size={[0.08, 0.33, 0.12]} tone="tileDark" />
      <Block at={[width * 0.2, 1.38, -0.08]} size={[0.58, 0.34, 0.08]} tone="tileDark" />
      <Block at={[width * 0.2, 1.38, -0.033]} size={[0.52, 0.27, 0.01]} color={glass} />
      <Block at={[-width * 0.23, 1.08, 0.16]} size={[0.34, 0.025, 0.26]} tone="linen" />
    </>
  );
}

function Watchroom() {
  const { x, z, width, depth } = fireHq.watchroom;
  return (
    <group position={[x, 0, z]} name="watchroom">
      <Block at={[0, 0.015, 0]} size={[width, 0.025, depth]} tone="timber" />
      <group position={[width / 2, 1.42, 0]} rotation-y={Math.PI / 2}>
        <Glazing width={depth} height={2.7} />
      </group>
      <group position={[0, 1.42, depth / 2]}>
        <Glazing width={width} height={2.7} />
        <CanvasLabel
          text="WATCHROOM"
          position={[0, 2.04 - 1.42, 0.075]}
          fontSize={0.29}
          color={dark}
        />
      </group>
      <group position={[0, 0, -1.45]}>
        <Workstation width={2.65} depth={0.8} />
      </group>
      <Block at={[0, 1.84, -2.53]} size={[2.6, 0.93, 0.13]} color={dark} />
      {[-0.73, 0, 0.73].map((screen) => (
        <Block key={screen} at={[screen, 1.84, -2.45]} size={[0.66, 0.69, 0.03]} color="#729a96" />
      ))}
    </group>
  );
}

function InteriorFixtures({
  area,
  onVisit,
}: {
  area: "ground" | "upper";
  onVisit: (id: string) => void;
}) {
  const height = area === "ground" ? 0 : fireHq.upperHeight;
  return fireHqStops[area].map(({ id, footprint }) => {
    if (!footprint) return null;
    const { x, z, width, depth } = footprint;
    return (
      <group key={id} position={[x, height, z]} onClick={pick(() => onVisit(id))}>
        {id === "police-waiting" ? (
          <>
            <Block at={[0, 0.18, 0]} size={[width - 0.1, 0.36, depth - 0.15]} tone="timber" />
            <Block at={[0, 0.42, 0]} size={[width, 0.15, depth]} tone="slate" />
            <Block at={[0, 0.72, 0.33]} size={[width, 0.56, 0.12]} tone="slate" />
          </>
        ) : id === "community-board" ? (
          <>
            <Block at={[0, 0.74, 0]} size={[0.12, 1.48, depth]} tone="metal" />
            <Block at={[0, 1.48, 0]} size={[width, 1.02, 0.14]} tone="timber" />
            {[-0.52, 0, 0.52].map((x) => (
              <Block key={x} at={[x, 1.48, 0.085]} size={[0.4, 0.72, 0.018]} tone="linen" />
            ))}
          </>
        ) : id === "briefing-table" ? (
          <>
            <Block at={[0, 0.41, 0]} size={[width * 0.78, 0.82, depth * 0.81]} tone="timber" />
            <Block at={[0, 0.87, 0]} size={[width, 0.1, depth]} tone="timber" />
            <Block at={[0.42, 0.925, 0.42]} size={[0.38, 0.024, 0.28]} tone="linen" />
          </>
        ) : (
          <Workstation width={width} depth={depth} />
        )}
      </group>
    );
  });
}

function StairFlight({ onStairs }: { onStairs: () => void }) {
  const { x, width } = fireHq.stairOpening;
  return (
    <group onClick={pick(onStairs)} name="public-staircase">
      {fireHqSteps.map(({ z, height, depth }) => (
        <Block
          key={z}
          at={[x, height / 2, z]}
          size={[width - 0.08, height, depth]}
          tone="concrete"
        />
      ))}
      {[-1, 1].map((side) => (
        <group key={side} position={[x + side * (width / 2 - 0.1), 2.72, -5.65]}>
          <group rotation-x={Math.atan(fireHq.upperHeight / fireHq.stairOpening.depth)}>
            <Block at={[0, 0, 0]} size={[0.08, 0.085, 5.9]} color={dark} />
          </group>
        </group>
      ))}
    </group>
  );
}

function BriefingFloor() {
  const { x, z, width, depth } = fireHq.crewRoom;
  return (
    <group position-y={fireHq.upperHeight}>
      <Block at={[8.75, 0.9, -10]} size={[10.5, 1.8, 0.21]} color={plaster} />
      <Block at={[3.5, 0.9, -5]} size={[0.15, 1.8, 10]} color={plaster} />
      <Block at={[14, 0.22, -5]} size={[0.16, 0.44, 10]} color={plaster} />
      <Block at={[5.42, 1.34, -9.86]} size={[2.82, 0.82, 0.07]} color={dark} />
      <CanvasLabel text="BRIEFING AND TRAINING" position={[5.42, 1.32, -9.81]} fontSize={0.39} />
      <group position={[x, 0, z]}>
        <Block at={[0, 0.02, 0]} size={[width, 0.03, depth]} tone="timber" />
        <group position={[0, 1.03, depth / 2]}>
          <Glazing width={width} height={2.06} />
        </group>
        <group position={[-width / 2, 1.03, 0]} rotation-y={Math.PI / 2}>
          <Glazing width={depth} height={2.06} />
        </group>
        <group position={[-0.62, 0, -0.57]}>
          {[0.38, 1.39].map((height) => (
            <group key={height} position-y={height}>
              <Block at={[0, 0, 0]} size={[2.05, 0.15, 0.89]} tone="timber" />
              <Block at={[0, 0.134, 0]} size={[1.99, 0.135, 0.85]} tone="linen" />
              <Block at={[0.2, 0.208, 0]} size={[1.46, 0.036, 0.84]} tone="slate" />
            </group>
          ))}
          {[-1, 1].map((end) => (
            <Block key={end} at={[end, 0.82, 0]} size={[0.1, 1.64, 0.97]} tone="timber" />
          ))}
        </group>
        {[0.65, 1.19].map((lockerX) => (
          <group key={lockerX} position={[lockerX, 0, -0.8]}>
            <Block at={[0, 0.88, 0]} size={[0.5, 1.76, 0.58]} tone="metal" />
            <Block at={[0.14, 0.91, 0.3]} size={[0.055, 0.16, 0.06]} tone="concrete" />
          </group>
        ))}
      </group>
      <Block at={[12.1, 0.035, -5.48]} size={[3.45, 0.06, 2.5]} tone="tileShade" />
      <group position={[13.92, 1.33, -5.4]} rotation-y={-Math.PI / 2}>
        <Glazing width={2.64} height={2.66} />
      </group>
      <Block at={[13.92, 0.4, -5.4]} size={[0.19, 0.8, 2.65]} color={brick} />
    </group>
  );
}

export function FireRescueHqScene({
  area,
  doorOpen,
  onDoor,
  onStairs,
  onWalk,
  onVisit,
}: {
  area: FireHqArea;
  doorOpen: boolean;
  onDoor: () => void;
  onStairs: () => void;
  onWalk: (point: WalkPoint) => void;
  onVisit: (id: string) => void;
}) {
  const exterior = area === "forecourt";
  const upper = area === "upper";
  const opening = fireHq.stairOpening;
  const left = opening.x - opening.width / 2;
  const right = opening.x + opening.width / 2;
  const back = opening.z - opening.depth / 2;
  const front = opening.z + opening.depth / 2;
  const floorClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta <= 5) onWalk([event.point.x, event.point.z]);
  };
  const rectangle = (x1: number, x2: number, z1: number, z2: number) => (
    <mesh
      position={[(x1 + x2) / 2, fireHq.upperHeight - 0.082, (z1 + z2) / 2]}
      onClick={floorClick}
    >
      <boxGeometry args={[x2 - x1, 0.16, z2 - z1]} />
      <meshStandardMaterial color={plaster} />
    </mesh>
  );
  return (
    <group name="osun-state-fire-and-rescue-hq">
      {!upper && (
        <>
          <mesh position={[0, -0.033, exterior ? 5.5 : -5]} onClick={floorClick}>
            <boxGeometry
              args={[
                exterior ? fireHq.lotWidth : fireHq.width,
                0.062,
                exterior ? 11 : fireHq.depth,
              ]}
            />
            <meshStandardMaterial color={exterior ? apron : plaster} />
          </mesh>
          <ApplianceBays exterior={exterior} />
          <Entrance open={doorOpen} onDoor={onDoor} />
        </>
      )}
      {exterior ? (
        <>
          <StationExterior />
          <Forecourt />
        </>
      ) : (
        <StairFlight onStairs={onStairs} />
      )}
      {area === "ground" && (
        <>
          <RearAndSideWalls exterior={false} />
          <group position={[3.4, 1.42, -5]} rotation-y={Math.PI / 2}>
            <Glazing width={fireHq.depth} height={2.7} />
          </group>
          <Watchroom />
          <InteriorFixtures area={area} onVisit={onVisit} />
        </>
      )}
      {upper && (
        <>
          {rectangle(3.5, left, -fireHq.depth, 0)}
          {rectangle(right, 14, -fireHq.depth, 0)}
          {rectangle(left, right, -fireHq.depth, back)}
          {rectangle(left, right, front, 0)}
          <BriefingFloor />
          <InteriorFixtures area={area} onVisit={onVisit} />
        </>
      )}
    </group>
  );
}

export function FireRescueHqCamera({ area, player }: { area: FireHqArea; player: Point }) {
  const look = useRef(new Vector3());
  const eye = useRef(new Vector3());
  const focus = useRef(new Vector3());
  const ready = useRef(false);
  useFrame(({ camera, size, invalidate }, delta) => {
    const exterior = area === "forecourt";
    const aspect = Math.max(0.35, size.width / size.height);
    const distance = exterior ? Math.max(1, 1.12 / aspect) : Math.max(1, 0.75 / aspect);
    const baseY = area === "upper" ? fireHq.upperHeight : 0;
    focus.current.set(
      exterior ? 0 : 8.7 + (player[0] - 8.7) * 0.17,
      exterior ? 2.6 : baseY + 0.5,
      exterior ? 0 : -4.7 + (player[2] + 4.7) * 0.17,
    );
    const blend =
      !ready.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : 1 - Math.exp(-8 * Math.min(delta, 0.1));
    look.current.lerp(focus.current, blend);
    eye.current
      .set(exterior ? 13 : 4.4, exterior ? 30 : 14, exterior ? 27 : 9.2)
      .multiplyScalar(distance)
      .add(look.current);
    camera.position.lerp(eye.current, blend);
    camera.lookAt(look.current);
    ready.current = true;
    if (
      look.current.distanceToSquared(focus.current) +
        camera.position.distanceToSquared(eye.current) >
      0.0002
    ) {
      invalidate();
    }
  });
  return null;
}
