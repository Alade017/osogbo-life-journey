import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { ShowroomLayout } from "@/game/showroom-navigation";

type Point = [number, number, number];
export type ApexInfo = (text: string) => void;

const NAVY = "#16225c";
const NAVY_WALL = "#28345e";
const SLAB = "#4a5263";
const BRASS = "#f2b21c";
const LEATHER = "#2b3a63";
const DESK = "#8b6b4a";
const STEEL = "#8e97a6";

/** A coloured box. Pieces with `text` tell the visitor what they are when tapped. */
function Solid({
  at,
  size,
  color,
  rough = 0.7,
  text,
  info,
}: {
  at: Point;
  size: Point;
  color: string;
  rough?: number;
  text?: string;
  info?: ApexInfo | undefined;
}) {
  const handler =
    text && info
      ? (event: { stopPropagation: () => void; delta: number }) => {
          event.stopPropagation();
          if (event.delta <= 5) info(text);
        }
      : undefined;
  return (
    <mesh position={at} castShadow receiveShadow {...(handler ? { onClick: handler } : {})}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={rough} />
    </mesh>
  );
}

function GlassPane({ at, size }: { at: Point; size: Point }) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color="#b6d7df"
        transparent
        opacity={0.22}
        roughness={0.18}
        depthWrite={false}
      />
    </mesh>
  );
}

/** Sign aspect: the canvas below is 2400 × 300 px, so the plane is 8:1. */
const SIGN_ASPECT = 8;

/** Navy fascia sign with the PrimeRide name, large brass rules and a sub-line. */
export function ApexSign({ layout }: { layout: ShowroomLayout }) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 2400;
    canvas.height = 300;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = NAVY;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = BRASS;
      ctx.fillRect(0, 0, canvas.width, 14);
      ctx.fillRect(0, canvas.height - 14, canvas.width, 14);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#f4f6fb";
      ctx.font = "bold 170px Inter, Arial, sans-serif";
      ctx.letterSpacing = "18px";
      ctx.fillText("PRIMERIDE", canvas.width / 2, canvas.height / 2 - 28);
      ctx.fillStyle = BRASS;
      ctx.font = "600 52px Inter, Arial, sans-serif";
      ctx.letterSpacing = "14px";
      ctx.fillText("CAR DEALERSHIP", canvas.width / 2, canvas.height - 66);
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return map;
  }, []);
  const front = layout.depth / 2;
  const width = layout.width - 4;
  return (
    <mesh position={[0, 7.4, front + 0.14]}>
      <planeGeometry args={[width, width / SIGN_ASPECT]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

/**
 * Front of the first floor, seen above the ground-floor glass: a deep navy band with a glass
 * strip, a concrete edge slab and navy mullions, as on the reference facade.
 */
export function ApexUpperFacade({ layout }: { layout: ShowroomLayout }) {
  const front = layout.depth / 2;
  return (
    <group name="apex-upper-facade">
      <GlassPane at={[0, 6.1, front + 0.05]} size={[layout.width - 1.6, 2.9, 0.06]} />
      <Solid at={[0, 4.15, front + 0.12]} size={[layout.width + 0.2, 0.3, 0.3]} color={NAVY} />
      {[-1, 0, 1].map((side) => (
        <Solid
          key={side}
          at={[side * ((layout.width - 1.6) / 2), 6.1, front + 0.1]}
          size={[0.14, 2.9, 0.12]}
          color={NAVY}
        />
      ))}
    </group>
  );
}

/** Rooftop air-conditioning units and a skylight monitor, as on the reference roof. */
export function ApexRooftop({
  layout,
  info,
}: {
  layout: ShowroomLayout;
  info?: ApexInfo | undefined;
}) {
  const roof = 8.2;
  const units: Point[] = [
    [-layout.width / 4, roof, -layout.depth / 4],
    [-layout.width / 4 + 2.4, roof, -layout.depth / 4],
    [-layout.width / 4 + 4.8, roof, -layout.depth / 4],
    [layout.width / 4, roof, -layout.depth / 4],
  ];
  return (
    <group name="apex-rooftop">
      {units.map((at, index) => (
        <Solid
          key={index}
          at={[at[0], at[1] + 0.45, at[2]]}
          size={[2, 0.9, 1.6]}
          color={STEEL}
          rough={0.5}
          text="Rooftop air-conditioning units keep the showroom cool"
          info={info}
        />
      ))}
      <Solid
        at={[0, roof + 0.05, layout.depth / 4]}
        size={[layout.width * 0.4, 0.1, layout.depth * 0.2]}
        color="#c7ccd4"
        rough={0.4}
      />
    </group>
  );
}

/**
 * First-floor finance and VIP level over the front 14 metres of the showroom, next to the
 * entrance: finance offices on the left, a VIP lounge with a glass balustrade overlooking
 * the atrium, and a parts bay on the right. It sits above head height, so it does not block
 * the walking route. Tapping a piece tells the visitor what it is.
 */
export function ApexMezzanine({
  layout,
  info,
}: {
  layout: ShowroomLayout;
  info?: ApexInfo | undefined;
}) {
  const front = layout.depth / 2;
  const inner = front - 14;
  const halfWidth = layout.width / 2;
  const span = layout.width;
  const midZ = (inner + front) / 2;
  const officeSplit = front - 7;
  return (
    <group name="apex-mezzanine">
      {/* Glass-floored gallery: the cars in the bays under it must stay visible from the camera. */}
      <mesh position={[0, 4.05, midZ]}>
        <boxGeometry args={[span, 0.1, front - inner]} />
        <meshStandardMaterial
          color="#9fc9d6"
          transparent
          opacity={0.22}
          roughness={0.15}
          depthWrite={false}
        />
      </mesh>
      <Solid at={[0, 3.98, inner]} size={[span, 0.14, 0.12]} color={SLAB} />
      <GlassPane at={[0, 4.95, inner]} size={[span, 1.7, 0.05]} />
      <Solid at={[0, 5.8, inner]} size={[span, 0.06, 0.08]} color={BRASS} />

      <Solid at={[-2.5, 6.05, midZ]} size={[0.15, 3.9, front - inner]} color={NAVY_WALL} />
      <Solid at={[-5.25, 6.05, officeSplit]} size={[5.5, 3.9, 0.15]} color={NAVY_WALL} />

      <Solid
        at={[-5.5, 4.5, front - 11]}
        size={[2, 0.08, 0.9]}
        color={DESK}
        text="Finance office: loan and insurance consultations"
        info={info}
      />
      <Solid
        at={[-5.5, 4.2, front - 10.3]}
        size={[0.5, 0.5, 0.5]}
        color={LEATHER}
        text="Finance office: loan and insurance consultations"
        info={info}
      />
      <Solid
        at={[-5.5, 4.5, front - 4]}
        size={[2, 0.08, 0.9]}
        color={DESK}
        text="Finance office: loan and insurance consultations"
        info={info}
      />
      <Solid
        at={[-5.5, 4.2, front - 3.3]}
        size={[0.5, 0.5, 0.5]}
        color={LEATHER}
        text="Finance office: loan and insurance consultations"
        info={info}
      />

      <Solid
        at={[1.5, 4.3, inner + 2.5]}
        size={[2.6, 0.5, 0.9]}
        color={LEATHER}
        text="VIP lounge: private viewing for premium buyers"
        info={info}
      />
      <Solid
        at={[1.5, 4.8, inner + 2.1]}
        size={[2.6, 0.6, 0.25]}
        color={LEATHER}
        text="VIP lounge: private viewing for premium buyers"
        info={info}
      />
      <Solid
        at={[1.5, 4.25, inner + 4]}
        size={[1.2, 0.36, 0.6]}
        color={DESK}
        text="VIP lounge: private viewing for premium buyers"
        info={info}
      />

      <Solid
        at={[halfWidth - 0.7, 5.6, midZ]}
        size={[0.5, 2.6, front - inner - 1]}
        color="#2a3142"
        text="Parts bay: genuine parts and accessories"
        info={info}
      />
      {[4.6, 5.3, 6.0].map((y) => (
        <Solid
          key={y}
          at={[halfWidth - 0.7, y, midZ]}
          size={[0.56, 0.05, front - inner - 1]}
          color={BRASS}
          rough={0.4}
          text="Parts bay: genuine parts and accessories"
          info={info}
        />
      ))}
    </group>
  );
}

/**
 * Rear service bay: a roller-shuttered workshop on the back wall with twin-post lifts, a tool
 * chest and a diagnostics station. The props sit beyond the last display bay and beside the
 * reception, so they do not overlap the walking route.
 */
export function ApexServiceBay({
  layout,
  info,
}: {
  layout: ShowroomLayout;
  info?: ApexInfo | undefined;
}) {
  const back = -layout.depth / 2;
  return (
    <group name="apex-service-bay">
      <Solid
        at={[-4.5, 1.6, back + 0.15]}
        size={[3.6, 3.2, 0.12]}
        color="#5b6474"
        rough={0.5}
        text="Service bay: roller door opens for handovers"
        info={info}
      />
      {[-6, -3].map((x) => (
        <Solid
          key={x}
          at={[x, 0.35, back + 3]}
          size={[0.5, 0.7, 4.2]}
          color="#3a414d"
          text="Twin-post lift: inspection and handover"
          info={info}
        />
      ))}
      <Solid
        at={[-7.2, 0.6, back + 2]}
        size={[0.8, 1.2, 1.6]}
        color="#b8322a"
        text="Tool chest: servicing tools for every model"
        info={info}
      />
      <Solid
        at={[-1.5, 0.9, back + 3]}
        size={[0.9, 1.8, 0.6]}
        color="#2a3142"
        text="Diagnostics station: scan a car before handover"
        info={info}
      />
    </group>
  );
}

/** Footprint the flagship model was generated for (scripts/generate-apex-flagship.mjs). */
const MODEL_WIDTH = 26;
const MODEL_DEPTH = 41;

/** Modelled Apex Motors building, scaled to the showroom footprint. */
export function ApexFlagshipModel({ layout }: { layout: ShowroomLayout }) {
  const gltf = useGLTF("/models/showrooms/apex-flagship.gltf");
  const scene = useMemo(() => gltf.scene.clone(), [gltf.scene]);
  return (
    <group
      name="apex-flagship-model"
      scale={[layout.width / MODEL_WIDTH, 1, layout.depth / MODEL_DEPTH]}
    >
      <primitive object={scene} />
    </group>
  );
}

/**
 * Staircase from the ground floor up to the first-floor mezzanine. It stands on the left wall,
 * clear of the display bays, and rises from the back of the room to the mezzanine's inner edge.
 * Tapping it takes the visitor up to the first floor.
 */
export function ApexStairs({
  layout,
  onStairs,
}: {
  layout: ShowroomLayout;
  onStairs?: (() => void) | undefined;
}) {
  const front = layout.depth / 2;
  const inner = front - 14;
  const halfWidth = layout.width / 2;
  const x = -halfWidth + 1;
  const steps = 16;
  const rise = 4.1 / steps;
  const runStart = -2;
  const run = inner - runStart;
  const tread = run / steps;
  const tap = onStairs
    ? {
        onClick: (event: { stopPropagation: () => void; delta: number }) => {
          event.stopPropagation();
          if (event.delta <= 5) onStairs();
        },
      }
    : {};
  return (
    <group name="apex-stairs" {...tap}>
      {Array.from({ length: steps }, (_, index) => {
        const top = (index + 1) * rise;
        const z = runStart + (index + 0.5) * tread;
        return (
          <mesh key={index} position={[x, top / 2, z]} castShadow receiveShadow>
            <boxGeometry args={[1.6, top, tread]} />
            <meshStandardMaterial color={index % 2 ? "#8e97a6" : "#a4acb9"} roughness={0.6} />
          </mesh>
        );
      })}
      <mesh position={[x + 0.85, 2.6, runStart + run / 2]} castShadow>
        <boxGeometry args={[0.08, 0.08, run + 0.3]} />
        <meshStandardMaterial color={BRASS} roughness={0.4} />
      </mesh>
      {[0, 0.25, 0.5, 0.75, 1].map((fraction) => {
        const z = runStart + fraction * run;
        const deck = Math.min(4.1, Math.max(0, (z - runStart) * (4.1 / run)));
        return (
          <mesh key={fraction} position={[x + 0.85, deck + 0.5, z]} castShadow>
            <boxGeometry args={[0.07, 1, 0.07]} />
            <meshStandardMaterial color={BRASS} roughness={0.4} />
          </mesh>
        );
      })}
    </group>
  );
}
