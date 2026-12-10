import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { MathUtils, Vector3, type Group, type PerspectiveCamera } from "three";
import { CanvasLabel } from "./CanvasLabel";
import { WorldVehicles, WorldInstances, WorldTrees, type WorldInstance } from "./WorldScene";
import { PHARMACY, pharmacyCourtyard, pharmacyFixtures } from "@/game/pharmacy-lot";
import type { WalkPoint } from "@/game/grid-walk-path";

const sage = "#677c62";
const ink = "#29404f";
const oak = "#b98053";
const porcelain = "#eee7d9";
const glass = "#91bec4";

type Vector = [number, number, number];

function Block({
  at,
  size,
  color,
  opacity = 1,
}: {
  at: Vector;
  size: Vector;
  color: string;
  opacity?: number;
}) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        roughness={0.77}
        opacity={opacity}
        transparent={opacity < 1}
        depthWrite={opacity === 1}
      />
    </mesh>
  );
}

function PharmacyDoor({ open, onTap }: { open: boolean; onTap: () => void }) {
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  const { invalidate } = useThree();
  const half = PHARMACY.doorWidth / 2;
  useFrame((_, delta) => {
    if (!left.current || !right.current) return;
    const target = open ? half : 0;
    const next = MathUtils.damp(right.current.position.x - half / 2, target, 13, delta);
    right.current.position.x = half / 2 + next;
    left.current.position.x = -half / 2 - next;
    if (Math.abs(next - target) > 0.002) invalidate();
  });
  return (
    <group
      position={[0, 0, PHARMACY.front]}
      onClick={(event) => {
        event.stopPropagation();
        onTap();
      }}
    >
      <Block at={[0, 2.59, 0]} size={[2.65, 0.18, 0.32]} color={ink} />
      <group ref={left} position={[-half / 2, 0, 0]}>
        <Block at={[0, 1.25, 0.02]} size={[half - 0.025, 2.48, 0.07]} color={ink} />
        <Block
          at={[0, 1.35, 0.065]}
          size={[half - 0.17, 2.12, 0.045]}
          color={glass}
          opacity={0.78}
        />
      </group>
      <group ref={right} position={[half / 2, 0, 0]}>
        <Block at={[0, 1.25, 0.02]} size={[half - 0.025, 2.48, 0.07]} color={ink} />
        <Block
          at={[0, 1.35, 0.065]}
          size={[half - 0.17, 2.12, 0.045]}
          color={glass}
          opacity={0.78}
        />
      </group>
    </group>
  );
}

const facadeSlats: WorldInstance[] = Array.from({ length: 56 }, (_, index) => ({
  position: [index * 0.25 - 6.875, 3.06, 5.18],
  scale: [0.047, 0.57, 0.035],
}));
const parkingLines: WorldInstance[] = [-0.55, 3.8, 8.35].map((z) => ({
  position: [8.35, 0.01, z],
  scale: [2.45, 0.02, 0.07],
}));

const productColors = ["#f1ddbc", "#71a8a0", "#bc7e58", "#e8ece6"];
function Shelves({ x, z, depth }: { x: number; z: number; depth: number }) {
  const stock = useMemo(() => {
    const rows: WorldInstance[][] = productColors.map(() => []);
    for (let level = 0; level < 4; level++) {
      for (let box = 0; box < Math.floor(depth / 0.31); box++) {
        for (const side of [-1, 1]) {
          rows[(box + level) % rows.length]!.push({
            position: [side * 0.33, 0.37 + 0.34 * level, box * 0.31 - depth / 2 + 0.22],
            scale: [0.19, 0.2 + (box % 3) * 0.032, 0.22],
          });
        }
      }
    }
    return rows;
  }, [depth]);
  return (
    <group position={[x, 0, z]}>
      <Block at={[0, 0.73, 0]} size={[0.16, 1.46, depth]} color={oak} />
      {[0.18, 0.52, 0.86, 1.2].map((y) => (
        <Block key={y} at={[0, y, 0]} size={[1.1, 0.09, depth]} color={oak} />
      ))}
      {stock.map((items, index) => (
        <WorldInstances
          key={index}
          items={items}
          tone="wall"
          color={productColors[index]}
          castShadow={false}
        />
      ))}
    </group>
  );
}

export function CommunityPharmacyScene({
  inside,
  doorOpen,
  onDoor,
  onWalk,
  onFixture,
}: {
  inside: boolean;
  doorOpen: boolean;
  onDoor: () => void;
  onWalk: (point: WalkPoint) => void;
  onFixture: (id: (typeof pharmacyFixtures)[number]["id"]) => void;
}) {
  const floorClick = (event: ThreeEvent<MouseEvent>) => {
    if (event.delta >= 6) return;
    event.stopPropagation();
    onWalk([event.point.x, event.point.z]);
  };
  return (
    <>
      <color attach="background" args={["#dce3d5"]} />
      <hemisphereLight args={["#fff4dd", "#839193", inside ? 2.25 : 2]} />
      <directionalLight
        position={[-10, 18, 12]}
        color={inside ? "#fff9f0" : "#ffe8c2"}
        intensity={1.9}
      />
      <mesh position={[0, -0.15, inside ? 0 : 2]} onClick={floorClick}>
        <boxGeometry args={inside ? [14, 0.3, 10] : [21, 0.3, 16]} />
        <meshStandardMaterial color={inside ? porcelain : "#c4b9a7"} />
      </mesh>
      <Block at={[0, 1.65, -5]} size={[14, 3.3, 0.22]} color={inside ? porcelain : oak} />
      <Block at={[-7, 1.65, 0]} size={[0.22, 3.3, 10]} color={inside ? sage : oak} />
      <Block
        at={[7, inside ? 0.17 : 1.65, 0]}
        size={[0.22, inside ? 0.34 : 3.3, 10]}
        color={inside ? sage : oak}
      />
      <PharmacyDoor open={doorOpen} onTap={onDoor} />
      {inside ? (
        <>
          {[-4.15, 4.15].map((x) => (
            <Block key={x} at={[x, 0.17, 5]} size={[5.7, 0.34, 0.24]} color={sage} />
          ))}
          <Block at={[0, -0.1, 5.55]} size={[3.2, 0.2, 1.1]} color="#c4b9a7" />
          <Block at={[3.4, 1.25, -2.25]} size={[5.6, 0.93, 0.09]} color={glass} opacity={0.35} />
          <Block at={[0.66, 0.86, -3.6]} size={[0.13, 1.72, 2.7]} color={ink} />
          <Block at={[6, 0.62, -3.4]} size={[0.9, 1.24, 2.2]} color="#d5ddd9" />
          <Shelves x={3.5} z={-4.4} depth={2.2} />
          {pharmacyFixtures.map((fixture) => (
            <group
              key={fixture.id}
              onClick={(event) => {
                if (event.delta >= 6) return;
                event.stopPropagation();
                onFixture(fixture.id);
              }}
            >
              {fixture.id === "counter" ? (
                <>
                  <Block
                    at={[fixture.x, 0.56, fixture.z]}
                    size={[fixture.width, 1.12, fixture.depth]}
                    color={ink}
                  />
                  <Block
                    at={[fixture.x, 1.15, fixture.z]}
                    size={[fixture.width, 0.12, fixture.depth + 0.12]}
                    color={porcelain}
                  />
                  <Block at={[3.4, 1.43, -1.78]} size={[0.62, 0.38, 0.12]} color={ink} />
                  <CanvasLabel
                    text="DISPENSARY"
                    position={[3.4, 2.2, -2.1]}
                    fontSize={0.46}
                    color={ink}
                  />
                </>
              ) : fixture.id === "waiting" ? (
                <>
                  <Block
                    at={[fixture.x, 0.43, fixture.z]}
                    size={[fixture.width, 0.18, fixture.depth]}
                    color={sage}
                  />
                  <Block
                    at={[fixture.x, 0.67, fixture.z + 0.3]}
                    size={[fixture.width, 0.65, 0.13]}
                    color={sage}
                  />
                </>
              ) : (
                <Shelves x={fixture.x} z={fixture.z} depth={fixture.depth} />
              )}
            </group>
          ))}
        </>
      ) : (
        <>
          <Block at={[0, 3.5, 0]} size={[14.4, 0.38, 10.4]} color={porcelain} />
          <Block at={[0, 3.54, 5.1]} size={[14.3, 0.48, 0.25]} color={sage} />
          <Block at={[0, 3.06, 5.05]} size={[14.2, 0.61, 0.22]} color={oak} />
          <Block at={[0, 2.75, 5.39]} size={[12.8, 0.14, 0.86]} color={sage} />
          <WorldInstances items={facadeSlats} tone="timber" color="#966644" castShadow={false} />
          <WorldInstances items={parkingLines} tone="wall" color="#eee7d9" castShadow={false} />
          <CanvasLabel text="COMMUNITY PHARMACY" position={[0, 3.05, 5.23]} fontSize={1.38} />
          {[-4.05, 4.05].map((x) => (
            <group key={x} position={[x, 0, 5]}>
              <Block at={[0, 1.34, 0]} size={[5.65, 2.7, 0.25]} color={oak} />
              <Block at={[0, 1.47, 0.16]} size={[5.15, 1.86, 0.14]} color={ink} />
              <Block at={[0, 1.47, 0.25]} size={[4.9, 1.61, 0.08]} color={glass} />
              {[-1.23, 0, 1.23].map((offset) => (
                <Block
                  key={offset}
                  at={[offset, 1.47, 0.31]}
                  size={[0.085, 1.62, 0.09]}
                  color={sage}
                />
              ))}
            </group>
          ))}
          {[-3.4, 3.4].map((x) => (
            <Block key={x} at={[x, 3.76, -1.5]} size={[1.6, 0.16, 1.25]} color={glass} />
          ))}
          <Block at={[-4.1, 3.95, -3.3]} size={[1.6, 0.38, 0.9]} color="#969b95" />
          {pharmacyCourtyard.slice(0, 2).map(({ x, z, width, depth }) => (
            <Block key={x} at={[x, 0.19, z]} size={[width, 0.38, depth]} color={sage} />
          ))}
          <WorldTrees
            positions={[
              { position: [-5.65, 7.5], height: 1.2, canopyScale: 1 },
              { position: [-4, 7.5], height: 0.78, canopyScale: 0.8 },
              { position: [4.55, 6.35], height: 0.72, canopyScale: 0.7 },
            ]}
          />
          <WorldVehicles
            positions={[
              [8.5, 1.6, Math.PI / 2],
              [8.5, 6.2, Math.PI / 2],
            ]}
            size={5}
            colorOffset={2}
          />
          <Block at={[0, -0.2, 11.15]} size={[26, 0.2, 2.3]} color="#61666b" />
          <Block at={[-11.6, 1.3, -3.2]} size={[2.8, 3, 5.5]} color="#a9b29d" />
        </>
      )}
    </>
  );
}

export function PharmacyCamera({
  inside,
  establishing,
  player,
}: {
  inside: boolean;
  establishing: boolean;
  player: Vector;
}) {
  const target = useRef(new Vector3());
  const desired = useRef(new Vector3());
  const eye = useRef(new Vector3());
  const initialized = useRef(false);
  useFrame(({ camera, size, invalidate }, delta) => {
    const perspective = camera as PerspectiveCamera;
    desired.current.set(
      establishing ? 0 : player[0] * (inside ? 0.84 : 0.5),
      inside ? 0.8 : 1.05,
      establishing ? 2.7 : inside ? player[2] * 0.84 : (player[2] + 2.7) / 2,
    );
    const portrait = Math.max(1, 0.77 / Math.max(0.3, size.width / size.height));
    const scale = (inside ? 1 : 1.8) * portrait;
    const factor =
      !initialized.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : 1 - Math.exp(-8 * Math.min(delta, 0.1));
    if (!initialized.current) target.current.copy(desired.current);
    else target.current.lerp(desired.current, factor);
    eye.current.set(6.7 * scale, (inside ? 10 : 6.5) * scale, 9.6 * scale).add(target.current);
    if (!initialized.current) camera.position.copy(eye.current);
    else camera.position.lerp(eye.current, factor);
    perspective.lookAt(target.current);
    initialized.current = true;
    if (
      target.current.distanceToSquared(desired.current) > 0.0001 ||
      camera.position.distanceToSquared(eye.current) > 0.0001
    )
      invalidate();
  });
  return null;
}
