import { HARDWARE_DEPOT_NAME, hardwareDepot } from "@/game/hardware-depot";
import { wholesaleDepot, type DepotFixture } from "@/game/wholesale-depot";
import { Block, Glazing, WholesaleDepotScene, type DepotSceneProps } from "./WholesaleDepotScene";
import { CanvasLabel } from "./CanvasLabel";
import { depotTap as tap } from "./depot-tap";
import { WorldInstances, type WorldInstance } from "./WorldScene";

const concrete = "#dcdad0";
const frame = "#333e4c";
const brass = "#b4945c";
const shelf = "#666969";
const { width, depth } = wholesaleDepot;

function Envelope() {
  return (
    <>
      <Block at={[0, 5.28, -9]} size={[26.55, 0.27, 18.5]} color={concrete} />
      <Block at={[-3.5, 5.82, -9]} size={[19.55, 0.31, 18.7]} color="#ece7da" />
      {[-18.16, 0.12].map((z) => (
        <Block key={z} at={[-3.5, 6.12, z]} size={[19.55, 0.32, 0.16]} color={concrete} />
      ))}
      {[-13.16, 6.2].map((x) => (
        <Block key={x} at={[x, 6.12, -9]} size={[0.16, 0.32, 18.4]} color={concrete} />
      ))}
      {[-6, 9].map((x) => (
        <group key={x} position={[x, x < 0 ? 6 : 5.43, -11]}>
          <Block at={[0, 0.32, 0]} size={[1.45, 0.63, 1.12]} color="#a6aaa4" />
          <Block at={[0, 0.649, 0]} size={[1.05, 0.035, 0.73]} color={frame} />
        </group>
      ))}
      <Block at={[-13, 2.65, -9]} size={[0.22, 5.3, 18]} color={concrete} />
      <Block at={[0, 4.87, 0.13]} size={[26.4, 1.84, 0.48]} color={frame} />
      <Block at={[0, 4.025, 0.4]} size={[26.4, 0.13, 0.14]} color={brass} />
      <Block at={[0, 5.88, 0.225]} size={[26.8, 0.27, 0.85]} color={concrete} />
      {[-12.94, 12.94].map((x) => (
        <Block key={x} at={[x, 2.8, 0.13]} size={[0.58, 5.6, 0.6]} color={frame} />
      ))}
      <CanvasLabel
        text={HARDWARE_DEPOT_NAME.toUpperCase()}
        position={[0, 4.89, 0.39]}
        fontSize={1.48}
        color="#f0daa4"
      />
      {[-7.25, 7.25].map((x) => (
        <group key={x} position={[x, 1.89, 0]}>
          <Glazing width={11.1} panes={6} />
        </group>
      ))}
    </>
  );
}

function MaterialBundles({ x, z, width, depth, pipe }: DepotFixture & { pipe: boolean }) {
  return (
    <group position={[x, 0, z]}>
      <Block at={[0, 0.075, 0]} size={[width, 0.15, depth]} color="#8a7154" />
      {Array.from({ length: 24 }, (_, i) => {
        const y = 0.23 + Math.floor(i / 6) * 0.17;
        const rowZ = ((i % 6) - 2.5) * (depth / 7);
        return pipe ? (
          <mesh key={i} position={[0, y, rowZ]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.078, 0.078, width, 10, 1, true]} />
            <meshStandardMaterial color="#9aaab8" side={2} />
          </mesh>
        ) : (
          <Block
            key={i}
            at={[0, y, rowZ]}
            size={[width, 0.135, depth / 7.4]}
            color={i % 3 === 0 ? "#b49265" : "#c3a478"}
          />
        );
      })}
      {[-0.28, 0.28].map((offset) => (
        <Block
          key={offset}
          at={[width * offset, 0.82, 0]}
          size={[0.09, 0.025, depth * 0.86]}
          color={frame}
        />
      ))}
    </group>
  );
}

const palettes = [
  ["#a9adb0", "#53565b", "#c5c3bc"],
  ["#637b73", "#d3ad66", "#ac5950"],
  ["#3d465a", "#b78a46", "#666b67"],
  ["#365f83", "#9f4f4a", "#dfdccc"],
];

function StockAisle({
  fixture,
  index,
  onVisit,
}: {
  fixture: (typeof hardwareDepot.aisles)[number];
  index: number;
  onVisit: () => void;
}) {
  const { x, z, width, depth, label } = fixture;
  const levels = [0.35, 0.8, 1.25, 1.7];
  const stock = palettes[index]!.map((color, variant) => {
    const items: WorldInstance[] = levels.flatMap((y, level) =>
      Array.from({ length: 4 }, (_, i) => ({
        position: [variant === 1 ? 0.27 : -0.24, y + 0.15, -3.25 + (i * 3 + variant) * 0.58],
        scale: [0.39, level === 3 ? 0.21 : 0.25, 0.43],
      })),
    );
    return <WorldInstances key={color} items={items} tone="wall" color={color} />;
  });
  return (
    <group position={[x, 0, z]} onClick={tap(onVisit)}>
      {levels.map((y) => (
        <Block key={y} at={[0, y, 0]} size={[width, 0.08, depth]} color={shelf} />
      ))}
      {[-1, 1].flatMap((side) =>
        [-1, 1].map((end) => (
          <Block
            key={`${side}-${end}`}
            at={[side * (width / 2 - 0.06), 1, end * (depth / 2 - 0.06)]}
            size={[0.12, 2, 0.12]}
            color={frame}
          />
        )),
      )}
      {index === 0 || index === 3
        ? levels.flatMap((y) =>
            Array.from({ length: 11 }, (_, i) => (
              <mesh key={`${y}-${i}`} position={[0, y + 0.14, (i - 5) * 0.62]}>
                <cylinderGeometry args={[0.19, index === 0 ? 0.13 : 0.19, 0.22, 12]} />
                <meshStandardMaterial color={palettes[index]![i % 3]!} />
              </mesh>
            )),
          )
        : stock}
      <Block at={[0, 1.91, depth / 2]} size={[width, 0.3, 0.09]} color={frame} />
      <CanvasLabel text={label} position={[0, 1.92, depth / 2 + 0.06]} fontSize={0.53} />
    </group>
  );
}

function Showroom({ onVisit }: Pick<DepotSceneProps, "onVisit">) {
  const { checkout, aisles, materials, partitions, serviceDoors } = hardwareDepot;
  return (
    <>
      <Block at={[0, -0.08, -9]} size={[width, 0.16, depth]} color="#c5c3b8" />
      <Block at={[-12.93, 1.72, -9]} size={[0.16, 3.44, depth]} color={concrete} />
      <Block at={[0, 1.72, -17.93]} size={[width, 3.44, 0.16]} color={concrete} />
      {partitions.map(({ x, z, width, depth }) => (
        <Block key={`${x}-${z}`} at={[x, 1.48, z]} size={[width, 2.96, depth]} color="#b9b8ae" />
      ))}
      {serviceDoors.map(({ x, z, width, depth }) => (
        <group key={z} position={[x, 0, z]}>
          <Block at={[0, 2.63, 0]} size={[width, 0.28, depth]} color={frame} />
          <Block at={[0.65, 1.25, -depth / 2]} size={[1.3, 2.5, 0.07]} color="#9e7651" />
        </group>
      ))}
      <Block at={[-10.9, 1.38, -15.15]} size={[3.8, 2.76, 0.14]} color="#b9b8ae" />
      <Block at={[-9.62, 1.13, -15.06]} size={[1.08, 2.26, 0.075]} color="#9e7651" />
      <Block at={[-11.62, 0.77, -16.82]} size={[0.71, 0.15, 0.45]} color="#e6e6dd" />
      <Block at={[-11.62, 0.99, -16.98]} size={[0.075, 0.16, 0.06]} color="#a2aba9" />
      <Block at={[-10.14, 0.36, -17.04]} size={[0.52, 0.41, 0.68]} color="#e6e6dd" />
      <Block at={[-10.14, 0.58, -17.32]} size={[0.5, 0.53, 0.16]} color="#e6e6dd" />
      <CanvasLabel text="RESTROOM" position={[-10.7, 2.38, -15.06]} fontSize={0.42} />
      <CanvasLabel text="STAFF • SERVICE" position={[-8.8, 2.55, -13.78]} fontSize={0.62} />
      <CanvasLabel text="LUMBER / PVC" position={[8.8, 2.54, -12.18]} fontSize={0.62} />
      {aisles.map((fixture, index) => (
        <StockAisle
          key={fixture.label}
          fixture={fixture}
          index={index}
          onVisit={() => onVisit(index < 2 ? "household" : "tools")}
        />
      ))}
      <group position={[checkout.x, 0, checkout.z]} onClick={tap(() => onVisit("orders"))}>
        <Block at={[0, 0.51, 0]} size={[checkout.width, 1.02, checkout.depth]} color="#99704f" />
        <Block
          at={[0, 1.055, 0]}
          size={[checkout.width + 0.1, 0.1, checkout.depth + 0.1]}
          color="#e7e0d3"
        />
        {[-1.45, 1.45].map((x) => (
          <group key={x} position-x={x}>
            <Block at={[0, 1.31, 0]} size={[0.43, 0.34, 0.09]} color={frame} />
            <Block at={[0.5, 1.12, 0.15]} size={[0.18, 0.08, 0.29]} color={frame} />
          </group>
        ))}
      </group>
      <group onClick={tap(() => onVisit("materials"))}>
        {materials.map((fixture) => (
          <MaterialBundles key={fixture.z} {...fixture} />
        ))}
      </group>
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[side * 1.4, 0.009, -7.15]}
          size={[0.045, 0.015, 12.7]}
          color={brass}
        />
      ))}
    </>
  );
}

export function HardwareDepotScene(props: DepotSceneProps) {
  return (
    <WholesaleDepotScene
      {...props}
      sign={HARDWARE_DEPOT_NAME}
      envelope={<Envelope />}
      sideDisplay={
        <group position={[13.14, 0, -14.65]}>
          <Block at={[0, 1.65, 0]} size={[0.11, 3.3, 3.52]} color="#8b9295" />
          {Array.from({ length: 14 }, (_, i) => (
            <Block
              key={i}
              at={[0.067, 0.16 + i * 0.225, 0]}
              size={[0.037, 0.032, 3.52]}
              color="#646e74"
            />
          ))}
          <Block at={[0.06, 3.37, 0]} size={[0.21, 0.21, 3.7]} color={frame} />
        </group>
      }
      showTrucks={false}
      dockStock={
        <group onClick={tap(() => props.onVisit("yard"))}>
          {hardwareDepot.yard.map((fixture) => (
            <MaterialBundles key={fixture.z} {...fixture} />
          ))}
        </group>
      }
      displays={null}
      interior={<Showroom onVisit={props.onVisit} />}
    />
  );
}
