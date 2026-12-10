import type { ReactNode } from "react";
import { depotTap as tap } from "./depot-tap";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  wholesaleDepot as depot,
  type DepotArea,
  type DepotDoor,
  type DepotFixture,
  type DepotPoint,
} from "@/game/wholesale-depot";
import { CanvasLabel } from "./CanvasLabel";
import { WorldCamera, WorldVehicles, WorldInstances } from "./WorldScene";

const cream = "#e6dfd2";
const graphite = "#2d3438";
const timber = "#b88a60";
const glass = "#abcbd0";
const dockCenter = depot.doors.dispatch.compound[1];

export function Block({
  at,
  size,
  color,
  opacity = 1,
}: {
  at: DepotPoint;
  size: DepotPoint;
  color: string;
  opacity?: number;
}) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        roughness={opacity < 1 ? 0.16 : 0.78}
        transparent={opacity < 1}
        opacity={opacity}
        depthWrite={opacity === 1}
      />
    </mesh>
  );
}

function Slats({
  width,
  height,
  count,
  color,
}: {
  width: number;
  height: number;
  count: number;
  color: string;
}) {
  return (
    <WorldInstances
      tone="concrete"
      items={Array.from({ length: count }, (_, i) => ({
        position: [(i / (count - 1) - 0.5) * width, 0, 0],
        scale: [0.045, height, 0.07],
      }))}
      color={color}
    />
  );
}

export function Glazing({ width, panes }: { width: number; panes: number }) {
  return (
    <>
      <Block at={[0, 0, 0]} size={[width, 3.75, 0.045]} color={glass} opacity={0.13} />
      <Slats width={width} height={3.8} count={panes + 1} color={graphite} />
      {[-1.87, 1.05, 1.87].map((y) => (
        <Block key={y} at={[0, y, 0]} size={[width, 0.07, 0.1]} color={graphite} />
      ))}
    </>
  );
}

function Truck({ fixture, tone }: { fixture: DepotFixture; tone: string }) {
  return (
    <group position={[fixture.x, 0, fixture.z]}>
      <Block at={[-1.15, 1.84, 0]} size={[5.85, 2.26, 2.6]} color={tone} />
      <Block at={[2.8, 1.24, 0]} size={[1.97, 1.55, 2.47]} color={cream} />
      <Block at={[3.79, 1.55, 0]} size={[0.06, 0.57, 2.1]} color="#34434b" />
      <Block at={[0.3, 0.62, 0]} size={[7.4, 0.21, 2.3]} color={graphite} />
      {[-2.7, -1.58, 2.82].flatMap((x) =>
        [-1.15, 1.15].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, 0.47, z]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.44, 0.44, 0.3, 12]} />
            <meshStandardMaterial color="#202327" />
          </mesh>
        )),
      )}
      {[-1.29, 1.29].map((z) => (
        <group key={z} position={[-1.15, 1.84, z]}>
          <Slats width={5.7} height={2.17} count={29} color="#989a96" />
        </group>
      ))}
    </group>
  );
}

function Perimeter() {
  return (
    <>
      {[-19, 26].map((x) => (
        <Block key={x} at={[x, 0.85, -3]} size={[0.21, 1.72, 32]} color="#aaa9a1" />
      ))}
      <Block at={[3.5, 0.85, -19]} size={[45, 1.72, 0.21]} color="#aaa9a1" />
      <Block at={[-11.4, 0.85, 13]} size={[15.2, 1.72, 0.21]} color="#aaa9a1" />
      <Block at={[14.8, 0.85, 13]} size={[22.4, 1.72, 0.21]} color="#aaa9a1" />
      <Block at={[-4.35, 1.25, 11.6]} size={[2.7, 2.5, 2.8]} color={cream} />
      <Block at={[-4.35, 1.65, 13.02]} size={[1.75, 0.8, 0.05]} color="#566d76" />
      <Block at={[3.35, 1.35, 12.8]} size={[0.46, 2.7, 0.58]} color={cream} />
      <Block at={[-0.55, 2.72, 12.8]} size={[8.35, 0.33, 1.4]} color={cream} />
      <Block at={[2.89, 0.86, 12.7]} size={[0.12, 1.7, 5.2]} color={graphite} />
    </>
  );
}

function Doors({
  openDoor,
  onDoor,
  inside,
}: {
  openDoor: DepotDoor | null;
  onDoor: (door: DepotDoor) => void;
  inside: boolean;
}) {
  return (
    <>
      <group position={[0, 1.82, 0]} onClick={tap(() => onDoor("entrance"))}>
        {[-1, 1].map((side) => (
          <group key={side} position={[side * (openDoor === "entrance" ? 1.61 : 0.81), 0, 0]}>
            <Glazing width={1.59} panes={1} />
            <Block
              at={[-side * 0.54, -0.17, inside ? -0.085 : 0.085]}
              size={[0.075, 0.36, 0.14]}
              color={timber}
            />
          </group>
        ))}
      </group>
      <group position={[13, 0, dockCenter]} onClick={tap(() => onDoor("dispatch"))}>
        <Block at={[0, 3.8, 0]} size={[0.45, 0.45, 3.2]} color={graphite} />
        <Block
          at={[0, openDoor === "dispatch" ? 3.56 : 1.8, 0]}
          size={[0.15, openDoor === "dispatch" ? 0.35 : 3.55, 2.9]}
          color="#939a9b"
        />
        {openDoor !== "dispatch" &&
          Array.from({ length: 13 }, (_, i) => (
            <Block
              key={i}
              at={[0, 0.26 + i * 0.25, 0]}
              size={[0.177, 0.034, 2.9]}
              color="#727976"
            />
          ))}
      </group>
    </>
  );
}

function Compound({
  sign,
  envelope,
  roof,
  sideDisplay,
  dockStock,
  showTrucks,
}: {
  sign: string;
  envelope?: ReactNode;
  roof?: ReactNode;
  sideDisplay: ReactNode;
  dockStock: ReactNode;
  showTrucks: boolean;
}) {
  return (
    <>
      <Block at={[3.5, -0.19, -3]} size={[50, 0.35, 37]} color="#636863" />
      <Block at={[0, -0.013, 6.5]} size={[4.4, 0.03, 13]} color="#bfb9ab" />
      <Block at={[0, -0.012, 2.5]} size={[25, 0.032, 2.2]} color="#afaca0" />
      <Perimeter />
      {envelope ?? (
        <>
          {roof}
          <Block at={[0, depot.height, -9]} size={[26.55, 0.35, 18.55]} color={cream} />
          {[-9.16, 9.16].map((offset) => (
            <Block
              key={offset}
              at={[0, 6.065, -9 + offset]}
              size={[26.55, 0.25, 0.22]}
              color={cream}
            />
          ))}
          {[-13.17, 13.17].map((x) => (
            <Block key={x} at={[x, 6.065, -9]} size={[0.22, 0.25, 18.5]} color={cream} />
          ))}
          <Block at={[0, 4.86, 0]} size={[26.2, 1.55, 0.24]} color={graphite} />
          <Block at={[0, 3.87, 0.11]} size={[26.35, 0.32, 0.49]} color={cream} />
          <group position={[0, 4.86, 0.13]}>
            <Slats width={25.8} height={1.55} count={96} color="#424846" />
            <group position={[0, 0, 0.086]} scale={[2.45, 1, 1]}>
              <CanvasLabel text={sign} position={[0, 0, 0]} fontSize={1.74} />
            </group>
          </group>
          {[-1, 1].map((sign) => (
            <group key={sign} position={[sign * 7.35, 1.89, 0]}>
              <Glazing width={11.42} panes={6} />
            </group>
          ))}
          <Block at={[-13, 4.85, -9]} size={[0.2, 1.64, 18]} color={graphite} />
          <Block at={[-13, 1.91, -13.05]} size={[0.2, 3.82, 9.9]} color={graphite} />
          <group position={[-13, 1.89, -4.05]} rotation={[0, -Math.PI / 2, 0]}>
            <Glazing width={8.1} panes={5} />
          </group>
        </>
      )}
      {sideDisplay}
      <Block at={[0, 2.82, -18]} size={[26, 5.63, 0.25]} color={graphite} />
      <Block at={[13, 4.84, -9]} size={[0.25, 1.66, 18]} color={cream} />
      <Block at={[13, 2.04, -14.55]} size={[0.22, 4.08, 6.9]} color={graphite} />
      <Block at={[13, 2.04, -3.96]} size={[0.22, 4.08, 7.92]} color={graphite} />
      <Block at={[17.42, 4.01, -9.45]} size={[8.95, 0.26, 15.25]} color="#555e61" />
      {Array.from({ length: 35 }, (_, i) => (
        <Block
          key={i}
          at={[13.1 + i * 0.252, 4.153, -9.45]}
          size={[0.055, 0.055, 15.25]}
          color="#7e8582"
        />
      ))}
      {depot.dockPosts.map(({ x, z }) => (
        <Block key={z} at={[x, 1.96, z]} size={[0.2, 3.92, 0.2]} color={graphite} />
      ))}
      <Block at={[18.6, -0.01, dockCenter]} size={[11.4, 0.033, 1.65]} color="#a79b68" />
      {showTrucks &&
        depot.trucks.map((fixture, i) => (
          <Truck key={fixture.z} fixture={fixture} tone={i ? "#b8b6a9" : "#c4c4bd"} />
        ))}
      {dockStock}
      {depot.parking.map(({ x, z }) => (
        <group key={x} position={[x, 0, z]}>
          {[-1, 1].map((side) => (
            <Block
              key={side}
              at={[side * 1.28, 0.006, 0]}
              size={[0.045, 0.018, 4.2]}
              color={cream}
            />
          ))}
          <Block at={[0, 0.05, -1.9]} size={[1.65, 0.13, 0.23]} color="#beb3a1" />
        </group>
      ))}
      <WorldVehicles
        positions={depot.parking
          .filter(({ occupied }) => occupied)
          .map(({ x, z }) => [x, z, Math.PI / 2])}
        size={4.1}
        colorOffset={2}
      />
      {depot.planters.map(({ x, z, width, depth }) => (
        <group key={x} position={[x, 0, z]}>
          <Block at={[0, 0.17, 0]} size={[width, 0.35, depth]} color={cream} />
          <Block at={[0, 0.36, 0]} size={[width - 0.17, 0.05, depth - 0.14]} color="#5a6150" />
          {Array.from({ length: 10 }, (_, i) => (
            <mesh key={i} position={[(i - 4.5) * 0.87, 0.54, 0]} scale={[0.45, 0.31, 0.32]}>
              <dodecahedronGeometry args={[1, 0]} />
              <meshStandardMaterial color={i % 2 ? "#687c54" : "#82916e"} />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

export function WholesaleDepotScene({
  sign,
  envelope,
  roof,
  sideDisplay,
  dockStock,
  showTrucks = true,
  displays,
  interior,
  area,
  openDoor,
  onDoor,
  onWalk,
}: DepotSceneProps & {
  sign: string;
  envelope?: ReactNode;
  roof?: ReactNode;
  sideDisplay: ReactNode;
  dockStock: ReactNode;
  showTrucks?: boolean;
  displays: ReactNode;
  interior: ReactNode;
}) {
  const outside = area === "compound";
  const { lot } = depot;
  return (
    <>
      <mesh
        position={outside ? [lot.x, 0.018, lot.z] : [0, 0.026, -9]}
        rotation={[-Math.PI / 2, 0, 0]}
        onClick={tap(({ point }) => onWalk([point.x, point.z]))}
      >
        <planeGeometry args={outside ? [lot.width, lot.depth] : [depot.width, depot.depth]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {outside ? (
        <Compound
          sign={sign}
          envelope={envelope}
          roof={roof}
          sideDisplay={sideDisplay}
          dockStock={dockStock}
          showTrucks={showTrucks}
        />
      ) : (
        interior
      )}
      {displays}
      <Doors openDoor={openDoor} onDoor={onDoor} inside={!outside} />
    </>
  );
}

export type DepotSceneProps = {
  area: DepotArea;
  openDoor: DepotDoor | null;
  onDoor: (door: DepotDoor) => void;
  onWalk: (point: WalkPoint) => void;
  onVisit: (id: string) => void;
};

export function WholesaleDepotCamera({ area }: { area: DepotArea }) {
  const outside = area === "compound";
  return (
    <WorldCamera
      stage
      width={outside ? depot.lot.width : depot.width}
      depth={outside ? depot.lot.depth : depot.depth}
      target={outside ? [3, 1.4, -2.5] : [0, 0.5, -9]}
      zoom={outside ? 1.07 : 1.19}
      minZoom={0.72}
      maxZoom={2.4}
      polarAngle={outside ? 0.88 : 0.76}
      horizontalOrbit={outside}
    />
  );
}
