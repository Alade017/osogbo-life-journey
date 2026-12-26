import { electronicsDepot } from "@/game/electronics-depot";
import { wholesaleDepot, type DepotFixture } from "@/game/wholesale-depot";
import { CanvasLabel } from "./CanvasLabel";
import { WorldInstances, type WorldInstance } from "./WorldScene";
import { Block, Glazing, WholesaleDepotScene, type DepotSceneProps } from "./WholesaleDepotScene";
import { depotTap } from "./depot-tap";

const steel = "#40474a";
const concrete = "#aaa99f";
const orange = "#bd643d";
const blue = "#46617a";
const paper = "#bb956b";
const mutedWhite = "#d9d9d1";
const brick = "#735246";
const dockZ = wholesaleDepot.doors.dispatch.showroom[1];
const roofSpan = wholesaleDepot.width / 3;
const roofRise = 0.9;
const roofRun = roofSpan / 2;
const gableVertices = new Float32Array([-roofRun, -0.03, 0, roofRun, -0.03, 0, 0, roofRise, 0]);
const gableNormals = new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]);

function RibbedPanel({ width, height, color }: { width: number; height: number; color: string }) {
  return (
    <WorldInstances
      tone="concrete"
      color={color}
      items={Array.from({ length: Math.ceil(width / 0.2) }, (_, i) => ({
        position: [-width / 2 + (i + 0.5) * 0.2, 0, 0],
        scale: [0.082, height, 0.07],
      }))}
    />
  );
}

function Roof() {
  const span = roofSpan;
  const rise = roofRise;
  const run = roofRun;
  const slope = Math.atan2(rise, run);
  return (
    <>
      {[-1, 0, 1].map((bay) => (
        <group key={bay} position={[bay * span, 5.55, -9]}>
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              position={[0, 0, side * 9.12]}
              rotation={[0, side < 0 ? Math.PI : 0, 0]}
            >
              <bufferGeometry>
                <bufferAttribute attach="attributes-position" args={[gableVertices, 3]} />
                <bufferAttribute attach="attributes-normal" args={[gableNormals, 3]} />
              </bufferGeometry>
              <meshStandardMaterial color={steel} roughness={0.78} />
            </mesh>
          ))}
          {[-1, 1].map((side) => (
            <group
              key={side}
              position={[(side * run) / 2, rise / 2, 0]}
              rotation={[0, 0, -side * slope]}
            >
              <Block
                at={[0, 0, 0]}
                size={[Math.hypot(rise, run) + 0.08, 0.2, 18.38]}
                color={steel}
              />
              <WorldInstances
                tone="concrete"
                color="#676f70"
                items={Array.from({ length: 20 }, (_, i) => ({
                  position: [(i - 9.5) * 0.21, 0.112, 0],
                  scale: [0.033, 0.045, 18.34],
                }))}
              />
              <Block
                at={[0, 0.146, -2]}
                size={[0.95, 0.11, 5.8]}
                color={side === 1 ? "#b5c1ba" : "#777d79"}
              />
            </group>
          ))}
          <Block at={[0, rise + 0.1, 0]} size={[0.27, 0.15, 18.37]} color="#999f9c" />
          <Block at={[0, rise + 0.22, -5.25]} size={[1.38, 0.32, 1.1]} color="#778084" />
        </group>
      ))}
    </>
  );
}

function Envelope() {
  return (
    <>
      <Roof />
      <Block at={[-13, 2.79, -9]} size={[0.23, 5.58, 18]} color={steel} />
      <group position={[-13.14, 3.72, -9]} rotation={[0, -Math.PI / 2, 0]}>
        <RibbedPanel width={17.94} height={3.65} color="#776f64" />
      </group>
      <Block at={[0, 4.67, 0]} size={[26, 1.89, 0.25]} color={steel} />
      <group position={[0, 4.67, 0.151]}>
        <RibbedPanel width={25.95} height={1.88} color="#827269" />
      </group>
      <Block at={[-7.26, 1.89, 0]} size={[11.46, 3.78, 0.27]} color={brick} />
      <group position={[4.68, 1.86, 0]}>
        <Glazing width={6.24} panes={5} />
      </group>
      <Block at={[10.41, 1.9, 0]} size={[5.21, 3.8, 0.27]} color={brick} />
      <Block at={[2.8, 3.82, 0.95]} size={[9.1, 0.3, 1.94]} color={steel} />
      <Block at={[10.7, 3.26, 0.52]} size={[3.0, 6.51, 1.13]} color={brick} />
      <Block at={[10.7, 6.55, 0.52]} size={[3.15, 0.15, 1.3]} color="#b3aca2" />
      <group position={[10.69, 3.43, 1.1]} rotation={[0, 0, Math.PI / 2]} scale={[1.65, 1, 1]}>
        <CanvasLabel text="OJA-OBA" position={[0, 0.37, 0]} fontSize={0.75} />
        <CanvasLabel
          text="ELECTRONICS DEPOT"
          position={[0, -0.32, 0]}
          fontSize={0.71}
          color="#e1c6a4"
        />
      </group>
    </>
  );
}

function Pallet({ fixture, seed = 0 }: { fixture: DepotFixture; seed?: number }) {
  const { x, z, width, depth } = fixture;
  const h = seed % 2 === 0 ? 1.22 : 0.79;
  return (
    <group position={[x, 0, z]}>
      <Block at={[0, 0.07, 0]} size={[width, 0.14, depth]} color="#98744e" />
      {[-1, 1].map((s) => (
        <group key={s} position={[(s * width) / 4, 0, 0]}>
          <Block
            at={[0, 0.15 + h / 2, 0]}
            size={[width * 0.45, h, depth * 0.91]}
            color={s === 1 && seed % 3 === 0 ? "#b9beb8" : paper}
          />
          <Block at={[0, h + 0.155, 0]} size={[0.07, 0.028, depth * 0.92]} color="#e2cba6" />
          <Block at={[0.07, h * 0.77, depth * 0.458]} size={[0.19, 0.13, 0.018]} color="#dedacd" />
        </group>
      ))}
    </group>
  );
}

function Rack({
  fixture,
  seed,
  onVisit,
}: {
  fixture: DepotFixture;
  seed: number;
  onVisit: () => void;
}) {
  const { x, z, width, depth } = fixture;
  const levels = [0.15, 1.44, 2.73, 4.03];
  const posts: WorldInstance[] = [-1, 1].flatMap((side) =>
    [-1, 1].map((end) => ({
      position: [(side * width) / 2, 2.35, (end * depth) / 2],
      scale: [0.12, 4.7, 0.12],
    })),
  );
  return (
    <group position={[x, 0, z]} onClick={depotTap(onVisit)}>
      <WorldInstances tone="concrete" color={blue} items={posts} />
      {levels.map((y, i) => (
        <group key={y} position={[0, y, 0]}>
          <Block at={[0, 0, 0]} size={[width, 0.11, depth]} color={steel} />
          {[-1, 1].map((s) => (
            <Block
              key={s}
              at={[(s * width) / 2, 0, 0]}
              size={[0.12, 0.16, depth + 0.12]}
              color={orange}
            />
          ))}
          {[-1.23, 0, 1.23].map((slot, j) => {
            const appliance = (seed + i + j) % 4 === 0;
            const panel = (seed + i + j) % 5 === 0;
            return (
              <group key={slot} position={[0, 0, slot]}>
                <Block
                  at={[0, 0.42, 0]}
                  size={[width * 0.84, 0.76, 0.98]}
                  color={appliance ? mutedWhite : paper}
                />
                <Block
                  at={[0, 0.815, 0]}
                  size={[0.06, 0.035, 1.01]}
                  color={appliance ? "#a1b2b9" : "#e1c99f"}
                />
                {appliance && (
                  <Block
                    at={[width * 0.43, 0.49, 0]}
                    size={[0.027, 0.43, 0.58]}
                    color={panel ? "#324e6c" : "#718087"}
                  />
                )}
              </group>
            );
          })}
        </group>
      ))}
    </group>
  );
}

function Forklift() {
  const f = electronicsDepot.forklifts[0]!;
  return (
    <group position={[f.x, 0, f.z]}>
      <Block at={[0, 0.43, -0.14]} size={[1.3, 0.62, 1.54]} color={orange} />
      <Block at={[0, 0.91, -0.23]} size={[0.62, 0.34, 0.48]} color={steel} />
      <Block at={[0, 1.89, -0.15]} size={[1.17, 0.12, 1.38]} color={steel} />
      {[-0.53, 0.53].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <Block at={[0, 1.24, 0.57]} size={[0.1, 2.23, 0.12]} color={steel} />
          <Block at={[0, 1.36, -0.71]} size={[0.1, 1.06, 0.12]} color={steel} />
          <Block at={[0, 0.18, 0.78]} size={[0.1, 0.06, 0.61]} color={steel} />
          {[-0.65, 0.52].map((z) => (
            <mesh key={z} position={[0, 0.27, z]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.235, 0.235, 0.19, 10]} />
              <meshStandardMaterial color="#232628" />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function Truss({ z }: { z: number }) {
  const span = 22;
  const height = 0.88;
  return (
    <group position={[0, 4.98, z]}>
      {[0, height].map((y) => (
        <Block key={y} at={[0, y, 0]} size={[span, 0.1, 0.095]} color={steel} />
      ))}
      {Array.from({ length: 11 }, (_, i) => (
        <group
          key={i}
          position={[(i - 5) * 2, height / 2, 0]}
          rotation={[0, 0, (i % 2 ? -1 : 1) * Math.atan2(height, 2)]}
        >
          <Block at={[0, 0, 0]} size={[Math.hypot(2, height), 0.083, 0.083]} color={steel} />
        </group>
      ))}
    </group>
  );
}

function Desk({
  f,
  counter,
  onVisit,
}: {
  f: DepotFixture;
  counter?: boolean;
  onVisit: () => void;
}) {
  const { x, z, width, depth } = f;
  return (
    <group position={[x, 0, z]} onClick={depotTap(onVisit)}>
      <Block at={[0, 0.47, 0]} size={[width, 0.94, depth]} color={counter ? steel : "#9e9e95"} />
      <Block at={[0, 1, 0]} size={[width + 0.11, 0.12, depth + 0.14]} color={mutedWhite} />
      {[-1, 1].map((side) => (
        <group key={side} position={[side * width * 0.27, 0, -0.11]}>
          <Block at={[0, 1.22, 0]} size={[0.61, 0.36, 0.075]} color={steel} />
          <Block at={[0, 1.23, 0.044]} size={[0.55, 0.29, 0.021]} color="#7f9faa" />
          <Block at={[0.05, 1.083, 0.36]} size={[0.43, 0.03, 0.18]} color="#d5d9d3" />
        </group>
      ))}
      {counter && (
        <CanvasLabel text="TRADE ORDERS" position={[0, 0.59, depth / 2 + 0.025]} fontSize={0.65} />
      )}
    </group>
  );
}

function Warehouse({ onVisit }: { onVisit: DepotSceneProps["onVisit"] }) {
  return (
    <>
      <Block at={[0, -0.15, -9]} size={[26, 0.29, 18]} color="#b9b9ae" />
      <Block at={[-13, 2.7, -9]} size={[0.19, 5.4, 18]} color={concrete} />
      <Block at={[0, 2.7, -18]} size={[26, 5.4, 0.2]} color={concrete} />
      <Block at={[13, 0.19, -9]} size={[0.16, 0.38, 17.9]} color={concrete} />
      {electronicsDepot.truckBays.map((z) => (
        <group key={z} position={[12.91, 1.48, z]}>
          <Block at={[0, 0, 0]} size={[0.14, 2.95, 2.52]} color="#737979" />
          <WorldInstances
            tone="concrete"
            color="#929791"
            items={Array.from({ length: 13 }, (_, i) => ({
              position: [-0.082, (i - 6) * 0.215, 0],
              scale: [0.028, 0.034, 2.46],
            }))}
          />
        </group>
      ))}
      {[-15.5, -11.4, -7.1].map((z) => (
        <Truss key={z} z={z} />
      ))}
      {electronicsDepot.racks.map((fixture, i) => (
        <Rack
          key={`${fixture.x}:${fixture.z}`}
          fixture={fixture}
          seed={i}
          onVisit={() => onVisit("racks")}
        />
      ))}
      <Desk f={electronicsDepot.counter} counter onVisit={() => onVisit("orders")} />
      {electronicsDepot.checkDesks.map((f) => (
        <Desk key={f.x} f={f} onVisit={() => onVisit("checks")} />
      ))}
      {electronicsDepot.staging.map((fixture, i) => (
        <group key={fixture.z} onClick={depotTap(() => onVisit("staging"))}>
          <Pallet fixture={fixture} seed={i} />
        </group>
      ))}
      <Forklift />
      {[-0.85, 2.1, 7.3, 11.9].map((x) => (
        <Block key={x} at={[x, 0.007, -11.4]} size={[0.055, 0.019, 12.3]} color="#c4a950" />
      ))}
      <Block at={[8.1, 0.009, dockZ]} size={[9.8, 0.017, 1.35]} color="#c3aa62" />
    </>
  );
}

export function ElectronicsDepotScene(props: DepotSceneProps) {
  return (
    <WholesaleDepotScene
      {...props}
      sign="OJA-OBA ELECTRONICS DEPOT"
      envelope={<Envelope />}
      sideDisplay={null}
      displays={
        props.area === "compound" ? (
          <Pallet fixture={{ x: 4.9, z: -1.3, width: 2.65, depth: 1.3 }} />
        ) : null
      }
      dockStock={wholesaleDepot.pallets.map((fixture, i) => (
        <Pallet key={fixture.z} fixture={fixture} seed={i} />
      ))}
      interior={<Warehouse onVisit={props.onVisit} />}
    />
  );
}
