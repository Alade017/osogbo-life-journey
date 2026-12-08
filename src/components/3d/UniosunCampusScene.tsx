import { useMemo } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Shape, Vector3 } from "three";
import { CanvasLabel } from "./CanvasLabel";
import { WorldInstances, WorldTrees, type WorldInstance } from "./WorldScene";
import {
  campusBuildings,
  campusBuses,
  campusFloorHeight,
  campusFurniture,
  campusGardenRadius,
  campusPassages,
  campusStops,
  campusTrees,
  uniosunCampus,
  type CampusArea,
  type CampusFurniture,
  type CampusInterior,
  type CampusPassage,
  type CampusStop,
} from "@/game/uniosun-campus";
import type { WalkPoint } from "@/game/grid-walk-path";

type XYZ = [number, number, number];
const green = "#28765e";
const darkGreen = "#235744";
const warmWhite = "#f0e2c3";
const concrete = "#d1d7d6";
const glass = "#487c81";
const blue = "#283e53";
const wood = "#996344";

function block(position: XYZ, scale: XYZ, rotation = 0, roll = 0): WorldInstance {
  return { position, scale, rotation, roll };
}

function Blocks({ items, color }: { items: WorldInstance[]; color: string }) {
  return <WorldInstances items={items} color={color} tone="wall" castShadow={false} />;
}

function onTap(event: ThreeEvent<MouseEvent>, action: () => void) {
  event.stopPropagation();
  if (event.delta < 6) action();
}

function Pin({
  point,
  height,
  selected,
  action,
}: {
  point: WalkPoint;
  height: number;
  selected?: boolean;
  action: () => void;
}) {
  return (
    <mesh
      position={[point[0], height + 0.064, point[1]]}
      rotation={[-Math.PI / 2, 0, 0]}
      onClick={(event) => onTap(event, action)}
    >
      <ringGeometry args={[0.11, 0.43, 24]} />
      <meshBasicMaterial color={selected ? "#76f3b9" : "#ffe2a0"} />
    </mesh>
  );
}

function Entrance({ x, z, onEnter }: { x: number; z: number; onEnter: () => void }) {
  return (
    <mesh position={[x, 1.3, z + 0.07]} onClick={(event) => onTap(event, onEnter)}>
      <boxGeometry args={[2.45, 2.6, 0.12]} />
      <meshStandardMaterial color={glass} metalness={0.16} roughness={0.42} />
    </mesh>
  );
}

function SenateExterior({ onEnter }: { onEnter: () => void }) {
  const { x, z, width, depth, doorZ } = campusBuildings.senate;
  const roof = useMemo(() => {
    const gable = new Shape();
    gable.moveTo(-depth / 2 - 0.35, 0);
    gable.lineTo(0, 2.25);
    gable.lineTo(depth / 2 + 0.35, 0);
    gable.closePath();
    return gable;
  }, [depth]);
  return (
    <group>
      <Blocks
        color={warmWhite}
        items={[
          block([x, 3.7, z], [width, 7.4, depth]),
          block([x, 3, doorZ - 0.15], [8.3, 6, 0.5]),
          block([x, 0.07, doorZ + 0.25], [8.5, 0.14, 1.3]),
          ...[-3.5, -2.1, 2.1, 3.5].map((dx) =>
            block([x + dx, 2.1, doorZ + 0.55], [0.35, 4.2, 0.38]),
          ),
        ]}
      />
      <Blocks
        color={darkGreen}
        items={[
          block([x, 4.35, doorZ + 0.25], [8.4, 0.3, 1.7]),
          block([x, 7.4, z], [width + 0.8, 0.18, depth + 0.75]),
          block([x, 3.5, doorZ + 0.2], [5, 0.7, 0.21]),
        ]}
      />
      <mesh position={[x - width / 2 - 0.35, 7.48, z]} rotation={[0, Math.PI / 2, 0]}>
        <extrudeGeometry args={[roof, { depth: width + 0.7, bevelEnabled: false }]} />
        <meshStandardMaterial color={green} roughness={0.84} />
      </mesh>
      <Blocks
        color={glass}
        items={[1.45, 5.8].flatMap((y) =>
          [-7.6, -5.2, 5.2, 7.6].map((dx) => block([x + dx, y, doorZ + 0.06], [1.45, 1.36, 0.12])),
        )}
      />
      <Entrance x={x} z={doorZ + 0.13} onEnter={onEnter} />
      <CanvasLabel position={[x, 3.51, doorZ + 0.32]} text="SENATE BUILDING" fontSize={0.9} />
    </group>
  );
}

function EngineeringExterior({ onEnter }: { onEnter: () => void }) {
  const { x, width, depth, doorZ } = campusBuildings.engineering;
  const curvedFront = (at: number) => doorZ - 2.25 * Math.sin((at / width) * Math.PI * 2) ** 2;
  const shape = useMemo(() => {
    const footprint = new Shape();
    footprint.moveTo(-width / 2, doorZ - depth);
    for (let i = 0; i <= 44; i++) {
      const at = -width / 2 + (i * width) / 44;
      footprint.lineTo(at, doorZ - 2.25 * Math.sin((at / width) * Math.PI * 2) ** 2);
    }
    footprint.lineTo(width / 2, doorZ - depth);
    footprint.closePath();
    return footprint;
  }, [width, depth, doorZ]);
  return (
    <group>
      <mesh position={[x, 8.15, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <extrudeGeometry args={[shape, { depth: 8.15, bevelEnabled: false }]} />
        <meshStandardMaterial color={glass} metalness={0.18} roughness={0.39} />
      </mesh>
      {[1.4, 3.1, 4.8, 6.5, 8.35].map((height) => (
        <mesh key={height} position={[x, height, 0.38]} rotation={[Math.PI / 2, 0, 0]}>
          <extrudeGeometry args={[shape, { depth: 0.27, bevelEnabled: false }]} />
          <meshStandardMaterial color={concrete} />
        </mesh>
      ))}
      <Blocks
        color={blue}
        items={Array.from({ length: 21 }, (_, i) => {
          const at = -9 + 0.9 * i;
          return block([x + at, 4.1, curvedFront(at) + 0.025], [0.047, 8, 0.055]);
        })}
      />
      <Blocks color={concrete} items={[block([x + 8.5, 4.76, doorZ - 6.05], [1.8, 9.5, 7.8])]} />
      <Blocks color={darkGreen} items={[block([x, 2.99, doorZ + 0.38], [7.4, 0.63, 0.14])]} />
      <Entrance x={x} z={doorZ + 0.39} onEnter={onEnter} />
      <CanvasLabel
        position={[x, 3.0, doorZ + 0.48]}
        text="SET & ENGINEERING COMPLEX"
        fontSize={1.18}
      />
    </group>
  );
}

function Grounds({ onPassage }: { onPassage: (passage: CampusPassage) => void }) {
  const [senateDoor, engineeringDoor] = campusPassages.grounds;
  return (
    <>
      <Blocks color="#bdcaaa" items={[block([0, -0.14, 1.5], [45.5, 0.24, 34.5])]} />
      <Blocks
        color="#ded9c7"
        items={[
          block([0, -0.018, 5.5], [41, 0.05, 16]),
          block([0, 0.018, 12], [6.5, 0.035, 12]),
          block([0, 0.017, -0.3], [34, 0.045, 4]),
        ]}
      />
      <Blocks
        color="#636b68"
        items={[
          block([0, -0.004, 15.8], [38.5, 0.05, 4.4]),
          block([-14.5, 0.008, 12.7], [6, 0.033, 6]),
          block([16, 0.008, 12.3], [5, 0.033, 6]),
        ]}
      />
      <SenateExterior onEnter={() => senateDoor && onPassage(senateDoor)} />
      <EngineeringExterior onEnter={() => engineeringDoor && onPassage(engineeringDoor)} />
      <mesh position={[0, 0.11, 6]}>
        <cylinderGeometry args={[campusGardenRadius, campusGardenRadius, 0.24, 48]} />
        <meshStandardMaterial color={darkGreen} />
      </mesh>
      <mesh position={[0, 0.24, 6]}>
        <cylinderGeometry args={[2.15, 2.15, 0.08, 48]} />
        <meshStandardMaterial color={warmWhite} />
      </mesh>
      <Blocks
        color={warmWhite}
        items={[
          ...[-1.2, 0, 1.2].map((x) => block([x, 2.12, 6], [0.07, 3.85, 0.07])),
          block([-5.3, 1.9, 16], [1.1, 3.8, 1.3]),
          block([5.3, 1.9, 16], [1.1, 3.8, 1.3]),
          ...Array.from({ length: 21 }, (_, i) => {
            const angle = (i * Math.PI) / 20;
            return block(
              [Math.cos(angle) * 5.3, 3.55 + Math.sin(angle) * 2.2, 16],
              [0.86, 0.68, 0.66],
              0,
              Math.atan2(2.2 * Math.cos(angle), -5.3 * Math.sin(angle)),
            );
          }),
        ]}
      />
      <Blocks
        color={green}
        items={[
          block([-1.08, 3.74, 6], [0.31, 0.6, 0.035]),
          block([-0.42, 3.74, 6], [0.31, 0.6, 0.035]),
          block([0.47, 3.74, 6], [0.88, 0.56, 0.035]),
          block([1.65, 3.74, 6], [0.88, 0.56, 0.035]),
          block([0, 5.45, 16.37], [4.2, 0.62, 0.22]),
          ...campusBuses.map(({ x, z, width, depth }) => block([x, 0.73, z], [width, 0.5, depth])),
        ]}
      />
      <Blocks
        color="#f5f2dd"
        items={[
          block([-0.75, 3.74, 6], [0.35, 0.6, 0.035]),
          ...campusBuses.map(({ x, z, width, depth }) => block([x, 1.42, z], [width, 0.93, depth])),
        ]}
      />
      <Blocks
        color={glass}
        items={campusBuses.flatMap(({ x, z, width }) =>
          [-1, 1].map((side) =>
            block([x + side * (width / 2 + 0.025), 1.49, z - 0.24], [0.055, 0.51, 4.6]),
          ),
        )}
      />
      <CanvasLabel position={[0, 5.49, 16.5]} text="UNIOSUN MAIN GATE" fontSize={0.86} />
      <WorldTrees
        positions={campusTrees.map(({ x, z }) => ({
          position: [x, z],
          height: 2.3,
          canopyScale: 1.3,
        }))}
      />
      <Blocks
        color="#9eae85"
        items={[block([-18, 0.21, 6], [2.45, 0.45, 6.8]), block([18, 0.21, 6], [2.45, 0.45, 6.8])]}
      />
    </>
  );
}

function Staircase({ onUse }: { onUse: () => void }) {
  const [x, foot] = uniosunCampus.stairFoot;
  const steps = 14;
  const run = foot - uniosunCampus.stairLanding[1];
  return (
    <group onClick={(event) => onTap(event, onUse)}>
      <Blocks
        color={wood}
        items={Array.from({ length: steps }, (_, i) => {
          const rise = ((i + 1) / steps) * uniosunCampus.firstFloor;
          return block(
            [x, rise / 2, foot - ((i + 0.5) * run) / steps],
            [2.1, rise, run / steps + 0.012],
          );
        })}
      />
      <Blocks
        color={darkGreen}
        items={[-1, 1].flatMap((side) =>
          [0, 1, 2, 3].map((i) =>
            block([x + side * 0.98, 0.55 + i * 1.02, foot - i * 2.05], [0.07, 1.1, 0.07]),
          ),
        )}
      />
    </group>
  );
}

function fixtures(items: readonly CampusFurniture[]) {
  const wooden: WorldInstance[] = [],
    padded: WorldInstance[] = [],
    tech: WorldInstance[] = [];
  for (const { kind, x, z, width: w, depth: d } of items) {
    if (kind === "tiers") {
      for (let i = 0; i < 5; i++) {
        const rise = 1.14 - i * 0.19,
          row = z - d / 2 + (i + 0.5) * (d / 5);
        wooden.push(block([x, rise / 2, row], [w, rise, d / 5]));
        [-2.05, 2.05].forEach((dx) =>
          padded.push(block([x + dx, rise + 0.2, row], [3.1, 0.4, 0.21])),
        );
      }
    } else if (kind === "council") {
      for (let seat = 0; seat < 9; seat++) {
        const angle = (Math.PI * (seat + 1)) / 10;
        const tx = x + Math.cos(angle) * w * 0.41;
        const tz = z - Math.sin(angle) * d * 0.29;
        wooden.push(block([tx, 0.48, tz], [0.65, 0.92, 0.53], angle - Math.PI / 2));
        padded.push(block([tx, 0.52, tz - 0.48], [0.43, 0.9, 0.27]));
      }
      wooden.push(block([x, 0.48, z + 0.8], [0.65, 0.9, 0.47]));
    } else if (kind === "shelf") {
      wooden.push(block([x, 1.04, z], [0.29, 2.08, d]));
      for (let shelf = 0; shelf < 4; shelf++) {
        wooden.push(block([x, 0.25 + shelf * 0.48, z], [w, 0.08, d]));
        for (let book = 0; book < 10; book++) {
          padded.push(
            block(
              [x + 0.24, 0.45 + shelf * 0.48, z - d / 2 + ((book + 0.72) * d) / 11],
              [0.28, 0.29 - (book % 3) * 0.045, 0.23],
            ),
          );
        }
      }
    } else {
      const height = kind === "bench" ? 0.49 : 0.93;
      wooden.push(block([x, height, z], [w, 0.15, d]));
      [-1, 1].forEach((side) =>
        wooden.push(block([x + side * (w / 2 - 0.18), height / 2, z], [0.15, height, 0.67 * d])),
      );
      if (kind === "computer" || kind === "desk" || kind === "lab") {
        const count = w > 3.5 ? 3 : 2;
        for (let j = 0; j < count; j++)
          tech.push(
            block(
              [x - w / 2 + (j + 0.5) * (w / count), 1.28, z - 0.19],
              [0.52, kind === "lab" ? 0.25 : 0.37, kind === "lab" ? 0.35 : 0.08],
            ),
          );
      }
      if (kind === "bench") padded.push(block([x, 0.73, z - d / 2 + 0.08], [w, 0.38, 0.12]));
      if (kind === "table") {
        [-1, 0, 1].forEach((dx) =>
          padded.push(block([x + dx * (w / 3), 0.55, z + d * 0.24], [0.48, 0.88, 0.32])),
        );
      }
    }
  }
  return { wooden, padded, tech };
}

function Interior({
  area,
  onPassage,
}: {
  area: CampusInterior;
  onPassage: (passage: CampusPassage) => void;
}) {
  const y = campusFloorHeight(area);
  const engineering = area.startsWith("engineering");
  const f = useMemo(() => fixtures(campusFurniture[area]), [area]);
  const stair = campusPassages[area].find((item) => item.stairs);
  const walls = engineering ? blue : "#a68468";
  return (
    <>
      <group position={[0, y, 0]}>
        <Blocks
          color={engineering ? concrete : warmWhite}
          items={
            y
              ? [
                  block([-1.5, -0.12, 0], [19.5, 0.21, 16]),
                  block([9.75, -0.12, -5.5], [3.1, 0.21, 5]),
                  block([9.75, -0.12, 6], [3.1, 0.21, 4]),
                ]
              : [block([0, -0.12, 0], [22.5, 0.21, 16])]
          }
        />
        <Blocks
          color={walls}
          items={[
            block([0, 1.7, -7.8], [22.5, 3.4, 0.18]),
            block([-11.2, 1.7, 0], [0.18, 3.4, 15.65]),
          ]}
        />
        <Blocks
          color={engineering ? "#adc8ca" : "#bfd2b5"}
          items={[-8.4, -3.6, 1.6, 6.7].map((x) =>
            block([x, 2.03, -7.67], [3.25, engineering ? 2.2 : 1.35, 0.11]),
          )}
        />
        <Blocks
          color={engineering ? "#698b99" : "#95ac88"}
          items={[
            block([-6.15, 0.012, -2.15], [8.7, 0.04, 9]),
            block([4.3, 0.014, -2.4], [6.7, 0.045, 8.8]),
          ]}
        />
        <Blocks color={engineering ? "#52717b" : wood} items={f.wooden} />
        <Blocks color={engineering ? "#233c4f" : "#46634b"} items={f.padded} />
        <Blocks color={engineering ? "#7ad1da" : "#547f83"} items={f.tech} />
        {campusStops[area]
          .filter((stop) => stop.id !== "atrium")
          .map((stop) => (
            <CanvasLabel
              key={stop.id}
              position={[stop.point[0], 1.0, stop.point[1] - 0.28]}
              text={stop.name}
              fontSize={0.53}
              color={blue}
            />
          ))}
      </group>
      <Staircase onUse={() => stair && onPassage(stair)} />
    </>
  );
}

export function UniosunCampusScene({
  area,
  activeStop,
  onWalk,
  onStop,
  onPassage,
}: {
  area: CampusArea;
  activeStop?: string;
  onWalk: (point: WalkPoint) => void;
  onStop: (stop: CampusStop) => void;
  onPassage: (passage: CampusPassage) => void;
}) {
  const y = campusFloorHeight(area);
  const outside = area === "grounds";
  return (
    <>
      {outside ? <Grounds onPassage={onPassage} /> : <Interior area={area} onPassage={onPassage} />}
      <mesh
        position={[0, y + 0.052, outside ? 1.5 : 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        onClick={(event) => onTap(event, () => onWalk([event.point.x, event.point.z]))}
      >
        <planeGeometry args={outside ? [44, 34] : [22, 15.8]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      {campusStops[area].map((stop) => (
        <Pin
          key={stop.id}
          point={stop.point}
          height={y}
          selected={stop.id === activeStop}
          action={() => onStop(stop)}
        />
      ))}
      {campusPassages[area].map((passage) => (
        <Pin key={passage.to} point={passage.from} height={y} action={() => onPassage(passage)} />
      ))}
    </>
  );
}

export function UniosunCampusCamera({ area }: { area: CampusArea }) {
  const target = useMemo(() => new Vector3(), []);
  const offset = useMemo(() => new Vector3(), []);
  useFrame(({ camera, size }) => {
    const outdoor = area === "grounds";
    const aspect = size.width / Math.max(1, size.height);
    const mobile = Math.max(1, (outdoor ? 1.4 : 1.06) / Math.max(0.55, aspect));
    target.set(0, campusFloorHeight(area), outdoor ? 1.1 : -1);
    offset.set(outdoor ? 34 : 18, outdoor ? 41 : 22, outdoor ? 50 : 28).multiplyScalar(mobile);
    camera.position.copy(target).add(offset);
    camera.lookAt(target);
  });
  return null;
}
