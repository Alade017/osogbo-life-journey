import type { NpcResidentialCompoundLayout } from "@/game/npc-population-residential-layout";
import { WorldMaterial } from "./WorldScene";

type Point = readonly [number, number, number];

function Block({ at, size, tone = "wall" }: { at: Point; size: Point; tone?: "wall" | "roof" | "door" | "concrete" | "glass" | "timber" | "metal" | "linen" | "tileLight" }) {
  return (
    <mesh position={at} castShadow receiveShadow>
      <boxGeometry args={size} />
      <WorldMaterial tone={tone} />
    </mesh>
  );
}

function Bed({ at, facing }: { at: Point; facing: number }) {
  return (
    <group position={at} rotation={[0, facing, 0]}>
      <Block at={[0, 0.18, 0]} size={[1.55, 0.28, 2.05]} tone="timber" />
      <Block at={[0, 0.36, -0.12]} size={[1.38, 0.18, 1.72]} tone="linen" />
      <Block at={[0, 0.55, -0.76]} size={[1.4, 0.22, 0.34]} tone="tileLight" />
      <Block at={[0, 0.45, 0.9]} size={[1.6, 0.75, 0.12]} tone="timber" />
    </group>
  );
}

function HouseholdUnit({ plot }: { plot: NpcResidentialCompoundLayout["households"][number] }) {
  const [x, z] = plot.center;
  return (
    <group position={[x, 0, z]}>
      <Block at={[0, 0.12, 0]} size={[7.4, 0.24, 7.2]} tone="concrete" />
      <Block at={[0, 1.45, -3.5]} size={[7.4, 2.9, 0.18]} />
      <Block at={[-3.6, 1.45, 0]} size={[0.18, 2.9, 7.2]} />
      <Block at={[3.6, 1.45, 0]} size={[0.18, 2.9, 7.2]} />
      <Block at={[-2.25, 1.45, 3.5]} size={[2.9, 2.9, 0.18]} />
      <Block at={[2.25, 1.45, 3.5]} size={[2.9, 2.9, 0.18]} />
      <Block at={[0, 0.04, 3.5]} size={[1.6, 0.08, 0.2]} tone="concrete" />
      <Block at={[0, 3, 0]} size={[7.8, 0.18, 7.6]} tone="roof" />
      {plot.beds.map((bed) => (
        <Bed key={bed.npcId} at={bed.anchor.map((value, index) => index === 1 ? value : value - (index === 0 ? x : z)) as Point} facing={bed.facing} />
      ))}
      <Block at={[0, 1.15, 3.42]} size={[1.15, 2.1, 0.08]} tone="door" />
      <Block at={[0.38, 1.1, 3.5]} size={[0.08, 0.12, 0.04]} tone="metal" />
    </group>
  );
}

/** NPC-owned housing only. No player property, vehicle, purchase or home-entry controls. */
export function NpcResidentialCompoundScene({ layout }: { layout: NpcResidentialCompoundLayout }) {
  const halfWidth = layout.width / 2;
  const halfDepth = layout.depth / 2;
  return (
    <group name={`npc-residential-compound-${layout.districtId}`}>
      <mesh position={[0, -0.08, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[layout.width, layout.depth]} />
        <WorldMaterial tone="compoundGround" />
      </mesh>
      <Block at={[0, 0.7, -halfDepth]} size={[layout.width, 1.4, 0.18]} />
      <Block at={[-halfWidth, 0.7, 0]} size={[0.18, 1.4, layout.depth]} />
      <Block at={[halfWidth, 0.7, 0]} size={[0.18, 1.4, layout.depth]} />
      <Block at={[-halfWidth / 2, 0.7, halfDepth]} size={[halfWidth, 1.4, 0.18]} />
      <Block at={[halfWidth / 2, 0.7, halfDepth]} size={[halfWidth, 1.4, 0.18]} />
      <Block at={[0, 0.05, 0]} size={[2.2, 0.1, layout.depth - 1]} tone="concrete" />
      {layout.households.map((plot) => <HouseholdUnit key={plot.householdId} plot={plot} />)}
      <Block at={[-2.1, 0.65, halfDepth - 5]} size={[0.18, 1.3, 0.18]} tone="metal" />
      <Block at={[2.1, 0.65, halfDepth - 5]} size={[0.18, 1.3, 0.18]} tone="metal" />
      <Block at={[0, 0.55, halfDepth - 4.2]} size={[3.8, 0.12, 0.16]} tone="timber" />
      <Block at={[0, 0.48, halfDepth - 1.8]} size={[2.8, 0.16, 0.8]} tone="timber" />
      <Block at={[0, 0.9, halfDepth - 2.1]} size={[2.8, 0.7, 0.12]} tone="timber" />
    </group>
  );
}
