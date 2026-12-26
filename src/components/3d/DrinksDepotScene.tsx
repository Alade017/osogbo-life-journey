import { depotTap as tap } from "./depot-tap";
import { drinksDepot as depot } from "@/game/drinks-depot";
import { wholesaleDepot, type DepotFixture } from "@/game/wholesale-depot";
import { CanvasLabel } from "./CanvasLabel";
import { WorldInstances, type WorldInstance } from "./WorldScene";
import { Block, WholesaleDepotScene, type DepotSceneProps } from "./WholesaleDepotScene";

const cream = "#e4e1d6";
const steel = "#52616a";
const navy = "#283a4a";
const stockColors = ["#2d6381", "#31715a", "#a84b43", "#bb913d", "#626287"] as const;

function Crates({
  fixture,
  levels = 2,
  columns = 2,
  seed = 0,
  pallet = false,
  shelves = [0],
}: {
  fixture: DepotFixture;
  levels?: number;
  columns?: number;
  seed?: number;
  pallet?: boolean;
  shelves?: readonly number[];
}) {
  const { x, z, width, depth } = fixture;
  const pitch = width / columns;
  const crates = shelves.flatMap((base, tier) =>
    Array.from({ length: columns }, (_, col) =>
      Array.from({ length: levels }, (_, row) => ({
        x: (col + 0.5) * pitch - width / 2,
        y: base + 0.25 + row * 0.43,
        color: stockColors[(seed + tier + col) % stockColors.length],
        top: row === levels - 1,
      })),
    ).flat(),
  );
  return (
    <group position={[x, 0, z]}>
      {pallet && <Block at={[0, 0.07, 0]} size={[width, 0.14, depth]} color="#a27d52" />}
      {stockColors.map((color) => {
        const boxes: WorldInstance[] = crates
          .filter((crate) => crate.color === color)
          .map(({ x: cx, y }) => ({
            position: [cx, y, 0],
            scale: [pitch * 0.92, 0.38, depth * 0.93],
          }));
        return (
          boxes.length > 0 && (
            <WorldInstances key={color} tone="concrete" color={color} items={boxes} />
          )
        );
      })}
      <WorldInstances
        tone="concrete"
        color="#263a42"
        items={crates.flatMap(({ x: cx, y }) =>
          [-0.23, 0, 0.23].map((offset) => ({
            position: [cx + offset * pitch, y + 0.04, depth * 0.47],
            scale: [pitch * 0.14, 0.07, 0.015],
          })),
        )}
      />
      <WorldInstances
        tone="concrete"
        color="#e1d4a6"
        items={crates
          .filter(({ top }) => top)
          .flatMap(({ x: cx, y }) =>
            [-0.29, 0, 0.29].flatMap((dx) =>
              [-0.27, 0, 0.27].map((dz) => ({
                position: [cx + dx * pitch, y + 0.198, dz * depth],
                scale: [pitch * 0.14, 0.026, depth * 0.12],
              })),
            ),
          )}
      />
    </group>
  );
}

const rackShelves = [0.12, 0.93, 1.74, 2.55];

function CrateRack({
  fixture,
  seed,
  onVisit,
}: {
  fixture: DepotFixture;
  seed: number;
  onVisit: () => void;
}) {
  const { x, z, width, depth } = fixture;
  return (
    <group position={[x, 0, z]} rotation={[0, Math.PI / 2, 0]} onClick={tap(onVisit)}>
      <WorldInstances
        tone="concrete"
        color={steel}
        items={[-1, 1].flatMap((side) =>
          [-1, 1].map((back) => ({
            position: [side * (depth / 2 - 0.045), 1.49, back * (width / 2 - 0.035)],
            scale: [0.09, 2.98, 0.07],
          })),
        )}
      />
      {rackShelves.map((height) => (
        <Block key={height} at={[0, height, 0]} size={[depth, 0.09, width]} color="#c3a06a" />
      ))}
      <Crates
        fixture={{ x: 0, z: 0, width: depth - 0.16, depth: width - 0.16 }}
        levels={1}
        columns={4}
        seed={seed}
        shelves={seed === 4 ? rackShelves.slice(0, -1) : rackShelves}
      />
      {seed === 4 &&
        [-1.32, -0.45, 0.45, 1.32].map((cx, i) => (
          <group key={cx} position={[cx, 2.78, 0]}>
            <Block at={[0, 0, 0]} size={[0.72, 0.39, 0.92]} color={i % 2 ? "#bd9361" : "#c9a571"} />
            <Block
              at={[0, 0.02, 0.467]}
              size={[0.46, 0.105, 0.021]}
              color={i % 2 ? "#7c5636" : "#486753"}
            />
          </group>
        ))}
    </group>
  );
}

function Fridge({ fixture, seed }: { fixture: DepotFixture; seed: number }) {
  const { x, z, width, depth } = fixture;
  const tiers = [0.55, 1.12, 1.69, 2.26];
  const bottles: WorldInstance[] = tiers.flatMap((y) =>
    Array.from({ length: 8 }, (_, i) => ({
      position: [(i - 3.5) * 0.182, y + 0.15, 0.14],
      scale: [0.115, 0.3, 0.13],
    })),
  );
  return (
    <group position={[x, 0, z]}>
      <Block at={[0, 1.42, -0.37]} size={[width, 2.84, 0.2]} color="#aab9bf" />
      <Block at={[0, 2.69, 0]} size={[width, 0.25, depth]} color={steel} />
      <Block at={[0, 2.69, 0.48]} size={[width - 0.16, 0.09, 0.02]} color="#a1e2ff" />
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[side * (width / 2 - 0.06), 1.32, 0]}
          size={[0.12, 2.64, depth]}
          color="#afbabd"
        />
      ))}
      {tiers.map((y) => (
        <Block key={y} at={[0, y - 0.035, 0]} size={[width, 0.07, depth]} color={cream} />
      ))}
      <WorldInstances
        tone="concrete"
        items={bottles.filter((_, i) => i % 2 === 0)}
        color={stockColors[seed % stockColors.length]!}
      />
      <WorldInstances
        tone="concrete"
        items={bottles.filter((_, i) => i % 2 === 1)}
        color={stockColors[(seed + 2) % stockColors.length]!}
      />
      <WorldInstances
        tone="concrete"
        color="#e3dbbb"
        items={bottles.map(({ position: [bx, y, bz] }) => ({
          position: [bx, y + 0.165, bz],
          scale: [0.065, 0.05, 0.065],
        }))}
      />
      <Block
        at={[0, 1.44, 0.48]}
        size={[width - 0.13, 2.18, 0.035]}
        color="#b9e3ee"
        opacity={0.13}
      />
      <Block at={[0, 1.43, 0.51]} size={[0.045, 2.27, 0.06]} color={steel} />
    </group>
  );
}

function ColdRoom({ onVisit }: { onVisit: () => void }) {
  const { west, east, front, cabinets } = depot.coldRoom;
  return (
    <group onClick={tap(onVisit)}>
      <Block at={[3.45, 0.001, -14.71]} size={[6.9, 0.024, 6.62]} color="#a6c1c7" />
      {[west, east].map(({ x, z, width, depth }) => (
        <group key={x} position={[x, 0, z]}>
          <Block at={[0, 1.55, 0]} size={[width, 3.1, depth]} color="#b2d7df" opacity={0.25} />
          {[0.11, 3.08].map((y) => (
            <Block key={y} at={[0, y, 0]} size={[0.19, 0.095, depth]} color={steel} />
          ))}
          {[-1, 0, 1].map((i) => (
            <Block
              key={i}
              at={[0, 1.53, (i * depth) / 2]}
              size={[0.19, 3.06, 0.065]}
              color={steel}
            />
          ))}
        </group>
      ))}
      {front.map(({ x, z, width, depth }) => (
        <group key={x} position={[x, 0, z]}>
          <Block at={[0, 1.55, 0]} size={[width, 3.1, depth]} color="#b2d7df" opacity={0.23} />
          {[-1, 1].map((side) => (
            <Block
              key={side}
              at={[(side * width) / 2, 1.53, 0]}
              size={[0.09, 3.06, 0.2]}
              color={steel}
            />
          ))}
        </group>
      ))}
      <Block at={[3.45, 3.12, -11.4]} size={[7.03, 0.19, 0.22]} color={navy} />
      <CanvasLabel text="COLD ROOM" position={[3.2, 2.79, -11.28]} fontSize={0.5} color="#264757" />
      {cabinets.map((fixture, i) => (
        <Fridge key={fixture.x} fixture={fixture} seed={i} />
      ))}
    </group>
  );
}

function Forklift() {
  const { x, z } = depot.forklift;
  return (
    <group position={[x, 0, z]}>
      <Block at={[-0.17, 0.37, 0]} size={[1.55, 0.56, 1.07]} color="#c27b32" />
      <Block at={[-0.55, 0.8, 0]} size={[0.52, 0.35, 0.85]} color={navy} />
      <Block at={[-0.13, 1.81, 0]} size={[1.39, 0.12, 1.12]} color={steel} />
      {[-1, 1].map((side) => (
        <group key={side} position={[0, 0, side * 0.48]}>
          <Block at={[0.5, 1.11, 0]} size={[0.09, 2.09, 0.08]} color={navy} />
          <Block at={[-0.62, 1.34, 0]} size={[0.09, 0.89, 0.08]} color={steel} />
          <Block at={[0.79, 0.16, -side * 0.15]} size={[0.6, 0.09, 0.1]} color={steel} />
          {[-0.43, 0.43].map((wheel) => (
            <mesh key={wheel} position={[wheel, 0.28, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.25, 0.25, 0.19, 10]} />
              <meshStandardMaterial color="#25292b" />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function DepotRoof() {
  const top = wholesaleDepot.height + 0.18;
  return (
    <>
      {[-7, 0, 7].map((x) => (
        <group key={x} position={[x, top, -8.8]}>
          <Block at={[0, 0.12, 0]} size={[3.35, 0.24, 1.36]} color={steel} />
          <Block at={[0, 0.26, 0]} size={[3.13, 0.09, 1.14]} color="#789dab" />
          {[-1, 0, 1].map((seam) => (
            <Block key={seam} at={[seam, 0.31, 0]} size={[0.043, 0.055, 1.15]} color={cream} />
          ))}
        </group>
      ))}
      {[2.6, 6.1].map((x) => (
        <group key={x} position={[x, top, -14.5]}>
          <Block at={[0, 0.1, 0]} size={[2.65, 0.22, 1.93]} color={steel} />
          <Block at={[0, 0.59, 0]} size={[2.35, 0.81, 1.65]} color="#bac3c4" />
          <Block at={[0, 1.004, 0]} size={[1.92, 0.033, 1.29]} color={navy} />
          <WorldInstances
            tone="concrete"
            color="#70838a"
            items={Array.from({ length: 12 }, (_, i) => ({
              position: [(i - 5.5) * 0.151, 1.024, 0],
              scale: [0.041, 0.024, 1.29],
            }))}
          />
        </group>
      ))}
    </>
  );
}

function DepotInterior({ onVisit }: { onVisit: DepotSceneProps["onVisit"] }) {
  const { counter, partition } = depot;
  return (
    <>
      <Block at={[0, -0.16, -9]} size={[26, 0.3, 18]} color="#c8c9c1" />
      <Block at={[-13, 1.56, -13.05]} size={[0.2, 3.12, 9.9]} color={cream} />
      <Block at={[0, 1.56, -18]} size={[26, 3.12, 0.2]} color={cream} />
      <Block at={[13, 1.56, -14.55]} size={[0.22, 3.12, 6.9]} color={cream} />
      <Block at={[13, 0.32, -3.96]} size={[0.22, 0.64, 7.92]} color={cream} />
      <Block
        at={[partition.x, 1.03, partition.z]}
        size={[partition.width, 2.06, partition.depth]}
        color={cream}
      />
      <CanvasLabel text="DISPATCH" position={[10, 1.67, -12.37]} fontSize={0.55} color={navy} />
      <Block at={[10, 0.007, -9.5]} size={[5.9, 0.024, 1.38]} color="#bba563" />
      <ColdRoom onVisit={() => onVisit("cold-room")} />
      {depot.racks.map((fixture, i) => (
        <CrateRack
          key={`${fixture.x}-${fixture.z}`}
          fixture={fixture}
          seed={i}
          onVisit={() => onVisit("racks")}
        />
      ))}
      {depot.stockStacks.map((fixture, i) => (
        <Crates
          key={fixture.x}
          fixture={fixture}
          levels={i % 2 === 0 ? 3 : 2}
          columns={3}
          seed={i + 1}
          pallet
        />
      ))}
      <Forklift />
      <group position={[counter.x, 0, counter.z]} onClick={tap(() => onVisit("orders"))}>
        <Block at={[0, 0.55, 0]} size={[counter.width, 1.1, counter.depth]} color={navy} />
        <Block
          at={[0, 1.15, 0]}
          size={[counter.width + 0.17, 0.13, counter.depth + 0.19]}
          color={cream}
        />
        <Block at={[1.23, 1.39, -0.19]} size={[0.51, 0.36, 0.09]} color={steel} />
        <Block at={[-1.17, 1.232, -0.07]} size={[0.67, 0.034, 0.42]} color="#cfbc92" />
        <CanvasLabel text="WHOLESALE ORDERS" position={[0, 0.61, 0.64]} fontSize={0.75} />
      </group>
    </>
  );
}

export function DrinksDepotScene(props: DepotSceneProps) {
  return (
    <WholesaleDepotScene
      {...props}
      sign="OJA-OBA DRINKS DEPOT"
      roof={<DepotRoof />}
      sideDisplay={
        <group position={[-11.95, 0, -4.2]} rotation={[0, -Math.PI / 2, 0]}>
          {[-2.5, 0, 2.5].map((x, i) => (
            <Fridge key={x} fixture={{ x, z: 0, width: 1.9, depth: 0.98 }} seed={i} />
          ))}
        </group>
      }
      displays={depot.displayStacks.map((fixture, i) => (
        <Crates key={fixture.x} fixture={fixture} seed={i} levels={4} columns={3} pallet />
      ))}
      dockStock={wholesaleDepot.pallets.map((fixture, i) => (
        <Crates key={fixture.z} fixture={fixture} seed={i + 1} columns={2} pallet />
      ))}
      interior={<DepotInterior onVisit={props.onVisit} />}
    />
  );
}
