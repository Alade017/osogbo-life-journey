import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useRef } from "react";
import { Vector3 } from "three";
import { CanvasLabel } from "./CanvasLabel";
import { WorldTrees } from "./WorldScene";
import {
  civicHq,
  hqBenches,
  hqBuildings,
  hqCars,
  hqChamberSeats,
  hqCounters,
  hqFlagGarden,
  hqGatehouse,
  hqPublicSeats,
  hqStops,
  hqTrees,
  hqWaiting,
  type CivicProject,
  type HqArea,
  type HqFootprint,
  type HqStop,
} from "@/game/oke-baale-hq";
import type { WalkPoint } from "@/game/grid-walk-path";

type Point = [number, number, number];
const cream = "#e7cfaa";
const stone = "#c59f76";
const timber = "#95613f";
const dark = "#563d31";
const green = "#306350";
const clay = "#b36549";
const glass = "#75988d";

function Box({
  position,
  size,
  color,
  rotation,
  click,
}: {
  position: Point;
  size: Point;
  color: string;
  rotation?: Point;
  click?: () => void;
}) {
  return (
    <mesh
      position={position}
      {...(rotation && { rotation })}
      {...(click && { onClick: hit(click) })}
    >
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.86} />
    </mesh>
  );
}

function hit(action: () => void) {
  return (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta < 6) action();
  };
}

function Block({
  item,
  bottom = 0,
  height,
  color,
}: {
  item: HqFootprint;
  bottom?: number;
  height: number;
  color: string;
}) {
  return (
    <Box
      position={[item.x, bottom + height / 2, item.z]}
      size={[item.w, height, item.d]}
      color={color}
    />
  );
}

function Roof({ item, y, sideways }: { item: HqFootprint; y: number; sideways?: boolean }) {
  const width = (sideways ? item.d : item.w) + 0.6;
  const depth = (sideways ? item.w : item.d) + 0.6;
  const tilt = 0.28;
  return (
    <group position={[item.x, y, item.z]} rotation={[0, sideways ? Math.PI / 2 : 0, 0]}>
      {[-1, 1].map((side) => (
        <group key={side} position={[0, 0, (side * depth) / 4]} rotation={[side * tilt, 0, 0]}>
          <Box
            position={[0, 0, 0]}
            size={[width, 0.19, depth / (2 * Math.cos(tilt))]}
            color={clay}
          />
          {Array.from({ length: Math.ceil(width / 1.15) }, (_, i) => (
            <Box
              key={i}
              position={[-width / 2 + i * 1.15, 0.1, 0]}
              size={[0.045, 0.035, depth / (2 * Math.cos(tilt))]}
              color="#d48966"
            />
          ))}
        </group>
      ))}
      <Box
        position={[0, (depth * Math.tan(tilt)) / 4, 0]}
        size={[width, 0.15, 0.16]}
        color={green}
      />
    </group>
  );
}

function Bench({ item }: { item: HqFootprint }) {
  return (
    <group>
      <Block item={item} bottom={0.44} height={0.14} color={timber} />
      <Box
        position={[item.x, 0.79, item.z - item.d / 2 + 0.07]}
        size={[item.w, 0.28, 0.12]}
        color={timber}
      />
      {[-1, 1].map((side) => (
        <Box
          key={side}
          position={[item.x + side * (item.w / 2 - 0.19), 0.23, item.z]}
          size={[0.12, 0.48, item.d * 0.8]}
          color={dark}
        />
      ))}
    </group>
  );
}

function Forecourt({
  doorOpen,
  onDoor,
  project,
}: {
  doorOpen: boolean;
  onDoor: () => void;
  project?: CivicProject;
}) {
  return (
    <group>
      <Box position={[0, -0.12, 0]} size={[32, 0.23, 32]} color="#b49b80" />
      <Box position={[0, -0.02, 10]} size={[31, 0.04, 10]} color="#665f57" />
      <Box position={[0, 0.005, 4.8]} size={[5.4, 0.04, 21]} color="#d3bba0" />
      <Box position={[7.9, 0.008, 5]} size={[11, 0.05, 3.2]} color="#cdb294" />
      {hqBuildings.map((item, index) => (
        <group key={item.x}>
          {index === 0 ? (
            <>
              <Block item={{ ...item, z: -10.5, d: 7 }} height={6.65} color={stone} />
              {[-1, 1].map((side) => (
                <Block
                  key={side}
                  item={{ ...item, x: side * 7, z: -6.48, w: 11, d: 1.04 }}
                  height={6.65}
                  color={stone}
                />
              ))}
              <Block
                item={{ ...item, z: -6.48, w: 3, d: 1.04 }}
                bottom={2.85}
                height={3.8}
                color={stone}
              />
            </>
          ) : (
            <Block item={item} height={6.65} color={stone} />
          )}
          <Block
            item={{ ...item, w: item.w + 0.18, d: item.d + 0.18 }}
            bottom={3.25}
            height={0.19}
            color={green}
          />
          <Block
            item={{ ...item, w: item.w + 0.3, d: item.d + 0.32 }}
            bottom={6.4}
            height={0.26}
            color={green}
          />
          <Roof item={item} y={7.2} sideways={index !== 0} />
          {[1.63, 4.87].map((height) => (
            <group key={height}>
              {(index === 0 ? [-6.2, -3.6, 3.6, 6.2] : [-2, 0, 2]).map((dx) => (
                <group key={dx} position={[item.x + dx, height, item.z + item.d / 2 + 0.02]}>
                  <Box position={[0, 0, 0]} size={[1.25, 1.43, 0.11]} color={green} />
                  <Box position={[0, 0, 0.065]} size={[1.04, 1.24, 0.05]} color={glass} />
                  <Box position={[0, 0, 0.1]} size={[0.06, 1.24, 0.04]} color={dark} />
                </group>
              ))}
            </group>
          ))}
        </group>
      ))}
      <Box position={[0, 3.27, -4.92]} size={[6, 0.25, 2.5]} color={green} />
      <Box position={[0, 4.63, -5.88]} size={[5.9, 1.01, 0.24]} color={green} />
      <CanvasLabel
        position={[0, 4.65, -5.73]}
        text="OKE-BAALE • LOCAL GOVERNMENT HQ"
        fontSize={1.38}
      />
      <Box position={[0, 2.8, -5.94]} size={[2.75, 0.12, 0.16]} color={dark} click={onDoor} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Box position={[side * 2.55, 1.59, -4]} size={[0.25, 3.18, 0.25]} color={green} />
          <Box
            position={[side * (doorOpen ? 1.28 : 0.64), 1.34, doorOpen ? -5.31 : -5.82]}
            rotation={[0, doorOpen ? side * 1.5 : 0, 0]}
            size={[1.21, 2.67, 0.13]}
            color={glass}
            click={onDoor}
          />
        </group>
      ))}
      <Block item={hqFlagGarden} height={0.26} color={green} />
      <Block
        item={{ ...hqFlagGarden, w: 3.5, d: 3.15 }}
        bottom={0.26}
        height={0.12}
        color={cream}
      />
      {[-1.3, 0, 1.3].map((x, i) => (
        <group key={x} position={[x, 0.38, -0.1]}>
          <Box position={[0, 1.6, 0]} size={[0.055, 3.2, 0.055]} color={cream} />
          {(i === 1 ? [green, "#fff5e5", green] : [i === 0 ? green : "#426b92"]).map(
            (color, col, stripes) => (
              <Box
                key={col}
                position={[0.06 + (col + 0.5) * (1 / stripes.length), 2.88, 0]}
                size={[1 / stripes.length, 0.55, 0.028]}
                color={color}
              />
            ),
          )}
        </group>
      ))}
      <Block item={hqGatehouse} height={2.65} color={timber} />
      <Roof item={hqGatehouse} y={2.9} />
      <Box position={[-6, 1.68, 14.37]} size={[1.9, 0.85, 0.12]} color={glass} />
      <CanvasLabel position={[-6, 2.33, 14.43]} text="GATEHOUSE" fontSize={0.6} />
      <Box position={[-9, 2.65, 7]} size={[5.2, 0.16, 4.6]} color={dark} />
      {[-11.5, -6.5].flatMap((x) =>
        [4.8, 9.2].map((z) => (
          <Box key={`${x}-${z}`} position={[x, 1.33, z]} size={[0.16, 2.66, 0.16]} color={timber} />
        )),
      )}
      {hqBenches.map((item) => (
        <Bench key={item.z} item={item} />
      ))}
      {hqCars.map((item, i) => (
        <group key={item.x}>
          <Box position={[item.x + 1.4, 0.011, item.z]} size={[0.055, 0.025, 4.9]} color={cream} />
          <Block
            item={item}
            bottom={0.16}
            height={0.65}
            color={["#d9d7c7", "#4e6575", "#86574b"][i]!}
          />
          <Block item={{ ...item, w: 1.8, d: 2.15 }} bottom={0.81} height={0.52} color="#4c5f5d" />
        </group>
      ))}
      <WorldTrees
        positions={hqTrees.map(({ x, z }) => ({ position: [x, z], height: 2.1, canopyScale: 1 }))}
      />
      {[-3, 3].map((x) => (
        <group key={x} position={[x, 0, 6]}>
          <Box position={[0, 1.4, 0]} size={[0.07, 2.8, 0.07]} color={dark} />
          <Box
            position={[0, 2.82, 0]}
            size={[0.34, 0.14, 0.24]}
            color={project?.id === "street-lighting" ? "#ffe8a3" : "#a59e87"}
          />
          {project?.id === "street-lighting" && (
            <pointLight position={[0, 2.65, 0]} color="#ffe3b0" intensity={13} distance={5} />
          )}
        </group>
      ))}
      {project?.id === "road-repairs" &&
        [11.8, 12.8, 13.8].map((x) => (
          <Box key={x} position={[x, 0.018, 2.5]} size={[0.57, 0.04, 0.14]} color="#f0aa4a" />
        ))}
    </group>
  );
}

function Stair({ onStair }: { onStair: () => void }) {
  const [x, foot] = civicHq.stairFoot;
  const run = foot - civicHq.stairLanding[1];
  return (
    <group>
      {Array.from({ length: civicHq.stairSteps }, (_, i) => {
        const height = ((i + 1) / civicHq.stairSteps) * civicHq.firstFloor;
        return (
          <Box
            key={i}
            position={[x, height / 2, foot - ((i + 0.5) / civicHq.stairSteps) * run]}
            size={[2, height, run / civicHq.stairSteps + 0.018]}
            color={timber}
            click={onStair}
          />
        );
      })}
      {[-1, 1].map((side) => (
        <Box
          key={side}
          position={[x + side * 1.03, 2.53, 0.5]}
          size={[0.08, 0.08, 7.72]}
          rotation={[Math.atan2(civicHq.firstFloor, run), 0, 0]}
          color={green}
          click={onStair}
        />
      ))}
    </group>
  );
}

function Interior({
  area,
  onDoor,
  onStair,
}: {
  area: "registry" | "council";
  onDoor: () => void;
  onStair: () => void;
}) {
  const upper = area === "council";
  return (
    <group>
      <group position={[0, upper ? civicHq.firstFloor : 0, 0]}>
        {upper ? (
          <>
            <Box position={[-1.32, -0.13, 0]} size={[19.9, 0.24, 16]} color="#b3a18d" />
            <Box position={[9.95, -0.13, -5.65]} size={[2.65, 0.24, 4.7]} color="#b3a18d" />
            <Box position={[9.95, -0.13, 5.94]} size={[2.65, 0.24, 4.12]} color="#b3a18d" />
          </>
        ) : (
          <Box position={[0, -0.13, 0]} size={[22.5, 0.24, 16]} color="#cb9371" />
        )}
        <Box position={[0, 1.6, -7.75]} size={[22.5, 3.2, 0.25]} color={timber} />
        <Box position={[-11.22, 1.6, 0]} size={[0.22, 3.2, 15.5]} color={timber} />
        {[-8.5, -3.5, 1.5, 6.5].map((x) => (
          <group key={x}>
            <Box position={[x, 1.96, -7.57]} size={[3.3, 1.55, 0.11]} color={cream} />
            <Box position={[x, 1.96, -7.5]} size={[3.06, 1.31, 0.06]} color={glass} />
            <Box position={[x, 1.96, -7.46]} size={[0.09, 1.32, 0.05]} color={dark} />
          </group>
        ))}
        {upper ? (
          <>
            <Box position={[-3.5, 0.015, 0.25]} size={[10.5, 0.04, 13.8]} color="#628173" />
            <Box position={[-3.5, 0.56, -3.5]} size={[0.9, 1.07, 0.84]} color={timber} />
            <Box position={[-3.5, 1.11, -3.5]} size={[1.01, 0.1, 0.95]} color={dark} />
            {hqChamberSeats.map((item, index) => (
              <group key={item.x}>
                <Block item={item} height={0.78} color={timber} />
                <Box
                  position={[item.x, 0.81, item.z]}
                  size={[0.89, 0.11, 0.89]}
                  color={index === 5 ? green : cream}
                />
              </group>
            ))}
            {hqPublicSeats.map((item) => (
              <Bench key={`${item.x}-${item.z}`} item={item} />
            ))}
            <Box position={[3.05, 0.62, -4.95]} size={[0.12, 1.24, 4.95]} color={green} />
            <Box position={[5.5, 0.92, -5.6]} size={[3, 0.18, 1.4]} color={timber} />
            <Box position={[5.55, 1.24, -5.72]} size={[0.57, 0.43, 0.12]} color={dark} />
            <CanvasLabel position={[5.5, 2.87, -7.43]} text="EXECUTIVE OFFICES" fontSize={0.68} />
          </>
        ) : (
          <>
            <Box position={[-0.3, 0.015, 1.85]} size={[11.5, 0.04, 8]} color={cream} />
            {hqCounters.map((item) => (
              <group key={item.x}>
                <Block item={item} height={0.94} color={timber} />
                <Block
                  item={{ ...item, w: item.w + 0.14, d: item.d + 0.13 }}
                  bottom={0.94}
                  height={0.12}
                  color={cream}
                />
                <Box
                  position={[item.x, 1.3, item.z - 0.18]}
                  size={[0.58, 0.45, 0.1]}
                  color={dark}
                />
                <Box
                  position={[item.x, 1.31, item.z - 0.115]}
                  size={[0.48, 0.34, 0.025]}
                  color="#8bbdc0"
                />
              </group>
            ))}
            {hqWaiting.map((item) => (
              <Bench key={`${item.x}-${item.z}`} item={item} />
            ))}
            <Box position={[-10.65, 1.14, -1]} size={[0.75, 2.28, 4.6]} color={dark} />
            {[0.32, 0.85, 1.38, 1.91].map((y) => (
              <Box key={y} position={[-10.24, y, -1]} size={[0.12, 0.13, 4.5]} color={cream} />
            ))}
            <Box position={[0, 0.02, 7.2]} size={[2.8, 0.04, 1.45]} color={green} click={onDoor} />
          </>
        )}
      </group>
      <Stair onStair={onStair} />
    </group>
  );
}

export function OkeBaaleHqScene({
  area,
  doorOpen,
  project,
  onDoor,
  onStair,
  onWalk,
  onVisit,
}: {
  area: HqArea;
  doorOpen: boolean;
  project?: CivicProject;
  onDoor: () => void;
  onStair: () => void;
  onWalk: (point: WalkPoint) => void;
  onVisit: (stop: HqStop) => void;
}) {
  const y = area === "council" ? civicHq.firstFloor : 0;
  return (
    <>
      {area === "forecourt" ? (
        <Forecourt doorOpen={doorOpen} onDoor={onDoor} {...(project && { project })} />
      ) : (
        <Interior area={area} onDoor={onDoor} onStair={onStair} />
      )}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, y + 0.055, 0]}
        onClick={(event) => {
          if (event.delta < 6) onWalk([event.point.x, event.point.z]);
        }}
      >
        <planeGeometry args={area === "forecourt" ? [32, 32] : [22.5, 16]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      {hqStops[area].map((stop) => (
        <mesh
          key={stop.id}
          position={[stop.point[0], y + 0.073, stop.point[1]]}
          rotation={[-Math.PI / 2, 0, 0]}
          onClick={hit(() => onVisit(stop))}
        >
          <ringGeometry args={[0.25, 0.37, 16]} />
          <meshBasicMaterial color="#edcf8f" />
        </mesh>
      ))}
    </>
  );
}

export function OkeBaaleHqCamera({ area }: { area: HqArea }) {
  const target = useRef(new Vector3());
  const offset = useRef(new Vector3());
  useFrame(({ camera, size }) => {
    const outdoors = area === "forecourt";
    const floor = area === "council" ? civicHq.firstFloor : 0;
    const aspect = size.width / Math.max(1, size.height);
    const distance = Math.max(1, 1.4 / Math.max(0.6, aspect));
    target.current.set(0, floor, outdoors ? -0.5 : -1);
    offset.current
      .set(outdoors ? 33 : 24, outdoors ? 40 : 30, outdoors ? 43 : 33)
      .multiplyScalar(distance)
      .add(target.current);
    camera.position.copy(offset.current);
    camera.lookAt(target.current);
  });
  return null;
}
