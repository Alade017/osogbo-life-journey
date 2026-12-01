import type { ShowroomLayout } from "@/game/showroom-navigation";

type Point = [number, number, number];

/** Solid box with a plain colour; the upper floor does not need the ground-floor tone system. */
function Solid({
  at,
  size,
  color,
  rough = 0.7,
}: {
  at: Point;
  size: Point;
  color: string;
  rough?: number;
}) {
  return (
    <mesh position={at} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={rough} />
    </mesh>
  );
}

function GlassPane({ at, size }: { at: Point; size: Point }) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color="#b6d7df"
        transparent
        opacity={0.22}
        roughness={0.18}
        depthWrite={false}
      />
    </mesh>
  );
}

const NAVY = "#16225c";
const NAVY_WALL = "#28345e";
const SLAB = "#4a5263";
const BRASS = "#f2b21c";
const LEATHER = "#2b3a63";
const DESK = "#8b6b4a";

/**
 * Front of the first floor, seen above the ground-floor glass: a deep navy band with
 * a glass strip, and a brass rail along the top edge.
 */
export function ApexUpperFacade({ layout }: { layout: ShowroomLayout }) {
  const front = layout.depth / 2;
  return (
    <group name="apex-upper-facade">
      <GlassPane at={[0, 6.1, front + 0.05]} size={[layout.width - 1.6, 2.9, 0.06]} />
      <Solid at={[0, 4.15, front + 0.12]} size={[layout.width + 0.2, 0.3, 0.3]} color={NAVY} />
      {[-1, 0, 1].map((side) => (
        <Solid
          key={side}
          at={[side * ((layout.width - 1.6) / 2), 6.1, front + 0.1]}
          size={[0.14, 2.9, 0.12]}
          color={NAVY}
        />
      ))}
    </group>
  );
}

/**
 * First-floor finance and VIP level over the front 14 metres of the showroom, next to the
 * entrance: finance offices on the left, a VIP lounge with a glass balustrade overlooking
 * the atrium, and a parts bay on the right. It sits above head height, so it does not block
 * the walking route.
 */
export function ApexMezzanine({ layout }: { layout: ShowroomLayout }) {
  const front = layout.depth / 2;
  const inner = front - 14; // balustrade line, facing the showroom
  const halfWidth = layout.width / 2;
  const span = layout.width;
  const midZ = (inner + front) / 2;
  const officeSplit = front - 7;
  return (
    <group name="apex-mezzanine">
      <Solid at={[0, 4.05, midZ]} size={[span, 0.1, front - inner]} color={SLAB} />
      <GlassPane at={[0, 4.95, inner]} size={[span, 1.7, 0.05]} />
      <Solid at={[0, 5.8, inner]} size={[span, 0.06, 0.08]} color={BRASS} />

      {/* Partitions: two finance offices on the left */}
      <Solid at={[-2.5, 6.05, midZ]} size={[0.15, 3.9, front - inner]} color={NAVY_WALL} />
      <Solid at={[-5.25, 6.05, officeSplit]} size={[5.5, 3.9, 0.15]} color={NAVY_WALL} />

      {/* Finance offices: a desk and chair in each */}
      <Solid at={[-5.5, 4.5, front - 11]} size={[2, 0.08, 0.9]} color={DESK} />
      <Solid at={[-5.5, 4.2, front - 10.3]} size={[0.5, 0.5, 0.5]} color={LEATHER} />
      <Solid at={[-5.5, 4.5, front - 4]} size={[2, 0.08, 0.9]} color={DESK} />
      <Solid at={[-5.5, 4.2, front - 3.3]} size={[0.5, 0.5, 0.5]} color={LEATHER} />

      {/* VIP lounge: sofa, back rest and coffee table, facing the balustrade */}
      <Solid at={[1.5, 4.3, inner + 2.5]} size={[2.6, 0.5, 0.9]} color={LEATHER} />
      <Solid at={[1.5, 4.8, inner + 2.1]} size={[2.6, 0.6, 0.25]} color={LEATHER} />
      <Solid at={[1.5, 4.25, inner + 4]} size={[1.2, 0.36, 0.6]} color={DESK} />

      {/* Parts bay: tall shelving on the right wall */}
      <Solid
        at={[halfWidth - 0.7, 5.6, midZ]}
        size={[0.5, 2.6, front - inner - 1]}
        color="#2a3142"
      />
      {[4.6, 5.3, 6.0].map((y) => (
        <Solid
          key={y}
          at={[halfWidth - 0.7, y, midZ]}
          size={[0.56, 0.05, front - inner - 1]}
          color={BRASS}
          rough={0.4}
        />
      ))}
    </group>
  );
}

/**
 * Rear service bay: a roller-shuttered workshop on the back wall with twin-post lifts, a tool
 * chest and a diagnostics station. The props sit beyond the last display bay and beside the
 * reception, so they do not overlap the walking route.
 */
export function ApexServiceBay({ layout }: { layout: ShowroomLayout }) {
  const back = -layout.depth / 2;
  return (
    <group name="apex-service-bay">
      <Solid at={[-4.5, 1.6, back + 0.15]} size={[3.6, 3.2, 0.12]} color="#5b6474" rough={0.5} />
      {[-6, -3].map((x) => (
        <Solid key={x} at={[x, 0.35, back + 3]} size={[0.5, 0.7, 4.2]} color="#3a414d" />
      ))}
      <Solid at={[-7.2, 0.6, back + 2]} size={[0.8, 1.2, 1.6]} color="#b8322a" />
      <Solid at={[-1.5, 0.9, back + 3]} size={[0.9, 1.8, 0.6]} color="#2a3142" />
    </group>
  );
}
