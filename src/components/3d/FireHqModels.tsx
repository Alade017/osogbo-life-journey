import { WorldMaterial } from "./WorldScene";
import type { WorldTone } from "./world-theme";

type Point = [number, number, number];
export function Block({
  at,
  size,
  tone = "wall",
  color,
}: {
  at: Point;
  size: Point;
  tone?: WorldTone;
  color?: string;
}) {
  return (
    <mesh position={at} castShadow receiveShadow>
      <boxGeometry args={size} />
      <WorldMaterial tone={tone} color={color} />
    </mesh>
  );
}
function Tyre({ position, radius, width }: { position: Point; radius: number; width: number }) {
  return (
    <mesh position={position} rotation={[0, 0, Math.PI / 2]} castShadow>
      <cylinderGeometry args={[radius, radius, width, 12]} />
      <WorldMaterial tone="tileDark" />
    </mesh>
  );
}

export function FireEngine({ position, accent }: { position: Point; accent: string }) {
  return (
    <group position={position} scale={[1.45, 1.45, 1.7]} name="fire-engine">
      <Block at={[0, 0.34, 0]} size={[1.28, 0.24, 2.52]} tone="tileDark" />
      <Block at={[0, 0.88, -0.42]} size={[1.36, 0.98, 1.5]} color={accent} />
      <Block at={[0, 0.97, 0.78]} size={[1.36, 1.12, 0.9]} color={accent} />
      <Block at={[0, 1.2, 1.24]} size={[1.08, 0.35, 0.035]} tone="glass" />
      <Block at={[0, 0.43, 1.27]} size={[1.4, 0.14, 0.13]} tone="metal" />
      <Block at={[0, 1.58, 0.7]} size={[0.96, 0.11, 0.19]} tone="indigo" />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Block at={[side * 0.69, 1.2, 0.78]} size={[0.035, 0.35, 0.51]} tone="glass" />
          <Block at={[side * 0.69, 0.97, -0.39]} size={[0.04, 0.49, 1.02]} tone="metal" />
          <Block at={[side * 0.7, 0.65, 0.02]} size={[0.03, 0.08, 2.32]} tone="roadMarking" />
          <Block at={[side * 0.48, 0.63, 1.24]} size={[0.22, 0.13, 0.035]} tone="linen" />
          {[-0.79, 0.79].map((z) => (
            <Tyre key={z} position={[side * 0.64, 0.3, z]} radius={0.29} width={0.23} />
          ))}
        </group>
      ))}
      {/* Ladder rails and rungs are visible from the overhead venue camera. */}
      {[-0.24, 0.24].map((x) => (
        <Block key={x} at={[x, 1.44, -0.42]} size={[0.05, 0.05, 1.33]} tone="concrete" />
      ))}
      {[-0.97, -0.7, -0.43, -0.16, 0.11].map((z) => (
        <Block key={z} at={[0, 1.44, z]} size={[0.48, 0.04, 0.045]} tone="concrete" />
      ))}
    </group>
  );
}

export function RescueVan({ position }: { position: Point }) {
  return (
    <group position={position} name="rescue-van">
      <Block at={[0, 0.35, 0]} size={[1.76, 0.29, 3.75]} tone="tileDark" />
      <Block at={[0, 1.25, -0.39]} size={[1.93, 1.65, 2.58]} tone="linen" />
      <Block at={[0, 0.9, 1.19]} size={[1.84, 0.96, 1.28]} tone="linen" />
      <Block at={[0, 1.33, 1.2]} size={[1.84, 1, 0.56]} tone="linen" />
      <Block at={[0, 1.55, 1.49]} size={[1.53, 0.49, 0.07]} tone="glass" />
      <Block at={[0, 0.53, 1.87]} size={[1.91, 0.19, 0.14]} tone="slate" />
      <Block at={[0, 2.12, 0.46]} size={[1.34, 0.14, 0.2]} tone="indigo" />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Block at={[side * 0.97, 0.96, -0.39]} size={[0.025, 0.2, 2.47]} tone="accent" />
          <Block at={[side * 0.93, 1.52, 1.2]} size={[0.026, 0.52, 0.48]} tone="glass" />
          <Block at={[side * 0.63, 0.95, 1.84]} size={[0.28, 0.16, 0.045]} tone="windowFrame" />
          {[-1.12, 1.12].map((z) => (
            <Tyre key={z} position={[side * 0.84, 0.345, z]} radius={0.32} width={0.24} />
          ))}
        </group>
      ))}
    </group>
  );
}
