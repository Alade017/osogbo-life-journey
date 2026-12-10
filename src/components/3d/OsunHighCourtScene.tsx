import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useMemo, useRef, type ReactNode } from "react";
import { FixtureActionRing } from "@/components/game/FixtureActionRing";
import type { FixtureViewAction } from "@/lib/venue-fixture-actions";
import { MathUtils, type Group } from "three";
import {
  court,
  courtBar,
  courtBeds,
  courtFixtures,
  courtPartitions,
  courtSteps,
  type CourtArea,
  type CourtFixture,
  type CourtFootprint,
  type CourtPoint,
} from "@/game/osun-high-court";
import type { WalkPoint } from "@/game/grid-walk-path";
import { osunHighCourt } from "@/lib/osun-high-court-location";
import { CanvasLabel } from "./CanvasLabel";
import { WorldCamera } from "./WorldScene";

const colors = {
  emerald: "#285b48",
  jade: "#397561",
  cream: "#e4d5ae",
  ivory: "#f3ecdc",
  stone: "#b6ae98",
  paving: "#a7a498",
  slate: "#565d57",
  glass: "#77968e",
  timber: "#8c5e43",
  darkWood: "#523929",
  carpet: "#9a6655",
  brass: "#b99b62",
  leaves: "#527346",
} as const;
const pedimentNormals = new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]);

function Block({
  at,
  size,
  color,
  rotation,
}: {
  at: CourtPoint;
  size: CourtPoint;
  color: string;
  rotation?: CourtPoint;
}) {
  return (
    <mesh position={at} rotation={rotation ?? [0, 0, 0]}>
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

// Two pitched panels and a closed pediment with an outward-facing normal.
function Roof({ width, depth, rise }: { width: number; depth: number; rise: number }) {
  const half = width / 2;
  const angle = Math.atan2(rise, half);
  const slope = Math.hypot(half, rise);
  const face = useMemo(() => new Float32Array([-half, 0, 0, half, 0, 0, 0, rise, 0]), [half, rise]);
  return (
    <>
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[(side * half) / 2, rise / 2, 0]}
          size={[slope + 0.12, 0.18, depth]}
          color={side < 0 ? colors.jade : colors.emerald}
          rotation={[0, 0, -side * angle]}
        />
      ))}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[0, 0, side * (depth / 2 - 0.1)]}
          rotation-y={side < 0 ? Math.PI : 0}
        >
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[face, 3]} />
            <bufferAttribute attach="attributes-normal" args={[pedimentNormals, 3]} />
          </bufferGeometry>
          <meshStandardMaterial color={colors.cream} />
        </mesh>
      ))}
    </>
  );
}

function Glass({ width, height }: { width: number; height: number }) {
  return (
    <>
      <Block at={[0, 0, 0]} size={[width, height, 0.06]} color={colors.glass} />
      {[-1, 0, 1].map((side) => (
        <Block
          key={side}
          at={[side * (width / 2 - 0.04), 0, 0.05]}
          size={[0.075, height, 0.08]}
          color={colors.ivory}
        />
      ))}
      <Block at={[0, 0, 0.05]} size={[width, 0.06, 0.08]} color={colors.ivory} />
      <Block at={[0, -height / 2, 0.045]} size={[width + 0.14, 0.095, 0.24]} color={colors.stone} />
    </>
  );
}

function Entrance({ open, onDoor, ring }: { open: boolean; onDoor: () => void; ring?: ReactNode }) {
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  useFrame(({ invalidate }, delta) => {
    if (!left.current || !right.current) return;
    const target = open ? 1.57 : 0.72;
    const position = MathUtils.damp(right.current.position.x, target, 16, delta);
    right.current.position.x = position;
    left.current.position.x = -position;
    if (Math.abs(position - target) > 0.005) invalidate();
  });
  return (
    <group onClick={pick(onDoor)}>
      {ring}
      <Block at={[0, 2.74, 0]} size={[3.2, 0.23, 0.35]} color={colors.darkWood} />
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.72, 1.35, 0]} ref={side < 0 ? left : right}>
          <Block at={[0, 0, 0]} size={[1.42, 2.7, 0.18]} color={colors.darkWood} />
          <group position={[0, 0.33, 0.094]}>
            <Glass width={0.93} height={1.33} />
          </group>
          <Block at={[-side * 0.48, -0.13, 0.13]} size={[0.065, 0.32, 0.08]} color={colors.brass} />
        </group>
      ))}
    </group>
  );
}

function Elevation({ width }: { width: number }) {
  const count = Math.floor(width / 2.4);
  return [1.75, 4.82].flatMap((y) =>
    Array.from({ length: count }, (_, index) => (
      <group key={`${y}-${index}`} position={[((index + 0.5) * width) / count - width / 2, y, 0]}>
        <Glass width={1.25} height={1.36} />
      </group>
    )),
  );
}

function CourthouseExterior() {
  return (
    <>
      <Block at={[0, 3.07, -8]} size={[court.width, 6.14, 12]} color={colors.cream} />
      <group position={[0, 6.15, -7.18]}>
        <Roof width={25.6} depth={14.15} rise={2.5} />
      </group>
      {[-1, 1].map((side) => (
        <group key={side} position-x={side * court.wings.x}>
          <Block at={[0, 2.92, -0.5]} size={[court.wings.width, 5.84, 8.4]} color={colors.cream} />
          <Block
            at={[0, 3.23, 3.72]}
            size={[court.wings.width + 0.13, 0.19, 0.12]}
            color={colors.ivory}
          />
          <group position={[0, 5.9, -0.5]} rotation-y={Math.PI / 2}>
            <Roof width={8.85} depth={5.44} rise={1.48} />
          </group>
          <group position={[0, 0, 3.72]}>
            <Elevation width={court.wings.width} />
          </group>
          <group
            position={[-side * (court.wings.width / 2 + 0.03), 0, 0.08]}
            rotation-y={(-side * Math.PI) / 2}
          >
            <Elevation width={6.6} />
          </group>
        </group>
      ))}
      {[-1, 1].map((side) => (
        <group key={side} position-x={side * 4.63}>
          <Block at={[0, 3.04, -0.15]} size={[6.35, 6.08, 0.34]} color={colors.cream} />
          <group position={[0, 0, 0.05]}>
            <Elevation width={5.7} />
          </group>
        </group>
      ))}
      <Block at={[0, 4.49, 0]} size={[3.02, 3.22, 0.3]} color={colors.cream} />
      <Block at={[0, 4.78, 0.19]} size={[2.48, 1.46, 0.09]} color={colors.glass} />
      <Block at={[0, 4.78, 0.25]} size={[0.09, 1.46, 0.07]} color={colors.ivory} />
      {court.columns.map(({ x, z, width }) => (
        <group key={x} position={[x, 0, z]}>
          <Block at={[0, 0.11, 0]} size={[0.66, 0.22, 0.66]} color={colors.stone} />
          <mesh position-y={2.56}>
            <cylinderGeometry args={[width * 0.43, width * 0.49, 4.73, 12]} />
            <meshStandardMaterial color={colors.ivory} />
          </mesh>
          <Block at={[0, 4.98, 0]} size={[0.59, 0.22, 0.59]} color={colors.ivory} />
        </group>
      ))}
      <Block at={[0, 5.37, 0.92]} size={[8.58, 0.62, 2.27]} color={colors.ivory} />
      <group position={[0, 5.71, 0.91]}>
        <Roof width={8.8} depth={2.55} rise={1.57} />
      </group>
      <group position={[0, 5.38, 2.07]} scale-x={2.65}>
        <CanvasLabel
          text={osunHighCourt.name.toUpperCase()}
          position={[0, 0, 0]}
          fontSize={0.55}
          color={colors.emerald}
        />
      </group>
      <mesh position={[0, 6.17, 2.15]} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.29, 0.29, 0.075, 8]} />
        <meshStandardMaterial color={colors.brass} />
      </mesh>
    </>
  );
}

function LandscapedBed({ footprint: { x, z, width, depth } }: { footprint: CourtFootprint }) {
  return (
    <group position={[x, 0, z]}>
      <Block at={[0, 0.11, 0]} size={[width, 0.22, depth]} color={colors.stone} />
      <Block at={[0, 0.23, 0]} size={[width * 0.91, 0.06, depth * 0.86]} color={colors.leaves} />
      {[-0.29, 0, 0.29].map((i) => (
        <mesh
          key={i}
          position={[i * width, 0.41, i * depth * 0.5]}
          scale={[Math.min(0.66, width / 3), 0.36, Math.min(0.52, depth / 3)]}
        >
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color={i === 0 ? "#678250" : colors.leaves} />
        </mesh>
      ))}
    </group>
  );
}

function FlagGarden({ onVisit }: { onVisit: () => void }) {
  const { x, z, width } = court.island;
  return (
    <group position={[x, 0, z]} onClick={pick(onVisit)}>
      <mesh position-y={0.11}>
        <cylinderGeometry args={[width / 2, width / 2, 0.22, 32]} />
        <meshStandardMaterial color={colors.stone} />
      </mesh>
      <mesh position-y={0.22}>
        <cylinderGeometry args={[width * 0.446, width * 0.446, 0.13, 32]} />
        <meshStandardMaterial color={colors.leaves} />
      </mesh>
      <mesh position-y={0.32}>
        <cylinderGeometry args={[0.95, 1.12, 0.18, 12]} />
        <meshStandardMaterial color={colors.ivory} />
      </mesh>
      {[-1, 0, 1].map((side) => (
        <group key={side} position-x={side * 0.65}>
          <mesh position-y={2.14}>
            <cylinderGeometry args={[0.029, 0.043, 3.55, 8]} />
            <meshStandardMaterial color={colors.ivory} />
          </mesh>
          {["#16845d", colors.ivory, "#16845d"].map((color, index) => (
            <Block
              key={index}
              at={[0.155 + index * 0.28, 3.58 - Math.abs(side) * 0.18, 0.02]}
              size={[0.28, 0.48, 0.04]}
              color={color}
            />
          ))}
        </group>
      ))}
    </group>
  );
}

function Courtyard({ onVisit }: { onVisit: (id: string) => void }) {
  return (
    <>
      <Block at={[0, -0.16, 3.8]} size={[30, 0.25, 17.1]} color={colors.paving} />
      <Block at={[0, -0.19, 13.3]} size={[33, 0.22, 3.3]} color={colors.slate} />
      <Block at={[0, -0.025, 11.55]} size={[30, 0.15, 0.62]} color={colors.ivory} />
      {[-11, -5.5, 0, 5.5, 11].map((x) => (
        <Block key={x} at={[x, -0.07, 13.45]} size={[2.25, 0.025, 0.11]} color={colors.ivory} />
      ))}
      {courtBeds.map((bed) => (
        <LandscapedBed key={`${bed.x}-${bed.z}`} footprint={bed} />
      ))}
      <FlagGarden onVisit={() => onVisit("forecourt")} />
      {[-3.1, 3.1].map((x) => (
        <group key={x} position={[x, 0, 11.48]}>
          <Block at={[0, 0.86, 0]} size={[0.45, 1.72, 0.55]} color={colors.cream} />
          <Block at={[0, 1.75, 0]} size={[0.64, 0.15, 0.7]} color={colors.emerald} />
          <Block at={[Math.sign(x) * 5.1, 0.52, 0]} size={[9.8, 1.04, 0.15]} color={colors.cream} />
        </group>
      ))}
    </>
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
  const finish = upholstered ? colors.emerald : colors.timber;
  return (
    <>
      <Block at={[0, 0.47, 0]} size={[width, 0.12, depth]} color={finish} />
      <Block at={[0, 0.74, depth * 0.39]} size={[width, 0.56, 0.12]} color={finish} />
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[side * (width / 2 - 0.13), 0.22, 0]}
          size={[0.16, 0.44, depth * 0.86]}
          color={colors.darkWood}
        />
      ))}
    </>
  );
}

function Shelf({ width, depth }: { width: number; depth: number }) {
  return (
    <>
      <Block at={[0, 0.98, 0]} size={[width, 1.96, depth]} color={colors.darkWood} />
      {[0.34, 0.94, 1.54].map((y) => (
        <group key={y} position-y={y}>
          <Block at={[0, -0.22, depth / 2]} size={[width, 0.07, 0.08]} color={colors.timber} />
          {Array.from({ length: 6 }, (_, index) => (
            <Block
              key={index}
              at={[((index - 2.5) * width) / 7, 0, depth / 2 + 0.035]}
              size={[width / 8.3, 0.37 - (index % 3) * 0.035, 0.085]}
              color={[colors.emerald, colors.carpet, colors.brass, colors.ivory][index % 4]!}
            />
          ))}
        </group>
      ))}
    </>
  );
}

function Desk({
  width,
  depth,
  raised = false,
}: {
  width: number;
  depth: number;
  raised?: boolean;
}) {
  const height = raised ? 1.23 : 0.82;
  return (
    <>
      <Block
        at={[0, height / 2, 0]}
        size={[width * 0.91, height, depth * 0.86]}
        color={colors.timber}
      />
      <Block at={[0, height + 0.01, 0]} size={[width, 0.11, depth]} color={colors.darkWood} />
      <Block at={[0, height + 0.069, 0.12]} size={[0.31, 0.025, 0.25]} color={colors.ivory} />
      {raised && (
        <>
          <Block
            at={[0, 0.81, depth / 2 - 0.02]}
            size={[width * 0.87, 0.048, 0.08]}
            color={colors.brass}
          />
          {[-1, 1].map((side) => (
            <Block
              key={side}
              at={[(side * width) / 4, height + 0.15, -0.12]}
              size={[0.41, 0.2, 0.19]}
              color={colors.slate}
            />
          ))}
        </>
      )}
    </>
  );
}

function Furnishing({
  fixture,
  onVisit,
  ring,
}: {
  fixture: CourtFixture;
  onVisit: (id: string) => void;
  ring?: ReactNode;
}) {
  const { x, z, width, depth } = fixture.footprint;
  const { kind, approach, id } = fixture;
  return (
    <group position={[x, 0, z]} {...(approach && { onClick: pick(() => onVisit(id)) })}>
      {ring}
      {(kind === "bench" || kind === "lounge") && (
        <Bench width={width} depth={depth} upholstered={kind === "lounge"} />
      )}
      {(kind === "table" || kind === "counter") && (
        <Desk width={width} depth={depth} raised={kind === "counter"} />
      )}
      {kind === "shelf" && <Shelf width={width} depth={depth} />}
      {kind === "notice" && (
        <>
          <Block at={[0, 0.79, 0]} size={[0.12, 1.58, depth]} color={colors.darkWood} />
          <Block at={[0, 1.51, 0]} size={[width, 0.73, 0.09]} color={colors.emerald} />
          <CanvasLabel text="VISITOR GUIDE" position={[0, 1.69, 0.051]} fontSize={0.24} />
          <Block at={[0, 1.42, 0.055]} size={[0.81, 0.24, 0.022]} color={colors.ivory} />
        </>
      )}
    </group>
  );
}

function Courtroom({ upper }: { upper: boolean }) {
  return (
    <>
      <Block at={[-7.63, 0.015, -7.15]} size={[9.6, 0.028, 13.57]} color={colors.carpet} />
      <Block at={[-7.63, 1.04, -13.8]} size={[9.45, 2.04, 0.19]} color={colors.timber} />
      <Block at={[-7.63, 0.25, -12.8]} size={[9.25, 0.5, 1.93]} color={colors.darkWood} />
      <group position={[-7.6, 0.48, -12.63]}>
        <Desk width={upper ? 6.45 : 5.65} depth={0.96} raised />
      </group>
      {[-9.3, -7.6, -5.9].map((x) => (
        <Block key={x} at={[x, 1.77, -13.3]} size={[0.58, 0.88, 0.24]} color={colors.emerald} />
      ))}
      {[-9.55, -5.6].map((x) => (
        <group key={x} position={[x, 0, -10.56]}>
          <Desk width={1.9} depth={0.83} />
        </group>
      ))}
      <Block
        at={[courtBar.x, 0.55, courtBar.z]}
        size={[courtBar.width, 1.1, courtBar.depth]}
        color={colors.timber}
      />
      <Block
        at={[courtBar.x, 1.13, courtBar.z]}
        size={[courtBar.width, 0.085, 0.21]}
        color={colors.darkWood}
      />
      <group position={[-7.63, 2.63, -13.81]} scale-x={upper ? 2.1 : 1.85}>
        <CanvasLabel
          text={upper ? "UPSTAIRS COURTROOM" : "COURTROOM NO. 1"}
          position={[0, 0, 0]}
          fontSize={0.39}
          color={colors.darkWood}
        />
      </group>
    </>
  );
}

function ServiceWing({ upper }: { upper: boolean }) {
  const room = upper ? court.chambers : court.archives;
  const partitionZ = room.z + room.depth / 2;
  return (
    <>
      <Block at={[room.x, 0.82, partitionZ]} size={[room.width, 1.64, 0.16]} color={colors.cream} />
      <Block
        at={[room.x, 1.69, partitionZ]}
        size={[room.width, 0.13, 0.25]}
        color={colors.timber}
      />
      <group position={[room.x, 2.13, partitionZ + 0.095]}>
        <CanvasLabel
          text={upper ? "JUDGES’ CHAMBERS" : "REGISTRY AND RECORDS"}
          position={[0, 0, 0]}
          fontSize={0.4}
          color={colors.darkWood}
        />
      </group>
      {upper ? (
        <>
          <group position={[5.8, 0, -11.25]}>
            <Desk width={2.4} depth={1.02} />
          </group>
          <group position={[9.6, 0, -11.25]}>
            <Desk width={2.65} depth={1.02} />
          </group>
          <Block at={[7.65, 0.85, -11.14]} size={[0.16, 1.7, 4.6]} color={colors.cream} />
        </>
      ) : (
        [5.05, 7.56, 10.1].map((x) => (
          <group key={x} position={[x, 0, -12.77]}>
            <Shelf width={2.2} depth={0.56} />
          </group>
        ))
      )}
    </>
  );
}

function Stairs({ onStairs, ring }: { onStairs: () => void; ring?: ReactNode }) {
  const { x, z, width, depth } = court.stairs;
  return (
    <group onClick={pick(onStairs)}>
      {ring && <group position={[x, 1.5, z]}>{ring}</group>}
      {courtSteps.map((step) => (
        <Block
          key={step.z}
          at={[x, step.height / 2, step.z]}
          size={[width, step.height, step.depth]}
          color={colors.stone}
        />
      ))}
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[x + side * (width / 2 - 0.06), court.upperHeight / 2 + 0.92, z]}
          size={[0.08, 0.08, Math.hypot(depth, court.upperHeight)]}
          color={colors.timber}
          rotation={[Math.atan2(court.upperHeight, depth), 0, 0]}
        />
      ))}
    </group>
  );
}

export function OsunHighCourtScene({
  area,
  doorOpen,
  onDoor,
  onStairs,
  onWalk,
  onVisit,
  ring,
  onRingAction,
}: {
  area: CourtArea;
  doorOpen: boolean;
  onDoor: () => void;
  onStairs: () => void;
  onWalk: (point: WalkPoint) => void;
  onVisit: (id: string) => void;
  /** The tapped object's view actions, shown as a ring on that object. */
  ring?: { objectId: string; actions: readonly FixtureViewAction[] } | null;
  onRingAction: (action: FixtureViewAction) => void;
}) {
  function ringFor(objectId: string): ReactNode {
    if (ring?.objectId !== objectId) return null;
    return <FixtureActionRing actions={ring.actions} onAction={onRingAction} />;
  }
  const outside = area === "courtyard";
  const upstairs = area === "upper";
  const height = upstairs ? court.upperHeight : 0;
  const side = court.width / 2;
  const { x, z, width, depth } = court.stairs;
  const left = x - width / 2;
  const right = x + width / 2;
  const back = z - depth / 2;
  const front = z + depth / 2;
  function floor(x1: number, x2: number, z1: number, z2: number) {
    return (
      <mesh
        position={[(x1 + x2) / 2, height - 0.053, (z1 + z2) / 2]}
        onClick={(event) => {
          event.stopPropagation();
          if (event.delta <= 5) onWalk([event.point.x, event.point.z]);
        }}
      >
        <boxGeometry args={[x2 - x1, 0.104, z2 - z1]} />
        <meshStandardMaterial color={outside ? colors.paving : colors.ivory} />
      </mesh>
    );
  }

  return (
    <group name="osun-high-court">
      {outside ? (
        <>
          {floor(-15, 15, 0, 11.2)}
          <CourthouseExterior />
          <Courtyard onVisit={onVisit} />
        </>
      ) : (
        <>
          {upstairs ? (
            <>
              {floor(-side, left, -court.depth, 0)}
              {floor(right, side, -court.depth, 0)}
              {floor(left, right, -court.depth, back)}
              {floor(left, right, front, 0)}
            </>
          ) : (
            floor(-side, side, -court.depth, 0)
          )}
          <Stairs onStairs={onStairs} ring={ringFor("stairs")} />
          <group position-y={height}>
            <Block
              at={[0, 1.34, -court.depth]}
              size={[court.width, 2.68, 0.2]}
              color={colors.cream}
            />
            <Block
              at={[-side, 1.31, -court.depth / 2]}
              size={[0.2, 2.62, court.depth]}
              color={colors.cream}
            />
            <Block
              at={[side, 0.29, -court.depth / 2]}
              size={[0.2, 0.58, court.depth]}
              color={colors.cream}
            />
            {courtPartitions.map((wall) => (
              <Block
                key={`${wall.x}:${wall.z}`}
                at={[wall.x, 0.62, wall.z]}
                size={[wall.width, 1.24, wall.depth]}
                color={colors.cream}
              />
            ))}
            {[-2.75, 2.75].flatMap((doorX) =>
              [-7.55, -4.35].map((doorZ) => (
                <Block
                  key={`${doorX}:${doorZ}`}
                  at={[doorX, 1.2, doorZ]}
                  size={[0.18, 2.4, 0.13]}
                  color={colors.timber}
                />
              )),
            )}
            <Courtroom upper={upstairs} />
            <ServiceWing upper={upstairs} />
            {courtFixtures[area].map((fixture) => (
              <Furnishing
                key={fixture.id}
                fixture={fixture}
                onVisit={onVisit}
                ring={ringFor(fixture.id)}
              />
            ))}
          </group>
        </>
      )}
      {!upstairs && <Entrance open={doorOpen} onDoor={onDoor} ring={ringFor("entrance")} />}
    </group>
  );
}

export function OsunHighCourtCamera({ area, player }: { area: CourtArea; player: CourtPoint }) {
  const outside = area === "courtyard";
  return (
    <WorldCamera
      stage
      width={outside ? 30 : court.width}
      depth={outside ? 24 : court.depth}
      zoom={outside ? 1.31 : 1.27}
      minZoom={0.9}
      maxZoom={2}
      polarAngle={outside ? 0.83 : 0.69}
      target={[
        outside ? 0 : player[0] * 0.22,
        outside ? 2.1 : area === "upper" ? court.upperHeight + 0.68 : 0.68,
        outside ? -0.9 : -6.4 + (player[2] + 6.4) * 0.17,
      ]}
    />
  );
}
