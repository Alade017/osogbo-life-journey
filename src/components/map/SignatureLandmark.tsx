import { bukaHall, bukaLocation, bukaPatio } from "@/game/buka-compound";
import { WorldInstances, type WorldInstance } from "../3d/WorldScene";

import { atlasMarkets } from "./atlas-parcels";
const box = (x: number, y: number, z: number, w: number, h: number, d: number): WorldInstance => ({
  position: [x, y, z],
  scale: [w, h, d],
});
const bays = Array.from(
  { length: 9 },
  (_, i) => [((i % 3) - 1) * 0.52, (Math.floor(i / 3) - 1) * 0.43] as const,
);
function SportsGround() {
  return (
    <>
      <mesh scale={[1.5, 1, 0.95]} position={[0, 0.12, 0]}>
        <cylinderGeometry args={[1.1, 1.18, 0.24, 40]} />
        <meshStandardMaterial color="#bc7960" />
      </mesh>
      <mesh scale={[1.45, 1, 0.85]} position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.9, 0.9, 0.04, 40]} />
        <meshStandardMaterial color="#466f40" />
      </mesh>
      <WorldInstances items={[box(0, 0.28, 0, 1.9, 0.02, 0.98)]} tone="cityLawn" color="#69a65b" />
      <WorldInstances
        items={[
          box(0, 0.3, 0, 0.025, 0.01, 0.98),
          box(0, 0.32, -0.5, 2, 0.05, 0.04),
          box(0, 0.32, 0.5, 2, 0.05, 0.04),
        ]}
        tone="linen"
      />
    </>
  );
}
/** A map-scale clock tower gives the junction a distinct silhouette at overview zoom. */
function OlaiyaClockTower() {
  return (
    <>
      <WorldInstances
        tone="timber"
        color="#59462f"
        items={[
          box(0, 0.08, 0, 0.9, 0.16, 0.9),
          box(0, 0.74, 0, 0.55, 0.08, 0.55),
          box(0, 1.1, 0, 0.66, 0.1, 0.66),
          box(0, 1.61, 0, 0.7, 0.1, 0.7),
        ]}
      />
      <WorldInstances
        tone="linen"
        color="#d1b285"
        items={[
          box(0, 0.19, 0, 0.72, 0.14, 0.72),
          box(0, 0.54, 0, 0.47, 0.61, 0.47),
          box(0, 0.92, 0, 0.4, 0.37, 0.4),
          box(0, 1.37, 0, 0.55, 0.47, 0.55),
        ]}
      />
      <mesh position={[0, 1.77, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[0.5, 0.3, 4]} />
        <meshStandardMaterial color="#55473d" />
      </mesh>
      {[0, 1, 2, 3].map((side) => (
        <group key={side} rotation={[0, (side * Math.PI) / 2, 0]}>
          <mesh position={[0, 1.37, 0.277]}>
            <circleGeometry args={[0.178, 28]} />
            <meshStandardMaterial color="#4e3826" />
          </mesh>
          <mesh position={[0, 1.37, 0.28]}>
            <circleGeometry args={[0.145, 28]} />
            <meshStandardMaterial color="#f4e5b8" />
          </mesh>
          <WorldInstances
            tone="timber"
            color="#4b3926"
            castShadow={false}
            items={[box(0, 1.42, 0.283, 0.02, 0.1, 0.01), box(0.04, 1.37, 0.283, 0.08, 0.02, 0.01)]}
          />
        </group>
      ))}
    </>
  );
}

function BukaLandmark() {
  return (
    <group scale={0.043} position={[-0.043, 0, 0.085]}>
      <WorldInstances tone="concrete" color="#b8ad98" items={[box(0, 0.07, 1, 31, 0.14, 22)]} />
      <WorldInstances
        tone="timber"
        color="#956b49"
        items={bukaHall.map(({ x, z, width, depth }) => box(x, 1.75, z, width, 3.5, depth))}
      />
      <WorldInstances
        tone="roofLight"
        color="#e2d7c8"
        items={bukaHall.map(({ x, z, width, depth }) =>
          box(x, 3.6, z, width + 0.25, 0.23, depth + 0.25),
        )}
      />
      <WorldInstances
        tone="glass"
        color="#616967"
        items={[
          box(-8.55, 1.65, 5.03, 6.9, 2.7, 0.1),
          box(3.1, 1.65, 1.04, 9.8, 2.7, 0.1),
          box(-4.5, 1.2, 5.08, 2.3, 2.35, 0.1),
        ]}
      />
      <WorldInstances
        tone="timber"
        color="#bd905f"
        items={Array.from({ length: 9 }, (_, i) => box(-8.1 + i * 0.87, 3.2, 6.5, 0.43, 0.16, 3.3))}
      />
      <WorldInstances
        tone="clay"
        color="#b49b78"
        items={[
          box(bukaPatio.x, 0.1, bukaPatio.z, bukaPatio.width, 0.2, bukaPatio.depth),
          box(11.5, 1.2, -4.3, 5.25, 2.2, 0.45),
        ]}
      />
      <WorldInstances
        tone="cityLawn"
        color="#728065"
        items={[
          box(-11.8, 0.38, 7, 4.8, 0.65, 1.6),
          box(2.75, 0.38, 4.45, 4.5, 0.65, 1.6),
          box(14.7, 0.38, 4, 0.65, 0.65, 3.5),
        ]}
      />
    </group>
  );
}

export function SignatureLandmark({
  id,
  position,
  cell,
}: {
  id: string;
  position: [number, number, number];
  cell: number;
}) {
  return (
    <group name={id} position={position} scale={cell}>
      {id === bukaLocation.id ? (
        <BukaLandmark />
      ) : id === "olaiya-central" ? (
        <OlaiyaClockTower />
      ) : id === "osogbo-township-stadium" ? (
        <SportsGround />
      ) : id === "osun-mall" ? (
        <>
          <WorldInstances
            items={[
              box(0, 0.35, 0, 1.85, 0.7, 1.22),
              box(-0.72, 0.22, 0.69, 0.46, 0.44, 0.4),
              box(0.72, 0.22, 0.69, 0.46, 0.44, 0.4),
            ]}
            tone="linen"
          />
          <WorldInstances items={[box(0, 0.73, 0, 1.9, 0.08, 1.28)]} tone="roofLight" />
          <WorldInstances
            items={[box(0, 0.81, 0, 1.15, 0.13, 0.56), box(0, 0.37, 0.62, 1.6, 0.38, 0.04)]}
            tone="glass"
          />
        </>
      ) : atlasMarkets.has(id) ? (
        <>
          <WorldInstances items={[box(0, 0.035, 0, 1.78, 0.07, 1.54)]} tone="clay" />
          <WorldInstances
            items={bays.map(([x, z]) => box(x, 0.16, z, 0.35, 0.28, 0.24))}
            tone="timber"
          />
          {["#b55d41", "#dfae58", "#407c70"].map((color, row) => (
            <WorldInstances
              key={color}
              items={bays
                .slice(row * 3, row * 3 + 3)
                .map(([x, z]) => box(x, 0.37, z, 0.47, 0.12, 0.33))}
              tone="rust"
              color={color}
            />
          ))}
        </>
      ) : (
        <>
          <WorldInstances items={[box(0, 0.04, 0, 1.75, 0.08, 1.35)]} tone="concrete" />
          <WorldInstances
            items={[
              box(0, 0.4, -0.45, 1.72, 0.12, 0.35),
              box(-0.7, 0.22, -0.45, 0.09, 0.36, 0.09),
              box(0.7, 0.22, -0.45, 0.09, 0.36, 0.09),
            ]}
            tone="indigo"
          />
          <WorldInstances
            items={[-0.56, 0, 0.56].map((x) => box(x, 0.18, 0.18, 0.29, 0.26, 0.64))}
            tone="rust"
            color="#e3a735"
          />
          <WorldInstances
            items={[-0.56, 0, 0.56].map((x) => box(x, 0.32, 0.3, 0.24, 0.04, 0.19))}
            tone="glass"
          />
        </>
      )}
    </group>
  );
}
