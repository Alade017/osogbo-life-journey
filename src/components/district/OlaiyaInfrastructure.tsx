import { useMemo } from "react";
import { roadFrame, type DistrictLayout } from "@/game/districts/district-layout";
import { InstancedParts } from "@/components/district/district-kit";
import { busParts, kekeParts } from "@/components/district/district-builders";

const ASPHALT = "#555b60";
const CONCRETE = "#b9ad96";
const ISLAND_GREEN = "#66884c";
const RAIL = "#aab2b8";

/** Blueprint-specific physical infrastructure for Olaiya's central interchange and transit bays. */
export function OlaiyaInfrastructure({ layout }: { layout: DistrictLayout }) {
  const flyoverYaw = useMemo(
    () => roadFrame(layout.roads.find((road) => road.id === "gbongan-osogbo-road") ?? {
      id: "fallback",
      axis: "horizontal",
      offsetM: 0,
      widthM: 16,
      kind: "arterial",
    }).yaw,
    [layout.roads],
  );
  const transitVehicles = useMemo(
    () => [
      ...busParts(-24, 148, 0, "#e3b542"),
      ...busParts(0, 148, 0, "#43845c"),
      ...busParts(24, 148, 0, "#e3b542"),
      ...kekeParts(-29, 116, Math.PI, "#e3b542"),
      ...kekeParts(29, 116, Math.PI, "#43845c"),
    ],
    [],
  );

  return (
    <group>
      {/* Ground-level roundabout: asphalt circulation ring and a raised planted centre island. */}
      <mesh position={[0, 0.075, 0]} receiveShadow>
        <cylinderGeometry args={[34, 34, 0.12, 64]} />
        <meshStandardMaterial color={ASPHALT} roughness={0.94} />
      </mesh>
      <mesh position={[0, 0.17, 0]} receiveShadow>
        <cylinderGeometry args={[14, 14, 0.3, 48]} />
        <meshStandardMaterial color={ISLAND_GREEN} roughness={1} />
      </mesh>
      <mesh position={[0, 0.34, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[14.4, 0.55, 8, 48]} />
        <meshStandardMaterial color={CONCRETE} />
      </mesh>

      {/* Elevated flyover follows the northwest–southeast arterial across the junction. */}
      <group position={[0, 5.6, 0]} rotation={[0, flyoverYaw, 0]}>
        <mesh receiveShadow castShadow>
          <boxGeometry args={[188, 1.2, 15]} />
          <meshStandardMaterial color={ASPHALT} roughness={0.9} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[0, 1.05, side * 7.2]} castShadow>
            <boxGeometry args={[188, 0.9, 0.45]} />
            <meshStandardMaterial color={RAIL} metalness={0.35} roughness={0.65} />
          </mesh>
        ))}
        {[-72, 72].map((x) => (
          <mesh key={x} position={[x, -3.1, 0]} castShadow>
            <boxGeometry args={[2.2, 6.2, 2.2]} />
            <meshStandardMaterial color={CONCRETE} />
          </mesh>
        ))}
        {Array.from({ length: 20 }, (_, i) => (
          <mesh key={i} position={[-88 + i * 9.2, 0.68, 0]}>
            <boxGeometry args={[3.4, 0.035, 0.22]} />
            <meshStandardMaterial color="#f4efe2" />
          </mesh>
        ))}
      </group>

      {/* Dedicated commuter terminal south of the interchange: separate Korope and Keke bays. */}
      <group position={[0, 0, 132]}>
        <mesh position={[0, 0.08, 0]} receiveShadow>
          <boxGeometry args={[88, 0.16, 52]} />
          <meshStandardMaterial color={CONCRETE} roughness={0.95} />
        </mesh>
        {[-1, 0, 1].map((lane) => (
          <group key={lane} position={[lane * 24, 0, 0]}>
            <mesh position={[0, 0.17, 0]} receiveShadow>
              <boxGeometry args={[19, 0.04, 37]} />
              <meshStandardMaterial color={ASPHALT} />
            </mesh>
            {[-1, 1].map((side) => (
              <mesh key={side} position={[side * 8.8, 2.3, -5]} castShadow>
                <boxGeometry args={[0.35, 4.6, 0.35]} />
                <meshStandardMaterial color={RAIL} />
              </mesh>
            ))}
            <mesh position={[0, 4.65, -5]} castShadow>
              <boxGeometry args={[19, 0.35, 12]} />
              <meshStandardMaterial color="#1f5f9a" />
            </mesh>
            <mesh position={[0, 0.24, 18]}>
              <boxGeometry args={[17, 0.04, 0.35]} />
              <meshStandardMaterial color="#f7f1df" />
            </mesh>
          </group>
        ))}
        <InstancedParts parts={transitVehicles} />
      </group>
    </group>
  );
}
