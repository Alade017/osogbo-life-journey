import type { ReactNode } from "react";
import { WorldMaterial } from "@/components/3d/WorldScene";
import { olaiyaVulcanizerTireCenterOffset } from "@/game/neighborhood-geometry";

type OlaiyaStreetArchitectureProps = {
  id: string;
  position: [number, number, number];
  width: number;
  depth: number;
};

/**
 * Purpose-built Olaiya street fixtures. All dimensions are derived from the authored
 * obstacle footprint so the visual scene stays aligned with movement/collision data.
 */
export function OlaiyaStreetArchitecture({
  id,
  position,
  width,
  depth,
}: OlaiyaStreetArchitectureProps) {
  const w = Math.max(width, 0.8);
  const d = Math.max(depth, 0.8);
  const post = Math.min(0.12, w * 0.035, d * 0.035);
  const canopyHeight = 2.55;
  const canopyDepth = Math.min(d * 0.72, 2.2);
  const vulcanizerTireOffset = olaiyaVulcanizerTireCenterOffset(d) ?? 0;

  let architecture: ReactNode = null;

  switch (id) {
    case "olaiya-fuel-pumps":
      architecture = (
        <group>
          <mesh position={[0, canopyHeight, 0]} castShadow>
            <boxGeometry args={[w * 0.92, 0.14, d * 0.78]} />
            <WorldMaterial tone="accent" />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * w * 0.38, canopyHeight / 2, 0]} castShadow>
              <boxGeometry args={[post, canopyHeight, post]} />
              <WorldMaterial tone="metal" />
            </mesh>
          ))}
          {[-0.24, 0.24].map((side) => (
            <group key={side} position={[side * w * 0.2, 0, 0]}>
              <mesh position={[0, 0.58, 0]} castShadow>
                <boxGeometry args={[0.42, 1.05, 0.34]} />
                <WorldMaterial tone="linen" />
              </mesh>
              <mesh position={[0, 0.95, 0.176]}>
                <boxGeometry args={[0.24, 0.24, 0.025]} />
                <WorldMaterial tone="sign" />
              </mesh>
              <mesh position={[0.16, 0.42, 0.2]}>
                <boxGeometry args={[0.035, 0.48, 0.035]} />
                <WorldMaterial tone="metal" />
              </mesh>
            </group>
          ))}
        </group>
      );
      break;
    case "olaiya-vulcanizer":
      architecture = (
        <group>
          <mesh position={[0, 0.62, 0]} castShadow>
            <boxGeometry args={[w * 0.82, 1.24, d * 0.62]} />
            <WorldMaterial tone="wall" />
          </mesh>
          <mesh position={[0, 1.3, 0.01]}>
            <boxGeometry args={[w * 0.9, 0.12, d * 0.7]} />
            <WorldMaterial tone="roof" />
          </mesh>
          {[-1, 1].map((side) => (
            <group key={side} position={[side * w * 0.28, 0.38, vulcanizerTireOffset]}>
              {[0, 1].map((layer) => (
                <mesh key={layer} position={[0, layer * 0.42, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.27, 0.085, 8, 16]} />
                  <WorldMaterial tone="slate" />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      );
      break;
    case "olaiya-atm":
      architecture = (
        <group>
          <mesh position={[0, 1.15, 0]} castShadow>
            <boxGeometry args={[w * 0.82, 2.3, d * 0.82]} />
            <WorldMaterial tone="concrete" />
          </mesh>
          <mesh position={[0, 0.9, d * 0.425]}>
            <boxGeometry args={[w * 0.36, 0.92, 0.08]} />
            <WorldMaterial tone="slate" />
          </mesh>
          <mesh position={[0, 1.12, d * 0.47]}>
            <boxGeometry args={[w * 0.24, 0.22, 0.025]} />
            <WorldMaterial tone="glass" />
          </mesh>
          <mesh position={[0, 2.38, 0]}>
            <boxGeometry args={[w * 0.9, 0.16, d * 0.9]} />
            <WorldMaterial tone="sign" />
          </mesh>
        </group>
      );
      break;
    case "olaiya-adire-vats":
      architecture = (
        <group>
          {[-0.25, 0.25].map((side) => (
            <group key={side} position={[side * w * 0.25, 0, 0]}>
              <mesh position={[0, 0.38, 0]} castShadow>
                <cylinderGeometry args={[0.48, 0.44, 0.76, 16, 1, true]} />
                <WorldMaterial tone="concrete" />
              </mesh>
              <mesh position={[0, 0.72, 0]}>
                <cylinderGeometry args={[0.43, 0.43, 0.035, 16]} />
                <WorldMaterial tone="indigo" />
              </mesh>
            </group>
          ))}
        </group>
      );
      break;
    case "olaiya-adire-racks":
      architecture = (
        <group>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * w * 0.36, 1.05, 0]} castShadow>
              <boxGeometry args={[post, 2.1, post]} />
              <WorldMaterial tone="timber" />
            </mesh>
          ))}
          <mesh position={[0, 2.02, 0]} castShadow>
            <boxGeometry args={[w * 0.82, 0.1, post]} />
            <WorldMaterial tone="timber" />
          </mesh>
          {[-0.25, 0, 0.25].map((side, index) => (
            <mesh key={side} position={[side * w, 1.05, d * 0.06]}>
              <boxGeometry args={[w * 0.2, 1.55, 0.035]} />
              <WorldMaterial tone={index === 1 ? "indigo" : "accent"} />
            </mesh>
          ))}
        </group>
      );
      break;
    case "olaiya-market-stalls":
      architecture = (
        <group>
          <mesh position={[0, 1.55, 0]} castShadow>
            <boxGeometry args={[w * 0.92, 0.12, canopyDepth]} />
            <WorldMaterial tone="accent" />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * w * 0.4, 0.76, 0]} castShadow>
              <boxGeometry args={[post, 1.52, post]} />
              <WorldMaterial tone="timber" />
            </mesh>
          ))}
          <mesh position={[0, 0.58, d * 0.08]} castShadow>
            <boxGeometry args={[w * 0.78, 0.12, d * 0.34]} />
            <WorldMaterial tone="timber" />
          </mesh>
          {[-0.25, 0, 0.25].map((side, index) => (
            <mesh key={side} position={[side * w, 0.76, d * 0.1]}>
              <boxGeometry args={[0.24, 0.28, 0.22]} />
              <WorldMaterial tone={index === 0 ? "accent" : index === 1 ? "sign" : "foliage"} />
            </mesh>
          ))}
        </group>
      );
      break;
    case "olaiya-transit":
      architecture = (
        <group>
          <mesh position={[0, 2.15, 0]} castShadow>
            <boxGeometry args={[w * 0.94, 0.14, d * 0.78]} />
            <WorldMaterial tone="roof" />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * w * 0.4, 1.05, 0]} castShadow>
              <boxGeometry args={[post, 2.1, post]} />
              <WorldMaterial tone="metal" />
            </mesh>
          ))}
          <mesh position={[0, 0.58, -d * 0.18]} castShadow>
            <boxGeometry args={[w * 0.64, 0.12, d * 0.22]} />
            <WorldMaterial tone="timber" />
          </mesh>
          <mesh position={[0, 1.62, d * 0.3]}>
            <boxGeometry args={[w * 0.62, 0.42, 0.08]} />
            <WorldMaterial tone="sign" />
          </mesh>
        </group>
      );
      break;
  }

  return architecture ? <group position={position}>{architecture}</group> : null;
}
