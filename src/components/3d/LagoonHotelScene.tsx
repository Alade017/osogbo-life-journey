import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useRef } from "react";
import { MathUtils, Vector3, type Group } from "three";
import { CanvasLabel } from "./CanvasLabel";
import { WorldInstances, WorldTrees, type WorldInstance } from "./WorldScene";
import {
  HOTEL,
  floorY,
  hotelFlights,
  hotelFloors,
  hotelLandscaping,
  hotelLobby,
  hotelRooms,
  roomNumber,
  waitingPartitions,
  type HotelArea,
  type HotelFloor,
  type HotelPoint,
  type HotelRoom,
  type HotelStation,
} from "@/game/lagoon-hotel-lot";
import type { WalkPoint } from "@/game/grid-walk-path";

const green = "#2d6554";
const stone = "#cebb9e";
const timber = "#a9754f";
const cream = "#ece1c9";
const dark = "#2e3a38";
const blue = "#81adae";

function Block({
  at,
  size,
  color,
  alpha = 1,
}: {
  at: HotelPoint;
  size: HotelPoint;
  color: string;
  alpha?: number;
}) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        roughness={0.82}
        transparent={alpha < 1}
        opacity={alpha}
        depthWrite={alpha === 1}
      />
    </mesh>
  );
}

function click(action: () => void) {
  return (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta < 6) action();
  };
}

function SlidingDoors({ open, glass = false }: { open: boolean; glass?: boolean }) {
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  useFrame(({ invalidate }, delta) => {
    if (!left.current || !right.current) return;
    const target = open ? 0.9 : 0;
    const offset = MathUtils.damp(right.current.position.x - 0.54, target, 14, delta);
    left.current.position.x = -0.54 - offset;
    right.current.position.x = 0.54 + offset;
    if (Math.abs(offset - target) > 0.003) invalidate();
  });
  return (
    <>
      <Block at={[0, 2.58, 0]} size={[2.37, 0.15, 0.22]} color={green} />
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? left : right} position={[side * 0.54, 1.25, 0]}>
          <Block at={[0, 0, 0]} size={[1.05, 2.5, 0.12]} color={glass ? green : "#8a948d"} />
          {glass && (
            <Block at={[0, 0, 0.068]} size={[0.82, 2.15, 0.038]} color={blue} alpha={0.81} />
          )}
          <Block at={[-side * 0.37, -0.12, 0.105]} size={[0.07, 0.29, 0.07]} color={dark} />
        </group>
      ))}
    </>
  );
}

const facadeWindows: WorldInstance[] = hotelFloors.flatMap((floor) => {
  const y = floor * HOTEL.rise + 1.72;
  return [-7.6, -5.25, -2.92, 2.92, 5.25, 7.6].map((x) => ({
    position: [x, y, 6.15] as HotelPoint,
    scale: [1.58, 1.69, 0.09] as HotelPoint,
  }));
});

function Exterior() {
  const height = HOTEL.rise * hotelFloors.length;
  return (
    <>
      <Block at={[0, -0.21, 2.9]} size={[28, 0.37, 22]} color="#ae8e73" />
      <Block at={[0, -0.21, 12.8]} size={[30, 0.34, 2]} color="#626864" />
      <Block at={[0, (height + 2.8) / 2, 0]} size={[19, height - 2.8, 12]} color={stone} />
      {[-5.4, 5.4].map((x) => (
        <Block key={x} at={[x, 1.4, 0]} size={[8.1, 2.8, 12]} color={stone} />
      ))}
      <Block at={[0, 1.4, -0.35]} size={[2.7, 2.8, 11.3]} color={timber} />
      <Block at={[0, height + 0.14, 0]} size={[19.45, 0.32, 12.45]} color={green} />
      <Block at={[0, height + 0.34, 0]} size={[18.75, 0.14, 11.72]} color={cream} />
      {[-4.6, 4.6].map((x) => (
        <Block key={x} at={[x, height + 0.64, -1.8]} size={[2.1, 0.55, 1.3]} color="#8f998c" />
      ))}
      {[1, 2, 3].map((floor) => (
        <group key={floor} position-y={floor * HOTEL.rise}>
          <Block at={[0, 0, 6.045]} size={[19.15, 0.19, 0.22]} color={green} />
          <Block at={[9.55, 0, 0]} size={[0.23, 0.19, 12.15]} color={green} />
          <Block at={[0, 1.67, 6.15]} size={[2.16, 2.52, 0.15]} color={green} />
          <Block at={[0, 1.66, 6.255]} size={[1.67, 2.2, 0.08]} color={blue} />
          {[-4.6, -1.45, 1.65, 4.5].map((z) => (
            <group key={z} position={[9.565, 1.72, z]}>
              <Block at={[0, 0, 0]} size={[0.15, 1.87, 1.62]} color={timber} />
              <Block at={[0.105, 0, 0]} size={[0.08, 1.58, 1.36]} color={blue} />
            </group>
          ))}
        </group>
      ))}
      <WorldInstances items={facadeWindows} color={blue} tone="wall" castShadow={false} />
      {[-8.87, 8.87].map((x) => (
        <Block key={x} at={[x, height / 2, 6.12]} size={[0.46, height, 0.23]} color={timber} />
      ))}
      <Block at={[0, 3.26, 7.45]} size={[7.5, 0.29, 3.25]} color={green} />
      <Block at={[0, 3.53, 9.03]} size={[7.55, 0.39, 0.19]} color={green} />
      <CanvasLabel text="LAGOON HOTEL" position={[0, 3.54, 9.15]} fontSize={0.55} />
      {[-3.35, 3.35].map((x) => (
        <Block key={x} at={[x, 1.61, 8.75]} size={[0.34, 3.22, 0.34]} color={stone} />
      ))}
      {hotelLandscaping.map(({ x, z, width, depth }) => (
        <Block key={x} at={[x, 0.19, z]} size={[width, 0.38, depth]} color={green} />
      ))}
      <WorldTrees
        positions={hotelLandscaping.map(({ x, z }) => ({
          position: [x, z],
          height: 1.62,
          canopyScale: 1.43,
        }))}
      />
      <Block at={[11.25, 0.06, -1.8]} size={[3.9, 0.16, 7.5]} color={cream} />
      <Block at={[11.25, 0.153, -2.1]} size={[3.22, 0.04, 6.05]} color="#58a5af" />
      {[1.05, 1.85].map((z) => (
        <Block key={z} at={[11.25, 0.24, z]} size={[1.56, 0.16, 0.49]} color="#cfaf83" />
      ))}
    </>
  );
}

function Seat({ x, z, facing = 1 }: { x: number; z: number; facing?: number }) {
  return (
    <>
      <Block at={[x, 0.37, z]} size={[1.18, 0.57, 0.8]} color={green} />
      <Block at={[x, 0.69, z + facing * 0.28]} size={[1.18, 0.63, 0.24]} color={green} />
      <Block at={[x, 0.67, z - facing * 0.1]} size={[0.92, 0.16, 0.54]} color={cream} />
    </>
  );
}

function LobbyStation({ item }: { item: HotelStation }) {
  if (item.id === "reception")
    return (
      <>
        <Block at={[0, 0.54, 0]} size={[item.width, 1.08, item.depth]} color={green} />
        <Block at={[0, 1.13, 0]} size={[item.width + 0.1, 0.13, item.depth + 0.09]} color={cream} />
        <Block at={[0, 0.61, 0.612]} size={[4, 0.67, 0.04]} color={timber} />
        <CanvasLabel text="RECEPTION" position={[0, 0.64, 0.646]} fontSize={0.49} />
        {[-1.35, 1.35].map((x) => (
          <Block key={x} at={[x, 1.37, -0.2]} size={[0.62, 0.36, 0.12]} color={dark} />
        ))}
      </>
    );
  return (
    <>
      <Block
        at={[0, 0.015, 0]}
        size={[item.width, 0.024, item.depth]}
        color={item.id === "waiting" ? "#b29a79" : "#c9ae89"}
      />
      <Seat x={-1.0} z={0.12} />
      <Seat x={1.0} z={0.12} />
      <Block at={[0, 0.29, -0.48]} size={[0.64, 0.51, 0.57]} color={timber} />
      <CanvasLabel
        text={item.label.toUpperCase()}
        position={[0, 1.75, 0]}
        fontSize={0.46}
        color={dark}
      />
    </>
  );
}

function GuestRoom({
  room,
  floor,
  nearDoor,
  onRoom,
}: {
  room: HotelRoom;
  floor: HotelFloor;
  nearDoor: boolean;
  onRoom: () => void;
}) {
  const accent = floor === 1 ? green : floor === 2 ? "#456675" : "#8a624f";
  return (
    <group position-x={room.x}>
      <Block at={[0, 0.012, -3.49]} size={[3.32, 0.026, 3.99]} color="#c7ae89" />
      <Block at={[-1.68, 0.79, -3.49]} size={[0.115, 1.58, 4.01]} color={cream} />
      {[-1.26, 1.26].map((x) => (
        <Block key={x} at={[x, 0.64, -1.45]} size={[0.81, 1.28, 0.14]} color={cream} />
      ))}
      <group position={[0, 0, -1.45]} onClick={click(onRoom)}>
        <Block at={[-0.78, 1.12, 0]} size={[0.086, 2.24, 0.16]} color={timber} />
        <Block at={[0.78, 1.12, 0]} size={[0.086, 2.24, 0.16]} color={timber} />
        <Block at={[0, 2.24, 0]} size={[1.64, 0.12, 0.17]} color={timber} />
        <mesh position={[0, 1.08, 0]}>
          <boxGeometry args={[1.52, 2.16, 0.16]} />
          <meshBasicMaterial visible={false} />
        </mesh>
        <group position={[-0.73, 0, 0]} rotation-y={nearDoor ? Math.PI / 2 : 0}>
          <Block at={[0.73, 1.055, 0]} size={[1.46, 2.11, 0.085]} color={timber} />
          <Block at={[1.29, 1, 0.065]} size={[0.15, 0.06, 0.075]} color={cream} />
        </group>
        <CanvasLabel
          text={String(roomNumber(floor, room.index))}
          position={[0, 2.37, 0.09]}
          fontSize={0.28}
          color={dark}
        />
      </group>
      <group position={[-0.39, 0, -4.45]}>
        <Block at={[0, 0.22, 0]} size={[1.47, 0.44, 1.93]} color={timber} />
        <Block at={[0, 0.49, 0]} size={[1.39, 0.18, 1.85]} color={cream} />
        <Block at={[0, 0.596, 0.34]} size={[1.38, 0.052, 1.05]} color={accent} />
        <Block at={[0, 0.67, -0.97]} size={[1.52, 0.86, 0.12]} color={accent} />
        {[-0.34, 0.34].map((x) => (
          <Block key={x} at={[x, 0.644, -0.62]} size={[0.5, 0.15, 0.36]} color="#fff4df" />
        ))}
      </group>
      <Block at={[0.97, 0.055, -4.45]} size={[0.74, 0.11, 1.7]} color={cream} />
      <Block at={[0.97, 0.96, -4.88]} size={[0.76, 1.86, 0.06]} color={blue} alpha={0.47} />
      <Block at={[1.33, 0.97, -5.11]} size={[0.055, 1.82, 0.53]} color={blue} alpha={0.52} />
      <Block at={[0.97, 1.5, -5.36]} size={[0.15, 0.08, 0.17]} color={dark} />
      <Block at={[0.97, 0.47, -4.02]} size={[0.66, 0.9, 0.62]} color={timber} />
      <Block at={[0.97, 0.95, -4.02]} size={[0.68, 0.12, 0.64]} color={cream} />
      <Block at={[0.97, 1.06, -4.26]} size={[0.075, 0.17, 0.065]} color={dark} />
      <Block at={[0, 1.77, -5.39]} size={[2.55, 1.21, 0.09]} color={blue} />
      <Block at={[0, 1.77, -5.33]} size={[0.075, 1.22, 0.11]} color={accent} />
    </group>
  );
}

function Stairs({ upperOnly, onUse }: { upperOnly: boolean; onUse: () => void }) {
  const stepRise = HOTEL.rise / 18;
  return (
    <group onClick={click(onUse)}>
      {(upperOnly ? [hotelFlights[1]] : hotelFlights).map(({ x, from, to, offset }) => (
        <group key={x}>
          {Array.from({ length: 9 }, (_, i) => {
            const y = offset + (i + 1) * stepRise;
            return (
              <Block
                key={i}
                at={[x, y / 2, from + ((to - from) * (i + 0.5)) / 9]}
                size={[1.51, y, Math.abs(to - from) / 9 + 0.01]}
                color={timber}
              />
            );
          })}
          {!upperOnly &&
            [-0.74, 0.74].map((side) => (
              <group key={side}>
                {[0, 0.5, 1].map((t) => (
                  <Block
                    key={t}
                    at={[x + side, offset + (HOTEL.rise * t) / 2 + 0.49, from + (to - from) * t]}
                    size={[0.07, 0.97, 0.07]}
                    color={green}
                  />
                ))}
                <group
                  position={[x + side, offset + HOTEL.rise / 4 + 0.98, (from + to) / 2]}
                  rotation-x={-Math.atan(HOTEL.rise / 2 / (to - from))}
                >
                  <Block
                    at={[0, 0, 0]}
                    size={[0.08, 0.09, Math.hypot(HOTEL.rise / 2, to - from)]}
                    color={green}
                  />
                </group>
              </group>
            ))}
        </group>
      ))}
      {!upperOnly && (
        <Block at={[6, HOTEL.rise / 2 - 0.11, -4.55]} size={[4.57, 0.22, 0.94]} color={timber} />
      )}
      {!upperOnly && (
        <Block at={[4.5, HOTEL.rise - 0.08, -0.22]} size={[1.53, 0.16, 0.76]} color={timber} />
      )}
    </group>
  );
}

function LiftCabin({
  y,
  open,
  active,
  onUse,
}: {
  y: number;
  open: boolean;
  active: boolean;
  onUse: () => void;
}) {
  return (
    <group position={[6.5, y, 2.65]} rotation-y={Math.PI} onClick={click(onUse)}>
      <Block at={[0, -0.05, -1.05]} size={[2.44, 0.1, 2.15]} color={timber} />
      <Block at={[0, 1.25, -2.08]} size={[2.44, 2.5, 0.12]} color={green} />
      {[-1.2, 1.2].map((x) => (
        <Block
          key={x}
          at={[x, 1.25, -1.09]}
          size={[0.12, 2.5, 2.14]}
          color={stone}
          alpha={active ? 0.45 : 1}
        />
      ))}
      <SlidingDoors open={open} />
    </group>
  );
}

type SceneProps = {
  area: HotelArea;
  player: HotelPoint;
  entranceOpen: boolean;
  liftOpen: boolean;
  riding: boolean;
  onDoor: () => void;
  onLift: () => void;
  onStairs: (direction: -1 | 1) => void;
  onFloor: (point: WalkPoint) => void;
  onStation: (item: HotelStation) => void;
  onRoom: (room: HotelRoom) => void;
};

export function LagoonHotelScene({
  area,
  player,
  entranceOpen,
  liftOpen,
  riding,
  onDoor,
  onLift,
  onStairs,
  onFloor,
  onStation,
  onRoom,
}: SceneProps) {
  const outside = area === "forecourt";
  const elevation = floorY(area);
  const landing = area !== 0 && !outside;
  const sections: [number, number, number, number][] = landing
    ? [
        [-9.5, 3.7, -6, 6],
        [5.3, 9.5, -6, 6],
        [3.7, 5.3, -6, -4.94],
        [3.7, 5.3, -0.58, 6],
      ]
    : [[-9.5, 9.5, outside ? 6 : -6, outside ? 12.5 : 6]];
  return (
    <>
      <color attach="background" args={[outside ? "#d6e1d5" : "#e0d3bc"]} />
      <hemisphereLight args={["#fff4df", "#839887", 2.02]} />
      <directionalLight position={[-10, 19, 13]} intensity={1.75} color="#ffeacb" />
      {sections.map(([left, right, near, far]) => (
        <mesh
          key={left + ":" + near}
          position={[(left + right) / 2, elevation - 0.092, (near + far) / 2]}
          onClick={(event) => {
            event.stopPropagation();
            if (event.delta < 6) onFloor([event.point.x, event.point.z]);
          }}
        >
          <boxGeometry args={[right - left, 0.18, far - near]} />
          <meshStandardMaterial color={outside ? "#b5987f" : area === 0 ? cream : "#a4957c"} />
        </mesh>
      ))}
      {outside && <Exterior />}
      {(outside || area === 0) && (
        <group position={[0, 0, HOTEL.front]} onClick={click(onDoor)}>
          <SlidingDoors open={entranceOpen} glass />
        </group>
      )}
      {!outside && (
        <>
          <group position-y={elevation}>
            <Block at={[0, 1.46, -6]} size={[19, 2.92, 0.22]} color={area === 0 ? stone : cream} />
            <Block at={[-9.5, 0.22, 0]} size={[0.18, 0.44, 12]} color={green} />
            <Block at={[9.5, 0.22, 0]} size={[0.18, 0.44, 12]} color={green} />
            {area === 0 ? (
              <>
                <Block at={[5.1, 1.6, -5.88]} size={[6.95, 1.69, 0.1]} color={blue} />
                {waitingPartitions.map(({ x, z, width, depth }) => (
                  <group key={x}>
                    <Block at={[x, 0.42, z]} size={[width, 0.84, depth]} color={green} />
                    <Block
                      at={[x, 1.36, z]}
                      size={[0.065, 1.05, depth]}
                      color={blue}
                      alpha={0.38}
                    />
                    {[-1, 1].map((side) => (
                      <Block
                        key={side}
                        at={[x, 1.19, z + (side * depth) / 2]}
                        size={[0.12, 1.58, 0.1]}
                        color={timber}
                      />
                    ))}
                  </group>
                ))}
                {hotelLobby.map((item) => (
                  <group
                    key={item.id}
                    position={[item.x, 0, item.z]}
                    onClick={click(() => onStation(item))}
                  >
                    <LobbyStation item={item} />
                  </group>
                ))}
              </>
            ) : (
              <>
                <Block at={[-3.22, 0.014, 0.11]} size={[11.83, 0.035, 1.66]} color="#738579" />
                {hotelRooms.map((room) => (
                  <GuestRoom
                    key={room.index}
                    room={room}
                    floor={area}
                    nearDoor={
                      Math.abs(player[0] - room.door[0]) < 0.9 &&
                      Math.abs(player[2] - room.door[1]) < 1.45
                    }
                    onRoom={() => onRoom(room)}
                  />
                ))}
                <Block at={[1.86, 0.79, -3.49]} size={[0.12, 1.58, 4.01]} color={cream} />
                <group onClick={click(() => onStairs(-1))}>
                  {[3.67, 5.33].map((x) => (
                    <Block key={x} at={[x, 0.47, -2.76]} size={[0.08, 0.93, 4.35]} color={green} />
                  ))}
                  <Block at={[4.5, 0.47, -4.96]} size={[1.7, 0.93, 0.07]} color={green} />
                  <CanvasLabel text="STAIRS DOWN" position={[4.5, 1.3, -4.91]} fontSize={0.46} />
                </group>
              </>
            )}
            {area < 3 && <Stairs upperOnly={false} onUse={() => onStairs(1)} />}
            <CanvasLabel text="LIFT" position={[6.5, 2.86, 2.52]} fontSize={0.41} color={green} />
          </group>
          {landing && (
            <group position-y={elevation - HOTEL.rise}>
              <Stairs upperOnly onUse={() => onStairs(-1)} />
            </group>
          )}
          <LiftCabin
            y={riding ? player[1] - 0.025 : elevation}
            open={liftOpen}
            active={riding}
            onUse={onLift}
          />
        </>
      )}
    </>
  );
}

export function LagoonHotelCamera({
  area,
  player,
  wide,
}: {
  area: HotelArea;
  player: HotelPoint;
  wide: boolean;
}) {
  const target = useRef(new Vector3());
  const desired = useRef(new Vector3());
  const eye = useRef(new Vector3());
  const first = useRef(true);
  useFrame(({ camera, size, invalidate }, delta) => {
    const outside = area === "forecourt";
    const portrait = Math.max(1, 0.88 / Math.max(0.3, size.width / size.height));
    const distance = (outside ? 1.72 : 1.07) * portrait;
    desired.current.set(
      wide ? 0 : player[0] * 0.32,
      outside ? 5.8 : player[1] + 0.78,
      outside ? 3.35 : player[2] * 0.39,
    );
    const blend =
      first.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : 1 - Math.exp(-8 * Math.min(delta, 0.1));
    target.current.lerp(desired.current, blend);
    eye.current.set(9.9 * distance, 13.1 * distance, 16.1 * distance).add(target.current);
    camera.position.lerp(eye.current, blend);
    camera.lookAt(target.current);
    first.current = false;
    if (
      target.current.distanceToSquared(desired.current) +
        camera.position.distanceToSquared(eye.current) >
      0.0002
    )
      invalidate();
  });
  return null;
}
