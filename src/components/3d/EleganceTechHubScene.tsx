import {
  eleganceTechHub as hub,
  hubAtrium,
  hubStations,
  hubUpperPartitions,
  type HubArea,
  type HubPassage,
} from "@/game/elegance-tech-hub";
import type { WalkPoint } from "@/game/grid-walk-path";
import { Block } from "./WholesaleDepotScene";
import { CanvasLabel } from "./CanvasLabel";
import { depotTap } from "./depot-tap";
import { WorldVehicles, WorldInstances } from "./WorldScene";

const navy = "#263454";
const ink = "#202a3a";
const timber = "#af8054";
const oak = "#d5af80";
const ivory = "#ede7db";
const terracotta = "#aa654e";
const glass = "#a3c3d0";
const gold = "#ddbf81";
const floor = "#dacaaf";
const halfW = hub.width / 2;
const halfD = hub.depth / 2;
const [signTop, ...signWords] = hub.name.toUpperCase().split(" ");

type Point = [number, number, number];
type Station = (typeof hubStations.showroom)[number];

function WindowWall({
  at,
  width,
  height,
  panes,
  turn = 0,
}: {
  at: Point;
  width: number;
  height: number;
  panes: number;
  turn?: number;
}) {
  return (
    <group position={at} rotation-y={turn}>
      <Block at={[0, 0, 0]} size={[width, height, 0.055]} color={glass} opacity={0.23} />
      <WorldInstances
        tone="wall"
        color={ink}
        items={Array.from({ length: panes + 1 }, (_, i) => ({
          position: [(i / panes - 0.5) * width, 0, 0.04],
          scale: [0.085, height, 0.11],
        }))}
      />
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[0, (side * height) / 2, 0]}
          size={[width + 0.07, 0.095, 0.12]}
          color={ink}
        />
      ))}
    </group>
  );
}

function FenceRun({ at, length, turn = 0 }: { at: Point; length: number; turn?: number }) {
  const posts = Math.ceil(length / 4);
  const bars = Math.ceil(length / 0.26);
  return (
    <group position={at} rotation-y={turn}>
      <Block at={[0, 0.21, 0]} size={[length, 0.42, 0.22]} color={ivory} />
      <Block at={[0, 1.39, 0]} size={[length, 0.06, 0.1]} color={ink} />
      <WorldInstances
        tone="wall"
        color={ink}
        items={Array.from({ length: bars }, (_, i) => ({
          position: [((i + 0.5) / bars - 0.5) * length, 0.89, 0],
          scale: [0.048, 1.04, 0.065],
        }))}
      />
      {Array.from({ length: posts + 1 }, (_, i) => (
        <Block
          key={i}
          at={[(i / posts - 0.5) * length, 0.78, 0]}
          size={[0.29, 1.56, 0.29]}
          color={ivory}
        />
      ))}
    </group>
  );
}

function Forecourt() {
  const { left, right, back, front } = hub.lot;
  const yardX = (left + right) / 2;
  return (
    <>
      <Block
        at={[yardX, -0.17, (front + back) / 2]}
        size={[right - left, 0.25, front - back]}
        color="#bdb9af"
      />
      <Block at={[yardX, -0.2, front + 2.8]} size={[right - left + 2, 0.25, 5.6]} color="#666974" />
      <Block at={[0, -0.035, 15.5]} size={[4.9, 0.07, 11]} color="#e3d9c8" />
      {[0, 1].map((i) => (
        <Block
          key={i}
          at={[0, 0.03 + i * 0.04, halfD + 0.44 - i * 0.21]}
          size={[4.85 - i * 0.26, 0.09, 1.1]}
          color={ivory}
        />
      ))}
      <FenceRun at={[(left - 2.35) / 2, 0, front]} length={-left - 2.35} />
      <FenceRun at={[(right + 2.35) / 2, 0, front]} length={right - 2.35} />
      <FenceRun at={[left, 0, (back + front) / 2]} length={front - back} turn={Math.PI / 2} />
      <Block
        at={[right, 0.63, (back + front) / 2]}
        size={[0.22, 1.26, front - back]}
        color={ivory}
      />
      <Block at={[yardX, 0.63, back]} size={[right - left, 1.26, 0.22]} color={ivory} />
      {hub.parking.map(({ x, z, width, depth }) => (
        <group key={z} position={[x, 0, z]}>
          {[-1, 1].map((side) => (
            <Block
              key={side}
              at={[0, 0.008, side * (depth / 2 + 0.38)]}
              size={[width + 0.2, 0.022, 0.05]}
              color={ivory}
            />
          ))}
          <Block at={[width / 2 + 0.12, 0.04, 0]} size={[0.15, 0.12, 1.45]} color="#e3d8bb" />
        </group>
      ))}
      <WorldVehicles positions={hub.parking.map(({ x, z }) => [x, z])} size={4.3} colorOffset={1} />
    </>
  );
}

function Exterior() {
  const rise = hub.floorRise;
  const roof = rise + 3.75;
  return (
    <>
      <Forecourt />
      {hubStations.showroom.slice(0, 3).map((station) => (
        <group key={station.id} position={[station.x, 0.12, station.z]}>
          <StationContents station={station} upper={false} />
        </group>
      ))}
      <Block at={[0, 0.12, 0]} size={[hub.width + 0.37, 0.24, hub.depth + 0.37]} color={oak} />
      <Block at={[0, rise / 2, -halfD]} size={[hub.width, rise, 0.28]} color={terracotta} />
      <Block at={[-halfW, rise / 2, 0]} size={[0.28, rise, hub.depth]} color={ivory} />
      <Block at={[halfW, rise / 2, -4.2]} size={[0.27, rise, 11.6]} color={terracotta} />
      <WindowWall at={[halfW, 1.99, 5.8]} width={8.4} height={3.66} panes={5} turn={Math.PI / 2} />
      {[-7.45, 7.45].map((x) => (
        <WindowWall key={x} at={[x, 1.99, halfD]} width={10.9} height={3.66} panes={6} />
      ))}
      <Block at={[0, 3.2, halfD + 0.39]} size={[4.8, 0.23, 1.6]} color={ivory} />
      <Block at={[0, rise, 0]} size={[hub.width + 0.5, 0.52, hub.depth + 0.55]} color={navy} />
      <Block at={[0, rise + 1.73, -halfD]} size={[hub.width, 3.46, 0.24]} color={timber} />
      <Block at={[-halfW, rise + 1.73, 0]} size={[0.24, 3.46, hub.depth]} color={ivory} />
      <WindowWall
        at={[halfW, rise + 1.85, -1.5]}
        width={16.9}
        height={2.8}
        panes={8}
        turn={Math.PI / 2}
      />
      <Block at={[-7.4, rise + 1.73, halfD]} size={[11.2, 3.55, 0.24]} color={navy} />
      <Block at={[0.8, rise + 1.74, 6.25]} size={[4.4, 3.45, 0.24]} color={navy} />
      <CanvasLabel
        text={signTop!}
        position={[0.8, rise + 2.05, 6.4]}
        fontSize={0.94}
        color={gold}
      />
      <CanvasLabel
        text={signWords.join(" ")}
        position={[0.8, rise + 1.34, 6.4]}
        fontSize={0.86}
        color={gold}
      />
      <WindowWall at={[8, rise + 1.79, 6.25]} width={10} height={2.96} panes={6} />
      <WindowWall at={[5.55, rise + 0.62, halfD + 0.24]} width={15.4} height={1.18} panes={8} />
      <WindowWall
        at={[halfW + 0.08, rise + 0.62, 8.46]}
        width={3.55}
        height={1.18}
        panes={3}
        turn={Math.PI / 2}
      />
      <Block at={[-6.5, roof, 0]} size={[13.5, 0.32, 20.45]} color={ivory} />
      <Block at={[6.63, roof, -1.85]} size={[13, 0.32, 16.7]} color="#d2c9b9" />
      {[-13.13, 0.15].map((x) => (
        <Block key={x} at={[x, roof + 0.12, 0]} size={[0.32, 0.57, 20.52]} color={navy} />
      ))}
      {[-10.12, 10.16].map((z) => (
        <Block key={z} at={[-6.5, roof + 0.13, z]} size={[13.56, 0.59, 0.31]} color={navy} />
      ))}
      {[-10.13, 6.52].map((z) => (
        <Block key={z} at={[6.6, roof + 0.1, z]} size={[13.12, 0.52, 0.28]} color={navy} />
      ))}
      <Block at={[13.11, roof + 0.1, -1.81]} size={[0.3, 0.52, 16.6]} color={navy} />
      {[-9.3, -6.6].map((x) => (
        <group key={x} position={[x, roof + 0.16, -5.8]}>
          <Block at={[0, 0.34, 0]} size={[1.65, 0.65, 1.35]} color="#b3b8b6" />
          <Block at={[0, 0.673, 0]} size={[0.9, 0.025, 0.79]} color={ink} />
        </group>
      ))}
      <WorldInstances
        tone="wall"
        color={oak}
        items={Array.from({ length: 13 }, (_, i) => ({
          position: [-7.55, rise + 0.36 + i * 0.226, halfD + 0.2],
          scale: [7.2, 0.1, 0.32],
        }))}
      />
      {[-12.45, -3.75].map((x, i) => (
        <group key={x} position={[x, 4.09, halfD + 0.15]} rotation-z={i ? 0.1 : 0.135}>
          <Block at={[0, 0, 0]} size={[0.78, 8.22, 0.81]} color={navy} />
          <Block at={[0.42, 0, 0.25]} size={[0.15, 8.18, 0.22]} color="#405073" />
        </group>
      ))}
    </>
  );
}

function Entrance({ open, onPassage }: { open: boolean; onPassage: () => void }) {
  return (
    <group position-z={halfD + 0.05} onClick={depotTap(onPassage)}>
      <Block at={[0, 3.09, 0]} size={[4.16, 0.21, 0.35]} color={gold} />
      {[-1, 1].map((side) => (
        <group key={side} position-x={side * (open ? 2.16 : 0.99)}>
          <WindowWall at={[0, 1.53, 0]} width={1.96} height={2.95} panes={1} />
          <Block at={[-side * 0.71, 1.44, 0.093]} size={[0.072, 0.36, 0.11]} color={gold} />
        </group>
      ))}
    </group>
  );
}

function Staircase({ onPassage }: { onPassage: () => void }) {
  const { width, top, bottom, steps } = hub.stairs;
  const stepDepth = (bottom - top) / steps;
  const rise = hub.floorRise / steps;
  const angle = Math.atan2(hub.floorRise, bottom - top);
  return (
    <group onClick={depotTap(onPassage)}>
      <WorldInstances
        tone="wall"
        color={oak}
        items={Array.from({ length: steps }, (_, i) => ({
          position: [0, (i + 0.5) * rise, bottom - (i + 0.5) * stepDepth],
          scale: [width, rise + 0.04, stepDepth + 0.04],
        }))}
      />
      {[-1, 1].map((side) => (
        <group
          key={side}
          position={[(side * width) / 2, hub.floorRise / 2, (top + bottom) / 2]}
          rotation-x={angle}
        >
          <Block
            at={[0, 0.85, 0]}
            size={[0.07, 0.79, Math.hypot(bottom - top, hub.floorRise)]}
            color={glass}
            opacity={0.33}
          />
          <Block
            at={[0, 1.27, 0]}
            size={[0.115, 0.095, Math.hypot(bottom - top, hub.floorRise)]}
            color={timber}
          />
        </group>
      ))}
    </group>
  );
}

function Computer({ x, laptop = false }: { x: number; laptop?: boolean }) {
  return (
    <group position={[x, 1.02, 0]}>
      <Block
        at={[0, laptop ? 0.03 : 0.22, -0.22]}
        size={[0.69, laptop ? 0.055 : 0.07, 0.42]}
        color={ink}
      />
      <group position={[0, laptop ? 0.24 : 0.51, -0.34]} rotation-x={laptop ? -0.2 : 0}>
        <Block at={[0, 0, 0]} size={[0.71, 0.43, 0.063]} color={ink} />
        <Block at={[0, 0.01, 0.035]} size={[0.63, 0.35, 0.012]} color="#759ab6" />
      </group>
      {!laptop && (
        <>
          <Block at={[0, 0.11, -0.34]} size={[0.09, 0.28, 0.1]} color={ink} />
          <Block at={[0.56, 0.23, -0.22]} size={[0.25, 0.46, 0.43]} color="#343948" />
        </>
      )}
      <Block at={[0, 0.022, 0.24]} size={[0.52, 0.045, 0.18]} color="#394252" />
    </group>
  );
}

function Chair({ at, color }: { at: Point; color: string }) {
  return (
    <group position={at}>
      <Block at={[0, 0.48, 0]} size={[0.57, 0.12, 0.57]} color={color} />
      <Block at={[0, 0.78, 0.255]} size={[0.54, 0.48, 0.11]} color={color} />
      <Block at={[0, 0.225, 0]} size={[0.13, 0.44, 0.13]} color={ink} />
      <Block at={[0, 0.055, 0]} size={[0.57, 0.085, 0.37]} color={ink} />
    </group>
  );
}

function StationContents({ station, upper }: { station: Station; upper: boolean }) {
  const { kind, width, depth } = station;
  if (kind === "shelf") {
    return (
      <>
        {[0.16, 0.8, 1.44, 2.08, 2.72].map((y) => (
          <Block key={y} at={[0, y, 0]} size={[width, 0.1, depth]} color={timber} />
        ))}
        {[-1, 0, 1].map((side) => (
          <Block
            key={side}
            at={[side * (width / 2 - 0.075), 1.42, 0]}
            size={[0.15, 2.82, depth]}
            color={navy}
          />
        ))}
        {["#394456", "#b99770", "#5e7488"].map((tone, column) => (
          <WorldInstances
            key={tone}
            tone="wall"
            color={tone}
            items={[0.16, 0.8, 1.44, 2.08].flatMap((level, shelf) =>
              Array.from({ length: 3 }, (_, i) => ({
                position: [
                  (i * 3 + column - 4) * 0.78,
                  level + 0.26,
                  shelf % 2 ? 0.11 : -0.11,
                ] as Point,
                scale: [0.54 + (i % 2) * 0.1, 0.42, 0.67] as Point,
              })),
            )}
          />
        ))}
      </>
    );
  }
  if (kind === "screen")
    return (
      <>
        <Block at={[0, 1.68, 0]} size={[width, 1.75, depth]} color={navy} />
        <Block at={[0, 1.68, depth / 2]} size={[width - 0.22, 1.54, 0.04]} color="#f7f4e8" />
        {[0.28, 0.07, -0.13].map((y) => (
          <Block
            key={y}
            at={[-0.63, 1.68 + y, depth / 2 + 0.027]}
            size={[2.54, 0.024, 0.02]}
            color="#9eaaa8"
          />
        ))}
      </>
    );
  if (kind === "lounge")
    return (
      <>
        <Block at={[0, 0.39, -1.0]} size={[width * 0.72, 0.53, 0.95]} color="#637c68" />
        <Block at={[0, 0.78, -1.39]} size={[width * 0.72, 0.44, 0.18]} color="#637c68" />
        {[-1, 1].map((side) => (
          <group key={side} position-x={side * 1.66}>
            <mesh position={[0, 0.53, 0.03]}>
              <cylinderGeometry args={[0.55, 0.55, 0.07, 24]} />
              <meshStandardMaterial color={ivory} />
            </mesh>
            <Block at={[0, 0.26, 0.03]} size={[0.12, 0.53, 0.12]} color={ink} />
            <Chair at={[0, 0, 1.02]} color={terracotta} />
          </group>
        ))}
      </>
    );
  const cabinet = kind === "counter" || kind === "kitchen";
  const workingDepth = upper && (kind === "desktops" || kind === "training") ? 1.03 : depth - 0.1;
  return (
    <>
      <Block at={[0, 0.986, 0]} size={[width, 0.11, workingDepth]} color={ivory} />
      {cabinet ? (
        <Block
          at={[0, 0.47, 0]}
          size={[width - 0.12, 0.92, workingDepth - 0.14]}
          color={terracotta}
        />
      ) : (
        [-1, 1].map((side) => (
          <Block
            key={side}
            at={[side * (width / 2 - 0.09), 0.48, 0]}
            size={[0.18, 0.95, workingDepth - 0.07]}
            color={kind === "repair" ? ink : oak}
          />
        ))
      )}
      {(kind === "laptops" || kind === "desktops") &&
        [-1.5, 0, 1.5].map((x) => <Computer key={x} x={x} laptop={kind === "laptops"} />)}
      {(kind === "training" || (upper && kind === "desktops")) &&
        [-1.45, 0, 1.45].map((x) => <Chair key={x} at={[x, 0, 0.93]} color="#545861" />)}
      {kind === "counter" && <Computer x={-0.98} />}
      {kind === "repair" && (
        <>
          <Computer x={1.18} />
          <Block at={[-1.45, 1.07, 0.1]} size={[1.15, 0.065, 0.6]} color="#45675c" />
          <Block at={[-1.55, 1.95, -0.58]} size={[1.75, 0.85, 0.1]} color={terracotta} />
          {Array.from({ length: 7 }, (_, i) => (
            <Block
              key={i}
              at={[-2.23 + i * 0.23, 1.95, -0.511]}
              size={[0.065, 0.47 - (i % 3) * 0.1, 0.047]}
              color={ink}
            />
          ))}
        </>
      )}
      {kind === "kitchen" && (
        <>
          <Block at={[-0.79, 1.025, 0]} size={[0.67, 0.04, 0.44]} color="#a1aaac" />
          <Block at={[-0.79, 1.16, -0.25]} size={[0.075, 0.28, 0.08]} color="#a1aaac" />
          <Block at={[0.79, 1.25, -0.16]} size={[0.46, 0.44, 0.49]} color={ink} />
        </>
      )}
    </>
  );
}

function WalkSlab({
  x,
  z,
  width,
  depth,
  y,
  onWalk,
}: {
  x: number;
  z: number;
  width: number;
  depth: number;
  y: number;
  onWalk: (point: WalkPoint) => void;
}) {
  return (
    <mesh
      position={[x, y - 0.075, z]}
      onClick={depotTap(({ point }) => onWalk([point.x, point.z]))}
    >
      <boxGeometry args={[width, 0.15, depth]} />
      <meshStandardMaterial color={floor} roughness={0.86} />
    </mesh>
  );
}

const upperSlabs = [
  {
    x: -(halfW + hubAtrium.width / 2) / 2,
    z: 0,
    width: halfW - hubAtrium.width / 2,
    depth: hub.depth,
  },
  {
    x: (halfW + hubAtrium.width / 2) / 2,
    z: 0,
    width: halfW - hubAtrium.width / 2,
    depth: hub.depth,
  },
  { x: 0, z: (-halfD + hub.stairs.top) / 2, width: hubAtrium.width, depth: halfD + hub.stairs.top },
  {
    x: 0,
    z: (halfD + hub.stairs.bottom) / 2,
    width: hubAtrium.width,
    depth: halfD - hub.stairs.bottom,
  },
];

function Interior({
  area,
  selected,
  onWalk,
  onVisit,
}: {
  area: Exclude<HubArea, "forecourt">;
  selected: string | null;
  onWalk: (point: WalkPoint) => void;
  onVisit: (id: string) => void;
}) {
  const upper = area === "workplace";
  const y = upper ? hub.floorRise : 0;
  return (
    <>
      {(upper ? upperSlabs : [{ x: 0, z: 0, width: hub.width, depth: hub.depth }]).map((slab) => (
        <WalkSlab key={`${slab.x}-${slab.z}`} {...slab} y={y} onWalk={onWalk} />
      ))}
      <group position-y={y}>
        <Block at={[0, 1.66, -halfD]} size={[hub.width, 3.32, 0.22]} color={ivory} />
        <Block at={[-halfW, 1.66, 0]} size={[0.22, 3.32, hub.depth]} color={ivory} />
        <Block at={[0, 0.24, -halfD + 0.13]} size={[hub.width, 0.48, 0.06]} color={navy} />
        {upper ? (
          <>
            {[-1, 1].map((side) => (
              <WindowWall
                key={side}
                at={[(side * hubAtrium.width) / 2, 0.56, hubAtrium.z]}
                width={hubAtrium.depth}
                height={1.06}
                panes={5}
                turn={Math.PI / 2}
              />
            ))}
            <WindowWall
              at={[0, 0.56, hub.stairs.bottom]}
              width={hubAtrium.width}
              height={1.06}
              panes={3}
            />
            {[-1, 1].map((side) => (
              <WindowWall
                key={side}
                at={[side * 2.08, 0.56, hub.stairs.top]}
                width={1.04}
                height={1.06}
                panes={1}
              />
            ))}
            {hubUpperPartitions.map(({ x, z, width, depth, glass: glazed }) =>
              glazed ? (
                <WindowWall
                  key={`${x}-${z}`}
                  at={[x, 1.36, z]}
                  width={Math.max(width, depth)}
                  height={2.7}
                  panes={Math.max(width, depth) > 5 ? 6 : 3}
                  turn={depth > width ? Math.PI / 2 : 0}
                />
              ) : (
                <Block
                  key={`${x}-${z}`}
                  at={[x, 1.35, z]}
                  size={[width, 2.7, depth]}
                  color={ivory}
                />
              ),
            )}
            <Block at={[5.34, 1.13, -6.7]} size={[0.095, 2.25, 1.22]} color={terracotta} />
            <Block at={[6.9, 0.45, -8.9]} size={[0.5, 0.61, 0.65]} color="#e5ebe7" />
            <Block at={[5.12, 0.84, -9.07]} size={[0.78, 0.22, 0.56]} color="#e5ebe7" />
            <CanvasLabel
              text="RESTROOM"
              position={[6.45, 2.47, -5.99]}
              fontSize={0.58}
              color={navy}
            />
            <WindowWall at={[8.9, 0.59, halfD]} width={8.1} height={1.16} panes={5} />
            <WindowWall
              at={[halfW, 0.59, 5.3]}
              width={9.4}
              height={1.16}
              panes={5}
              turn={Math.PI / 2}
            />
          </>
        ) : (
          <>
            <WindowWall
              at={[halfW, 1.57, 5.82]}
              width={8.37}
              height={3.04}
              panes={5}
              turn={Math.PI / 2}
            />
            {[-7.45, 7.45].map((x) => (
              <WindowWall key={x} at={[x, 1.5, halfD]} width={10.85} height={2.86} panes={6} />
            ))}
            <Block at={[0, 0.012, 7.0]} size={[0.053, 0.023, 5.2]} color={gold} />
          </>
        )}
        {hubStations[area].map((station) => (
          <group
            key={station.id}
            position={[station.x, 0, station.z]}
            onClick={depotTap(() => onVisit(station.id))}
          >
            {selected === station.id && (
              <Block
                at={[0, 0.011, 0]}
                size={[station.width + 0.24, 0.021, station.depth + 0.24]}
                color={gold}
              />
            )}
            <StationContents station={station} upper={upper} />
          </group>
        ))}
      </group>
    </>
  );
}

export function EleganceTechHubScene({
  area,
  crossing,
  selected,
  onPassage,
  onVisit,
  onWalk,
}: {
  area: HubArea;
  crossing: HubPassage | null;
  selected: string | null;
  onPassage: (passage: HubPassage) => void;
  onVisit: (id: string) => void;
  onWalk: (point: WalkPoint) => void;
}) {
  const { left, right, back, front } = hub.lot;
  return (
    <>
      {area === "forecourt" ? (
        <>
          <Exterior />
          <mesh
            position={[(left + right) / 2, 0.013, (back + front) / 2]}
            rotation-x={-Math.PI / 2}
            onClick={depotTap(({ point }) => onWalk([point.x, point.z]))}
          >
            <planeGeometry args={[right - left, front - back]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </>
      ) : (
        <>
          <Interior area={area} selected={selected} onVisit={onVisit} onWalk={onWalk} />
          <Staircase onPassage={() => onPassage("stairs")} />
        </>
      )}
      {area !== "workplace" && (
        <Entrance open={crossing === "entrance"} onPassage={() => onPassage("entrance")} />
      )}
    </>
  );
}
