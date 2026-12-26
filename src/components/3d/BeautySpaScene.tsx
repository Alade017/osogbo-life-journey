import type { ThreeEvent } from "@react-three/fiber";
import {
  BEAUTY_SPA_NAME,
  spaExteriorDoors,
  spaFixtures,
  spaFloor,
  spaGate,
  spaInteriorDoors,
  spaPartitions,
  wallAlongX,
  type SpaArea,
  type SpaExteriorDoor,
  type SpaFixture,
  type SpaInteriorDoor,
  type SpaPoint,
} from "@/game/beauty-spa";
import type { WalkPoint } from "@/game/grid-walk-path";
import { CanvasLabel } from "./CanvasLabel";
import { WorldCamera, WorldInstances, type WorldInstance } from "./WorldScene";

const plaster = "#ded3c0";
const limestone = "#ebe1d1";
const timber = "#ba9165";
const cedar = "#a1704e";
const ink = "#303134";
const sage = "#738578";
const cream = "#f5ebe1";
const brass = "#a38562";
const glazed = "#bacbd0";
const steelGrey = "#819094";

function Box({
  at,
  size,
  color,
  opacity = 1,
}: {
  at: SpaPoint;
  size: SpaPoint;
  color: string;
  opacity?: number;
}) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        transparent={opacity < 1}
        opacity={opacity}
        depthWrite={opacity === 1}
        roughness={opacity < 1 ? 0.18 : 0.72}
      />
    </mesh>
  );
}

function Drum({
  at,
  radius,
  height,
  color,
}: {
  at: SpaPoint;
  radius: number;
  height: number;
  color: string;
}) {
  return (
    <mesh position={at}>
      <cylinderGeometry args={[radius, radius, height, 16]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

function tap(action: (event: ThreeEvent<MouseEvent>) => void) {
  return (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta <= 5) action(event);
  };
}

function Plant({ x, z, scale = 1 }: { x: number; z: number; scale?: number }) {
  return (
    <group position={[x, 0, z]} scale={[scale, scale, scale]}>
      <Drum at={[0, 0.23, 0]} radius={0.25} height={0.46} color={limestone} />
      <Drum at={[0, 0.79, 0]} radius={0.053} height={0.73} color="#6d634d" />
      {[-1.9, -0.62, 0.6, 1.85, 3.14].map((angle, i) => (
        <group key={angle} rotation={[0, angle, 0]}>
          <mesh
            position={[0.21, 0.94 + i * 0.064, 0]}
            scale={[0.37, 0.15, 0.18]}
            rotation={[0, 0, 0.38]}
          >
            <dodecahedronGeometry args={[1, 0]} />
            <meshStandardMaterial color={i % 2 ? "#537751" : "#46674b"} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Planter({ fixture, palm }: { fixture: SpaFixture; palm?: boolean }) {
  const { x, z, w, d } = fixture;
  const plantCount = Math.max(2, Math.floor(w / 0.72));
  return (
    <group position={[x, 0, z]}>
      <Box at={[0, 0.18, 0]} size={[w, 0.36, d]} color={plaster} />
      <Box at={[0, 0.372, 0]} size={[w - 0.14, 0.035, d - 0.12]} color="#56634c" />
      {Array.from({ length: plantCount }, (_, i) => (
        <mesh
          key={i}
          position={[(i / (plantCount - 1) - 0.5) * (w - 0.56), 0.54, 0]}
          scale={[0.37, 0.3 + (i % 2) * 0.09, Math.min(d * 0.38, 0.48)]}
        >
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color={i % 2 ? sage : "#536f45"} />
        </mesh>
      ))}
      {palm && (
        <group position={[0, 0.3, 0]}>
          <Drum at={[0, 1.07, 0]} radius={0.085} height={2.12} color="#867450" />
          {Array.from({ length: 7 }, (_, i) => (
            <group key={i} rotation={[0, (i / 7) * Math.PI * 2, 0]}>
              <mesh position={[0.54, 2.17, 0]} scale={[0.76, 0.12, 0.25]} rotation={[0, 0, -0.18]}>
                <dodecahedronGeometry args={[1, 0]} />
                <meshStandardMaterial color={i % 2 ? "#5a7549" : "#394f37"} />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </group>
  );
}

function Glazing({ width, height, panes }: { width: number; height: number; panes: number }) {
  return (
    <>
      <Box at={[0, 0, 0]} size={[width, height, 0.034]} color={glazed} opacity={0.15} />
      {Array.from({ length: panes + 1 }, (_, i) => (
        <Box
          key={i}
          at={[(i / panes - 0.5) * width, 0, 0]}
          size={[0.062, height, 0.09]}
          color={ink}
        />
      ))}
      {[-1, 1].map((i) => (
        <Box key={i} at={[0, (i * height) / 2, 0]} size={[width, 0.08, 0.09]} color={ink} />
      ))}
    </>
  );
}

function SlattedPanel({
  width,
  height,
  color = timber,
}: {
  width: number;
  height: number;
  color?: string;
}) {
  const count = Math.ceil(width / 0.16);
  return (
    <WorldInstances
      tone="concrete"
      color={color}
      items={Array.from({ length: count }, (_, i) => ({
        position: [(i / count - 0.5) * width, 0, 0],
        scale: [(width / count) * 0.75, height, 0.071],
      }))}
    />
  );
}

function EntryDoors({
  frontOpen,
  gardenOpen,
  onExteriorDoor,
}: {
  frontOpen: boolean;
  gardenOpen: boolean;
  onExteriorDoor: (door: SpaExteriorDoor) => void;
}) {
  const frontX = spaExteriorDoors.front.salon[0];
  return (
    <>
      <group position={[frontX, spaFloor + 1.42, 0]} onClick={tap(() => onExteriorDoor("front"))}>
        <Box at={[0, 1.46, 0]} size={[3.35, 0.16, 0.29]} color={timber} />
        {[-1, 1].map((side) => (
          <group
            key={side}
            position={[1.58 * side, 0, 0]}
            rotation={[0, frontOpen ? side * 1.25 : 0, 0]}
          >
            <group position={[-0.785 * side, 0, 0]}>
              <Glazing width={1.56} height={2.79} panes={1} />
              <Box at={[-0.57 * side, -0.08, 0.09]} size={[0.067, 0.46, 0.15]} color={brass} />
            </group>
          </group>
        ))}
      </group>
      <group
        position={[11, spaFloor, spaExteriorDoors.garden.salon[1]]}
        rotation={[0, Math.PI / 2, 0]}
        onClick={tap(() => onExteriorDoor("garden"))}
      >
        <HingedDoor width={1.93} open={gardenOpen} color={sage} />
      </group>
    </>
  );
}

function HingedDoor({
  width,
  open,
  color = timber,
}: {
  width: number;
  open: boolean;
  color?: string;
}) {
  return (
    <>
      {[-1, 1].map((s) => (
        <Box key={s} at={[(s * width) / 2, 1.12, 0]} size={[0.09, 2.24, 0.26]} color={cedar} />
      ))}
      <Box at={[0, 2.26, 0]} size={[width + 0.13, 0.11, 0.26]} color={cedar} />
      <group position={[-width / 2 + 0.07, 0, 0]} rotation={[0, open ? -1.35 : 0, 0]}>
        <Box at={[(width - 0.14) / 2, 1.08, 0]} size={[width - 0.15, 2.15, 0.084]} color={color} />
        <Box
          at={[(width - 0.14) / 2, 1.1, 0.051]}
          size={[width - 0.45, 1.74, 0.027]}
          color={color}
        />
        <Box at={[width - 0.4, 1.0, 0]} size={[0.21, 0.052, 0.23]} color={brass} />
      </group>
    </>
  );
}

function Fence({ gateOpen, onGate }: { gateOpen: boolean; onGate: () => void }) {
  return (
    <>
      {wallAlongX(-14, 14.5, spaGate).map(({ x, z, w, d }) => (
        <Box key={x} at={[x, 0.73, z]} size={[w, 1.46, d + 0.14]} color={plaster} />
      ))}
      {[-14, 14.5].map((x) => (
        <Box key={x} at={[x, 0.73, -4.65]} size={[0.32, 1.46, 28.3]} color={plaster} />
      ))}
      <Box at={[0.25, 0.73, -18.9]} size={[28.6, 1.46, 0.32]} color={plaster} />
      <group position={[spaGate.x, 0, spaGate.z]} onClick={tap(onGate)}>
        {[-1, 1].map((side) => (
          <Box key={side} at={[side * 1.32, 0.86, 0]} size={[0.44, 1.72, 0.49]} color={limestone} />
        ))}
        <group position={[-1.18, 0.76, 0]} rotation={[0, gateOpen ? -1.48 : 0, 0]}>
          <group position={[1.16, 0, 0]}>
            <SlattedPanel width={2.31} height={1.38} color={ink} />
            {[-0.67, 0.67].map((y) => (
              <Box key={y} at={[0, y, 0]} size={[2.31, 0.072, 0.079]} color={ink} />
            ))}
          </group>
        </group>
      </group>
    </>
  );
}

function Garden({
  gateOpen,
  onGate,
  onExteriorDoor,
}: Pick<BeautySpaSceneProps, "gateOpen" | "onGate" | "onExteriorDoor">) {
  const doorX = spaExteriorDoors.front.salon[0];
  return (
    <>
      <Box at={[0.25, -0.16, -3]} size={[30.5, 0.3, 33]} color="#b9b5a8" />
      <Box at={[0.25, -0.12, 12.8]} size={[31.2, 0.22, 2.2]} color="#d0c9bb" />
      <Box at={[0.25, -0.145, 15.8]} size={[32, 0.22, 4.1]} color="#646765" />
      {[-11, -4, 3, 10].map((x) => (
        <Box key={x} at={[x, -0.029, 15.44]} size={[2.75, 0.019, 0.081]} color={limestone} />
      ))}
      <Box at={[doorX, 0.013, 5.6]} size={[3.94, 0.055, 8.64]} color="#c9c4b3" />
      <WorldInstances
        tone="concrete"
        color="#a8a398"
        items={Array.from({ length: 14 }, (_, i) => ({
          position: [doorX, 0.043, 1.4 + i * 0.62],
          scale: [3.88, 0.009, 0.019],
        }))}
      />
      {Array.from({ length: 3 }, (_, i) => (
        <Box
          key={i}
          at={[doorX, (i + 1) * 0.07, (2 - i) * 0.35 + 0.35]}
          size={[4.1, (i + 1) * 0.14, (3 - i) * 0.7]}
          color={limestone}
        />
      ))}
      {[4.35, 7.2, 10.05, 12.87].map((x) => (
        <Box key={x} at={[x, 0.004, 5.44]} size={[0.046, 0.014, 4.1]} color={cream} />
      ))}
      <Fence gateOpen={gateOpen} onGate={onGate} />
      {[...spaFixtures.frontPlanters, ...spaFixtures.gatePlanters, ...spaFixtures.gardenPlants].map(
        (fixture, i) => (
          <Planter key={i} fixture={fixture} palm={i > 1} />
        ),
      )}
      {spaFixtures.gardenSeats.map(({ x, z }) => (
        <Chair key={z} x={x} z={z} color={sage} />
      ))}
      <group
        position={[11.62, spaFloor / 2, -8]}
        rotation={[0, 0, -0.31]}
        onClick={tap(() => onExteriorDoor("garden"))}
      >
        <Box at={[0, 0, 0]} size={[1.31, 0.11, 2.3]} color={limestone} />
      </group>
    </>
  );
}

function Facade() {
  return (
    <>
      <Box at={[0, 4.25, -9]} size={[22.38, 0.38, 18.42]} color={plaster} />
      {[-11.1, 11.1].map((x) => (
        <Box key={x} at={[x, 4.56, -9]} size={[0.18, 0.34, 18.44]} color={limestone} />
      ))}
      {[-18.17, 0.18].map((z) => (
        <Box key={z} at={[0, 4.56, z]} size={[22.38, 0.34, 0.19]} color={limestone} />
      ))}
      <Box at={[0, 1.97, -18]} size={[22, 3.94, 0.24]} color={plaster} />
      <Box at={[-11, 1.97, -9]} size={[0.24, 3.94, 18]} color={plaster} />
      <Box at={[0, 3.72, 0]} size={[22.22, 0.77, 0.24]} color={limestone} />
      <Box at={[-4.5, 3.43, 0.84]} size={[4.2, 0.27, 1.59]} color={timber} />
      <WorldInstances
        tone="concrete"
        color={cedar}
        items={Array.from({ length: 20 }, (_, i) => ({
          position: [-6.47 + i * 0.2, 3.576, 0.84],
          scale: [0.036, 0.024, 1.59],
        }))}
      />
      <Box at={[-7.5, 1.93, 0]} size={[2.83, 3.63, 0.24]} color={plaster} />
      <Box at={[-1.93, 1.95, 0]} size={[1.84, 3.76, 0.24]} color={plaster} />
      <group position={[-9.62, 1.84, 0]}>
        <Glazing width={2.65} height={2.7} panes={2} />
        <group position={[0.71, 0, 0.1]}>
          <SlattedPanel width={1.16} height={2.71} />
        </group>
      </group>
      <group position={[4.96, 1.83, 0]}>
        <Glazing width={11.91} height={2.78} panes={7} />
        <Box at={[0, 1.45, 0.07]} size={[11.98, 0.19, 0.21]} color={timber} />
      </group>
      <group position={[5.55, 3.75, 0.15]} scale={[2, 1, 1]}>
        <CanvasLabel
          text={BEAUTY_SPA_NAME.toUpperCase()}
          position={[0, 0, 0]}
          fontSize={0.91}
          color="#332f2b"
        />
      </group>
      <group position={[11, 1.85, -3.03]} rotation={[0, Math.PI / 2, 0]}>
        <Glazing width={6.03} height={2.73} panes={4} />
        <Box at={[0, 1.46, 0.08]} size={[6.1, 0.22, 0.21]} color={timber} />
      </group>
      <Box at={[11, 2.03, -6.55]} size={[0.24, 4.04, 1.02]} color={plaster} />
      <Box at={[11, 1.99, -13.48]} size={[0.24, 3.97, 9.04]} color={plaster} />
      <Box at={[11, 3.6, -4.1]} size={[0.28, 0.83, 8.2]} color={plaster} />
      <Box at={[11.41, 2.94, -8]} size={[0.83, 0.18, 2.4]} color={timber} />
    </>
  );
}

function Chair({ x, z, color = ink }: { x: number; z: number; color?: string }) {
  return (
    <group position={[x, 0, z]}>
      <Drum at={[0, 0.046, 0]} radius={0.33} height={0.087} color={brass} />
      <Drum at={[0, 0.26, 0]} radius={0.088} height={0.43} color={brass} />
      <Box at={[0, 0.55, 0]} size={[0.7, 0.15, 0.62]} color={color} />
      <Box at={[0, 0.82, 0.28]} size={[0.7, 0.54, 0.16]} color={color} />
      {[-1, 1].map((s) => (
        <Box key={s} at={[s * 0.39, 0.68, 0.015]} size={[0.08, 0.12, 0.52]} color={brass} />
      ))}
    </group>
  );
}

function Bench({ fixture, color = sage }: { fixture: SpaFixture; color?: string }) {
  const { x, z, w, d } = fixture;
  const lateral = w < d;
  return (
    <group position={[x, 0, z]} rotation={[0, lateral ? Math.PI / 2 : 0, 0]}>
      <Box at={[0, 0.32, 0]} size={[lateral ? d : w, 0.62, lateral ? w : d]} color={color} />
      <Box at={[0, 0.69, 0.37]} size={[lateral ? d : w, 0.55, 0.24]} color={color} />
      <Box at={[0, 0.61, -0.1]} size={[(lateral ? d : w) - 0.21, 0.14, 0.61]} color="#bfc6b0" />
    </group>
  );
}

function Counter() {
  const { x, z, w, d } = spaFixtures.reception;
  return (
    <group position={[x, 0, z]}>
      <Box at={[0, 0.51, 0]} size={[w - d, 1.02, d]} color={timber} />
      <Box at={[0, 1.06, 0]} size={[w - d, 0.13, d + 0.13]} color={cream} />
      {[-1, 1].map((s) => (
        <group key={s} position={[s * ((w - d) / 2), 0, 0]}>
          <Drum at={[0, 0.51, 0]} radius={d / 2} height={1.02} color={timber} />
          <Drum at={[0, 1.055, 0]} radius={d / 2 + 0.064} height={0.154} color={cream} />
        </group>
      ))}
      <Box at={[0.76, 1.27, 0.18]} size={[0.48, 0.35, 0.07]} color={ink} />
      <CanvasLabel text="RECEPTION" position={[0, 0.66, 0.768]} fontSize={0.62} color={ink} />
    </group>
  );
}

function MirrorStation({ fixture }: { fixture: SpaFixture }) {
  const { x, z } = fixture;
  return (
    <group position={[x, 0, z]}>
      <Box at={[0, 1.93, -0.95]} size={[1.31, 1.1, 0.13]} color={brass} />
      <Box at={[0, 1.93, -0.874]} size={[1.2, 1, 0.038]} color="#e8d5ad" />
      <Box at={[0, 1.93, -0.849]} size={[0.99, 0.77, 0.027]} color="#aab9bc" />
      <Box at={[0, 1.02, -0.72]} size={[1.44, 0.15, 0.63]} color={timber} />
      <Box at={[0.56, 0.52, -0.75]} size={[0.25, 0.94, 0.53]} color={cedar} />
      <Drum at={[-0.48, 1.18, -0.71]} radius={0.066} height={0.18} color={ink} />
      <Chair x={0} z={0.32} />
    </group>
  );
}

function WashChair({ fixture }: { fixture: SpaFixture }) {
  const { x, z } = fixture;
  return (
    <group position={[x, 0, z]}>
      <Box at={[0, 0.35, -0.59]} size={[0.68, 0.7, 0.68]} color={ink} />
      <Drum at={[0, 0.79, -0.59]} radius={0.39} height={0.18} color={cream} />
      <Drum at={[0, 0.887, -0.59]} radius={0.25} height={0.016} color="#a1adb0" />
      <Box at={[0, 0.5, 0.28]} size={[0.73, 0.25, 0.98]} color="#535153" />
      <group position={[0, 0.68, -0.12]} rotation={[-0.43, 0, 0]}>
        <Box at={[0, 0.23, 0]} size={[0.75, 0.61, 0.19]} color="#535153" />
      </group>
      <Box at={[0.38, 0.56, 0.42]} size={[0.09, 0.12, 0.65]} color={brass} />
    </group>
  );
}

function PedicureSeat({ fixture }: { fixture: SpaFixture }) {
  const { x, z } = fixture;
  return (
    <group position={[x, 0, z]}>
      <Box at={[0, 0.29, 0.37]} size={[0.89, 0.58, 0.84]} color={timber} />
      <Box at={[0, 0.68, 0.4]} size={[0.87, 0.19, 0.69]} color={sage} />
      <Box at={[0, 0.97, 0.69]} size={[0.88, 0.64, 0.16]} color={sage} />
      <Drum at={[0, 0.25, -0.43]} radius={0.39} height={0.3} color={cream} />
      <Drum at={[0, 0.409, -0.43]} radius={0.27} height={0.017} color="#a1adb0" />
    </group>
  );
}

function NailBar() {
  const { x, z, w } = spaFixtures.nails;
  return (
    <group position={[x, 0, z]}>
      <Box at={[0, 0.79, 0]} size={[w, 0.13, 0.71]} color={cream} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <Box at={[s * 1.15, 0.38, 0]} size={[0.17, 0.76, 0.63]} color={timber} />
          <Chair x={s * 0.68} z={0.68} color={sage} />
          <Drum
            at={[s * 0.68, 0.92, 0.08]}
            radius={0.069}
            height={0.13}
            color={s < 0 ? "#a5696f" : "#806984"}
          />
        </group>
      ))}
    </group>
  );
}

function TreatmentBed({ fixture, facial }: { fixture: SpaFixture; facial: boolean }) {
  const { x, z, w, d } = fixture;
  return (
    <group position={[x, 0, z]}>
      <Box at={[0, 0.29, 0]} size={[w - 0.15, 0.58, d - 0.26]} color={cedar} />
      <Box at={[0, 0.64, 0]} size={[w, 0.17, d]} color={cream} />
      <Box at={[0, 0.74, -0.66]} size={[0.61, 0.13, 0.43]} color="#ece1ce" />
      <Box at={[0, 0.737, 0.37]} size={[w - 0.08, 0.075, 0.95]} color={facial ? "#c6ac9b" : sage} />
    </group>
  );
}

function SpaRooms() {
  const sauna = spaFixtures.saunaBench;
  const side = spaFixtures.saunaSide;
  const { sink, toilet, shower } = spaFixtures;
  const cedarBoards: WorldInstance[] = Array.from({ length: 15 }, (_, i) => ({
    position: [2.75, 0.12 + i * 0.15, -17.88],
    scale: [5.4, 0.1, 0.043],
  }));
  return (
    <>
      {spaFixtures.beds.map((fixture, i) => (
        <TreatmentBed key={fixture.x} fixture={fixture} facial={i === 1} />
      ))}
      <Box at={[2.75, -0.001, -16.22]} size={[5.37, 0.031, 3.44]} color="#a97c58" />
      <WorldInstances tone="concrete" color={cedar} items={cedarBoards} />
      <Box at={[sauna.x, 0.45, sauna.z]} size={[sauna.w, 0.65, sauna.d]} color={cedar} />
      <Box at={[side.x, 0.3, side.z]} size={[side.w, 0.48, side.d]} color={timber} />
      <Box at={[8.25, 0.002, -16.24]} size={[5.35, 0.035, 3.44]} color="#c3ccd0" />
      <Box at={[sink.x, 0.48, sink.z]} size={[sink.w, 0.96, sink.d]} color={cream} />
      <Drum at={[sink.x, 1.0, sink.z]} radius={0.29} height={0.12} color="#e9f0ef" />
      <Box at={[toilet.x, 0.45, toilet.z - 0.27]} size={[0.54, 0.91, 0.19]} color={cream} />
      <Drum at={[toilet.x, 0.31, toilet.z + 0.14]} radius={0.29} height={0.57} color={cream} />
      <group position={[shower.x, 0, shower.z]}>
        <Box at={[0, 0.06, 0]} size={[shower.w, 0.12, shower.d]} color="#eef2ed" />
        <Box at={[-0.53, 0.96, 0]} size={[0.055, 1.92, shower.d]} color={glazed} opacity={0.28} />
        <Box at={[0.35, 1.68, -0.29]} size={[0.055, 0.46, 0.18]} color={steelGrey} />
        <Box at={[0.35, 1.89, -0.17]} size={[0.19, 0.057, 0.29]} color={steelGrey} />
      </group>
    </>
  );
}

function Salon({
  openInterior,
  onInteriorDoor,
  onVisit,
}: Pick<BeautySpaSceneProps, "openInterior" | "onInteriorDoor" | "onVisit">) {
  return (
    <group position={[0, spaFloor, 0]}>
      <Box at={[0, -0.18, -9]} size={[22, 0.36, 18]} color="#dbd3c2" />
      <WorldInstances
        tone="concrete"
        color="#c0b7a5"
        items={[
          ...Array.from({ length: 15 }, (_, i) => ({
            position: [i * 1.45 - 10.15, 0.006, -9] as SpaPoint,
            scale: [0.018, 0.009, 17.94] as SpaPoint,
          })),
          ...Array.from({ length: 11 }, (_, i) => ({
            position: [0, 0.007, -0.7 - i * 1.57] as SpaPoint,
            scale: [21.96, 0.009, 0.017] as SpaPoint,
          })),
        ]}
      />
      <Box at={[0, 1.32, -18]} size={[22, 2.64, 0.2]} color={plaster} />
      <Box at={[-11, 1.32, -9]} size={[0.19, 2.64, 18]} color={plaster} />
      <Box at={[11, 0.25, -3.55]} size={[0.2, 0.5, 7.1]} color={plaster} />
      <Box at={[11, 0.83, -13.46]} size={[0.2, 1.66, 9.08]} color={plaster} />
      {spaPartitions.map(({ x, z, w, d }) => (
        <group key={`${x}:${z}`}>
          <Box at={[x, 1.28, z]} size={[w, 2.56, d]} color={plaster} />
          <Box at={[x, 2.57, z]} size={[w + 0.02, 0.06, d + 0.03]} color={ink} />
        </group>
      ))}
      <Box at={[0.5, 2.38, -5.5]} size={[3.08, 0.12, 0.28]} color={cedar} />
      {Object.entries(spaInteriorDoors).map(([id, door]) => (
        <group
          key={id}
          position={[door.x, 0, door.z]}
          onClick={tap(() => onInteriorDoor(id as SpaInteriorDoor))}
        >
          <HingedDoor width={door.width} open={openInterior.includes(id as SpaInteriorDoor)} />
        </group>
      ))}
      <group onClick={tap(() => onVisit("reception"))}>
        <Counter />
      </group>
      <Bench fixture={spaFixtures.lounge} />
      <Plant x={-10.0} z={-1.42} scale={0.8} />
      <Plant x={-7.9} z={-4.72} scale={0.68} />
      <Box at={[-5.5, 0.59, -5.04]} size={[3.95, 1.18, 0.66]} color={timber} />
      {[1.28, 1.65, 2.02].map((y) => (
        <group key={y} position={[-5.5, y, -5.12]}>
          <Box at={[0, 0, 0]} size={[3.95, 0.08, 0.49]} color={timber} />
          <WorldInstances
            tone="concrete"
            color={y === 1.65 ? "#9d7a6a" : "#67806d"}
            items={Array.from({ length: 13 }, (_, i) => ({
              position: [(i - 6) * 0.27, 0.126, 0.14],
              scale: [0.13, 0.19, 0.13],
            }))}
          />
        </group>
      ))}
      {spaFixtures.styling.map((fixture) => (
        <group key={fixture.x} onClick={tap(() => onVisit("styling"))}>
          <MirrorStation fixture={fixture} />
        </group>
      ))}
      {spaFixtures.shampoo.map((fixture) => (
        <group key={fixture.x} onClick={tap(() => onVisit("shampoo"))}>
          <WashChair fixture={fixture} />
        </group>
      ))}
      <group onClick={tap(() => onVisit("nails"))}>
        <NailBar />
        {spaFixtures.pedicure.map((fixture) => (
          <PedicureSeat key={fixture.x} fixture={fixture} />
        ))}
      </group>
      <SpaRooms />
    </group>
  );
}

export type BeautySpaSceneProps = {
  area: SpaArea;
  gateOpen: boolean;
  openExterior: SpaExteriorDoor | null;
  openInterior: readonly SpaInteriorDoor[];
  onWalk: (point: WalkPoint) => void;
  onGate: () => void;
  onExteriorDoor: (door: SpaExteriorDoor) => void;
  onInteriorDoor: (door: SpaInteriorDoor) => void;
  onVisit: (id: string) => void;
};

export function BeautySpaScene(props: BeautySpaSceneProps) {
  const outside = props.area === "forecourt";
  return (
    <>
      <mesh
        position={[0.23, outside ? 0.06 : spaFloor + 0.022, outside ? -3 : -9]}
        rotation={[-Math.PI / 2, 0, 0]}
        onClick={tap(({ point }) => props.onWalk([point.x, point.z]))}
      >
        <planeGeometry args={outside ? [30.2, 32] : [22, 18]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {outside ? (
        <>
          <Garden
            gateOpen={props.gateOpen}
            onGate={props.onGate}
            onExteriorDoor={props.onExteriorDoor}
          />
          <Facade />
          <group position={[0, spaFloor, 0]}>
            <Counter />
            <Bench fixture={spaFixtures.lounge} />
            <NailBar />
          </group>
        </>
      ) : (
        <Salon
          openInterior={props.openInterior}
          onInteriorDoor={props.onInteriorDoor}
          onVisit={props.onVisit}
        />
      )}
      <EntryDoors
        frontOpen={props.openExterior === "front"}
        gardenOpen={props.openExterior === "garden"}
        onExteriorDoor={props.onExteriorDoor}
      />
    </>
  );
}

export function BeautySpaCamera({ area }: { area: SpaArea }) {
  const outside = area === "forecourt";
  return (
    <WorldCamera
      stage
      width={outside ? 30 : 22}
      depth={outside ? 31 : 18}
      target={outside ? [0, 1.2, -2.5] : [0, 1, -8.7]}
      zoom={outside ? 1.13 : 1.14}
      minZoom={0.71}
      maxZoom={2.7}
      polarAngle={outside ? 0.87 : 0.74}
      horizontalOrbit={outside}
    />
  );
}
