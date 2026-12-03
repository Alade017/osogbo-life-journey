import type { ReactNode } from "react";
import { BONE } from "./humanoid-pose";

/**
 * Worn accessories for the single `accessory` equipment slot. Each model is centred on its own
 * origin. ATTACHMENTS places it on a body bone, with an offset in that bone's local space.
 */

const dark = { color: "#15171c", roughness: 0.2, metalness: 0.3 } as const;
const metal = { color: "#9aa0a8", roughness: 0.35, metalness: 0.7 } as const;
const leather = { color: "#7a4a2b", roughness: 0.7 } as const;
const beadColours = ["#c8452f", "#f1e3b8", "#2f6f4e", "#e0a526"] as const;

export function SunglassesWorn() {
  return (
    <group>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.034, 0, 0]}>
          <boxGeometry args={[0.034, 0.016, 0.008]} />
          <meshStandardMaterial {...dark} />
        </mesh>
      ))}
      <mesh>
        <boxGeometry args={[0.03, 0.005, 0.006]} />
        <meshStandardMaterial {...dark} />
      </mesh>
    </group>
  );
}

export function WristwatchWorn() {
  return (
    <group>
      {/* Strap lies flat around the wrist, with the face on the outside of the arm. */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.024, 0.005, 8, 20]} />
        <meshStandardMaterial {...leather} />
      </mesh>
      <mesh position={[0.02, 0, 0]}>
        <boxGeometry args={[0.012, 0.026, 0.026]} />
        <meshStandardMaterial {...metal} />
      </mesh>
    </group>
  );
}

export function BangleWorn() {
  return (
    <mesh rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[0.027, 0.006, 10, 24]} />
      <meshStandardMaterial color="#c9a14a" roughness={0.3} metalness={0.8} />
    </mesh>
  );
}

export function BeadedBraceletWorn() {
  return (
    <group>
      {Array.from({ length: 10 }, (_, i) => {
        const angle = (i * 2 * Math.PI) / 10;
        return (
          <mesh key={i} position={[Math.sin(angle) * 0.028, 0, Math.cos(angle) * 0.028]}>
            <sphereGeometry args={[0.0075, 8, 6]} />
            <meshStandardMaterial color={beadColours[i % beadColours.length]!} roughness={0.5} />
          </mesh>
        );
      })}
    </group>
  );
}

export function HandbagWorn() {
  return (
    <group>
      {/* Handle arcs over the top and is held in the hand. */}
      <mesh position={[0, 0.03, 0]}>
        <torusGeometry args={[0.03, 0.004, 8, 16, Math.PI]} />
        <meshStandardMaterial {...leather} />
      </mesh>
      <mesh position={[0, -0.04, 0]}>
        <boxGeometry args={[0.1, 0.09, 0.04]} />
        <meshStandardMaterial {...leather} />
      </mesh>
      <mesh position={[0, -0.005, 0.021]}>
        <boxGeometry args={[0.1, 0.02, 0.004]} />
        <meshStandardMaterial color="#5a3620" roughness={0.6} />
      </mesh>
    </group>
  );
}

export function BeadedNecklaceWorn() {
  const beads = Array.from({ length: 13 }, (_, i) => {
    const angle = -0.7 * Math.PI + (i * 1.4 * Math.PI) / 12;
    return { angle, colour: beadColours[i % beadColours.length]! };
  });
  return (
    <group>
      {beads.map(({ angle, colour }, i) => (
        <mesh key={i} position={[Math.sin(angle) * 0.042, 0, Math.cos(angle) * 0.042]}>
          <sphereGeometry args={[0.0075, 8, 6]} />
          <meshStandardMaterial color={colour} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

export type WornAttachment = { bone: string; offset: readonly [number, number, number]; node: () => ReactNode };

/** Accessory slug to the bone and offset that carry it. Keys are inventory_items.slug values. */
export const WORN_ATTACHMENTS: Partial<Record<string, WornAttachment>> = {
  sunglasses: { bone: BONE.head, offset: [0, 0.06, 0.05], node: () => <SunglassesWorn /> },
  wristwatch: { bone: BONE.lHand, offset: [0, 0.03, 0], node: () => <WristwatchWorn /> },
  bangle: { bone: BONE.lHand, offset: [0, 0.03, 0], node: () => <BangleWorn /> },
  beaded_bracelet: { bone: BONE.lHand, offset: [0, 0.03, 0], node: () => <BeadedBraceletWorn /> },
  handbag: { bone: BONE.lHand, offset: [0, -0.02, 0.02], node: () => <HandbagWorn /> },
  beaded_necklace: { bone: BONE.neck, offset: [0, 0.025, 0], node: () => <BeadedNecklaceWorn /> },
};
