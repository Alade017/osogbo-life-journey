import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Component, memo, useRef, type ReactNode } from "react";
import { Path, Shape, Vector3 } from "three";
import { CanvasLabel } from "./CanvasLabel";
import { WorldCars, WorldInstances, WorldTrees, type WorldInstance } from "./WorldScene";
import {
  MALL_COMPLEX,
  MALL_ESCALATOR_WIDTH,
  MALL_LEVELS,
  MALL_PARKED_CARS,
  mallArcadeCabinets,
  mallCinemaSeats,
  mallDiningSeats,
  mallEntryPanels,
  mallEscalatorLanding,
  mallEscalators,
  mallFoodCounters,
  mallFoodTables,
  mallLoadingBay,
  mallPlanters,
  mallShopFixtures,
  mallStops,
  type MallEscalator,
  type MallFootprint,
  type MallLevel,
  type MallStop,
} from "@/game/osun-mall-complex";
import type { WalkPoint } from "@/game/grid-walk-path";
import type { RoomPoint } from "@/game/house-navigation";

type Point = [number, number, number];
const cream = "#d9c8ad";
const travertine = "#c0a483";
const bronze = "#79614b";
const glass = "#93bac5";
const rail = "#4b5759";
const dark = "#342c43";
const levelFloors = ["#95928a", "#d6c9b3"] as const;

function Box({
  at,
  size,
  color,
  opacity = 1,
}: {
  at: Point;
  size: Point;
  color: string;
  opacity?: number;
}) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        roughness={0.76}
        transparent={opacity < 1}
        opacity={opacity}
        depthWrite={opacity === 1}
      />
    </mesh>
  );
}

function pick(event: ThreeEvent<MouseEvent>, action: () => void) {
  event.stopPropagation();
  if (event.delta < 6) action();
}

function outline(path: Path, x: number, z: number, width: number, depth: number) {
  const left = x - width / 2,
    right = x + width / 2;
  const low = -z - depth / 2,
    high = -z + depth / 2;
  path.moveTo(left, low);
  path.lineTo(right, low);
  path.lineTo(right, high);
  path.lineTo(left, high);
  path.closePath();
}

/** Escalator opening cut out of a storey's floor slab. */
function escalatorHole(level: MallLevel) {
  const hole = new Path();
  for (const flight of mallEscalators.filter((item) => item.to === level)) {
    const x = flight.x,
      z = (flight.lowerZ + flight.upperZ) / 2,
      w = MALL_ESCALATOR_WIDTH + 0.17,
      d = Math.abs(flight.lowerZ - flight.upperZ) + 0.04;
    outline(hole, x, z, w, d);
  }
  return hole;
}

const floorOptions = { depth: 0.28, bevelEnabled: false };
const floorShapes = MALL_LEVELS.map((_, index) => {
  const level = index as MallLevel;
  const shape = new Shape();
  outline(shape, 0, MALL_COMPLEX.centerZ, MALL_COMPLEX.width, MALL_COMPLEX.depth);
  if (level > 0) shape.holes.push(escalatorHole(level));
  return shape;
});
const pavingLines: WorldInstance[] = Array.from({ length: 24 }, (_, i) => ({
  position: [(i - 11.5) * 1.5, 0.009, 15.55],
  scale: [0.026, 0.018, 6.9],
}));

function Floor({
  level,
  active,
  onWalk,
}: {
  level: MallLevel;
  active: boolean;
  onWalk: (point: WalkPoint) => void;
}) {
  const y = MALL_LEVELS[level].y;
  const walk = active
    ? (event: ThreeEvent<MouseEvent>) => pick(event, () => onWalk([event.point.x, event.point.z]))
    : undefined;
  return (
    <>
      <mesh position={[0, y - 0.28, 0]} rotation-x={-Math.PI / 2} {...(walk && { onClick: walk })}>
        <extrudeGeometry args={[floorShapes[level]!, floorOptions]} />
        <meshStandardMaterial color={levelFloors[level]} roughness={0.91} />
      </mesh>
      {level === 0 && (
        <mesh position={[0, -0.15, 15.5]} {...(walk && { onClick: walk })}>
          <boxGeometry args={[MALL_COMPLEX.width, 0.3, 7.03]} />
          <meshStandardMaterial color="#b5afa4" roughness={0.91} />
        </mesh>
      )}
    </>
  );
}

const pavingStripes: WorldInstance[] = [-17, -13, -9, 9, 13, 17].map((x) => ({
  position: [x, 0.024, 15.1],
  scale: [0.085, 0.017, 4.95],
}));
const parkingCars = MALL_PARKED_CARS.map(({ x, z }): Point => [x, z, Math.PI / 2]);
const trees = mallPlanters.map(({ x, z }) => ({
  position: [x, z] as [number, number],
  height: 2.35,
  canopyScale: 1.4,
}));

function Counter({
  x,
  z,
  width,
  depth,
  y,
  color = bronze,
}: MallFootprint & { y: number; color?: string }) {
  return (
    <>
      <Box at={[x, y + 0.48, z]} size={[width, 0.96, depth]} color={color} />
      <Box at={[x, y + 0.99, z]} size={[width + 0.1, 0.11, depth + 0.1]} color={cream} />
    </>
  );
}

function Sign({
  label,
  x,
  z,
  y,
  color = bronze,
  width = 4.6,
}: {
  label: string;
  x: number;
  z: number;
  y: number;
  color?: string;
  width?: number;
}) {
  return (
    <>
      <Box at={[x, y + 2.38, z]} size={[width, 0.6, 0.12]} color={color} />
      <CanvasLabel text={label} position={[x, y + 2.38, z + 0.07]} fontSize={0.9} />
    </>
  );
}

function Monitor({ at, screen }: { at: Point; screen: string }) {
  return (
    <group position={at}>
      <Box at={[0, 0.055, 0]} size={[0.3, 0.09, 0.34]} color="#464847" />
      <Box at={[0, 0.49, -0.07]} size={[0.6, 0.36, 0.09]} color="#303b42" />
      <Box at={[0, 0.49, -0.012]} size={[0.55, 0.32, 0.027]} color={screen} />
    </group>
  );
}

/** Ground floor: information desk, electronics, supermarket, pharmacy, fashion and restrooms. */
function GroundRetail() {
  const {
    electronics,
    directory,
    supermarketGondolas,
    supermarketCheckout,
    pharmacyCounter,
    pharmacyShelf,
    fashionDisplay,
    restrooms,
  } = mallShopFixtures;
  return (
    <>
      <Counter {...directory} y={0} color={cream} />
      <Sign label="INFORMATION" x={0} z={5.5} y={0} width={2.6} />
      {electronics.map((fixture, index) => (
        <Counter key={index} {...fixture} y={0} color={dark} />
      ))}
      {[
        [14.1, -4.8],
        [15.55, -4.8],
        [16.8, -4.8],
        [17.3, -1.45],
        [17.3, 0.05],
        [12, -1.85],
      ].map(([x, z]) => (
        <Monitor key={x + "," + z} at={[x!, 1.04, z!]} screen="#56798c" />
      ))}
      <Sign label="ELECTRONICS" x={14.85} z={-4.29} y={0} />
      <Box at={[16.4, 1.23, 9.75]} size={[2.6, 0.36, 1.31]} color={glass} opacity={0.43} />
      {/* Supermarket: anchor store at the back left */}
      {supermarketGondolas.map(({ x, z, width, depth }) => (
        <group key={x} position={[x, 0, z]}>
          <Box at={[0, 0.9, 0]} size={[width, 1.8, depth]} color="#6a6f5b" />
          {[0.4, 0.9, 1.4].map((y) => (
            <Box key={y} at={[0, y, 0]} size={[width * 0.9, 0.06, depth * 0.95]} color="#c7b89b" />
          ))}
        </group>
      ))}
      <Counter {...supermarketCheckout} y={0} />
      <Sign label="SUPERMARKET" x={-11.5} z={-30.2} y={0} width={6} />
      {/* Pharmacy */}
      <Counter {...pharmacyCounter} y={0} color="#e8f0f0" />
      <Box
        at={[pharmacyShelf.x, 1.0, pharmacyShelf.z]}
        size={[pharmacyShelf.width, 2, pharmacyShelf.depth]}
        color="#dfe9ea"
      />
      <Sign label="PHARMACY" x={-13} z={-6.1} y={0} color="#2f7a73" width={5} />
      {/* Fashion boutiques */}
      <Box
        at={[fashionDisplay.x, 0.9, fashionDisplay.z]}
        size={[fashionDisplay.width, 1.8, fashionDisplay.depth]}
        color="#a27b62"
      />
      <Sign label="FASHION" x={-13} z={4.6} y={0} color={dark} width={4} />
      {/* Restrooms */}
      <Box
        at={[restrooms.x, 1.1, restrooms.z]}
        size={[restrooms.width, 2.2, restrooms.depth]}
        color="#c9d4d2"
      />
      <Sign
        label="RESTROOMS"
        x={restrooms.x}
        z={restrooms.z + restrooms.depth / 2 + 0.1}
        y={0}
        color="#4f6b68"
        width={3.6}
      />
    </>
  );
}

/** First floor: food court with seats, cinema lobby and auditorium, arcade and kiosks. */
function FirstFloor() {
  const y = MALL_LEVELS[1].y;
  const { kiosks, cinemaCounter } = mallShopFixtures;
  return (
    <group position={[0, y, 0]}>
      {/* Food court counters with menu boards */}
      {mallFoodCounters.map(({ x, z }, index) => {
        const colours = ["#b46446", "#668856", "#e5bf6c", "#6b96a7", "#d9d4bc", "#c07a5a"];
        return (
          <group key={x}>
            <Counter x={x} z={z} width={2.2} depth={1.4} y={0} color={colours[index]!} />
            <Box at={[x, 1.9, z - 0.62]} size={[1.9, 1.1, 0.08]} color="#f2e6d2" />
          </group>
        );
      })}
      <Sign label="FOOD COURT" x={-7.5} z={-30.2} y={0} width={7} color="#8b5a2b" />
      {/* Food court tables and chairs */}
      {mallFoodTables.map(({ x, z }) => (
        <group key={x + "," + z}>
          <Box at={[x, 0.75, z]} size={[1.2, 0.08, 1.2]} color={cream} />
          <Box at={[x, 0.36, z]} size={[0.15, 0.7, 0.15]} color={bronze} />
        </group>
      ))}
      {mallDiningSeats.map((seat) => (
        <Box
          key={seat.id}
          at={[seat.point[0], 0.3, seat.point[1]]}
          size={[0.5, 0.6, 0.5]}
          color="#7d6a52"
        />
      ))}
      {/* Cinema: box office and auditorium */}
      <Counter {...cinemaCounter} y={0} color={dark} />
      <Sign label="CINEMA" x={6} z={-19.5} y={0} color="#2b2f55" width={4} />
      <Box at={[12, 2.6, -33.6]} size={[15, 3, 0.2]} color="#1f2430" />
      <CanvasLabel text="SCREEN" position={[12, 2.6, -33.4]} fontSize={0.8} color="#ffffff" />
      {mallCinemaSeats.map((seat) => (
        <Box
          key={seat.id}
          at={[seat.point[0], 0.3, seat.point[1]]}
          size={[0.6, 0.6, 0.6]}
          color="#5a2f3e"
        />
      ))}
      {/* Arcade cabinets */}
      {mallArcadeCabinets.map(({ x, z, label }) => (
        <group key={label} position={[x, 0, z]}>
          <Box at={[0, 0.9, 0]} size={[1.2, 1.8, 1.0]} color={dark} />
          <Box at={[0, 1.4, 0.52]} size={[1.0, 0.6, 0.05]} color="#8fd0e0" />
          <Box at={[0, 1.9, 0]} size={[1.2, 0.2, 1.0]} color="#ba666c" />
        </group>
      ))}
      <Sign label="FAMILY ARCADE" x={11.5} z={-6.4} y={0} color="#6a3f8a" width={6} />
      {/* Service kiosks */}
      {kiosks.map(({ x, z, width, depth }) => (
        <Box key={x} at={[x, 0.9, z]} size={[width, 1.8, depth]} color="#cfc4a8" />
      ))}
    </group>
  );
}

function Escalator({ flight }: { flight: MallEscalator }) {
  const { x, lowerZ, upperZ, from, to } = flight;
  const lowerY = MALL_LEVELS[from].y,
    upperY = MALL_LEVELS[to].y;
  const rise = upperY - lowerY,
    run = Math.abs(upperZ - lowerZ);
  const middleZ = (upperZ + lowerZ) / 2;
  const middleY = (lowerY + upperY) / 2;
  const angle = Math.atan2(rise, lowerZ - upperZ);
  const steps: WorldInstance[] = Array.from({ length: 30 }, (_, i) => {
    const t = (i + 0.5) / 30;
    return {
      position: [x, lowerY + rise * t - 0.06, lowerZ + (upperZ - lowerZ) * t],
      scale: [1.81, 0.14, run / 30 + 0.025],
    };
  });
  return (
    <>
      <WorldInstances items={steps} tone="wall" color="#595e60" castShadow={false} />
      {[-1, 1].map((side) => (
        <group key={side} position={[x + side * 0.98, middleY, middleZ]} rotation-x={angle}>
          <Box
            at={[0, 0.35, 0]}
            size={[0.09, 0.99, Math.hypot(rise, run)]}
            color={glass}
            opacity={0.54}
          />
          <Box at={[0, 0.87, 0]} size={[0.13, 0.105, Math.hypot(rise, run) + 0.47]} color={rail} />
        </group>
      ))}
    </>
  );
}

function LoadingBay() {
  const { x, z, width, depth } = mallLoadingBay;
  return (
    <group position={[x, 0, z]}>
      <Box at={[0, 0.014, 0]} size={[width, 0.02, depth]} color="#55595b" />
      <Box at={[0, 1.61, -depth / 2 + 0.2]} size={[width, 3.22, 0.35]} color="#454b4b" />
      <CanvasLabel text="DELIVERIES" position={[0, 2.78, -depth / 2 + 0.4]} fontSize={1.05} />
    </group>
  );
}

function Parking({ onVisit, active }: { onVisit: (id: MallStop) => void; active: boolean }) {
  return (
    <>
      <WorldInstances items={pavingLines} tone="wall" color="#9f9c94" castShadow={false} />
      <WorldInstances items={pavingStripes} tone="wall" color="#e6d8bb" castShadow={false} />
      <WorldTrees positions={trees} />
      <WorldCars positions={parkingCars} size={4.6} colorOffset={1} />
      <LoadingBay />
      {mallPlanters.map(({ x, z, width, depth }) => (
        <group key={x + "," + z}>
          <Box at={[x, 0.2, z]} size={[width, 0.4, depth]} color="#a59d8b" />
          <Box at={[x, 0.41, z]} size={[width - 0.22, 0.04, depth - 0.22]} color="#526044" />
        </group>
      ))}
      <Box at={[0, 0.014, 14.2]} size={[5.1, 0.022, 9.3]} color="#d7c5a9" />
      <Box at={[0, 3.55, 12.68]} size={[7.8, 0.29, 3.15]} color={cream} />
      <Box at={[0, 3.5, 14.27]} size={[7.85, 0.31, 0.1]} color={bronze} />
      <CanvasLabel text="MALL ENTRANCE" position={[0, 3.49, 14.34]} fontSize={0.66} />
      {mallEntryPanels.map(({ x, z, width, depth }) => (
        <group key={x}>
          <Box at={[x, 1.66, z]} size={[width, 3.32, depth]} color={glass} opacity={0.28} />
          <Box at={[x - Math.sign(x) * 0.53, 1.64, z]} size={[0.12, 3.28, 0.29]} color={rail} />
        </group>
      ))}
      {active && (
        <mesh
          position={[0, 1.48, 11.61]}
          onClick={(event) => pick(event, () => onVisit("entrance"))}
        >
          <boxGeometry args={[4.8, 2.97, 0.17]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      )}
    </>
  );
}

/** What a tap on an invisible hotspot refers to: a shop stop, or the other floor via the escalator. */
export type MallHotspot =
  { kind: "stop"; id: MallStop } | { kind: "floor"; level: MallLevel; point: WalkPoint };

const HOTSPOT_SIZE: [number, number, number] = [2.2, 2.6, 2.2];

/** Invisible tap targets over counters, cabinets, desks and the escalator on the active floor. */
function Hotspots({
  level,
  onHotspot,
}: {
  level: MallLevel;
  onHotspot: (target: MallHotspot, event: ThreeEvent<MouseEvent>) => void;
}) {
  const y = MALL_LEVELS[level].y + 1.3;
  const stops = mallStops.filter((stop) => stop.level === level && stop.id !== "entrance");
  const flights = mallEscalators.filter((flight) => flight.from === level || flight.to === level);
  return (
    <>
      {stops.map((stop) => (
        <mesh
          key={stop.id}
          position={[stop.point[0], y, stop.point[1]]}
          onClick={(event) => pick(event, () => onHotspot({ kind: "stop", id: stop.id }, event))}
        >
          <boxGeometry args={HOTSPOT_SIZE} />
          <meshBasicMaterial visible={false} />
        </mesh>
      ))}
      {flights.map((flight) => {
        const other: MallLevel = flight.from === level ? flight.to : flight.from;
        const [x, z] = mallEscalatorLanding(flight, level);
        const target: MallHotspot = {
          kind: "floor",
          level: other,
          point: mallEscalatorLanding(flight, other),
        };
        return (
          <mesh
            key={`escalator-${flight.from}-${flight.to}`}
            position={[x, y, z]}
            onClick={(event) => pick(event, () => onHotspot(target, event))}
          >
            <boxGeometry args={HOTSPOT_SIZE} />
            <meshBasicMaterial visible={false} />
          </mesh>
        );
      })}
    </>
  );
}

/** Keeps one failing character or shopper from taking the whole mall scene down with it. */
export class SceneIsolate extends Component<
  { label: string; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: Error) {
    console.error(`Osun Mall ${this.props.label} could not render`, error);
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

function Glazing({ x, y, z, width }: { x: number; y: number; z: number; width: number }) {
  return (
    <group position={[x, y, z]}>
      <Box at={[0, 1.84, 0]} size={[width, 3.66, 0.11]} color="#83a5af" opacity={0.24} />
      <Box at={[0, 0.15, 0]} size={[width + 0.065, 0.3, 0.24]} color="#c8c1b2" />
      <Box at={[0, 3.67, 0.035]} size={[width + 0.065, 0.17, 0.24]} color="#6b7472" />
    </group>
  );
}

function Exterior() {
  const { width, depth, centerZ, frontEdge, backEdge } = MALL_COMPLEX;
  const roofTop = 8.6;
  return (
    <>
      <Glazing x={-10} y={0} z={frontEdge} width={16} />
      <Glazing x={10} y={0} z={frontEdge} width={16} />
      <Glazing x={-10} y={4.35} z={frontEdge} width={16} />
      <Glazing x={10} y={4.35} z={frontEdge} width={16} />
      <Box at={[0, 5.2, frontEdge]} size={[width, 0.5, 0.4]} color={cream} />
      <Box at={[0, 8.0, frontEdge]} size={[width, 1.2, 0.4]} color={cream} />
      <Box at={[0, 3.2, backEdge]} size={[width, roofTop, 0.4]} color={cream} />
      {[-1, 1].map((side) => (
        <Box
          key={side}
          at={[side * (width / 2), 4.3, centerZ]}
          size={[0.4, roofTop, depth]}
          color={travertine}
        />
      ))}
      <Box at={[0, 5.9, frontEdge + 0.25]} size={[7.56, 1.4, 0.3]} color={travertine} />
      <Box at={[0, 5.9, frontEdge + 0.42]} size={[6.95, 1.1, 0.05]} color="#62503d" />
      <CanvasLabel
        text="OSUN MALL"
        position={[0, 5.9, frontEdge + 0.47]}
        fontSize={1.2}
        color="#f6d9a1"
      />
      <Box at={[12, 8.9, frontEdge + 0.25]} size={[7, 1.2, 0.3]} color={dark} />
      <CanvasLabel
        text="CINEMA"
        position={[12, 8.9, frontEdge + 0.42]}
        fontSize={1.1}
        color="#f2e6d2"
      />
      <Box
        at={[0, roofTop + 0.18, centerZ]}
        size={[width + 0.6, 0.36, depth + 0.6]}
        color="#9b9c92"
      />
      <Box at={[0, roofTop + 0.4, centerZ - 1]} size={[16, 0.24, 26]} color="#769caf" />
    </>
  );
}

function InteriorShell() {
  const { width, depth, centerZ, backEdge } = MALL_COMPLEX;
  return (
    <>
      <Box at={[0, 4.1, backEdge + 0.1]} size={[width, 8.2, 0.2]} color={cream} />
      <Box at={[-18.4, 4.1, centerZ]} size={[0.2, 8.2, depth]} color={travertine} />
      <Box at={[18.4, 4.1, centerZ]} size={[0.2, 8.2, depth]} color={travertine} />
    </>
  );
}

export const OsunMallComplexScene = memo(function OsunMallComplexScene({
  level,
  exterior,
  onWalk,
  onVisit,
  onHotspot,
}: {
  level: MallLevel;
  exterior: boolean;
  onWalk: (point: WalkPoint) => void;
  onVisit: (id: MallStop) => void;
  onHotspot: (target: MallHotspot, event: ThreeEvent<MouseEvent>) => void;
}) {
  // From above, the first floor slab would hide the ground floor, so it is only drawn when it is the
  // floor being used or when the outside of the building is shown.
  const upperVisible = level === 1 || exterior;
  return (
    <>
      <color attach="background" args={[exterior ? "#c6d6d0" : "#dcd3c0"]} />
      <hemisphereLight args={["#fff2d8", "#776258", 1.96]} />
      <directionalLight position={[-11, 27, 17]} intensity={1.4} color="#ffe9c3" />
      <Floor level={0} active={level === 0} onWalk={onWalk} />
      {upperVisible && <Floor level={1} active={level === 1} onWalk={onWalk} />}
      <Parking onVisit={onVisit} active={level === 0} />
      {!exterior && <Hotspots level={level} onHotspot={onHotspot} />}
      <GroundRetail />
      {upperVisible && <FirstFloor />}
      {mallEscalators.map((flight) => (
        <Escalator key={flight.from} flight={flight} />
      ))}
      {!exterior && <InteriorShell />}
      {exterior && <Exterior />}
    </>
  );
});

export function OsunMallComplexCamera({
  player,
  exterior,
  level,
}: {
  player: RoomPoint;
  exterior: boolean;
  level: MallLevel;
}) {
  const focus = useRef(new Vector3());
  const target = useRef(new Vector3());
  const eye = useRef(new Vector3());
  const started = useRef(false);
  useFrame(({ camera, size, invalidate }, delta) => {
    const ratio = Math.max(0.35, size.width / size.height);
    const zoom = (exterior ? 2.3 : 1.06) * Math.max(1, (exterior ? 0.97 : 0.71) / ratio);
    target.current.set(
      exterior ? 0 : player[0] * 0.52,
      exterior ? 7.3 : player[1] + 1.2,
      exterior ? -4 : player[2] * 0.53,
    );
    const ease =
      !started.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : 1 - Math.exp(-7 * Math.min(delta, 0.1));
    focus.current.lerp(target.current, ease);
    eye.current
      .set((exterior ? 15.1 : 12.4) * zoom, (exterior ? 10.8 : 18.8) * zoom, 22 * zoom)
      .add(focus.current);
    camera.position.lerp(eye.current, ease);
    camera.lookAt(focus.current);
    started.current = true;
    if (
      focus.current.distanceToSquared(target.current) +
        camera.position.distanceToSquared(eye.current) >
      0.00025
    )
      invalidate();
  });
  return null;
}
