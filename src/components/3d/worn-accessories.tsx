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

const gold = { color: "#c9a14a", roughness: 0.3, metalness: 0.8 } as const;
const pearl = { color: "#f4efe4", roughness: 0.25, metalness: 0.05 } as const;
const navy = { color: "#2a3a62", roughness: 0.85 } as const;
const cream = { color: "#efe6cf", roughness: 0.9 } as const;
const gem = { color: "#2f56a8", roughness: 0.15, metalness: 0.2 } as const;

/** Two small gold hoops, one at each ear. */
export function HoopEarringsWorn() {
  return (
    <group>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.06, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.016, 0.0022, 8, 22]} />
          <meshStandardMaterial {...gold} />
        </mesh>
      ))}
    </group>
  );
}

/** Chandelier drops: a gold stud with a pearl and blue bead drop at each ear. */
export function ChandelierEarringsWorn() {
  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.06, 0, 0]}>
          <mesh position={[0, 0.006, 0]}>
            <sphereGeometry args={[0.004, 8, 6]} />
            <meshStandardMaterial {...gold} />
          </mesh>
          <mesh position={[0, -0.012, 0]}>
            <sphereGeometry args={[0.0055, 10, 8]} />
            <meshStandardMaterial {...pearl} />
          </mesh>
          <mesh position={[0, -0.026, 0]}>
            <sphereGeometry args={[0.0045, 8, 6]} />
            <meshStandardMaterial {...gem} />
          </mesh>
          <mesh position={[0, -0.04, 0]}>
            <sphereGeometry args={[0.0055, 10, 8]} />
            <meshStandardMaterial {...pearl} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Two fine gold chains that hang at different lengths around the neck. */
export function LayeredChainWorn() {
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.012, 0.005]}>
        <torusGeometry args={[0.03, 0.0014, 6, 40, Math.PI * 1.1]} />
        <meshStandardMaterial {...gold} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.02, 0.006]}>
        <torusGeometry args={[0.036, 0.0014, 6, 40, Math.PI * 1.1]} />
        <meshStandardMaterial {...gold} />
      </mesh>
    </group>
  );
}

/** A gold chain with a round locket resting at the front of the chest. */
export function LocketWorn() {
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.032, 0.0014, 6, 40, Math.PI * 1.1]} />
        <meshStandardMaterial {...gold} />
      </mesh>
      <mesh position={[0, -0.034, 0.03]} rotation={[0.3, 0, 0]}>
        <cylinderGeometry args={[0.0075, 0.0075, 0.004, 20]} />
        <meshStandardMaterial {...gold} />
      </mesh>
    </group>
  );
}

/** A gold band with a blue gem, worn on the hand. */
export function GemRingWorn() {
  return (
    <group>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.012, 0.0032, 8, 20]} />
        <meshStandardMaterial {...gold} />
      </mesh>
      <mesh position={[0, 0.0155, 0]}>
        <sphereGeometry args={[0.0055, 10, 8]} />
        <meshStandardMaterial {...gem} />
      </mesh>
    </group>
  );
}

/** Cream padded headband with a jewelled cluster above each ear. */
export function PaddedHeadbandWorn() {
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.05, 0.008, 10, 40, Math.PI * 1.25]} />
        <meshStandardMaterial {...cream} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.035, 0.006, 0.045]}>
          <sphereGeometry args={[0.007, 10, 8]} />
          <meshStandardMaterial {...pearl} />
        </mesh>
      ))}
    </group>
  );
}

/** A pair of gold hair clips with pearls, set at the side of the head. */
export function HairClipsWorn() {
  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.05, 0.0, 0.0]} rotation={[0, side * 0.3, 0]}>
          <mesh>
            <boxGeometry args={[0.014, 0.005, 0.007]} />
            <meshStandardMaterial {...gold} />
          </mesh>
          <mesh position={[0, 0.006, 0]}>
            <sphereGeometry args={[0.0025, 8, 6]} />
            <meshStandardMaterial {...pearl} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Navy scrunchie that sits at the back of the head, where a ponytail would gather. */
export function ScrunchieWorn() {
  return (
    <mesh rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[0.013, 0.0045, 10, 24]} />
      <meshStandardMaterial {...navy} />
    </mesh>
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
  hoop_earrings: { bone: BONE.head, offset: [0, 0.085, 0], node: () => <HoopEarringsWorn /> },
  chandelier_earrings: { bone: BONE.head, offset: [0, 0.085, 0], node: () => <ChandelierEarringsWorn /> },
  layered_chain: { bone: BONE.neck, offset: [0, 0.025, 0], node: () => <LayeredChainWorn /> },
  locket_necklace: { bone: BONE.neck, offset: [0, 0.025, 0], node: () => <LocketWorn /> },
  gem_ring: { bone: BONE.rHand, offset: [0, -0.05, 0.01], node: () => <GemRingWorn /> },
  padded_headband: { bone: BONE.head, offset: [0, 0.09, 0], node: () => <PaddedHeadbandWorn /> },
  hair_clips: { bone: BONE.head, offset: [0, 0.07, 0], node: () => <HairClipsWorn /> },
  scrunchie: { bone: BONE.head, offset: [0, 0.05, -0.07], node: () => <ScrunchieWorn /> },
};
