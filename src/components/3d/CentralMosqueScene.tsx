import type { ThreeEvent } from "@react-three/fiber";
import {
  CENTRAL_MOSQUE_SLUG,
  centralMosque as plan,
  type MosqueArea,
  type MosquePoint,
  type MosqueRect,
} from "@/game/central-mosque";
import type { WalkPoint } from "@/game/grid-walk-path";
import { getWorshipLayout } from "@/game/worship-layouts";
import { CanvasLabel } from "./CanvasLabel";
import { WorldCamera, WorldInstances } from "./WorldScene";

const white = "#e9e8e2";
const slate = "#233952";
const trim = "#ad9772";
const silver = "#bdc7cb";
const stone = "#bac2c6";
const timber = "#9a8265";
const opaqueGlass = "#a0bbc4";
const hallFront = plan.depth / 2;
const hallSide = plan.width / 2;

function Box({
  at,
  size,
  color,
  opacity = 1,
}: {
  at: MosquePoint;
  size: MosquePoint;
  color: string;
  opacity?: number;
}) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        roughness={opacity < 1 ? 0.22 : 0.78}
        transparent={opacity < 1}
        opacity={opacity}
        depthWrite={opacity === 1}
      />
    </mesh>
  );
}

function Cylinder({
  at,
  radius,
  height,
  color,
}: {
  at: MosquePoint;
  radius: number;
  height: number;
  color: string;
}) {
  return (
    <mesh position={at}>
      <cylinderGeometry args={[radius, radius, height, 24]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

function Arch({
  width,
  height,
  color,
  thickness = 0.1,
}: {
  width: number;
  height: number;
  color: string;
  thickness?: number;
}) {
  const radius = width / 2;
  const start = height - radius;
  return (
    <>
      {[-1, 1].map((side) => (
        <Box
          key={side}
          at={[side * radius, start / 2, 0]}
          size={[thickness, start, thickness]}
          color={color}
        />
      ))}
      {Array.from({ length: 14 }, (_, i) => {
        const a = ((i + 0.5) * Math.PI) / 14;
        return (
          <group
            key={i}
            position={[Math.cos(a) * radius, start + Math.sin(a) * radius, 0]}
            rotation={[0, 0, a + Math.PI / 2]}
          >
            <Box
              at={[0, 0, 0]}
              size={[(Math.PI * radius) / 14 + 0.012, thickness, thickness]}
              color={color}
            />
          </group>
        );
      })}
    </>
  );
}

function PanelGlass({
  width,
  height,
  translucent = false,
}: {
  width: number;
  height: number;
  translucent?: boolean;
}) {
  return (
    <>
      <Box
        at={[0, height / 2, 0]}
        size={[width, height, 0.04]}
        color={opaqueGlass}
        opacity={translucent ? 0.24 : 1}
      />
      {[-0.5, -0.16, 0.16, 0.5].map((offset) => (
        <Box
          key={offset}
          at={[offset * width, height / 2, 0.027]}
          size={[0.06, height, 0.074]}
          color={slate}
        />
      ))}
      <Box at={[0, height * 0.56, 0.03]} size={[width, 0.075, 0.071]} color={slate} />
    </>
  );
}

function Minaret({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <Box at={[0, 0.72, 0]} size={[1.3, 1.44, 1.3]} color={stone} />
      <Box at={[0, 3.8, 0]} size={[0.96, 6.4, 0.96]} color={white} />
      <Box at={[0, 6.3, 0.492]} size={[0.21, 0.78, 0.027]} color={slate} />
      <Cylinder at={[0, 7.02, 0]} radius={0.7} height={0.17} color={trim} />
      <Cylinder at={[0, 7.47, 0]} radius={0.42} height={0.79} color={white} />
      <mesh position={[0, 8.02, 0]}>
        <coneGeometry args={[0.44, 0.74, 12]} />
        <meshStandardMaterial color={silver} />
      </mesh>
      <Cylinder at={[0, 8.54, 0]} radius={0.034} height={0.37} color={trim} />
    </group>
  );
}

function CourtPlanter({ fixture }: { fixture: MosqueRect }) {
  const { x, z, width, depth } = fixture;
  const count = Math.max(2, Math.round(width / 0.89));
  return (
    <group position={[x, 0, z]}>
      <Box at={[0, 0.16, 0]} size={[width, 0.32, depth]} color={white} />
      <Box at={[0, 0.34, 0]} size={[width - 0.13, 0.027, depth - 0.14]} color="#66775b" />
      {Array.from({ length: count }, (_, i) => (
        <mesh
          key={i}
          position={[(i / (count - 1) - 0.5) * (width - 0.52), 0.57, 0]}
          scale={[0.44, 0.42, 0.48]}
        >
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color={i % 2 ? "#678268" : "#52735c"} />
        </mesh>
      ))}
    </group>
  );
}

function WalkSurface({
  at,
  span,
  onWalk,
}: {
  at: MosquePoint;
  span: [number, number];
  onWalk: (p: WalkPoint) => void;
}) {
  return (
    <mesh
      position={at}
      rotation={[-Math.PI / 2, 0, 0]}
      onClick={(event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation();
        if (event.delta <= 5) onWalk([event.point.x, event.point.z]);
      }}
    >
      <planeGeometry args={span} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

export function CentralMosqueCourt({ onWalk }: { onWalk: (p: WalkPoint) => void }) {
  const { x, z } = plan.courtFountain;
  return (
    <>
      <Box at={[0, -0.14, 3.9]} size={[28.6, 0.26, 27.65]} color="#d5d6cf" />
      <Box at={[0, -0.16, 19.25]} size={[30, 0.23, 3.2]} color="#6a7173" />
      {[-10, -4, 2, 8].map((i) => (
        <Box key={i} at={[i, -0.036, 19.16]} size={[2.9, 0.015, 0.07]} color={white} />
      ))}
      <WorldInstances
        tone="concrete"
        color="#aeb8b7"
        items={Array.from({ length: 14 }, (_, i) => ({
          position: [0, 0.007, 8.68 + i * 0.59],
          scale: [25.8, 0.013, 0.021],
        }))}
      />
      <Box at={[0, 5.87, 0]} size={[23.38, 0.46, 17.4]} color={white} />
      <Box at={[-11.5, 2.78, 0]} size={[0.24, 5.72, 17.1]} color={slate} />
      <Box at={[11.5, 2.78, 0]} size={[0.24, 5.72, 17.1]} color={slate} />
      <Box at={[0, 2.78, -8.5]} size={[23, 5.72, 0.24]} color={white} />
      <Box at={[-6.72, 2.73, hallFront]} size={[9.55, 5.6, 0.25]} color={slate} />
      <Box at={[6.72, 2.73, hallFront]} size={[9.55, 5.6, 0.25]} color={slate} />
      <Box at={[-8.82, 5.73, 9.02]} size={[5.05, 0.49, 1.2]} color={white} />
      {[-11.32, -6.35, -4.66, -2.34, 2.34, 4.9, 8.15, 11.35].map((i) => (
        <Box
          key={i}
          at={[i, 2.76, i < -6 ? 8.95 : 8.65]}
          size={[i < -6 ? 0.37 : 0.29, 5.55, 0.58]}
          color={white}
        />
      ))}
      <group position={[-8.8, 0.02, 8.68]}>
        <PanelGlass width={4.75} height={3.15} />
      </group>
      <group position={[6.6, 0.025, 8.67]}>
        <PanelGlass width={3.22} height={4.25} />
      </group>
      <group position={[0, 0.03, 8.7]}>
        <PanelGlass width={3.45} height={3.25} translucent />
        <Arch width={3.7} height={4.74} color={trim} thickness={0.15} />
      </group>
      <Box at={[0, 3.0, 9.02]} size={[3.9, 0.14, 0.8]} color={trim} />
      <Box at={[0, 5.13, 8.73]} size={[6.8, 0.7, 0.46]} color={white} />
      <group position={[0, 5.15, 9.0]} scale={[1.8, 1, 1]}>
        <CanvasLabel text="OJA-OBA MOSQUE" position={[0, 0, 0]} fontSize={0.78} color={slate} />
      </group>
      <group position={[11.65, 1.4, -3.4]} rotation={[0, Math.PI / 2, 0]}>
        <PanelGlass width={4.5} height={2.4} />
      </group>
      <Minaret x={-11.1} z={7.88} />
      <Minaret x={9.4} z={8.44} />
      <Cylinder at={[x, 0.16, z]} radius={1.87} height={0.32} color={white} />
      <Cylinder at={[x, 0.331, z]} radius={1.64} height={0.024} color="#6a9bac" />
      <Cylinder at={[x, 0.51, z]} radius={0.28} height={0.39} color={stone} />
      {[0, 1, 2, 3, 4].map((i) => (
        <group key={i} rotation={[0, (i * 2 * Math.PI) / 5, 0]} position={[x, 0.9, z]}>
          <Box at={[0.21, 0, 0]} size={[0.07, 0.54, 0.07]} color="#a9cdd5" />
        </group>
      ))}
      {plan.courtPlanters.map((fixture) => (
        <CourtPlanter key={fixture.x} fixture={fixture} />
      ))}
      <WalkSurface at={[0, 0.025, 13.25]} span={[27, 7.5]} onWalk={onWalk} />
    </>
  );
}

function Stair() {
  const { hall, mezzanine } = plan.stair;
  const run = hall[1] - mezzanine[1];
  return (
    <group position={[hall[0], 0, 0]}>
      {Array.from({ length: 15 }, (_, i) => {
        const height = ((i + 1) * plan.upperFloor) / 15;
        return (
          <Box
            key={i}
            at={[0, height / 2, hall[1] - ((i + 0.5) * run) / 15]}
            size={[1.88, height, run / 15 + 0.014]}
            color={stone}
          />
        );
      })}
      {[-0.97, 0.97].map((x) => (
        <group
          key={x}
          position={[x, plan.upperFloor / 2 + 0.67, (hall[1] + mezzanine[1]) / 2]}
          rotation={[-Math.atan2(plan.upperFloor, run), 0, 0]}
        >
          <Box at={[0, 0, 0]} size={[0.07, 0.075, Math.hypot(plan.upperFloor, run)]} color={trim} />
        </group>
      ))}
    </group>
  );
}

export function CentralMosqueGroundArchitecture() {
  const layout = getWorshipLayout(CENTRAL_MOSQUE_SLUG)!;
  const { focal, palette, rows } = layout;
  const { ablutionDivider: d, basinBank: b, ablutionBench: s, shoeShelf: h, minbar: m } = plan;
  return (
    <>
      <Box at={[0, -0.12, 0]} size={[plan.width, 0.24, plan.depth]} color={palette.floor} />
      <Box at={[0, 1.92, -hallFront]} size={[plan.width, 3.84, 0.19]} color={white} />
      <Box at={[-hallSide, 1.92, 0]} size={[0.22, 3.84, plan.depth]} color={white} />
      <Box at={[hallSide, 0.24, 0]} size={[0.22, 0.48, plan.depth]} color={white} />
      {[-7.15, 3.25, 8.85].map((x) => (
        <Box key={x} at={[x, 2.04, -8.37]} size={[2.08, 3.72, 0.12]} color={slate} />
      ))}
      <Box at={[1.86, 2.35, -8.36]} size={[1.71, 2.78, 0.18]} color={silver} />
      <group position={[focal.x, 0.02, focal.z + 0.08]}>
        <Box at={[0, 1.75, -0.26]} size={[3.7, 3.48, 0.39]} color={slate} />
        <Box at={[0, 1.51, -0.05]} size={[1.77, 2.94, 0.063]} color="#e4dfce" />
        <Arch width={2.04} height={3.09} color={trim} thickness={0.112} />
      </group>
      <group position={[m.x, 0, m.z]}>
        {[0.27, 0.54, 0.81, 1.08].map((height, i) => (
          <Box
            key={height}
            at={[0, height / 2, 0.61 - i * 0.35]}
            size={[m.width, height, 0.35]}
            color={stone}
          />
        ))}
      </group>
      <Box at={[d.x, 1.53, d.z]} size={[d.width, 3.06, d.depth]} color="#aab8bf" />
      <Box at={[d.x, 3.14, d.z]} size={[d.width + 0.11, 0.14, d.depth]} color={slate} />
      <Box at={[8.59, 0.017, -1.9]} size={[5.65, 0.03, 10.92]} color="#a9c1c8" />
      <Box at={[b.x, 0.33, b.z]} size={[b.width, 0.66, b.depth]} color={white} />
      <Box at={[s.x, 0.24, s.z]} size={[s.width, 0.48, s.depth]} color="#c4d0d0" />
      {[-5.6, -4.0, -2.4, -0.8, 0.8, 2.4].map((i) => (
        <group key={i} position={[b.x, 0, i]}>
          <Cylinder at={[0, 0.68, 0]} radius={0.34} height={0.088} color={stone} />
          <Cylinder at={[0.21, 0.8, -0.04]} radius={0.039} height={0.29} color={trim} />
          <Box at={[0.14, 0.943, -0.04]} size={[0.19, 0.056, 0.07]} color={trim} />
        </group>
      ))}
      <group position={[h.x, 0, h.z]}>
        <Box at={[0, 0.74, -0.22]} size={[h.width, 1.48, 0.15]} color={slate} />
        {[0.11, 0.49, 0.86, 1.24].map((y) => (
          <Box key={y} at={[0, y, 0]} size={[h.width, 0.065, h.depth]} color={timber} />
        ))}
      </group>
      <group position={[0, 0, hallFront]}>
        <Box at={[0, 2.52, 0]} size={[3.0, 0.19, 0.23]} color={slate} />
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 1.12, 0, 0]}>
            <PanelGlass width={0.36} height={2.45} translucent />
          </group>
        ))}
      </group>
      {[-1, 1].map((i) => (
        <Box key={i} at={[i * 6.33, 0.38, hallFront]} size={[10.31, 0.76, 0.2]} color={white} />
      ))}
      <WorldInstances
        tone="concrete"
        color={palette.carpet}
        items={rows.flatMap(({ z, xs }) =>
          xs.map((x) => ({
            position: [x, 0.041, z],
            scale: [1.28, 0.027, 1.43],
          })),
        )}
      />
      <WorldInstances
        tone="concrete"
        color="#85949a"
        items={rows.flatMap(({ z, xs }) =>
          xs.map((x) => ({
            position: [x, 0.059, z - 0.43],
            scale: [1.12, 0.013, 0.051],
          })),
        )}
      />
      <Stair />
    </>
  );
}

function Bookshelf({ fixture }: { fixture: MosqueRect }) {
  const { x, z, width, depth } = fixture;
  return (
    <group position={[x, 0, z]} rotation={[0, Math.PI / 2, 0]}>
      <Box at={[0, 1.1, -0.23]} size={[depth, 2.2, 0.15]} color={timber} />
      {[0.13, 0.69, 1.25, 1.82, 2.19].map((y) => (
        <Box key={y} at={[0, y, 0]} size={[depth, 0.1, width]} color={timber} />
      ))}
      <WorldInstances
        tone="concrete"
        color="#596e7a"
        items={[0.38, 0.94, 1.5, 2.0].flatMap((y) =>
          Array.from({ length: 16 }, (_, i) => ({
            position: [(i - 7.5) * 0.18, y, 0.11],
            scale: [0.117, 0.26 + (i % 3) * 0.032, 0.4],
          })),
        )}
      />
    </group>
  );
}

export function CentralMosqueMezzanine({ onWalk }: { onWalk: (p: WalkPoint) => void }) {
  const t = plan.libraryTable;
  return (
    <>
      <group position={[0, plan.upperFloor, 0]}>
        <Box at={[0, -0.109, -2.9]} size={[plan.width, 0.22, 11.2]} color="#bac1c3" />
        <Box at={[-10.98, -0.109, 3.15]} size={[1.04, 0.22, 0.9]} color="#bac1c3" />
        <Box at={[1.5, -0.109, 3.15]} size={[20.0, 0.22, 0.9]} color="#bac1c3" />
        <Box at={[0, 1.39, -8.48]} size={[plan.width, 2.78, 0.2]} color={white} />
        <Box at={[-11.5, 1.4, -2.47]} size={[0.2, 2.8, 12.1]} color={white} />
        <Box at={[11.5, 0.38, -2.47]} size={[0.2, 0.76, 12.1]} color={white} />
        {plan.upperWalls.map(({ x, z, width, depth }) => (
          <group key={`${x}/${z}`}>
            <Box at={[x, 1.36, z]} size={[width, 2.72, depth]} color={white} />
            <Box at={[x, 2.74, z]} size={[width + 0.014, 0.05, depth + 0.017]} color={slate} />
          </group>
        ))}
        <group position={[plan.galleryRail.x, 0.02, plan.galleryRail.z]}>
          <PanelGlass width={plan.galleryRail.width} height={1.03} translucent />
        </group>
        <Box
          at={[plan.galleryRail.x, 1.08, plan.galleryRail.z]}
          size={[plan.galleryRail.width, 0.066, 0.16]}
          color={trim}
        />
        {plan.libraryShelves.map((fixture) => (
          <Bookshelf key={fixture.x} fixture={fixture} />
        ))}
        <Box at={[t.x, 0.84, t.z]} size={[t.width, 0.14, t.depth]} color={timber} />
        {[-0.53, 0.53].map((o) => (
          <Box
            key={o}
            at={[t.x + o, 0.41, t.z]}
            size={[0.11, 0.77, t.depth * 0.72]}
            color={slate}
          />
        ))}
        {plan.lectureRows.map(({ x, z, width, depth }) => (
          <group key={z}>
            <Box at={[x, 0.46, z]} size={[width, 0.25, depth]} color={slate} />
            <Box at={[x, 0.7, z + 0.21]} size={[width, 0.44, 0.12]} color="#586b7c" />
          </group>
        ))}
        <Box at={[1.89, 1.72, -8.36]} size={[3.42, 1.38, 0.1]} color={slate} />
        <Box at={[1.89, 1.72, -8.29]} size={[3.22, 1.18, 0.04]} color={white} />
        {plan.galleryBenches.map(({ x, z, width, depth }) => (
          <group key={x}>
            <Box at={[x, 0.31, z]} size={[width, 0.62, depth]} color="#687d82" />
            <Box at={[x, 0.64, z - 0.36]} size={[width, 0.48, 0.16]} color={slate} />
          </group>
        ))}
        {[
          [-6.22, "LIBRARY"],
          [1.93, "LECTURE ROOM"],
          [8.4, "READING LOUNGE"],
        ].map(([x, text]) => (
          <CanvasLabel
            key={text}
            text={String(text)}
            position={[Number(x), 2.4, -2.69]}
            fontSize={0.5}
            color={slate}
          />
        ))}
      </group>
      <Stair />
      <WalkSurface
        at={[0, plan.upperFloor + 0.025, -2.47]}
        span={[plan.width, 12.1]}
        onWalk={onWalk}
      />
    </>
  );
}

export function CentralMosqueCamera({ area }: { area: MosqueArea }) {
  const outside = area === "court";
  const upper = area === "mezzanine";
  return (
    <WorldCamera
      stage
      width={outside ? 28.5 : plan.width}
      depth={outside ? 30 : plan.depth}
      target={outside ? [0, 2.2, 3.6] : upper ? [0, plan.upperFloor + 0.63, -2.45] : [0, 1.0, 0.5]}
      zoom={outside ? 1.08 : 1.14}
      polarAngle={outside ? 0.91 : 0.76}
      horizontalOrbit={outside}
    />
  );
}
