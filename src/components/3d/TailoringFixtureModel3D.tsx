import type { TailoringFixtureModel } from "@/lib/location-venue-designs";

type Vec = [number, number, number];
const textile = ["#b04b43", "#d2a84b", "#285c79", "#327a64", "#76538e"];
const wood = "#805b40";
const metal = "#41474b";

function Block({ at, size, color }: { at: Vec; size: Vec; color: string }) {
  return <mesh position={at}><boxGeometry args={size} /><meshStandardMaterial color={color} /></mesh>;
}
function Table({ width = 1.35, depth = 0.78 }: { width?: number; depth?: number }) {
  return <>
    <Block at={[0, 0.75, 0]} size={[width, 0.07, depth]} color={wood} />
    {[-1, 1].flatMap((x) => [-1, 1].map((z) => <Block key={x + ":" + z} at={[x * (width / 2 - 0.08), 0.35, z * (depth / 2 - 0.08)]} size={[0.07, 0.7, 0.07]} color={metal} />))}
  </>;
}

export function TailoringFixtureModel3D({ model, active, accentColor }: { model: TailoringFixtureModel; active: boolean; accentColor: string }) {
  return <group name={"tailoring-" + model}>
    {model === "sewing" && <>
      <Table />
      <Block at={[0, 0.83, 0]} size={[0.68, 0.09, 0.33]} color={metal} />
      <Block at={[0.24, 1.03, 0]} size={[0.18, 0.34, 0.25]} color="#e5dfd3" />
      <Block at={[0.02, 1.16, 0]} size={[0.60, 0.17, 0.25]} color="#e5dfd3" />
      <Block at={[-0.24, 1.04, 0]} size={[0.12, 0.20, 0.18]} color="#e5dfd3" />
      <Block at={[-0.24, 0.91, 0]} size={[0.018, 0.14, 0.018]} color={metal} />
      <mesh position={[0.16, 1.29, 0]}><cylinderGeometry args={[0.05, 0.05, 0.10, 12]} /><meshStandardMaterial color={textile[0]} /></mesh>
      <Block at={[-0.23, 0.885, 0.11]} size={[0.30, 0.015, 0.20]} color="#285c79" />
    </>}
    {model === "fabric" && <>
      {[-0.60, 0.60].map(x => <Block key={x} at={[x, 0.85, 0]} size={[0.07, 1.7, 0.48]} color={wood} />)}
      {[0.12, 0.62, 1.12, 1.68].map(y => <Block key={y} at={[0, y, 0]} size={[1.25, 0.06, 0.48]} color={wood} />)}
      {[0.2, 0.7, 1.2].flatMap((y, row) => textile.map((color, i) => <mesh key={row + ":" + i} position={[-0.46 + i * 0.23, y + 0.10, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.095, 0.095, 0.41, 12]} /><meshStandardMaterial color={color} /></mesh>))}
    </>}
    {model === "cutting" && <>
      <Table width={1.4} depth={0.95} />
      <Block at={[-0.13, 0.80, 0]} size={[0.93, 0.02, 0.65]} color="#b04b43" />
      <Block at={[0.45, 0.82, 0.12]} size={[0.04, 0.02, 0.52]} color="#d2a84b" />
      <Block at={[0.40, 0.83, -0.26]} size={[0.16, 0.02, 0.035]} color={metal} />
    </>}
    {model === "garments" && <>
      {[-0.58, 0.58].map(x => <group key={x}><Block at={[x, 0.83, 0]} size={[0.055, 1.66, 0.055]} color={metal} /><Block at={[x, 0.035, 0]} size={[0.12, 0.07, 0.48]} color={metal} /></group>)}
      <Block at={[0, 1.63, 0]} size={[1.22, 0.05, 0.05]} color={metal} />
      {textile.map((color, i) => <group key={color} position={[-0.46 + i * 0.23, 0, 0]}>
        <Block at={[0, 1.40, 0]} size={[0.19, 0.15, 0.32]} color={color} />
        <Block at={[0, 1.03, 0]} size={[0.15, 0.67, 0.25]} color={color} />
        <Block at={[0, 1.53, 0]} size={[0.025, 0.17, 0.025]} color={metal} />
      </group>)}
    </>}
    {model === "fitting" && <>
      <Block at={[0, 1.0, -0.41]} size={[1.65, 2, 0.06]} color={wood} />
      {[-0.79, 0.79].map(x => <Block key={x} at={[x, 1, 0]} size={[0.06, 2, 0.88]} color="#e8d9c5" />)}
      <Block at={[0, 1.93, 0.40]} size={[1.6, 0.045, 0.04]} color={metal} />
      {Array.from({ length: 8 }, (_, i) => <Block key={i} at={[-0.71 + i * 0.105, 1.03, 0.40]} size={[0.11, 1.74, i % 2 ? 0.07 : 0.12]} color={accentColor} />)}
      <Block at={[0.40, 1.08, -0.36]} size={[0.58, 1.53, 0.035]} color="#b6d4d8" />
    </>}
    {model === "reception" && <>
      <Block at={[0, 0.45, 0]} size={[1.65, 0.90, 0.77]} color={wood} />
      <Block at={[0, 0.94, 0]} size={[1.72, 0.08, 0.85]} color="#e5dfd3" />
      <Block at={[0, 0.48, 0.40]} size={[1.45, 0.48, 0.035]} color={accentColor} />
      <Block at={[0.45, 1.01, 0]} size={[0.28, 0.04, 0.20]} color="#eee6d8" />
    </>}
    {active && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}><ringGeometry args={[0.87, 0.91, 32]} /><meshBasicMaterial color={accentColor} /></mesh>}
  </group>;
}
