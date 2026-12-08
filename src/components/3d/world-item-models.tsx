import type { ComponentType } from "react";
import { WorldMaterial } from "./WorldScene";

type ItemModelProps = { h: number };

/** Compact, tapered commuter backpack. Coordinates are normalized to character height. */
export function BackpackModel({
  h,
  bodyColor = "#34495e",
  trimColor = "#223447",
  hardwareColor = "#c8a66a",
}: ItemModelProps & { bodyColor?: string; trimColor?: string; hardwareColor?: string }) {
  return (
    <group name="commuter-backpack">
      {/* Rounded silhouette made from low-sided cylinders rather than a square box. */}
      <mesh position={[0, h * 0.59, -h * 0.16]} scale={[1, 1, 0.58]} castShadow>
        <cylinderGeometry args={[h * 0.135, h * 0.15, h * 0.28, 8, 1]} />
        <WorldMaterial color={bodyColor} />
      </mesh>
      <mesh position={[0, h * 0.74, -h * 0.16]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <sphereGeometry args={[h * 0.13, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <WorldMaterial color={trimColor} />
      </mesh>
      {/* External pocket and contrasting zipper strip. */}
      <mesh position={[0, h * 0.51, -h * 0.246]} castShadow>
        <boxGeometry args={[h * 0.215, h * 0.13, h * 0.024]} />
        <WorldMaterial color={trimColor} />
      </mesh>
      <mesh position={[0, h * 0.585, -h * 0.264]}>
        <boxGeometry args={[h * 0.19, h * 0.009, h * 0.009]} />
        <WorldMaterial color={hardwareColor} />
      </mesh>
      <mesh position={[0, h * 0.79, -h * 0.155]}>
        <torusGeometry args={[h * 0.035, h * 0.012, 4, 8, Math.PI]} />
        <WorldMaterial color={trimColor} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          {/* Shoulder straps curve over the shoulder toward the bag base. */}
          <mesh
            position={[side * h * 0.112, h * 0.665, h * 0.005]}
            rotation={[0.18, 0, side * 0.16]}
          >
            <boxGeometry args={[h * 0.043, h * 0.23, h * 0.027]} />
            <WorldMaterial color={trimColor} />
          </mesh>
          <mesh
            position={[side * h * 0.132, h * 0.535, -h * 0.065]}
            rotation={[-0.52, 0, side * 0.12]}
          >
            <boxGeometry args={[h * 0.037, h * 0.16, h * 0.024]} />
            <WorldMaterial color={trimColor} />
          </mesh>
          <mesh position={[side * h * 0.12, h * 0.61, h * 0.023]}>
            <boxGeometry args={[h * 0.05, h * 0.022, h * 0.033]} />
            <WorldMaterial color={hardwareColor} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Registry of worn items that have real 3D models. Keys are inventory_items.slug values. */
export const WORN_ITEM_MODELS: Partial<Record<string, ComponentType<ItemModelProps>>> = {
  backpack: BackpackModel,
};
/** A fitted top worn over the torso. Positions are absolute within the character's body group. */
export function ShirtWorn({
  h,
  color = "#f2efe6",
  accent = "#2f6f4e",
}: ItemModelProps & { color?: string; accent?: string }) {
  return (
    <group>
      {/* Main torso and short sleeves retain the established avatar proportions. */}
      <mesh position={[0, h * 0.57, 0]} castShadow>
        <boxGeometry args={[h * 0.3, h * 0.38, h * 0.19]} />
        <WorldMaterial color={color} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * h * 0.19, h * 0.64, 0]}
          rotation={[0, 0, side * -0.16]}
          castShadow
        >
          <boxGeometry args={[h * 0.12, h * 0.2, h * 0.17]} />
          <WorldMaterial color={color} />
        </mesh>
      ))}
      {/* Collar, centre placket and restrained woven accent strip. */}
      <mesh position={[0, h * 0.755, h * 0.1]}>
        <boxGeometry args={[h * 0.14, h * 0.035, h * 0.025]} />
        <WorldMaterial color={accent} />
      </mesh>
      <mesh position={[0, h * 0.57, h * 0.101]}>
        <boxGeometry args={[h * 0.025, h * 0.25, h * 0.012]} />
        <WorldMaterial color={accent} />
      </mesh>
      <mesh position={[0, h * 0.49, h * 0.108]}>
        <boxGeometry args={[h * 0.11, h * 0.08, h * 0.012]} />
        <WorldMaterial color={accent} />
      </mesh>
      {/* Small geometric woven marks suggest locally patterned fabric without a texture. */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * h * 0.095, h * 0.59, h * 0.105]}>
          {[-1, 0, 1].map((row) => (
            <mesh key={row} position={[0, row * h * 0.045, 0]} rotation={[0, 0, Math.PI / 4]}>
              <boxGeometry args={[h * 0.025, h * 0.025, h * 0.012]} />
              <WorldMaterial color={accent} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/** Worn tops by slug. Keys must match inventory_items.slug. */
export const WORN_CLOTHING: Partial<Record<string, ComponentType<ItemModelProps>>> = {
  basic_outfit: ShirtWorn,
};
/** Trousers worn over the legs. All details scale with the avatar body height. */
export function TrousersWorn({
  h,
  color = "#3b4a5c",
  accent = "#263747",
}: ItemModelProps & { color?: string; accent?: string }) {
  return (
    <group>
      <mesh position={[0, h * 0.2, 0]} castShadow>
        <boxGeometry args={[h * 0.3, h * 0.42, h * 0.18]} />
        <WorldMaterial color={color} />
      </mesh>
      {/* Separate legs keep the trouser silhouette readable at gameplay scale. */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * h * 0.075, h * 0.1, 0]}>
          <mesh castShadow>
            <boxGeometry args={[h * 0.13, h * 0.22, h * 0.15]} />
            <WorldMaterial color={color} />
          </mesh>
          <mesh position={[0, -h * 0.105, h * 0.076]}>
            <boxGeometry args={[h * 0.125, h * 0.018, h * 0.012]} />
            <WorldMaterial color={accent} />
          </mesh>
        </group>
      ))}
      {/* Waistband, fly seam and subtle front pocket openings. */}
      <mesh position={[0, h * 0.415, h * 0.005]}>
        <boxGeometry args={[h * 0.3, h * 0.045, h * 0.19]} />
        <WorldMaterial color={accent} />
      </mesh>
      <mesh position={[0, h * 0.285, h * 0.094]}>
        <boxGeometry args={[h * 0.012, h * 0.12, h * 0.012]} />
        <WorldMaterial color={accent} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * h * 0.105, h * 0.34, h * 0.094]}
          rotation={[0, 0, side * -0.28]}
        >
          <boxGeometry args={[h * 0.065, h * 0.012, h * 0.012]} />
          <WorldMaterial color={accent} />
        </mesh>
      ))}
    </group>
  );
}

/** Shoes at the base of each leg. */
export function ShoesWorn({ h, color = "#2a2a2a" }: ItemModelProps & { color?: string }) {
  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * h * 0.075, 0, h * 0.03]}>
          {/* Soft sandal sole and raised toe strap. */}
          <mesh position={[0, h * 0.025, 0]} castShadow receiveShadow>
            <boxGeometry args={[h * 0.13, h * 0.045, h * 0.22]} />
            <WorldMaterial color="#4a4036" />
          </mesh>
          <mesh position={[0, h * 0.065, h * 0.015]} rotation={[0.18, 0, 0]}>
            <boxGeometry args={[h * 0.12, h * 0.025, h * 0.055]} />
            <WorldMaterial color={color} />
          </mesh>
          {/* Narrow cross-foot strap gives the simple slipper a recognisable silhouette. */}
          <mesh position={[0, h * 0.07, -h * 0.045]} rotation={[0, 0, 0]}>
            <boxGeometry args={[h * 0.12, h * 0.025, h * 0.035]} />
            <WorldMaterial color={color} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export const WORN_BOTTOMS: Partial<Record<string, ComponentType<ItemModelProps>>> = {
  sokoto: TrousersWorn,
};

export const WORN_SHOES: Partial<Record<string, ComponentType<ItemModelProps>>> = {
  slippers: ShoesWorn,
};
