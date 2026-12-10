import {
  bukaCanopyPosts,
  bukaLocation,
  bukaHall,
  bukaLot,
  bukaParking,
  bukaPatio,
  bukaPlanters,
  bukaStops,
  type BukaArea,
  type BukaDoor,
  type BukaRect,
} from "@/game/buka-compound";
import type { WalkPoint } from "@/game/grid-walk-path";
import { Block } from "./WholesaleDepotScene";
import { CanvasLabel } from "./CanvasLabel";
import { depotTap } from "./depot-tap";
import { WorldVehicles, WorldInstances, WorldTrees } from "./WorldScene";

const wood = "#94643f";
const cedar = "#c7965e";
const dark = "#3b302a";
const cream = "#eadccd";
const tile = "#d3ba92";
const glass = "#b6c8c2";
const clay = "#9c5134";
type Point = [number, number, number];

function Glazing({ at, width, turn = 0 }: { at: Point; width: number; turn?: number }) {
  const panes = Math.ceil(width / 1.25);
  return (
    <group position={at} rotation-y={turn}>
      <Block at={[0, 0, 0]} size={[width, 3.2, 0.045]} color={glass} opacity={0.22} />
      <WorldInstances
        tone="wall"
        color={dark}
        items={Array.from({ length: panes + 1 }, (_, index) => ({
          position: [(index / panes - 0.5) * width, 0, 0.04],
          scale: [0.074, 3.2, 0.115],
        }))}
      />
      {[-1.6, 1.14, 1.6].map((y) => (
        <Block key={y} at={[0, y, 0]} size={[width, 0.105, 0.132]} color={dark} />
      ))}
    </group>
  );
}

function Pergola({ x, z, width, depth }: BukaRect) {
  const slats = Math.round(width / 0.28);
  return (
    <group position={[x, 0, z]}>
      {[-1, 1].map((edge) => (
        <Block
          key={edge}
          at={[0, 3.02, edge * (depth / 2 - 0.14)]}
          size={[width, 0.3, 0.19]}
          color={dark}
        />
      ))}
      <WorldInstances
        tone="wall"
        color={cedar}
        items={Array.from({ length: slats }, (_, i) => ({
          position: [((i + 0.5) / slats - 0.5) * width, 3.2, 0],
          scale: [0.17, 0.15, depth],
        }))}
      />
    </group>
  );
}

function Planting() {
  return (
    <>
      {bukaPlanters.map(({ x, z, width, depth }) => (
        <group key={x} position={[x, 0, z]}>
          <Block at={[0, 0.13, 0]} size={[width, 0.28, depth]} color="#8d8270" />
          <Block at={[0, 0.28, 0]} size={[width - 0.16, 0.04, depth - 0.14]} color="#64705a" />
          {Array.from({ length: Math.max(4, Math.ceil(width * 2)) }, (_, i) => (
            <mesh
              key={i}
              position={[i * 0.4 - width * 0.31, 0.46, ((i % 2) - 0.5) * 0.42]}
              scale={[0.29, 0.29 + (i % 3) * 0.08, 0.3]}
            >
              <dodecahedronGeometry args={[1, 0]} />
              <meshStandardMaterial color={["#708461", "#899169", "#52654e"][i % 3]!} />
            </mesh>
          ))}
        </group>
      ))}
      <WorldTrees
        positions={[
          { position: [-13.3, 7.15], height: 2.45, canopyScale: 1.35 },
          { position: [-8.55, 10.5], height: 1.8, canopyScale: 1 },
          { position: [15.65, 4.35], height: 2.1, canopyScale: 1.12 },
        ]}
      />
    </>
  );
}

function Exterior() {
  return (
    <>
      <Block
        at={[bukaLot.x, -0.18, bukaLot.z]}
        size={[bukaLot.width, 0.32, bukaLot.depth]}
        color="#969185"
      />
      <Block at={[0, -0.205, 18.6]} size={[39, 0.28, 4.2]} color="#605f5a" />
      <Block at={[-4.5, -0.015, 9.5]} size={[4.8, 0.08, 10]} color="#ccc2ac" />
      <Block at={[4.7, -0.02, 7.15]} size={[12.5, 0.06, 2.4]} color="#bfb4a1" />
      {Array.from({ length: 8 }, (_, i) => (
        <Block key={i} at={[-4.5, 0.028, 5 + i * 1.2]} size={[4.8, 0.014, 0.032]} color="#a39887" />
      ))}
      {bukaParking.map(({ x, z, width, depth }) => (
        <group key={z} position={[x, 0, z]}>
          {[-1, 1].map((side) => (
            <Block
              key={side}
              at={[0, 0.016, (side * depth) / 2]}
              size={[width, 0.014, 0.045]}
              color={cream}
            />
          ))}
          <Block at={[-width * 0.46, 0.056, 0]} size={[0.13, 0.13, 1.66]} color="#d4c4a6" />
        </group>
      ))}
      <WorldVehicles positions={bukaParking.map(({ x, z }) => [x, z])} size={4.3} colorOffset={2} />
      <Planting />
      {bukaHall.map(({ x, z, width, depth }) => (
        <group key={z}>
          <Block at={[x, -0.045, z]} size={[width, 0.14, depth]} color={tile} />
          <Block at={[x, 3.62, z]} size={[width + 0.32, 0.4, depth + 0.25]} color={wood} />
          <Block at={[x, 3.875, z]} size={[width + 0.44, 0.14, depth + 0.36]} color={cream} />
          <Block at={[x, 3.47, z + depth / 2]} size={[width + 0.31, 0.19, 0.22]} color={cedar} />
        </group>
      ))}
      {[-7, 3.5].map((x, i) => (
        <group key={x} position={[x, 3.96, -5.8 + i * 1.4]}>
          <Block at={[0, 0.11, 0]} size={[1.8, 0.22, 1.22]} color="#98948b" />
          <Block at={[0, 0.227, 0]} size={[1.5, 0.03, 0.92]} color={glass} />
        </group>
      ))}
      <Block at={[-2, 1.72, -10]} size={[20, 3.44, 0.23]} color={wood} />
      <Block at={[-12, 1.72, -5.3]} size={[0.23, 3.44, 9.4]} color={wood} />
      <Glazing at={[-12, 1.69, 2.2]} width={5.6} turn={Math.PI / 2} />
      <Glazing at={[-8.55, 1.69, 5]} width={6.9} />
      <Glazing at={[-2.53, 1.69, 5]} width={1.06} />
      <Glazing at={[-2, 1.69, 2.95]} width={4.1} turn={Math.PI / 2} />
      <Glazing at={[3.1, 1.69, 1]} width={9.8} />
      {bukaStops.hall
        .filter((stop) => stop.kind === "table")
        .map((stop) => (
          <group key={stop.id} position={[stop.x, 0, stop.z]}>
            <DiningTable fixture={stop} />
          </group>
        ))}
      <Block at={[8, 1.7, -6.65]} size={[0.22, 3.4, 6.7]} color={wood} />
      <Block at={[8, 1.7, 0.2]} size={[0.22, 3.4, 1.6]} color={wood} />
      <Pergola x={-4.7} z={6.5} width={7.6} depth={3.3} />
      {bukaCanopyPosts.map(({ x, z }) => (
        <group key={x} position={[x, 0, z]}>
          <Block at={[0, 1.43, 0]} size={[0.14, 2.84, 0.16]} color={dark} />
          {[-1, 1].map((side) => (
            <group key={side} position-x={side * 0.27} position-y={2.58} rotation-z={side * -0.55}>
              <Block at={[0, 0, 0]} size={[0.095, 1.05, 0.11]} color={dark} />
            </group>
          ))}
        </group>
      ))}
      <Block at={[-4.7, 3.0, 8.16]} size={[5.45, 0.48, 0.16]} color={wood} />
      <group position={[-4.7, 3.006, 8.252]} scale={[2.65, 1, 1]}>
        <CanvasLabel
          text={bukaLocation.name.toUpperCase()}
          position={[0, 0, 0]}
          fontSize={0.46}
          color="#fff1cd"
        />
      </group>
    </>
  );
}

const foodTones = ["#6f743f", "#d19745", "#aa543a", "#e0ab62", "#7a513b"];
function Bowl({ at, tone, pot }: { at: Point; tone: string; pot?: boolean }) {
  return (
    <group position={at}>
      <mesh position-y={pot ? 0.17 : 0.08}>
        <cylinderGeometry args={[pot ? 0.33 : 0.27, pot ? 0.25 : 0.2, pot ? 0.31 : 0.13, 14]} />
        <meshStandardMaterial color={pot ? clay : wood} />
      </mesh>
      <mesh position-y={pot ? 0.33 : 0.15}>
        <cylinderGeometry args={[pot ? 0.32 : 0.251, pot ? 0.33 : 0.254, 0.045, 14]} />
        <meshStandardMaterial color={pot ? "#c37f58" : tone} />
      </mesh>
      {pot && <Block at={[0, 0.38, 0]} size={[0.14, 0.07, 0.1]} color={dark} />}
    </group>
  );
}

function Buffet({ fixture }: { fixture: BukaRect }) {
  return (
    <>
      <Block at={[0, 0.91, 0]} size={[fixture.width, 0.15, fixture.depth]} color={cedar} />
      <Block at={[0, 0.24, 0]} size={[fixture.width, 0.105, fixture.depth - 0.09]} color={wood} />
      <Block at={[0, 0.5, -0.59]} size={[fixture.width, 0.88, 0.12]} color={wood} />
      {Array.from({ length: 8 }, (_, i) => {
        const x = (i - 3.5) * 1.77;
        const tone = foodTones[i % foodTones.length]!;
        return (
          <group key={i} position-x={x}>
            <Bowl at={[0.25, 0.99, 0.05]} tone={tone} pot={i % 3 === 0} />
            <Bowl at={[-0.37, 0.99, 0.18]} tone={tone} />
            <Bowl at={[0.3, 0.3, 0.03]} tone={tone} pot={i % 2 === 0} />
            <Block at={[-0.87, 0.53, 0]} size={[0.12, 0.91, fixture.depth]} color={wood} />
          </group>
        );
      })}
      <CanvasLabel text="BUKA BUFFET" position={[0, 1.83, -0.55]} fontSize={0.65} color={dark} />
    </>
  );
}

function DiningTable({ fixture }: { fixture: BukaRect }) {
  const width = fixture.width - 0.52;
  const depth = fixture.depth - 1.08;
  const span = width > 2.4 ? [-0.83, 0.83] : [0];
  return (
    <>
      <Block at={[0, 0.76, 0]} size={[width, 0.115, depth]} color={cedar} />
      {[-1, 1].flatMap((side) =>
        [-1, 1].map((end) => (
          <Block
            key={`${side}-${end}`}
            at={[side * (width / 2 - 0.17), 0.36, end * (depth / 2 - 0.16)]}
            size={[0.105, 0.71, 0.105]}
            color={wood}
          />
        )),
      )}
      {span.flatMap((x) =>
        [-1, 1].map((side) => (
          <group key={`${x}-${side}`} position={[x, 0, side * (fixture.depth / 2 - 0.29)]}>
            <Block at={[0, 0.43, 0]} size={[0.54, 0.11, 0.5]} color={wood} />
            <Block at={[0, 0.69, side * 0.22]} size={[0.53, 0.54, 0.084]} color={cedar} />
            <Block at={[0, 0.2, 0]} size={[0.1, 0.38, 0.37]} color={wood} />
          </group>
        )),
      )}
      <Bowl at={[0, 0.83, 0]} tone="#be985c" />
    </>
  );
}

function Grill({ fixture }: { fixture: BukaRect }) {
  return (
    <>
      <Block at={[0, 0.46, 0]} size={[fixture.width, 0.92, fixture.depth]} color={wood} />
      <Block at={[0, 0.93, 0]} size={[fixture.width + 0.04, 0.17, fixture.depth]} color="#34302d" />
      <Block at={[0, 1.027, -0.09]} size={[3.65, 0.05, 0.68]} color="#5f3a2d" />
      <WorldInstances
        tone="wall"
        color="#816659"
        items={Array.from({ length: 21 }, (_, i) => ({
          position: [(i - 10) * 0.166, 1.058, -0.09],
          scale: [0.034, 0.035, 0.71],
        }))}
      />
      <WorldInstances
        tone="wall"
        color="#bb643e"
        items={Array.from({ length: 11 }, (_, i) => ({
          position: [(i - 5) * 0.3, 1.12, ((i % 2) - 0.5) * 0.32],
          scale: [0.15, 0.095, 0.43],
        }))}
      />
      <Block at={[0, 2.1, -0.89]} size={[4.7, 1.57, 0.15]} color={cedar} />
      <Block at={[0, 2.1, -0.795]} size={[4.46, 1.31, 0.04]} color="#383833" />
      <CanvasLabel text="SUYA SPOT" position={[0, 2.29, -0.766]} fontSize={0.72} color="#faead0" />
      <CanvasLabel
        text="CHARCOAL GRILL"
        position={[0, 1.82, -0.766]}
        fontSize={0.48}
        color="#d9c6a7"
      />
    </>
  );
}

function WalkFloor({ shape, onWalk }: { shape: BukaRect; onWalk: (point: WalkPoint) => void }) {
  return (
    <mesh
      position={[shape.x, -0.05, shape.z]}
      onClick={depotTap(({ point }) => onWalk([point.x, point.z]))}
    >
      <boxGeometry args={[shape.width, 0.105, shape.depth]} />
      <meshStandardMaterial color={tile} roughness={0.86} />
    </mesh>
  );
}

function Pendant({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <Block at={[0, 3.055, 0]} size={[0.035, 0.79, 0.035]} color={dark} />
      <mesh position-y={2.48}>
        <cylinderGeometry args={[0.13, 0.24, 0.42, 12, 1, true]} />
        <meshStandardMaterial color="#b68b59" roughness={0.92} side={2} />
      </mesh>
      <mesh position-y={2.32}>
        <sphereGeometry args={[0.103, 10, 7]} />
        <meshStandardMaterial color="#f4d6a3" emissive="#cb8a46" emissiveIntensity={0.42} />
      </mesh>
    </group>
  );
}

function Hall() {
  return (
    <>
      <Block at={[-2, 1.64, -10]} size={[20, 3.28, 0.2]} color={cream} />
      <Block at={[-12, 1.64, -5]} size={[0.2, 3.28, 10]} color={cream} />
      <Glazing at={[-12, 1.64, 2.45]} width={5.05} turn={Math.PI / 2} />
      <Glazing at={[-8.55, 1.64, 5]} width={6.9} />
      <Glazing at={[-2.53, 1.64, 5]} width={1.06} />
      <Glazing at={[-2, 1.64, 2.95]} width={4.1} turn={Math.PI / 2} />
      <Glazing at={[3.1, 1.64, 1]} width={9.8} />
      <Block at={[8, 1.64, -6.65]} size={[0.2, 3.28, 6.7]} color={cream} />
      {[-8.4, -3.05, 2.3].map((x) => (
        <Pendant key={x} x={x} z={-7.64} />
      ))}
      <Pendant x={-7.5} z={-3.5} />
      <Pendant x={-8.25} z={2} />
      <Pendant x={2.5} z={-1.65} />
      <Block at={[-2, 0.24, -9.87]} size={[20, 0.46, 0.055]} color={wood} />
    </>
  );
}

function Patio({ cutaway = false }: { cutaway?: boolean }) {
  return (
    <>
      <Block at={[11.5, 1.48, -5]} size={[7, 2.96, 0.19]} color={cream} />
      <Block at={[15, 1.28, -3.15]} size={[0.19, 2.56, 3.7]} color={cream} />
      <Block at={[15, 0.48, 2.33]} size={[0.2, 0.97, 7.3]} color={wood} />
      {!cutaway && <Pergola x={11.5} z={-2.3} width={7} depth={5.4} />}
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[11.5 + side * 3.43, 1.45, 0.29]}
          size={[0.16, 2.91, 0.16]}
          color={dark}
        />
      ))}
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[11.5 + side * 3.43, 1.43, 6]}
          size={[0.17, 2.86, 0.17]}
          color={dark}
        />
      ))}
      <Block at={[11.5, 2.95, 6]} size={[7, 0.22, 0.22]} color={wood} />
      <group position={[11.5, 2.87, 6.14]} scale={[1.65, 1, 1]}>
        <CanvasLabel text="SUYA SPOT" position={[0, 0, 0]} fontSize={0.43} color="#ffebd0" />
      </group>
    </>
  );
}

function Stops({
  area,
  selected,
  onVisit,
}: {
  area: BukaArea;
  selected?: string | undefined;
  onVisit?: ((id: string) => void) | undefined;
}) {
  return bukaStops[area].map((stop) => (
    <group
      key={stop.id}
      position={[stop.x, 0, stop.z]}
      {...(onVisit && { onClick: depotTap(() => onVisit(stop.id)) })}
    >
      {stop.id === selected && (
        <Block
          at={[0, 0.01, 0]}
          size={[stop.width + 0.1, 0.018, stop.depth + 0.1]}
          color="#b39759"
        />
      )}
      {stop.kind === "buffet" ? (
        <Buffet fixture={stop} />
      ) : stop.kind === "grill" ? (
        <Grill fixture={stop} />
      ) : (
        <DiningTable fixture={stop} />
      )}
    </group>
  ));
}

function Door({
  door,
  open,
  onDoor,
}: {
  door: Exclude<BukaDoor, "patio">;
  open: boolean;
  onDoor: () => void;
}) {
  const entrance = door === "entrance";
  return (
    <group
      position={entrance ? [-4.5, 0, 5.03] : [8, 0, -2]}
      rotation-y={entrance ? 0 : Math.PI / 2}
      onClick={depotTap(onDoor)}
    >
      <Block at={[0, 2.57, 0]} size={[3.18, 0.16, 0.21]} color={dark} />
      {[-1, 1].map((side) => (
        <group key={side} position-x={side * (open ? 1.82 : 0.76)}>
          <Block at={[0, 1.28, 0]} size={[1.46, 2.48, 0.055]} color={glass} opacity={0.32} />
          {[-0.745, 0.745].map((x) => (
            <Block key={x} at={[x, 1.28, 0]} size={[0.067, 2.55, 0.093]} color={dark} />
          ))}
          <Block at={[-side * 0.54, 1.22, 0.075]} size={[0.055, 0.31, 0.073]} color={cedar} />
        </group>
      ))}
    </group>
  );
}

export function BukaCompoundScene({
  area,
  openDoor,
  selected,
  onWalk,
  onDoor,
  onVisit,
}: {
  area: BukaArea;
  openDoor: BukaDoor | null;
  selected?: string | undefined;
  onWalk: (point: WalkPoint) => void;
  onDoor: (door: BukaDoor) => void;
  onVisit: (id: string) => void;
}) {
  return (
    <>
      {area === "forecourt" ? (
        <>
          <Exterior />
          <Block
            at={[bukaPatio.x, -0.055, bukaPatio.z]}
            size={[bukaPatio.width, 0.115, bukaPatio.depth]}
            color={tile}
          />
          <Patio />
          <Stops area="patio" />
          <mesh
            position={[bukaLot.x, 0.025, bukaLot.z]}
            rotation-x={-Math.PI / 2}
            onClick={depotTap(({ point }) => onWalk([point.x, point.z]))}
          >
            <planeGeometry args={[bukaLot.width, bukaLot.depth]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </>
      ) : (
        <>
          {(area === "hall" ? bukaHall : [bukaPatio]).map((shape) => (
            <WalkFloor key={shape.z} shape={shape} onWalk={onWalk} />
          ))}
          {area === "hall" ? <Hall /> : <Patio cutaway />}
          <Stops area={area} selected={selected} onVisit={onVisit} />
        </>
      )}
      {area !== "patio" && (
        <Door door="entrance" open={openDoor === "entrance"} onDoor={() => onDoor("entrance")} />
      )}
      {area !== "forecourt" && (
        <Door door="grill" open={openDoor === "grill"} onDoor={() => onDoor("grill")} />
      )}
      {area !== "hall" && (
        <group position={[11.5, 0, 6]} onClick={depotTap(() => onDoor("patio"))}>
          <Block at={[0, 0.012, 0]} size={[2.4, 0.03, 0.24]} color={cedar} />
        </group>
      )}
    </>
  );
}
