import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useRef } from "react";
import { MathUtils, OrthographicCamera, Vector3, type Group } from "three";
import { CanvasLabel } from "./CanvasLabel";
import { WorldTrees } from "./WorldScene";
import {
  HOTEL,
  floorY,
  hotelFlights,
  hotelFloors,
  hotelLandscaping,
  hotelParking,
  hotelLobby,
  hotelLeisure,
  hotelRooms,
  hotelRoomsForFloor,
  roomNumber,
  waitingPartitions,
  type HotelArea,
  type HotelFloor,
  type HotelPoint,
  type HotelRoom,
  type HotelStation,
} from "@/game/lagoon-hotel-lot";
import type { WalkPoint } from "@/game/grid-walk-path";
import type { DayPhase } from "@/lib/world-simulation";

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
  emissive = "#000000",
  emissiveIntensity = 0,
}: {
  at: HotelPoint;
  size: HotelPoint;
  color: string;
  alpha?: number;
  emissive?: string;
  emissiveIntensity?: number;
}) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        emissive={emissive}
        emissiveIntensity={emissiveIntensity}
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

function Exterior({ night }: { night: boolean }) {
  const height = HOTEL.rise * hotelFloors.length;
  return (
    <>
      <Block at={[0, (height + 2.8) / 2, -0.4]} size={[19, height - 2.8, 13.6]} color={stone} />
      {[-5.4, 5.4].map((x) => (
        <Block key={x} at={[x, 1.4, -0.4]} size={[8.1, 2.8, 13.6]} color={stone} />
      ))}
      <Block at={[0, 1.4, -0.35]} size={[2.7, 2.8, 11.3]} color={timber} />
      <Block at={[0, height + 0.14, -0.4]} size={[19.45, 0.32, 14.05]} color={green} />
      <Block at={[0, height + 0.34, -0.4]} size={[18.75, 0.14, 13.32]} color={cream} />
      {[-4.6, 4.6].map((x) => (
        <Block key={x} at={[x, height + 0.64, -1.8]} size={[2.1, 0.55, 1.3]} color="#8f998c" />
      ))}
      {[1, 2, 3].map((floor) => (
        <group key={floor} position-y={floor * HOTEL.rise}>
          <Block at={[0, 0, 6.045]} size={[19.15, 0.19, 0.22]} color={green} />
          <Block at={[9.55, 0, 0]} size={[0.23, 0.19, 12.15]} color={green} />
          <Block at={[0, 1.67, 6.15]} size={[2.16, 2.52, 0.15]} color={green} />
          <Block at={[0, 1.66, 6.255]} size={[1.67, 2.2, 0.08]} color={blue} />
          {[-1, 1].map((side) =>
            [-4.6, -1.45, 1.65, 4.5].map((z) => (
              <group key={side + ":" + z} position={[side * 9.565, 1.72, z]}>
                <Block at={[0, 0, 0]} size={[0.15, 1.87, 1.62]} color={timber} />
                <Block at={[side * 0.105, 0, 0]} size={[0.08, 1.58, 1.36]} color="#d8bd91" emissive="#f0bd79" emissiveIntensity={0.18} />
              </group>
            )),
          )}
        </group>
      ))}
      <HotelFacadeDetails />
      <pointLight position={[-7.4, 7.5, 8.2]} intensity={night ? 5.5 : 1.15} distance={18} color="#ffd6a0" />
      <pointLight position={[7.4, 7.5, 8.2]} intensity={5.5} distance={18} color="#ffd6a0" />
      <pointLight position={[0, 10.5, 8.5]} intensity={night ? 4.2 : 0.9} distance={16} color="#ffe2b8" />
      {[-8.87, 8.87].map((x) => (
        <Block key={x} at={[x, height / 2, 6.12]} size={[0.46, height, 0.23]} color={timber} />
      ))}
      <Block at={[0, 3.26, 7.45]} size={[7.5, 0.29, 3.25]} color={green} />
      <Block at={[0, 3.08, 6.42]} size={[8.6, 0.14, 0.24]} color="#d7c39f" />
      <Block at={[0, 3.43, 8.9]} size={[7.7, 0.16, 0.18]} color={cream} />
      <Block at={[0, 3.53, 7.45]} size={[7.65, 0.14, 3.3]} color="#eee5d5" />
      <Block at={[0, 3.53, 9.03]} size={[7.55, 0.39, 0.19]} color={green} />
      <CanvasLabel text="LAIM HOTEL & SUITES" position={[0, 3.54, 9.15]} fontSize={0.38} />
      <CanvasLabel text="LAIM HOTEL & SUITES" position={[0, 12.25, 6.55]} fontSize={0.66} color="#f5e5c8" />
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
    </>
  );
}


function PoolWater() {
  const water = useRef<Group>(null);
  useFrame(({ invalidate }) => {
    if (!water.current) return;
    water.current.position.y = 0.153;
    water.current.scale.z = 1 + Math.sin(performance.now() * 0.0008) * 0.003;
    invalidate();
  });
  return (
    <group ref={water} position={[11.25, 0.153, -2.1]}>
      <Block at={[0, 0, 0]} size={[4.25, 0.045, 8.0]} color="#55aab7" emissive="#1e758b" emissiveIntensity={0.24} />
      {[-2.4, 0, 2.4].map((z) => (
        <Block key={z} at={[0, 0.028, z]} size={[3.7, 0.012, 0.035]} color="#b9e1d8" alpha={0.58} />
      ))}
    </group>
  );
}

function PalmTree({ x, z, scale = 1 }: { x: number; z: number; scale?: number }) {
  return (
    <group position={[x, 0, z]} scale={scale}>
      <Block at={[0, 1.25, 0]} size={[0.22, 2.5, 0.22]} color="#806044" />
      {Array.from({ length: 7 }, (_, index) => (
        <group key={index} rotation-y={(index * Math.PI * 2) / 7} rotation-z={-0.58}>
          <Block at={[0.78, 2.42, 0]} size={[1.55, 0.09, 0.2]} color="#477b50" />
          <Block at={[1.3, 2.36, 0]} size={[0.65, 0.055, 0.12]} color="#69965a" />
        </group>
      ))}
      <Block at={[0, 2.45, 0]} size={[0.36, 0.34, 0.36]} color="#a4774c" />
    </group>
  );
}

function ParkingCar({ x, z, color }: { x: number; z: number; color: string }) {
  return (
    <group position={[x, 0, z]} rotation-y={Math.PI / 2}>
      <Block at={[0, 0.48, 0]} size={[1.72, 0.5, 3.05]} color={color} />
      <Block at={[0, 0.83, -0.12]} size={[1.32, 0.48, 1.62]} color={color} />
      <Block at={[0, 0.86, -0.12]} size={[1.22, 0.34, 1.48]} color="#8da8a5" alpha={0.72} />
      <Block at={[0, 0.86, 0.68]} size={[1.2, 0.32, 0.08]} color="#26383d" />
      {[-0.86, 0.86].map((x) =>
        [-0.92, 0.92].map((zWheel) => (
          <mesh key={x + ":" + zWheel} position={[x, 0.3, zWheel]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.27, 0.27, 0.16, 12]} />
            <meshStandardMaterial color="#202526" roughness={0.95} />
          </mesh>
        )),
      )}
      {[-0.55, 0.55].map((x) => (
        <Block key={x} at={[x, 0.47, 1.51]} size={[0.32, 0.16, 0.045]} color="#f5d9a0" emissive="#f5d9a0" emissiveIntensity={0.35} />
      ))}
      <Block at={[0, 0.48, -1.53]} size={[1.0, 0.14, 0.045]} color="#8e3831" />
    </group>
  );
}

function CompoundGrounds({ night }: { night: boolean }) {
  return (
    <>
      {/* Expanded private hotel compound: paved arrival court and two parking courts. */}
      <Block at={[0, -0.17, 1.5]} size={[46, 0.2, 38]} color="#c9bca5" />
      <Block at={[-16.0, -0.045, 1.5]} size={[9.0, 0.07, 25.5]} color="#c8c9c2" />
      <Block at={[16.0, -0.045, 1.5]} size={[9.0, 0.07, 25.5]} color="#c8c9c2" />
      <Block at={[0, -0.025, 12.0]} size={[7.2, 0.055, 12.2]} color="#d2c5ad" />
      <Block at={[0, 0.018, 7.9]} size={[6.8, 0.055, 6.8]} color="#ded2bd" />
      <Block at={[0, 0.052, 11.8]} size={[9.2, 0.055, 0.18]} color="#eee8d9" />
      <Block at={[0, 0.052, 15.2]} size={[9.2, 0.055, 0.18]} color="#eee8d9" />
      {/* Marked parking bays with parked vehicles; the central arrival lane remains clear. */}
      {hotelParking.map((spot, index) => (
        <group key={spot.x + ":" + spot.z}>
          <Block at={[spot.x - 1.72, 0.012, spot.z]} size={[0.055, 0.025, 2.35]} color="#eee8d9" />
          <Block at={[spot.x + 1.72, 0.012, spot.z]} size={[0.055, 0.025, 2.35]} color="#eee8d9" />
          <ParkingCar x={spot.x} z={spot.z} color={["#d6d8d2", "#315f83", "#9c3f32", "#d5a33c", "#3f6d55", "#202b32"][index % 6]!} />
        </group>
      ))}
      <Block at={[-10.7, 0.08, 7.5]} size={[2.1, 0.16, 5.1]} color="#75906c" />
      <Block at={[7.5, 0.08, 7.6]} size={[2.1, 0.16, 4.9]} color="#75906c" />
      {[-11.1, -10.3, 7.0, 7.8].map((x, i) => (
        <WorldTrees key={x} positions={[{ position: [x, 7.3], height: 1.7, canopyScale: 1.45 + (i % 2) * 0.18 }]} />
      ))}
      {/* Continuous perimeter wall, illuminated piers and a controlled vehicle entrance. */}
      <Block at={[-23, 0.92, 1.5]} size={[0.34, 1.84, 38]} color="#d9c8aa" />
      <Block at={[23, 0.92, 1.5]} size={[0.34, 1.84, 38]} color="#d9c8aa" />
      <Block at={[0, 0.92, -17.5]} size={[46, 1.84, 0.34]} color="#d9c8aa" />
      <Block at={[-13.25, 0.92, 20.5]} size={[19.5, 1.84, 0.34]} color="#d9c8aa" />
      <Block at={[13.25, 0.92, 20.5]} size={[19.5, 1.84, 0.34]} color="#d9c8aa" />
      {Array.from({ length: 12 }, (_, i) => -21.5 + i * 3.9).map((z) => (
        <Block key={"left-pier-" + z} at={[-23, 0.98, z]} size={[0.52, 1.96, 0.52]} color="#b89d7c" />
      ))}
      {Array.from({ length: 12 }, (_, i) => -21.5 + i * 3.9).map((z) => (
        <Block key={"right-pier-" + z} at={[23, 0.98, z]} size={[0.52, 1.96, 0.52]} color="#b89d7c" />
      ))}
      {[-22, -18, -14, -10, -6, -2, 2, 6, 10, 14, 18, 22].map((x) => (
        <Block key={"rear-pier-" + x} at={[x, 0.98, -17.5]} size={[0.52, 1.96, 0.52]} color="#b89d7c" />
      ))}
      {[-22, -18, -14, -10, -6, 6, 10, 14, 18, 22].map((x) => (
        <Block key={"front-pier-" + x} at={[x, 0.98, 20.5]} size={[0.52, 1.96, 0.52]} color="#b89d7c" />
      ))}
      <group position={[-3.5, 0, 20.5]} rotation-y={-0.78}>
        {Array.from({ length: 9 }, (_, i) => (
          <Block key={i} at={[i * 0.42, 1.0, 0]} size={[0.075, 1.9, 0.075]} color={dark} />
        ))}
        <Block at={[1.68, 0.28, 0]} size={[3.55, 0.09, 0.09]} color={dark} />
        <Block at={[1.68, 1.78, 0]} size={[3.55, 0.09, 0.09]} color={dark} />
      </group>
      <group position={[3.5, 0, 20.5]} rotation-y={0.78}>
        {Array.from({ length: 9 }, (_, i) => (
          <Block key={i} at={[-i * 0.42, 1.0, 0]} size={[0.075, 1.9, 0.075]} color={dark} />
        ))}
        <Block at={[-1.68, 0.28, 0]} size={[3.55, 0.09, 0.09]} color={dark} />
        <Block at={[-1.68, 1.78, 0]} size={[3.55, 0.09, 0.09]} color={dark} />
      </group>
      <Block at={[-3.5, 1.35, 20.5]} size={[0.72, 2.7, 0.72]} color={green} />
      <Block at={[3.5, 1.35, 20.5]} size={[0.72, 2.7, 0.72]} color={green} />
      <CanvasLabel text="LAIM HOTEL & SUITES" position={[0, 2.45, 20.65]} fontSize={0.43} color={dark} />
      <pointLight position={[-22.5, 2.1, 2]} intensity={night ? 2.4 : 0.45} distance={12} color="#ffd59d" />
      <pointLight position={[22.5, 2.1, 2]} intensity={night ? 2.4 : 0.45} distance={12} color="#ffd59d" />
      <pointLight position={[0, 2.1, -17]} intensity={night ? 2.4 : 0.45} distance={12} color="#ffd59d" />
      <pointLight position={[0, 2.1, 20]} intensity={night ? 2.8 : 0.55} distance={12} color="#ffd59d" />
      <pointLight position={[12.5, 2.4, -2.0]} intensity={3.8} distance={12} color="#69c6d5" />
      <pointLight position={[-16.2, 3.2, 3]} intensity={night ? 2.2 : 0.45} distance={10} color="#ffd59d" />
      <pointLight position={[17.2, 3.2, 3]} intensity={night ? 2.2 : 0.45} distance={10} color="#ffd59d" />
      {/* Security lodge and gated arrival */}
      <Block at={[-12.2, 0.9, 1.6]} size={[3.1, 1.8, 2.8]} color={cream} />
      <Block at={[-12.2, 1.85, 1.6]} size={[3.18, 0.16, 2.9]} color={green} />
      <Block at={[-12.2, 1.05, 3.02]} size={[1.5, 0.95, 0.06]} color={blue} alpha={0.72} />
      <CanvasLabel text="SECURITY" position={[-12.2, 2.08, 3.1]} fontSize={0.3} color={dark} />
      {/* Rear accommodation wing and separate leisure pavilion */}
      <Block at={[-5.9, 5.9, -8.2]} size={[7.4, 11.8, 6.8]} color="#cbb99d" />
      <Block at={[-5.9, 11.92, -8.2]} size={[7.65, 0.22, 7.05]} color={green} />
      {[1, 2, 3].map((floor) => (
        <group key={floor} position-y={floor * HOTEL.rise}>
          {[-8.6, -6.1, -3.6].map((x) => (
            <group key={x} position={[x, 1.72, -4.76]}>
              <Block at={[0, 0, 0]} size={[1.45, 1.7, 0.12]} color={green} />
              <Block at={[0, 0, 0.075]} size={[1.19, 1.43, 0.045]} color={blue} />
              <Block at={[0, -0.94, 0.14]} size={[1.7, 0.12, 0.75]} color="#d8c6a8" />
            </group>
          ))}
        </group>
      ))}
      <Block at={[10.6, 1.65, -11.1]} size={[7.3, 3.3, 7.5]} color="#d8cbb3" />
      <Block at={[10.6, 3.36, -11.1]} size={[7.55, 0.18, 7.75]} color={green} />
      <Block at={[10.6, 1.65, -7.28]} size={[6.4, 2.3, 0.12]} color={blue} alpha={0.7} emissive="#b9d8d8" emissiveIntensity={0.12} />
      <CanvasLabel text="POOL LOUNGE & CHANGING" position={[10.6, 3.05, -7.12]} fontSize={0.34} />
      {/* Pool surround, coping, water and sun loungers */}
      <group position={[1.3, 0, 0]}>
      <Block at={[11.2, 0.055, -2.1]} size={[6.4, 0.11, 9.6]} color="#d9c8a8" />
      <Block at={[11.2, 0.12, -2.1]} size={[4.8, 0.12, 8.9]} color="#e8e3d5" />
      <Block at={[11.2, 0.19, -2.1]} size={[4.5, 0.035, 8.55]} color="#b9d7d2" />
      <Block at={[11.2, 0.205, -2.1]} size={[4.25, 0.025, 8.25]} color="#4f9eaa" />
      <PoolWater />
      {/* Entry steps and stainless ladder at the shallow end. */}
      {[0, 1, 2].map((step) => (
        <Block key={step} at={[9.92 + step * 0.22, 0.13 + step * 0.045, 0.78 + step * 0.22]} size={[0.72, 0.07, 0.34]} color="#d5e5df" />
      ))}
      {[-0.22, 0.22].map((x) => (
        <Block key={x} at={[11.2 + x, 0.72, 1.05]} size={[0.055, 1.15, 0.055]} color="#b7c4bd" />
      ))}
      <Block at={[11.2, 1.25, 1.05]} size={[0.48, 0.055, 0.055]} color="#b7c4bd" />
      {/* Poolside rinse shower, towel station and deck lighting. */}
      <Block at={[8.62, 1.12, -5.2]} size={[0.12, 2.2, 0.12]} color="#9aa9a2" />
      <Block at={[8.62, 2.18, -5.2]} size={[0.62, 0.08, 0.08]} color="#9aa9a2" />
      <Block at={[8.92, 0.72, -5.2]} size={[0.55, 0.95, 0.48]} color={cream} />
      {[-5.6, 1.2].map((z) => (
        <group key={z} position={[14.45, 0, z]}>
          <Block at={[0, 0.48, 0]} size={[0.12, 0.96, 0.12]} color={timber} />
          <Block at={[0, 0.98, 0]} size={[0.78, 0.12, 0.78]} color="#d6c19e" />
        </group>
      ))}
      {[-4.5, -2.7, -0.9, 0.9].map((z) => (
        <group key={z} position={[14.3, 0, z]}>
          <Block at={[0, 0.25, 0]} size={[0.85, 0.18, 1.5]} color="#f3ead8" />
          <Block at={[0, 0.43, -0.53]} size={[0.85, 0.28, 0.16]} color="#e6dcc8" />
        </group>
      ))}
      {/* Timber pool cabanas */}
      {[-4.2, 1.2].map((z) => (
        <group key={z} position={[7.2, 0, z]}>
          {[-1.15, 1.15].map((x) => (
            <Block key={x} at={[x, 1.28, 0]} size={[0.13, 2.56, 0.13]} color={timber} />
          ))}
          <Block at={[0, 2.62, 0]} size={[2.6, 0.18, 2.5]} color={timber} />
          <Block at={[0, 2.76, 0]} size={[2.5, 0.12, 2.4]} color="#8b6547" />
          <Seat x={0} z={0.45} />
        </group>
      ))}
      </group>
      {[-12.5, -9.4, 5.4, 8.5, 14.2].map((x, i) => (
        <PalmTree key={x} x={x} z={i % 2 ? -10 : 5.1} scale={i % 2 ? 0.85 : 1} />
      ))}
      {/* Roof plant, service enclosure and elevated water tank */}
      <Block at={[18.4, 0.85, -12.4]} size={[2.1, 1.7, 2.1]} color={cream} />
      <Block at={[18.4, 1.75, -12.4]} size={[2.2, 0.14, 2.2]} color={green} />
      <Block at={[18.4, 3.35, -12.4]} size={[0.25, 3.2, 0.25]} color={dark} />
      <Block at={[18.4, 4.95, -12.4]} size={[1.2, 0.22, 1.2]} color={dark} />
    </>
  );
}

function HotelFacadeDetails() {
  return (
    <>
      {[1, 2, 3].map((floor) => (
        <group key={floor} position-y={floor * HOTEL.rise}>
          <Block at={[0, 0.08, 6.13]} size={[19.1, 0.2, 0.3]} color={green} />
          {[-7.6, -5.25, -2.92, 2.92, 5.25, 7.6].map((x) => (
            <group key={x} position={[x, 1.72, 6.23]}>
              <Block at={[0, 0, 0]} size={[1.7, 1.82, 0.11]} color={timber} />
              <Block at={[0, 0, 0.07]} size={[1.48, 1.58, 0.055]} color="#d8bd91" emissive="#f0bd79" emissiveIntensity={0.22} />
              <Block at={[0, 0, 0.11]} size={[0.055, 1.56, 0.04]} color={cream} />
              <Block at={[0, 0, 0.11]} size={[1.46, 0.055, 0.04]} color={cream} />
              <Block at={[0, -0.94, 0.34]} size={[1.85, 0.12, 0.85]} color="#c8b28f" />
              <Block at={[0, -0.84, 0.68]} size={[1.85, 0.07, 0.07]} color={green} />
            </group>
          ))}
        </group>
      ))}
      {/* Central glazed atrium: continuous curtain wall, mullions and a recessed entrance volume. */}
      <Block at={[0, 7.35, 6.31]} size={[4.65, 8.95, 0.18]} color="#365b61" />
      <Block at={[0, 7.35, 6.42]} size={[4.28, 8.55, 0.045]} color="#d9c39a" alpha={0.72} emissive="#e6b875" emissiveIntensity={0.28} />
      {[-1.42, 0, 1.42].map((x) => (
        <Block key={x} at={[x, 7.35, 6.48]} size={[0.075, 8.55, 0.055]} color={cream} />
      ))}
      {[3.15, 5.55, 7.95, 10.35, 12.75].map((y) => (
        <Block key={y} at={[0, y, 6.49]} size={[4.35, 0.075, 0.055]} color={cream} />
      ))}
      {[-8.9, 8.9].map((x) => (
        <Block key={x} at={[x, 7.2, 6.42]} size={[0.38, 11.2, 0.34]} color="#a88b6a" />
      ))}
      {/* Stepped rear wing and roof plant screen, matching the offset blueprint massing. */}
      <Block at={[-5.5, 9.35, -5.5]} size={[7.4, 9.7, 2.1]} color="#c7b596" />
      <Block at={[-5.5, 14.28, -5.5]} size={[7.8, 0.24, 2.35]} color={green} />
      <Block at={[6.9, 12.05, -4.8]} size={[5.0, 4.1, 2.15]} color="#d2c2a7" />
      <Block at={[6.9, 14.18, -4.8]} size={[5.3, 0.2, 2.45]} color={green} />
      <Block at={[0, 14.78, -0.1]} size={[20.1, 0.2, 13.1]} color={green} />
      <Block at={[0, 7.4, -0.1]} size={[19.6, 0.12, 12.65]} color="#eee5d5" />
      <Block at={[0, 7.52, -0.1]} size={[6.2, 0.18, 3.2]} color="#d8c8aa" />
      <Block at={[0, 7.72, -0.1]} size={[5.6, 0.18, 2.6]} color="#eee5d5" />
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
  if (item.id === "restaurant" || item.id === "banquet") {
    const rows = item.id === "banquet" ? [-1.68, -0.84, 0, 0.84, 1.68] : [-0.42, 0.42];
    const columns = item.id === "banquet" ? [-2.0, -0.67, 0.67, 2.0] : [-0.82, 0.82];
    return (
      <>
        <Block at={[0, 0.018, 0]} size={[item.width, 0.035, item.depth]} color="#d7c7ac" />
        {rows.map((z) => columns.map((x) => (
          <group key={x + ":" + z}>
            <Block at={[x, 0.52, z]} size={item.id === "banquet" ? [0.52, 0.12, 0.42] : [0.72, 0.12, 0.58]} color={timber} />
            <Block at={[x, 0.6, z]} size={item.id === "banquet" ? [0.47, 0.07, 0.37] : [0.65, 0.07, 0.5]} color="#d7c5a5" />
            {item.id === "banquet" ? (
              <>
                {[-0.15, 0.15].flatMap((offset) => [-1, 1].map((side) => (
                  <Block key={side + ":" + offset} at={[x + offset, 0.27, z + side * 0.29]} size={[0.22, 0.4, 0.12]} color={green} />
                )))}
                {[-1, 1].map((side) => (
                  <Block key={side + "x"} at={[x + side * 0.39, 0.27, z]} size={[0.12, 0.4, 0.3]} color={green} />
                ))}
              </>
            ) : (
              <>
                {[-1, 1].map((side) => (
                  <Block key={side} at={[x, 0.27, z + side * 0.47]} size={[0.55, 0.4, 0.11]} color={green} />
                ))}
                {[-1, 1].map((side) => (
                  <Block key={side + "x"} at={[x + side * 0.43, 0.27, z]} size={[0.11, 0.4, 0.48]} color={green} />
                ))}
              </>
            )}
          </group>
        )))}
        <CanvasLabel text={item.id === "banquet" ? "CONFERENCE & BANQUET - 150-200 SEATS" : "ALL-DAY DINING"} position={[0, 1.75, 0]} fontSize={0.42} color={dark} />
      </>
    );
  }
  if (item.id === "bar") {
    return (
      <>
        <Block at={[0, 0.55, 0]} size={[item.width, 1.1, 0.56]} color={timber} />
        <Block at={[0, 1.14, 0]} size={[item.width + 0.12, 0.12, 0.68]} color="#d8c5a5" />
        {[-0.85, 0, 0.85].map((x) => (
          <group key={x}>
            <Block at={[x, 0.55, 0.72]} size={[0.12, 0.72, 0.12]} color={dark} />
            <Block at={[x, 0.94, 0.72]} size={[0.5, 0.1, 0.5]} color={green} />
          </group>
        ))}
        <CanvasLabel text="EXECUTIVE BAR" position={[0, 1.72, 0]} fontSize={0.4} color={dark} />
      </>
    );
  }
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
    <group position-x={room.x} scale={[0.96, 1.06, room.side === 1 ? -1.06 : 1.06]}>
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
      <Block at={[0, 1.77, -5.31]} size={[0.075, 1.22, 0.12]} color={accent} />
      <Block at={[-1.15, 0.07, -3.3]} size={[2.3, 0.12, 2.5]} color={floor === 1 ? "#d8c9ad" : "#bca98c"} />
      <Block at={[-0.39, 0.74, -4.45]} size={[0.18, 0.08, 0.18]} color="#e4d0a4" />
      <Block at={[-0.39, 0.92, -4.45]} size={[0.11, 0.28, 0.11]} color="#d8c18c" />
      <Block at={[0.97, 1.72, -3.72]} size={[0.88, 0.5, 0.08]} color={dark} />
      {floor > 1 && (
        <>
          <Block at={[0, 0.02, -5.85]} size={[2.8, 0.08, 1.15]} color="#b79b78" />
          <Block at={[0, 0.58, -6.35]} size={[2.8, 1.05, 0.09]} color={green} alpha={0.72} />
          {[-1.35, 1.35].map((x) => (
            <Block key={x} at={[x, 0.55, -6.35]} size={[0.08, 1.05, 0.1]} color={timber} />
          ))}
        </>
      )}
      {/* Added suite fittings: wardrobe, desk, chair, luggage bench and warm bedside lighting. */}
      <Block at={[0, 0.045, -3.02]} size={[2.92, 0.045, 1.55]} color={floor === 1 ? "#b7a58c" : "#8f9d91"} />
      <Block at={[1.32, 1.08, -2.35]} size={[0.54, 2.12, 0.72]} color={floor === 1 ? "#9c795d" : "#6e7e7b"} />
      <Block at={[1.32, 1.08, -1.98]} size={[0.42, 1.88, 0.035]} color={floor === 1 ? "#c6ad8b" : "#b9c4b7"} />
      <Block at={[1.08, 1.08, -1.94]} size={[0.045, 0.12, 0.045]} color="#d8c18c" />
      <Block at={[-1.18, 0.78, -2.18]} size={[0.88, 0.12, 0.58]} color={timber} />
      <Block at={[-1.18, 0.84, -2.18]} size={[0.82, 0.06, 0.52]} color="#d8c5a5" />
      {[-1.48, -0.88].map((x) => <Block key={x} at={[x, 0.38, -2.18]} size={[0.07, 0.72, 0.07]} color={dark} />)}
      <Block at={[-1.18, 0.42, -1.54]} size={[0.55, 0.12, 0.48]} color={green} />
      <Block at={[-1.18, 0.78, -1.54]} size={[0.5, 0.48, 0.1]} color={green} />
      <Block at={[0.98, 0.44, -5.2]} size={[0.62, 0.12, 0.42]} color={timber} />
      <Block at={[0.98, 0.7, -5.2]} size={[0.08, 0.42, 0.08]} color="#d7bd8f" />
      <Block at={[-1.38, 0.46, -4.58]} size={[0.42, 0.82, 0.42]} color={timber} />
      <Block at={[-1.38, 0.9, -4.58]} size={[0.48, 0.1, 0.48]} color="#d9c6a8" />
      <Block at={[-1.38, 1.18, -4.58]} size={[0.12, 0.42, 0.12]} color="#d6bf8e" />
      {floor === 2 && <><Block at={[0.78, 0.38, -2.78]} size={[0.92, 0.58, 0.58]} color="#526f70" /><Block at={[0.78, 0.72, -3.02]} size={[0.92, 0.62, 0.12]} color="#526f70" /><Block at={[0.78, 0.7, -2.42]} size={[0.92, 0.08, 0.55]} color="#d8c5a5" /></>}
      <Block at={[0, 1.77, -5.33]} size={[0.075, 1.22, 0.11]} color={accent} />
      <Block at={[0, 2.68, -3.45]} size={[0.72, 0.08, 0.72]} color="#d6b77d" emissive="#f0c77f" emissiveIntensity={0.55} />
      <Block at={[0, 0.048, -2.35]} size={[2.35, 0.035, 1.0]} color={floor === 1 ? "#8f7764" : "#6e7c77"} />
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
          {[-0.74, 0.74].map((side) => (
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
            <Block at={[0, 2.58, 0.12]} size={[2.62, 0.18, 0.22]} color={timber} />
            <Block at={[0, 2.69, 0.12]} size={[1.62, 0.045, 0.12]} color="#d8c18c" />
            <Block at={[0, 2.38, -1.0]} size={[1.35, 0.045, 1.18]} color="#f0e7d5" />
            {[-0.88, 0.88].map((x) => <Block key={x} at={[x, 1.32, -1.0]} size={[0.045, 2.12, 1.86]} color="#9baaa4" />)}
            <Block at={[1.34, 1.48, 0.16]} size={[0.22, 0.58, 0.1]} color={dark} />
            <Block at={[1.34, 1.64, 0.22]} size={[0.1, 0.08, 0.035]} color="#8ec3ad" />
            <Block at={[1.34, 1.43, 0.22]} size={[0.1, 0.08, 0.035]} color="#d8c18c" />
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

function HotelLeisure({ onStation }: { onStation: (item: HotelStation) => void }) {
  return (
    <>
      {hotelLeisure.filter((item) => item.id === "gym").map((item) => (
        <group key={item.id} position={[item.x, 0, item.z]} onClick={click(() => onStation(item))}>
          {/* Dedicated, enclosed facility bay with a readable entrance and finish palette. */}
          <Block at={[0, 0.018, 0]} size={[item.width, 0.035, item.depth]} color="#d7c7ac" />
          <Block at={[0, 1.34, -item.depth / 2]} size={[item.width, 2.68, 0.13]} color={cream} />
          <Block at={[item.width / 2, 1.34, 0]} size={[0.13, 2.68, item.depth]} color={cream} />
          <Block at={[-item.width / 2, 1.34, -0.86]} size={[0.13, 2.68, 0.58]} color={cream} />
          <Block at={[-item.width / 2, 1.34, 0.86]} size={[0.13, 2.68, 0.58]} color={cream} />
          <Block at={[0, 2.72, 0]} size={[item.width, 0.12, item.depth]} color="#e9dfcc" />
          <pointLight position={[0, 2.35, 0]} intensity={2.6} distance={10} color="#ffe0b0" />
          <Block at={[0, 0.13, 0]} size={[item.width - 0.18, 0.08, item.depth - 0.18]} color={item.id === "gym" ? "#899b91" : "#d8c9b1"} />
          <Block at={[0, 2.12, -item.depth / 2 + 0.09]} size={[item.width - 0.35, 0.12, 0.08]} color={green} />
          <Block at={[0, 1.62, -item.depth / 2 + 0.11]} size={[item.width - 0.48, 0.055, 0.045]} color={timber} />
          <Block at={[-1.9, 1.35, -item.depth / 2 + 0.105]} size={[1.1, 2.2, 0.035]} color={blue} alpha={0.34} />
          <CanvasLabel text={item.id === "gym" ? "FITNESS & WELLNESS" : item.id === "spa" ? "SPA & TREATMENT" : "GAME & RECREATION"} position={[0.72, 2.34, -item.depth / 2 + 0.18]} fontSize={0.27} color={dark} />
          {item.id === "gym" ? (
            <>
              {/* Three commercial treadmills: deck, belt, uprights, handrails and console. */}
              {[-2.0, 0, 2.0].map((x) => (
                <group key={x} position={[x, 0, -0.22]}>
                  <Block at={[0, 0.2, 0.16]} size={[0.82, 0.18, 1.05]} color={dark} />
                  <Block at={[0, 0.302, 0.16]} size={[0.67, 0.035, 0.88]} color="#252f32" />
                  {[-0.32, 0.32].map((side) => (
                    <Block key={side} at={[side, 0.76, -0.25]} size={[0.075, 1.18, 0.075]} color="#66777a" />
                  ))}
                  {[-0.32, 0.32].map((side) => (
                    <Block key={side} at={[side, 1.31, -0.48]} size={[0.1, 0.09, 0.62]} color="#66777a" />
                  ))}
                  <Block at={[0, 1.36, -0.55]} size={[0.68, 0.35, 0.12]} color="#263b43" />
                  <Block at={[0, 1.37, -0.62]} size={[0.48, 0.2, 0.035]} color={blue} />
                  <Block at={[0, 0.08, -0.26]} size={[0.92, 0.12, 0.12]} color={timber} />
                </group>
              ))}
              {/* Dumbbell rack, paired weights, adjustable bench and exercise bike. */}
              <Block at={[-2.18, 0.58, 0.82]} size={[1.28, 0.12, 0.38]} color={dark} />
              <Block at={[-2.18, 0.83, 0.82]} size={[1.18, 0.08, 0.3]} color="#64777b" />
              {[-2.62, -2.34, -2.06, -1.78].map((x, index) => (
                <group key={x}>
                  <Block at={[x, 0.99, 0.82]} size={[0.055, 0.13 + (index % 2) * 0.05, 0.055]} color={dark} />
                  <Block at={[x - 0.07, 0.99, 0.82]} size={[0.08, 0.16 + (index % 2) * 0.05, 0.12]} color="#8d9694" />
                  <Block at={[x + 0.07, 0.99, 0.82]} size={[0.08, 0.16 + (index % 2) * 0.05, 0.12]} color="#8d9694" />
                </group>
              ))}
              <Block at={[0.15, 0.48, 0.82]} size={[1.22, 0.14, 0.32]} color="#35464a" />
              <Block at={[0.15, 0.68, 0.82]} size={[1.1, 0.16, 0.28]} color="#607f82" />
              <Block at={[1.8, 0.5, 0.8]} size={[0.62, 0.12, 0.46]} color={dark} />
              <Block at={[1.8, 0.92, 0.8]} size={[0.1, 0.78, 0.1]} color="#66777a" />
              <Block at={[1.8, 1.32, 0.8]} size={[0.56, 0.1, 0.1]} color="#66777a" />
              <Block at={[1.8, 0.95, 0.49]} size={[0.46, 0.42, 0.08]} color={blue} />
              <Block at={[0, 0.04, -0.98]} size={[5.45, 0.035, 0.06]} color="#d9e4dc" />
              <CanvasLabel text="CARDIO  •  STRENGTH  •  FREE WEIGHTS" position={[0, 1.88, 0.38]} fontSize={0.22} color={dark} />
            </>
          ) : item.id === "spa" ? (
            <>
              {/* Three private treatment bays with massage tables, bolsters and privacy screens. */}
              {[-1.85, 0, 1.85].map((x) => (
                <group key={x}>
                  <Block at={[x, 0.37, 0.05]} size={[1.32, 0.55, 0.76]} color="#9b765d" />
                  <Block at={[x, 0.68, 0.05]} size={[1.24, 0.12, 0.7]} color="#f0e8d8" />
                  <Block at={[x, 0.77, -0.2]} size={[0.48, 0.1, 0.25]} color="#8eb2ad" />
                  <Block at={[x, 0.16, -0.28]} size={[0.1, 0.28, 0.1]} color={timber} />
                  <Block at={[x, 0.16, 0.38]} size={[0.1, 0.28, 0.1]} color={timber} />
                  <Block at={[x - 0.72, 1.05, 0.05]} size={[0.055, 1.9, 0.82]} color={blue} alpha={0.32} />
                  <Block at={[x, 1.54, 0.72]} size={[0.62, 0.42, 0.08]} color="#a8b9ac" />
                </group>
              ))}
              <Block at={[-2.35, 0.48, -0.82]} size={[0.75, 0.9, 0.3]} color={timber} />
              <Block at={[-2.35, 0.96, -0.82]} size={[0.82, 0.08, 0.36]} color="#e8dfcf" />
              <Block at={[2.3, 0.68, -0.78]} size={[0.9, 0.12, 0.5]} color="#8eb2ad" />
              <CanvasLabel text="PRIVATE MASSAGE & THERAPY SUITES" position={[0, 1.78, 0.78]} fontSize={0.22} color={dark} />
            </>
          ) : (
            <>
              {/* Recreation lounge with pool table, cue rails, balls, sofa and media wall. */}
              <Block at={[0.15, 0.52, -0.28]} size={[2.05, 0.18, 1.12]} color={timber} />
              <Block at={[0.15, 0.64, -0.28]} size={[1.88, 0.08, 0.96]} color="#326c61" />
              {[-0.72, 0.15, 1.02].map((x) => (
                <group key={x}>
                  <Block at={[x, 0.69, -0.63]} size={[0.08, 0.12, 0.08]} color="#f1e8d4" />
                  <Block at={[x, 0.69, 0.07]} size={[0.08, 0.12, 0.08]} color="#e0b45e" />
                </group>
              ))}
              {[-0.8, 0.8].map((x) => (
                <Block key={x} at={[x, 0.35, 0.86]} size={[0.72, 0.62, 0.58]} color={green} />
              ))}
              <Block at={[0, 0.78, 0.88]} size={[1.85, 0.12, 0.52]} color="#c3a17b" />
              <Block at={[0, 1.45, -0.98]} size={[2.3, 1.2, 0.09]} color={dark} />
              <Block at={[0, 1.45, -0.91]} size={[2.08, 0.98, 0.035]} color="#385c66" />
              <Block at={[-2.3, 0.4, -0.75]} size={[0.56, 0.75, 0.48]} color={timber} />
              <Block at={[2.3, 0.4, -0.75]} size={[0.56, 0.75, 0.48]} color={timber} />
              <CanvasLabel text="GAMES  •  LOUNGE  •  SOCIAL SPACE" position={[0, 2.02, 0.78]} fontSize={0.22} color={dark} />
            </>
          )}
        </group>
      ))}
    </>
  );
}

type SceneProps = {
  area: HotelArea;
  player: HotelPoint;
  dayPhase: DayPhase;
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
  dayPhase,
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
  const night = dayPhase === "night";
  const sky = dayPhase === "sunrise" ? "#e8c4a0" : dayPhase === "sunset" ? "#dba58d" : night ? "#8399ad" : "#b9d4e2";
  const sun = dayPhase === "sunrise" ? "#ffd1a0" : dayPhase === "sunset" ? "#f0a06c" : night ? "#b7c8dc" : "#fff1d2";
  const elevation = floorY(area);
  const landing = area !== 0 && !outside;
  const sections: [number, number, number, number][] = landing
    ? [
        [-9.5, 3.7, -6.8, 6.8],
        [5.3, 9.5, -6.8, 6.8],
        [3.7, 5.3, -6.8, -4.94],
        [3.7, 5.3, -0.58, 6.8],
        ...(area === 3 ? [[5.3, 14.5, -10, -2] as [number, number, number, number]] : []),
      ]
    : [outside ? [-21, 21, -15.5, 18.5] : [-9.5, 9.5, -6, 6]];
  return (
    <group scale={[1.18, 1, 1.18]}>
      <color attach="background" args={[sky]} />
      <ambientLight intensity={night ? 0.78 : dayPhase === "sunset" ? 1.02 : 1.28} />
      <hemisphereLight args={[sun, night ? "#64716f" : "#82977f", night ? 1.08 : 1.32]} />
      <directionalLight position={dayPhase === "sunset" ? [14, 11, 8] : [-10, 19, 13]} intensity={night ? 0.48 : dayPhase === "sunrise" || dayPhase === "sunset" ? 1.18 : 1.62} color={sun} />
      {sections.map(([left, right, near, far]) => (
        <mesh
          key={left + ":" + near}
          position={[(left + right) / 2, elevation - 0.092, (near + far) / 2]}
          onClick={(event) => {
            event.stopPropagation();
            if (event.delta < 6) onFloor([event.point.x / 1.18, event.point.z / 1.18]);
          }}
        >
          <boxGeometry args={[right - left, 0.18, far - near]} />
          <meshStandardMaterial color={outside ? "#b5987f" : area === 0 ? cream : "#a4957c"} />
        </mesh>
      ))}
      {outside && <><Exterior night={night} /><CompoundGrounds night={night} /></>}
      {(outside || area === 0) && (
        <group position={[0, 0, HOTEL.front]} onClick={click(onDoor)}>
          <SlidingDoors open={entranceOpen} glass />
        </group>
      )}
      {!outside && (
        <>
          <group position-y={elevation}>
            <Block at={[0, 1.46, -6.8]} size={[19, 2.92, 0.22]} color={area === 0 ? stone : cream} />
            <Block at={[-9.5, 0.22, 0]} size={[0.18, 0.44, 13.6]} color={green} />
            <Block at={[9.5, 0.22, 0]} size={[0.18, 0.44, 13.6]} color={green} />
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
                <Block at={[-2.0, 2.72, 1.1]} size={[1.0, 0.12, 1.0]} color="#d8c18c" emissive="#f0c77f" emissiveIntensity={0.65} />
                <Block at={[2.0, 2.72, 1.1]} size={[1.0, 0.12, 1.0]} color="#d8c18c" emissive="#f0c77f" emissiveIntensity={0.65} />
                <pointLight position={[-4.2, 2.55, 1.2]} intensity={2.2} distance={8} color="#ffd8a2" />
                <pointLight position={[1.5, 2.55, 1.2]} intensity={2.2} distance={8} color="#ffd8a2" />
              </>
            ) : area === 3 ? (
              <>
                <Block at={[-3.22, 0.014, 0.11]} size={[11.83, 0.035, 1.66]} color="#738579" />
                {hotelRoomsForFloor(area).map((room) => (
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
                <HotelLeisure onStation={onStation} />
              </>
            ) : (
              <>
                <Block at={[-3.22, 0.014, 0.11]} size={[11.83, 0.035, 1.66]} color="#738579" />
                {hotelRoomsForFloor(area).map((room) => (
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
                <Block at={[2.71, 0.79, -3.49]} size={[0.12, 1.58, 4.01]} color={cream} />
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
    </group>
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
    const viewCamera = camera as OrthographicCamera;
    const aspect = Math.max(0.3, size.width / Math.max(1, size.height));
    const viewWidth = outside ? 48 : 18.5;
    const viewHeight = viewWidth / aspect;
    viewCamera.left = -viewWidth / 2;
    viewCamera.right = viewWidth / 2;
    viewCamera.top = viewHeight / 2;
    viewCamera.bottom = -viewHeight / 2;
    viewCamera.zoom = outside ? 1.08 : 1.28;
    viewCamera.updateProjectionMatrix();
    desired.current.set(
      wide ? 0 : player[0] * 1.18 * 0.32,
      outside ? 6.0 : player[1] + 0.78,
      outside ? 2.2 * 1.18 : player[2] * 1.18 * 0.39,
    );
    const blend =
      first.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : 1 - Math.exp(-8 * Math.min(delta, 0.1));
    target.current.lerp(desired.current, blend);
    eye.current.set(0, outside ? 12.2 : player[1] + 7.0, outside ? 36.0 : 32.0).add(target.current);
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
