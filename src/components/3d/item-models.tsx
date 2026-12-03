import type { ComponentType, ReactNode } from "react";
import { Vector2 } from "three";
import { BackpackModel, ShoesWorn, TrousersWorn } from "./world-item-models";
import { FOOD_MODELS } from "./food-models";
import { ProceduralHeadwear, type HeadwearStyle } from "./ProceduralHeadwear";
import {
  BangleWorn,
  BeadedBraceletWorn,
  BeadedNecklaceWorn,
  ChandelierEarringsWorn,
  GemRingWorn,
  HairClipsWorn,
  HandbagWorn,
  HoopEarringsWorn,
  LayeredChainWorn,
  LocketWorn,
  PaddedHeadbandWorn,
  ScrunchieWorn,
  SunglassesWorn,
  WristwatchWorn,
} from "./worn-accessories";

const pbr = (color: string, roughness = 0.7) => (
  <meshStandardMaterial color={color} roughness={roughness} />
);

/** A plate of jollof rice with chicken and plantain. Units are roughly centimetres. */
function JollofPlate() {
  const grains = Array.from({ length: 26 }, (_, i) => {
    const angle = i * 2.399;
    const radius = 0.12 + (i % 7) * 0.07;
    return {
      key: i,
      x: Math.cos(angle) * radius,
      z: Math.sin(angle) * radius,
      y: 0.42 + (i % 3) * 0.03,
      dark: i % 2 === 0,
    };
  });
  return (
    <group>
      <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.9, 0.7, 0.08, 40]} />
        {pbr("#f4f1ea", 0.35)}
      </mesh>
      <mesh position={[0, 0.2, 0]} castShadow>
        <sphereGeometry args={[0.62, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
        {pbr("#c8461e", 0.8)}
      </mesh>
      {grains.map((g) => (
        <mesh key={g.key} position={[g.x, g.y, g.z]}>
          <sphereGeometry args={[0.04, 8, 6]} />
          {pbr(g.dark ? "#7a2a10" : "#e8a33a", 0.6)}
        </mesh>
      ))}
      {(
        [
          [-0.3, 0.46, 0.1, 0.4],
          [0.28, 0.44, -0.18, 1.1],
          [0.05, 0.5, 0.3, 2.0],
        ] as [number, number, number, number][]
      ).map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[0.4, r, 0.2]} castShadow>
          <boxGeometry args={[0.22, 0.12, 0.16]} />
          {pbr("#8a4a1c", 0.7)}
        </mesh>
      ))}
      <mesh position={[0.45, 0.2, 0.38]} rotation={[0, 0.6, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.1, 0.06, 16]} />
        {pbr("#d9a53b", 0.6)}
      </mesh>
    </group>
  );
}

/** A glass of zobo: red hibiscus drink in a clear glass. */
function ZoboGlass() {
  return (
    <group>
      <mesh position={[0, 0.5, 0]} castShadow>
        <cylinderGeometry args={[0.36, 0.28, 1, 32, 1, true]} />
        <meshStandardMaterial color="#ffffff" transparent opacity={0.22} roughness={0.05} />
      </mesh>
      <mesh position={[0, 0.42, 0]}>
        <cylinderGeometry args={[0.33, 0.26, 0.8, 32]} />
        <meshStandardMaterial color="#9b1d2a" roughness={0.15} transparent opacity={0.92} />
      </mesh>
      <mesh position={[0, 0.02, 0]}>
        <cylinderGeometry args={[0.27, 0.27, 0.04, 32]} />
        {pbr("#ffffff", 0.3)}
      </mesh>
    </group>
  );
}

const BOTTLE_PROFILE = [
  [0, 0],
  [0.42, 0],
  [0.46, 0.08],
  [0.46, 1.1],
  [0.3, 1.26],
  [0.2, 1.4],
  [0.2, 1.52],
  [0, 1.52],
].map(([x, y]) => new Vector2(x, y));

/** A clear plastic water bottle with a blue cap and label. */
function WaterBottle({ liquid = "#bfe6f7", cap = "#2b6fb3" }: { liquid?: string; cap?: string }) {
  return (
    <group>
      {/* Clear bottle shell and shoulder profile. */}
      <mesh castShadow>
        <latheGeometry args={[BOTTLE_PROFILE, 32]} />
        <meshStandardMaterial color={liquid} transparent opacity={0.55} roughness={0.08} />
      </mesh>
      {/* Unbranded wrap label: visual packaging detail without copying a real product identity. */}
      <mesh position={[0, 0.6, 0]}>
        <cylinderGeometry args={[0.468, 0.468, 0.48, 32, 1, true]} />
        {pbr("#f2f4ef", 0.72)}
      </mesh>
      <mesh position={[0, 0.6, 0]}>
        <cylinderGeometry args={[0.472, 0.472, 0.11, 32, 1, true]} />
        {pbr("#1e5fa8", 0.52)}
      </mesh>
      <mesh position={[0, 0.88, 0]}>
        <cylinderGeometry args={[0.469, 0.469, 0.055, 32, 1, true]} />
        {pbr("#d7e7df", 0.8)}
      </mesh>
      {/* Molded grip rings and a tamper-evident cap. */}
      {[
        { y: 0.16, radius: 0.43 },
        { y: 1.02, radius: 0.44 },
        { y: 1.28, radius: 0.28 },
      ].map(({ y, radius }) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[radius, 0.018, 6, 32]} />
          {pbr("#a9d5e8", 0.28)}
        </mesh>
      ))}
      <mesh position={[0, 1.58, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.2, 0.14, 24]} />
        {pbr(cap, 0.4)}
      </mesh>
      <mesh position={[0, 1.49, 0]}>
        <cylinderGeometry args={[0.205, 0.205, 0.035, 24]} />
        {pbr(cap, 0.55)}
      </mesh>
    </group>
  );
}

/** Folded shirt preview with details shared visually with the worn outfit. */
function Shirt({ color = "#f2efe6", accent = "#2f6f4e" }: { color?: string; accent?: string }) {
  return (
    <group>
      <mesh position={[0, 0.5, 0]} castShadow>
        <boxGeometry args={[0.9, 1, 0.36]} />
        {pbr(color, 0.9)}
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.62, 0.32, 0]} rotation={[0, 0, side * -0.5]}>
          <mesh castShadow>
            <boxGeometry args={[0.36, 0.6, 0.32]} />
            {pbr(color, 0.9)}
          </mesh>
          <mesh position={[0, -0.25, 0.17]}>
            <boxGeometry args={[0.34, 0.055, 0.025]} />
            {pbr(accent, 0.82)}
          </mesh>
        </group>
      ))}
      {/* Folded collar and front placket. */}
      <mesh position={[0, 1.02, 0.19]}>
        <boxGeometry args={[0.36, 0.14, 0.04]} />
        {pbr(accent, 0.8)}
      </mesh>
      <mesh position={[0, 0.54, 0.19]}>
        <boxGeometry args={[0.045, 0.58, 0.025]} />
        {pbr(accent, 0.82)}
      </mesh>
      <mesh position={[0.24, 0.62, 0.19]}>
        <boxGeometry args={[0.22, 0.2, 0.025]} />
        {pbr(accent, 0.82)}
      </mesh>
      <mesh position={[0, 0.015, 0]}>
        <boxGeometry args={[0.92, 0.04, 0.38]} />
        {pbr(accent, 0.9)}
      </mesh>
    </group>
  );
}

/** Folded denim jacket preview: long sleeves, two front panels with topstitching and a collar. */
function DenimJacket({ color = "#3b5f86", accent = "#d7c9a3" }: { color?: string; accent?: string }) {
  return (
    <group>
      <LongSleeveShirt color={color} accent={accent} />
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.3, 0.5, 0.2]}>
          <boxGeometry args={[0.02, 0.8, 0.02]} />
          {pbr(accent, 0.8)}
        </mesh>
      ))}
    </group>
  );
}

/** Folded hoodie preview: long sleeves, a folded hood on top and a front pouch. */
function Hoodie({ color = "#5b6470", accent = "#4a5260" }: { color?: string; accent?: string }) {
  return (
    <group>
      <LongSleeveShirt color={color} accent={accent} />
      <mesh position={[0, 1.04, -0.02]} castShadow>
        <boxGeometry args={[0.44, 0.22, 0.36]} />
        {pbr(color, 0.9)}
      </mesh>
      <mesh position={[0, 0.42, 0.205]}>
        <boxGeometry args={[0.44, 0.2, 0.03]} />
        {pbr(accent, 0.9)}
      </mesh>
    </group>
  );
}

/** Centres a carried-accessory model in the shop preview. */
function Carried({ children }: { children: ReactNode }) {
  return <group position={[0, 0.5, 0]} scale={5}>{children}</group>;
}

/** Headwear preview: the procedural hat, scaled and centred on the preview stage. */
function HeadwearPreview({ style }: { style: Exclude<HeadwearStyle, 0> }) {
  return (
    <group position={[0, 0.5 - 0.155 * 4.5, 0]} scale={4.5}>
      <ProceduralHeadwear style={style} color="#2b2b2b" />
    </group>
  );
}

/** Folded polo preview: a Shirt with a turned-down collar, two flaps and placket buttons. */
function PoloShirt({ color = "#b9832f", accent = "#8a5f22" }: { color?: string; accent?: string }) {
  return (
    <group>
      <Shirt color={color} accent={accent} />
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.1, 1.07, 0.23]} rotation={[0.35, 0, side * 0.25]}>
          <boxGeometry args={[0.16, 0.11, 0.03]} />
          {pbr(color, 0.8)}
        </mesh>
      ))}
      {[0.66, 0.5].map((y) => (
        <mesh key={y} position={[0, y, 0.215]}>
          <cylinderGeometry args={[0.022, 0.022, 0.02, 12]} />
          {pbr("#f5f1e6", 0.5)}
        </mesh>
      ))}
    </group>
  );
}

/** Folded long-sleeved shirt preview: same body as Shirt, with sleeves that reach the wrist. */
function LongSleeveShirt({ color = "#b96643", accent = "#8f4a2f" }: { color?: string; accent?: string }) {
  return (
    <group>
      <mesh position={[0, 0.5, 0]} castShadow>
        <boxGeometry args={[0.9, 1, 0.36]} />
        {pbr(color, 0.9)}
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.6, 0.12, 0]} rotation={[0, 0, side * -0.12]}>
          <mesh castShadow>
            <boxGeometry args={[0.32, 0.95, 0.3]} />
            {pbr(color, 0.9)}
          </mesh>
          <mesh position={[0, -0.47, 0]}>
            <boxGeometry args={[0.34, 0.05, 0.32]} />
            {pbr(accent, 0.82)}
          </mesh>
        </group>
      ))}
      <mesh position={[0, 1.02, 0.19]}>
        <boxGeometry args={[0.36, 0.14, 0.04]} />
        {pbr(accent, 0.8)}
      </mesh>
      <mesh position={[0, 0.015, 0]}>
        <boxGeometry args={[0.92, 0.04, 0.38]} />
        {pbr(accent, 0.9)}
      </mesh>
    </group>
  );
}

/** Folded cloth preview for wrappers and scarves: stacked layers with a contrast stripe. */
function ClothFold({ color, accent, long = false }: { color: string; accent: string; long?: boolean }) {
  const w = long ? 1.1 : 0.8;
  return (
    <group>
      {[0, 1, 2].map((layer) => (
        <mesh key={layer} position={[0, 0.12 + layer * 0.2, 0]} castShadow>
          <boxGeometry args={[w, 0.18, 0.6]} />
          {pbr(color, 0.92)}
        </mesh>
      ))}
      <mesh position={[0, 0.68, 0.31]}>
        <boxGeometry args={[w * 0.8, 0.02, 0.02]} />
        {pbr(accent, 0.8)}
      </mesh>
    </group>
  );
}

export const ITEM_MODELS: Partial<Record<string, ComponentType>> = {
  ...FOOD_MODELS,
  jollof_rice: JollofPlate,
  zobo: ZoboGlass,
  water_bottle: WaterBottle,
  water_nature: () => <WaterBottle liquid="#d8f0ff" cap="#2e8b57" />,
  backpack: () => <BackpackModel h={1} />,
  basic_outfit: Shirt,
  sokoto: () => <TrousersWorn h={1} />,
  slippers: () => <ShoesWorn h={1} />,
  // Clothing store previews. Colours match each item's wearable colour in its migration.
  black_tee: () => <Shirt color="#1c1c1e" accent="#2a2a2e" />,
  city_cream_tee: () => <Shirt color="#e8e0cc" accent="#b8a98a" />,
  indigo_adire_shirt: () => <Shirt color="#3b5bb5" accent="#e9e2d0" />,
  terracotta_long_sleeve: () => <LongSleeveShirt color="#b96643" accent="#8f4a2f" />,
  ochre_polo: () => <PoloShirt color="#b9832f" accent="#8a5f22" />,
  indigo_denim_jacket: () => <DenimJacket color="#3b5f86" accent="#d7c9a3" />,
  slate_hoodie: () => <Hoodie color="#5b6470" accent="#4a5260" />,
  cap: () => <HeadwearPreview style={3} />,
  fila: () => <HeadwearPreview style={2} />,
  gele: () => <HeadwearPreview style={1} />,
  sunglasses: () => <Carried><SunglassesWorn /></Carried>,
  hoop_earrings: () => <Carried><HoopEarringsWorn /></Carried>,
  chandelier_earrings: () => <Carried><ChandelierEarringsWorn /></Carried>,
  layered_chain: () => <Carried><LayeredChainWorn /></Carried>,
  locket_necklace: () => <Carried><LocketWorn /></Carried>,
  gem_ring: () => <Carried><GemRingWorn /></Carried>,
  padded_headband: () => <Carried><PaddedHeadbandWorn /></Carried>,
  hair_clips: () => <Carried><HairClipsWorn /></Carried>,
  scrunchie: () => <Carried><ScrunchieWorn /></Carried>,
  beaded_necklace: () => <Carried><BeadedNecklaceWorn /></Carried>,
  handbag: () => <Carried><HandbagWorn /></Carried>,
  wristwatch: () => <Carried><WristwatchWorn /></Carried>,
  beanie: () => <HeadwearPreview style={4} />,
  bucket_hat: () => <HeadwearPreview style={5} />,
  beret: () => <HeadwearPreview style={6} />,
  flat_cap: () => <HeadwearPreview style={7} />,
  trucker_cap: () => <HeadwearPreview style={8} />,
  newsboy_cap: () => <HeadwearPreview style={9} />,
  ivy_cap: () => <HeadwearPreview style={10} />,
  bangle: () => <Carried><BangleWorn /></Carried>,
  beaded_bracelet: () => <Carried><BeadedBraceletWorn /></Carried>,
  charcoal_trousers: () => <TrousersWorn h={1} color="#30343e" accent="#22252d" />,
  cream_trainers: () => <ShoesWorn h={1} color="#eee5d5" />,
  adire_indigo_wrapper: () => <ClothFold color="#2f3f63" accent="#e9e2d0" />,
  adire_indigo_scarf: () => <ClothFold color="#2f3f63" accent="#e9e2d0" long />,
};
