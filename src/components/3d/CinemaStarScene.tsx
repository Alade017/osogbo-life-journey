import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useRef } from "react";
import { MathUtils, Vector3, type Group } from "three";
import { CanvasLabel } from "./CanvasLabel";
import { WorldInstances, type WorldInstance } from "./WorldScene";
import {
  CINEMA,
  cinemaRows,
  cinemaStations,
  cinemaTiers,
  seatX,
  type CinemaArea,
  type CinemaDoor,
  type CinemaRow,
  type CinemaStation,
} from "@/game/cinema-star-lot";
import type { WalkPoint } from "@/game/grid-walk-path";

type Point = [number, number, number];
const plum = "#412a39";
const rust = "#a54e39";
const cream = "#dfc3a1";
const ink = "#292431";
const amber = "#ffcb82";
const teal = "#567c79";

function Block({
  at,
  size,
  color,
  glow = false,
}: {
  at: Point;
  size: Point;
  color: string;
  glow?: boolean;
}) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        roughness={0.8}
        emissive={glow ? color : "#000000"}
        emissiveIntensity={glow ? 0.52 : 0}
      />
    </mesh>
  );
}

function pick(action: () => void) {
  return (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta < 6) action();
  };
}

function Doors({
  kind,
  open,
  activate,
}: {
  kind: CinemaDoor;
  open: boolean;
  activate: () => void;
}) {
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  const front = kind === "entrance";
  useFrame(({ invalidate }, delta) => {
    if (!left.current || !right.current) return;
    const target = open ? 1.15 : 0;
    const next = MathUtils.damp(right.current.position.x - 0.65, target, 14, delta);
    left.current.position.x = -0.65 - next;
    right.current.position.x = 0.65 + next;
    if (Math.abs(next - target) > 0.003) invalidate();
  });
  return (
    <group position={[0, 0, front ? CINEMA.front : CINEMA.divider]} onClick={pick(activate)}>
      <Block at={[0, 2.74, 0]} size={[2.8, 0.17, 0.28]} color={amber} />
      {[-1, 1].map((side) => (
        <group key={side} ref={side < 0 ? left : right} position={[side * 0.65, 0, 0]}>
          <Block at={[0, 1.34, 0]} size={[1.27, 2.66, 0.15]} color={plum} />
          <Block
            at={[0, 1.46, 0.083]}
            size={[0.99, 1.98, 0.035]}
            color={front ? teal : "#6e3d46"}
          />
          <Block at={[-side * 0.43, 1.22, 0.124]} size={[0.066, 0.34, 0.071]} color={amber} />
        </group>
      ))}
      {!front && <CanvasLabel text="AUDITORIUM" position={[0, 3.22, 0.15]} fontSize={0.48} />}
    </group>
  );
}

function Poster({ title, color }: { title: string; color: string }) {
  return (
    <>
      <Block at={[0, 1.45, 0]} size={[1.42, 2.23, 0.12]} color={ink} />
      <Block at={[0, 1.52, 0.075]} size={[1.28, 1.92, 0.03]} color={color} glow />
      <mesh position={[0, 1.77, 0.102]}>
        <circleGeometry args={[0.38, 18]} />
        <meshBasicMaterial color={amber} />
      </mesh>
      <group position={[0, 1.44, 0.118]} rotation-z={-0.18}>
        <Block at={[0, 0, 0]} size={[1.05, 0.22, 0.023]} color={plum} />
      </group>
      <CanvasLabel text={title} position={[0, 0.86, 0.116]} fontSize={0.31} />
    </>
  );
}

const canopyLights: WorldInstance[] = Array.from({ length: 22 }, (_, index) => ({
  position: [-3.6 + index * 0.34, 2.91, 7.18],
  scale: [0.09, 0.09, 0.065],
}));
function Exterior() {
  const depth = CINEMA.front - CINEMA.back;
  return (
    <>
      <Block at={[0, -0.19, -3]} size={[22, 0.32, 32]} color="#846d64" />
      <Block at={[0, -0.22, 13]} size={[26, 0.34, 2]} color="#50545b" />
      <Block at={[0, 2.29, -6.1]} size={[16, 4.58, 21.79]} color="#674139" />
      <Block at={[0, 4.65, -6.1]} size={[16.45, 0.24, 22.1]} color="#786467" />
      <Block at={[0, 1.99, 5.6]} size={[16.16, 3.98, 0.48]} color={cream} />
      {[-6.6, 6.6].map((x) => (
        <group key={x} position={[x, 0, 5.91]}>
          <Block at={[0, 1.88, 0]} size={[2.7, 3.76, 0.34]} color={rust} />
          <group position-z={0.19}>
            <Poster title={x < 0 ? "RIVERLIGHT" : "LAST KOROPE"} color={x < 0 ? teal : "#7e4d74"} />
          </group>
        </group>
      ))}
      <Block at={[0, 1.45, 5.89]} size={[7.2, 2.9, 0.11]} color={ink} />
      <Block at={[0, 3.22, 6.42]} size={[7.95, 0.73, 1.52]} color={plum} />
      <Block at={[0, 3.29, 7.19]} size={[7.54, 0.44, 0.055]} color="#934735" />
      <CanvasLabel text="CINEMA STAR" position={[0, 3.3, 7.245]} fontSize={0.61} />
      <WorldInstances items={canopyLights} tone="wall" color={amber} castShadow={false} />
      <Block at={[0, 5.35, 5.54]} size={[2.5, 2.34, 0.71]} color={rust} />
      {[-0.83, -0.42, 0.42, 0.83].map((x) => (
        <Block key={x} at={[x, 5.44, 5.94]} size={[0.12, 1.94, 0.12]} color={amber} glow />
      ))}
      <CanvasLabel text="★" position={[0, 5.57, 6.05]} fontSize={0.91} color={cream} />
      <Block
        at={[7.2, 2.9, (CINEMA.front + CINEMA.back) / 2]}
        size={[1.82, 0.21, depth]}
        color={rust}
      />
      <Block at={[-4.7, 0.12, 8]} size={[1.9, 0.24, 0.45]} color={plum} />
    </>
  );
}

function Station({ station }: { station: CinemaStation }) {
  const { label, width, depth } = station;
  if (label === "Now showing board") return <Poster title="NOW SHOWING" color={teal} />;
  if (label === "Lobby seating")
    return (
      <>
        <Block at={[0, 0.34, 0]} size={[width, 0.68, depth]} color={plum} />
        <Block at={[0, 0.76, -0.32]} size={[width, 0.51, 0.22]} color={rust} />
      </>
    );
  return (
    <>
      <Block at={[0, 0.51, 0]} size={[width, 1.02, depth]} color={rust} />
      <Block at={[0, 1.08, 0]} size={[width, 0.14, depth + 0.07]} color={cream} />
      <CanvasLabel
        text={label.toUpperCase()}
        position={[0, 0.66, depth / 2 + 0.014]}
        fontSize={0.46}
      />
      {label === "Concessions" ? (
        <>
          <Block at={[1.05, 1.43, -0.12]} size={[0.79, 0.59, 0.54]} color={amber} glow />
          <Block at={[1.05, 1.78, -0.12]} size={[0.89, 0.14, 0.63]} color={plum} />
          {[-0.7, -0.14, 0.42].map((x) => (
            <Block
              key={x}
              at={[x, 1.29, 0.12]}
              size={[0.22, 0.27, 0.25]}
              color={x < 0 ? teal : amber}
            />
          ))}
        </>
      ) : (
        <Block at={[0, 1.38, -0.13]} size={[0.64, 0.39, 0.13]} color={ink} />
      )}
    </>
  );
}

function Lobby() {
  return (
    <>
      {[-4.6, 4.6].map((x) => (
        <Block key={x} at={[x, 1.58, CINEMA.divider]} size={[6.45, 3.16, 0.23]} color={plum} />
      ))}
      <Block at={[-8, 0.18, 2]} size={[0.21, 0.36, 8]} color={plum} />
      <Block at={[8, 0.18, 2]} size={[0.21, 0.36, 8]} color={plum} />
      {[-4.7, 4.7].map((x) => (
        <Block key={x} at={[x, 0.18, 6]} size={[6.62, 0.36, 0.21]} color={plum} />
      ))}
      {[-6, -3.9, 3.9, 6].map((x, index) => (
        <group key={x} position={[x, 0, -1.82]}>
          <Poster
            title={index % 2 ? "LAST KOROPE" : "RIVERLIGHT"}
            color={index % 2 ? "#7e4d74" : teal}
          />
        </group>
      ))}
      <Block at={[0, 0.008, 2]} size={[2.34, 0.022, 6.8]} color="#934f4d" />
    </>
  );
}

const seatBases: WorldInstance[] = [];
const seatBacks: WorldInstance[] = [];
for (const row of cinemaRows) {
  for (const side of [-1, 1]) {
    for (let index = 0; index < 5; index++) {
      const x = side * (seatX + index * 0.96);
      seatBases.push({ position: [x, row.height + 0.35, row.z], scale: [0.79, 0.37, 0.69] });
      seatBacks.push({ position: [x, row.height + 0.63, row.z + 0.29], scale: [0.79, 0.67, 0.15] });
    }
  }
}

function Auditorium({ onSeat }: { onSeat: (row: CinemaRow) => void }) {
  return (
    <>
      <Block at={[0, 2.24, CINEMA.back]} size={[16, 4.48, 0.25]} color={ink} />
      <Block at={[0, 2.46, CINEMA.back + 0.2]} size={[10.5, 3.8, 0.15]} color={plum} />
      <Block at={[0, 2.49, CINEMA.back + 0.32]} size={[9.65, 3.19, 0.085]} color="#c7ddd5" glow />
      <Block at={[0, 1.72, CINEMA.back + 0.37]} size={[9.59, 1.6, 0.015]} color="#735275" />
      <CanvasLabel
        text="CINEMA STAR"
        position={[0, 2.38, CINEMA.back + 0.405]}
        fontSize={1.13}
        color={cream}
      />
      <Block at={[-8, 1.82, -9.5]} size={[0.22, 3.64, 15]} color={ink} />
      <Block at={[8, 0.22, -9.5]} size={[0.21, 0.44, 15]} color={ink} />
      {[-14.2, -11.8, -9.4, -7, -4.6].map((z) => (
        <group key={z}>
          <Block at={[-7.85, 2.15, z]} size={[0.12, 0.72, 1.35]} color={plum} />
          <Block at={[-7.76, 2.3, z]} size={[0.1, 0.26, 0.28]} color={amber} glow />
        </group>
      ))}
      <WorldInstances items={seatBases} tone="wall" color="#8f3944" castShadow={false} />
      <WorldInstances items={seatBacks} tone="wall" color="#964451" castShadow={false} />
      {cinemaRows.map((row) => (
        <group key={row.label}>
          {[-0.95, 0.95].map((x) => (
            <Block
              key={x}
              at={[x, row.height + 0.032, row.z]}
              size={[0.085, 0.04, 0.9]}
              color={amber}
              glow
            />
          ))}
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              position={[side * 3.37, row.height + 0.48, row.z]}
              onClick={pick(() => onSeat(row))}
            >
              <boxGeometry args={[4.65, 0.96, 0.65]} />
              <meshBasicMaterial visible={false} />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

export function CinemaStarScene({
  area,
  openDoor,
  onDoor,
  onWalk,
  onStation,
  onSeat,
}: {
  area: CinemaArea;
  openDoor: CinemaDoor | null;
  onDoor: (kind: CinemaDoor) => void;
  onWalk: (point: WalkPoint) => void;
  onStation: (station: CinemaStation) => void;
  onSeat: (row: CinemaRow) => void;
}) {
  const outside = area === "forecourt";
  const screening = area === "auditorium";
  const floors = screening
    ? cinemaTiers
    : [{ min: outside ? 6 : -2, max: outside ? 12 : 6, height: 0 }];
  return (
    <>
      <color attach="background" args={[outside ? "#b9b0b7" : screening ? "#302838" : "#d1b7a7"]} />
      <hemisphereLight
        args={[screening ? "#b3badc" : "#ffe7cb", "#756170", screening ? 1.7 : 2.05]}
      />
      <directionalLight
        position={[1, 15, 12]}
        intensity={screening ? 0.69 : 1.48}
        color="#ffe8cb"
      />
      {floors.map(({ min, max, height }) => (
        <mesh
          key={min}
          position={[0, (height - 0.16) / 2, (min + max) / 2]}
          onClick={(event) => {
            event.stopPropagation();
            if (event.delta < 6) onWalk([event.point.x, event.point.z]);
          }}
        >
          <boxGeometry args={[CINEMA.width, height + 0.16, max - min]} />
          <meshStandardMaterial color={outside ? "#ab8d79" : screening ? "#494052" : "#ba9c88"} />
        </mesh>
      ))}
      {outside ? <Exterior /> : screening ? <Auditorium onSeat={onSeat} /> : <Lobby />}
      {!screening && (
        <Doors kind="entrance" open={openDoor === "entrance"} activate={() => onDoor("entrance")} />
      )}
      {!outside && (
        <Doors
          kind="screening"
          open={openDoor === "screening"}
          activate={() => onDoor("screening")}
        />
      )}
      {!screening &&
        cinemaStations[area].map((station) => (
          <group
            key={station.label}
            position={[station.x, 0, station.z]}
            onClick={pick(() => onStation(station))}
          >
            <Station station={station} />
          </group>
        ))}
    </>
  );
}

export function CinemaCamera({
  area,
  player,
  wide,
}: {
  area: CinemaArea;
  player: Point;
  wide: boolean;
}) {
  const focus = useRef(new Vector3());
  const desired = useRef(new Vector3());
  const eye = useRef(new Vector3());
  const first = useRef(true);
  useFrame(({ camera, size, invalidate }, delta) => {
    const outside = area === "forecourt";
    const screening = area === "auditorium";
    const portrait = Math.max(1, 0.97 / Math.max(0.3, size.width / size.height));
    const scale = (outside ? 1.62 : screening ? 1.03 : 0.92) * portrait;
    const center = outside ? -0.9 : screening ? -9.65 : 2;
    desired.current.set(
      wide ? 0 : player[0] * 0.29,
      outside ? 2.5 : 0.96,
      wide ? center : center + (player[2] - (outside ? 10.5 : center)) * 0.26,
    );
    const blend =
      first.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : 1 - Math.exp(-7 * Math.min(delta, 0.1));
    focus.current.lerp(desired.current, blend);
    eye.current.set((screening ? 9.7 : 8.8) * scale, 13.9 * scale, 16.7 * scale).add(focus.current);
    camera.position.lerp(eye.current, blend);
    camera.lookAt(focus.current);
    first.current = false;
    if (
      focus.current.distanceToSquared(desired.current) +
        camera.position.distanceToSquared(eye.current) >
      0.0002
    )
      invalidate();
  });
  return null;
}
