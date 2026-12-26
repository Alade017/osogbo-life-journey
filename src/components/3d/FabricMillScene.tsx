import { depotTap as tap } from "./depot-tap";
import { fabricMill as mill } from "@/game/fabric-mill";
import type { DepotFixture } from "@/game/wholesale-depot";
import { CanvasLabel } from "./CanvasLabel";
import { WorldInstances } from "./WorldScene";
import { Block, WholesaleDepotScene, type DepotSceneProps } from "./WholesaleDepotScene";

const cream = "#e6dfd2";
const graphite = "#2d3438";
const timber = "#b88a60";
const paper = "#bd9666";
const indigo = ["#1b2d4c", "#25486a", "#445e84", "#293c65"] as const;
const prints = ["#b74842", "#bc9236", "#286f59", "#8b3d69", "#c47339", "#294f80"] as const;
const trim = "#eee1c6";
const dockCenter = mill.doors.dispatch.compound[1];

// Narrow contrasting bands keep the two textile groups legible at the venue camera distance.
function BoltDisplay({
  width,
  count,
  adire,
  upright = false,
  rows = [[0, 0]],
}: {
  width: number;
  count: number;
  adire: boolean;
  upright?: boolean;
  rows?: readonly (readonly [y: number, z: number])[];
}) {
  const colors = adire ? indigo : prints;
  const pitch = width / count;
  const height = upright ? 1.55 : 0.31;
  const bolts = rows.flatMap(([y, z]) =>
    Array.from({ length: count }, (_, i) => ({
      x: (i + 0.5) * pitch - width / 2,
      y,
      z,
      color: colors[i % colors.length],
    })),
  );
  return (
    <>
      {colors.map((color) => (
        <WorldInstances
          tone="concrete"
          key={color}
          color={color}
          items={bolts
            .filter((bolt) => bolt.color === color)
            .map(({ x, y, z }) => ({ position: [x, y, z], scale: [pitch * 0.87, height, 0.38] }))}
        />
      ))}
      <WorldInstances
        tone="concrete"
        color={adire ? "#a3bed1" : "#e8c782"}
        items={bolts.flatMap(({ x, y, z }, i) =>
          [-0.32, 0, 0.32].map((offset) => ({
            position: [x + (i % 2 ? 0.025 : -0.025), y + offset * height, z],
            scale: [pitch * 0.73, upright ? 0.038 : 0.022, 0.386],
          })),
        )}
      />
    </>
  );
}

function FabricRack({
  fixture,
  adire,
  aisle,
}: {
  fixture: DepotFixture;
  adire: boolean;
  aisle?: boolean;
}) {
  const { x, z, width, depth } = fixture;
  const span = aisle ? depth : width;
  const thickness = aisle ? width : depth;
  const count = Math.floor(span / 0.24);
  return (
    <group position={[x, 0, z]} rotation={[0, aisle ? Math.PI / 2 : 0, 0]}>
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[(side * span) / 2, 1.3, 0]}
          size={[0.12, 2.6, thickness]}
          color={timber}
        />
      ))}
      <Block at={[0, 1.32, 0]} size={[span, 2.54, 0.085]} color="#755940" />
      {[0.16, 0.73, 1.3, 1.87, 2.55].map((y) => (
        <Block key={y} at={[0, y, 0]} size={[span, 0.08, thickness]} color={timber} />
      ))}
      <BoltDisplay
        width={span - 0.18}
        count={count}
        adire={adire}
        rows={[0.38, 0.95, 1.52, 2.09].flatMap((y) =>
          (aisle ? [-1, 1] : [1]).map((side) => [y, side * thickness * 0.28] as const),
        )}
      />
    </group>
  );
}

function WindowDisplays({ side = false }: { side?: boolean }) {
  return (
    <group position={side ? [-11.8, 0, -8] : [0, 0, 0]} rotation={[0, side ? Math.PI / 2 : 0, 0]}>
      {mill.frontDisplays
        .filter(({ x }) => !side || Math.abs(x) < 6)
        .map(({ x, z, width, depth }, i) => (
          <group key={x} position={[x, 0, side ? 0 : z]}>
            <Block at={[0, 0.3, 0]} size={[width, 0.6, depth]} color={timber} />
            <group position={[0, 1.38, 0]}>
              <BoltDisplay width={width - 0.18} count={9} adire={i % 2 === 0} upright />
            </group>
          </group>
        ))}
    </group>
  );
}

function BundledPallet({ fixture, adire }: { fixture: DepotFixture; adire: boolean }) {
  const { x, z, width, depth } = fixture;
  return (
    <group position={[x, 0, z]}>
      <Block at={[0, 0.09, 0]} size={[width, 0.18, depth]} color={timber} />
      {[0.36, 0.72].map((y) => (
        <group key={y} position={[0, y, 0]}>
          <Block
            at={[0, 0, 0]}
            size={[width - 0.14, 0.34, depth - 0.11]}
            color={adire ? "#3b597a" : "#a45e40"}
          />
          {[-0.45, 0, 0.45].map((sx) => (
            <Block key={sx} at={[sx, 0, 0]} size={[0.037, 0.35, depth - 0.07]} color={trim} />
          ))}
        </group>
      ))}
    </group>
  );
}

function Worktable({
  fixture,
  packing,
  visit,
}: {
  fixture: DepotFixture;
  packing: boolean;
  visit: () => void;
}) {
  const { x, z, width, depth } = fixture;
  return (
    <group position={[x, 0, z]} onClick={tap(visit)}>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <Block
            key={`${sx}-${sz}`}
            at={[sx * (width / 2 - 0.19), 0.47, sz * (depth / 2 - 0.15)]}
            size={[0.105, 0.96, 0.105]}
            color={graphite}
          />
        )),
      )}
      <Block at={[0, 0.23, 0]} size={[width - 0.14, 0.075, depth - 0.1]} color={timber} />
      <Block at={[0, 0.99, 0]} size={[width, 0.115, depth]} color={cream} />
      {packing ? (
        <>
          <Block at={[0.9, 1.29, 0]} size={[0.87, 0.5, 0.66]} color={paper} />
          <Block at={[0.9, 1.545, 0]} size={[0.12, 0.015, 0.66]} color={trim} />
          <Block at={[-0.82, 1.12, 0]} size={[1.34, 0.15, 0.51]} color={indigo[0]} />
          <Block at={[-0.82, 1.205, 0]} size={[0.12, 0.03, 0.54]} color={trim} />
        </>
      ) : (
        <>
          <Block at={[-0.68, 1.065, 0]} size={[2.21, 0.036, 0.63]} color={indigo[1]} />
          <Block at={[0.14, 1.09, 0.35]} size={[2.52, 0.038, 0.038]} color="#d6a649" />
          <Block at={[1.46, 1.145, -0.16]} size={[0.75, 0.18, 0.35]} color={prints[0]} />
        </>
      )}
    </group>
  );
}

function Showroom({ onVisit }: { onVisit: (id: string) => void }) {
  const { counter, cartons } = mill;
  return (
    <>
      <Block at={[0, -0.16, -9]} size={[26, 0.3, 18]} color="#c7c4b8" />
      <Block at={[-13, 1.57, -13.05]} size={[0.2, 3.15, 9.9]} color={cream} />
      <Block at={[0, 1.57, -18]} size={[26, 3.15, 0.2]} color={cream} />
      <Block at={[13, 1.57, -14.55]} size={[0.22, 3.15, 6.9]} color={cream} />
      <Block at={[13, 0.32, -3.96]} size={[0.22, 0.64, 7.92]} color={cream} />
      <Block at={[0, 0.15, -17.88]} size={[26, 0.3, 0.08]} color={graphite} />
      {mill.racks.map((fixture) => (
        <group
          key={`${fixture.x}-${fixture.z}`}
          onClick={tap(() => onVisit(fixture.x === -10 ? "adire" : "ankara"))}
        >
          <FabricRack fixture={fixture} aisle adire={fixture.x === -10} />
        </group>
      ))}
      {mill.wallRacks.map((fixture, i) => (
        <FabricRack key={fixture.x} fixture={fixture} adire={i % 2 === 0} />
      ))}
      <group position={[counter.x, 0, counter.z]} onClick={tap(() => onVisit("orders"))}>
        <Block at={[0, 0.56, 0]} size={[counter.width, 1.12, counter.depth]} color={timber} />
        <Block
          at={[0, 1.17, 0]}
          size={[counter.width + 0.14, 0.12, counter.depth + 0.11]}
          color={cream}
        />
        <CanvasLabel text="TRADE ORDERS" position={[0, 0.62, 0.54]} fontSize={0.65} />
        {[-1.48, 1.48].map((x) => (
          <Block key={x} at={[x, 1.41, -0.21]} size={[0.52, 0.38, 0.08]} color={graphite} />
        ))}
      </group>
      {mill.worktables.map((fixture, i) => (
        <Worktable
          key={fixture.x}
          fixture={fixture}
          packing={i === 1}
          visit={() => onVisit(i ? "packing" : "folding")}
        />
      ))}
      <group position={[cartons.x, 0, cartons.z]}>
        {[-0.65, 0.65].map((z, i) => (
          <group key={z} position={[0, 0, z]}>
            <Block at={[0, 0.37, 0]} size={[1.48, 0.74, 1.03]} color={paper} />
            <Block at={[0, 0.74, 0]} size={[0.16, 0.02, 1.04]} color={trim} />
            <Block
              at={[0.12, i ? 0.93 : 1.07, 0]}
              size={[1.12, i ? 0.37 : 0.65, 0.84]}
              color="#ab8058"
            />
          </group>
        ))}
      </group>
      <Block at={[10, 0.007, dockCenter]} size={[5.7, 0.024, 1.3]} color="#b9a97e" />
      <group position={[10.8, 2.34, -17.87]}>
        <CanvasLabel
          text="PACKING & DISPATCH"
          position={[0, 0, 0]}
          fontSize={0.72}
          color={graphite}
        />
      </group>
    </>
  );
}

export function FabricMillScene(props: DepotSceneProps) {
  return (
    <WholesaleDepotScene
      {...props}
      sign="OJA-OBA FABRIC MILL"
      sideDisplay={<WindowDisplays side />}
      displays={<WindowDisplays />}
      dockStock={mill.pallets.map((fixture, i) => (
        <BundledPallet key={fixture.z} fixture={fixture} adire={i % 2 === 0} />
      ))}
      interior={<Showroom onVisit={props.onVisit} />}
    />
  );
}
