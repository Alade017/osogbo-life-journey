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
/** Decorative elevated roadway; the existing road graph remains authoritative. */
function Flyover() {
  const rise = 0.32;
  const deckLength = 1.1;
  const rampRun = 0.9;
  const width = 0.48;
  const rampAngle = Math.atan2(rise, rampRun);
  const rampLength = Math.hypot(rise, rampRun);
  return (
    <group name="flyover-road-structure">
      <WorldInstances tone="concrete" items={[
        box(0, rise - 0.035, 0, deckLength, 0.07, width),
        ...[-0.38, 0.38].map((x) => box(x, (rise - 0.07) / 2, 0, 0.10, rise - 0.07, 0.27)),
      ]} />
      <WorldInstances tone="linen" items={[-1, 1].map((side) =>
        box(0, rise + 0.055, side * (width / 2 - 0.025), deckLength, 0.11, 0.05)
      )} />
      <mesh position={[0, rise + 0.006, 0]}>
        <boxGeometry args={[deckLength, 0.012, width - 0.1]} />
        <meshStandardMaterial color="#565b60" />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * (deckLength / 2 + rampRun / 2), rise / 2, 0]} rotation={[0, 0, -side * rampAngle]}>
          <mesh position={[0, -0.028, 0]}>
            <boxGeometry args={[rampLength, 0.056, width]} />
            <meshStandardMaterial color="#b9b9ae" />
          </mesh>
          <mesh position={[0, 0.006, 0]}>
            <boxGeometry args={[rampLength, 0.012, width - 0.1]} />
            <meshStandardMaterial color="#565b60" />
          </mesh>
          <WorldInstances tone="linen" items={[-1, 1].map((edge) =>
            box(0, 0.055, edge * (width / 2 - 0.025), rampLength, 0.11, 0.05)
          )} />
        </group>
      ))}
      <WorldInstances tone="linen" items={[-0.36, 0, 0.36].map((x) =>
        box(x, rise + 0.014, 0, 0.14, 0.006, 0.018)
      )} />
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
      {id === "oke-fia-flyover" ? (
        <Flyover />
      ) : id === "hair-salon-tailor" ? (
        <group name="tailoring-studio-exterior">
          <WorldInstances tone="linen" items={[box(0, 0.24, 0, 0.76, 0.48, 0.64)]} />
          <WorldInstances tone="roofLight" items={[box(0, 0.50, 0, 0.84, 0.08, 0.72)]} />
          <WorldInstances tone="glass" items={[box(-0.17, 0.23, 0.326, 0.29, 0.25, 0.018)]} />
          <WorldInstances tone="timber" items={[box(0.23, 0.19, 0.326, 0.19, 0.35, 0.018)]} />
          <WorldInstances tone="indigo" color="#225d57" items={[box(0, 0.44, 0.34, 0.78, 0.10, 0.08), box(0, 0.36, 0.40, 0.78, 0.04, 0.20)]} />
        </group>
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
      ) : id === "town-market" ? (
        <group name="building-materials-centre-exterior">
          <WorldInstances tone="concrete" items={[
            box(0, 0.04, 0, 1.78, 0.08, 1.54),
            box(0, 0.34, -0.18, 1.62, 0.60, 0.94),
          ]} />
          <WorldInstances tone="roofLight" items={[box(0, 0.67, -0.18, 1.76, 0.10, 1.06)]} />
          <WorldInstances tone="rust" items={[
            box(0, 0.48, 0.32, 1.66, 0.13, 0.08),
            box(0.55, 0.22, 0.34, 0.44, 0.36, 0.035),
          ]} color="#b57535" />
          <WorldInstances tone="glass" items={[box(-0.35, 0.29, 0.34, 0.65, 0.34, 0.035)]} />
          <WorldInstances tone="timber" items={[-0.55, -0.16, 0.23].map((x) => box(x, 0.13, 0.61, 0.28, 0.18, 0.22))} />
        </group>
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
