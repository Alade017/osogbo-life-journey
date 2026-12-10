import type { ThreeEvent } from "@react-three/fiber";
import { CanvasLabel } from "./CanvasLabel";
import { WorldVehicles } from "./WorldScene";
import {
  primeRideSpaces,
  PRIMERIDE_FORECOURT_DEPTH,
  PRIMERIDE_UPPER_Y,
} from "@/game/primeride-layout";
import type { ShowroomLayout } from "@/game/showroom-navigation";
import type { WalkPoint } from "@/game/grid-walk-path";

type Point = [number, number, number];
const navy = "#202c46";
const charcoal = "#353f50";
const concrete = "#e1e2df";
const brass = "#bd9b65";
const steel = "#929caa";
const walnut = "#947459";
const floor = "#495462";
const glass = "#abcdda";

function tap(action: () => void) {
  return (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta <= 5) action();
  };
}

function walkOn(walk: (point: WalkPoint) => void) {
  return (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta <= 5) walk([event.point.x, event.point.z]);
  };
}

function Solid({
  at,
  size,
  color,
  transparent,
}: {
  at: Point;
  size: Point;
  color: string;
  transparent?: boolean;
}) {
  return (
    <mesh position={at} castShadow={!transparent} receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        roughness={transparent ? 0.19 : 0.69}
        transparent={Boolean(transparent)}
        opacity={transparent ? 0.24 : 1}
        depthWrite={!transparent}
      />
    </mesh>
  );
}

function Glazing({ width, height, panes }: { width: number; height: number; panes: number }) {
  return (
    <>
      <Solid at={[0, height / 2, 0]} size={[width, height, 0.06]} color={glass} transparent />
      {Array.from({ length: panes + 1 }, (_, i) => (
        <Solid
          key={i}
          at={[(i / panes - 0.5) * width, height / 2, 0]}
          size={[0.13, height, 0.17]}
          color={navy}
        />
      ))}
      <Solid at={[0, height / 2, 0]} size={[width, 0.14, 0.18]} color={navy} />
    </>
  );
}

function CommercialTruck({ at }: { at: Point }) {
  return (
    <group position={at}>
      <Solid at={[0, 0.48, 0]} size={[2.2, 0.35, 6.2]} color={charcoal} />
      <Solid at={[0, 1.7, -0.9]} size={[2.3, 2.3, 4.3]} color={concrete} />
      <Solid at={[0, 1.15, 2.12]} size={[2.16, 1.28, 1.8]} color={steel} />
      <Solid at={[0, 1.49, 3.03]} size={[1.8, 0.52, 0.08]} color={navy} />
      {[-1, 1].flatMap((side) =>
        [-1.6, 1.94].map((z) => (
          <mesh key={`${side}:${z}`} position={[side * 1.09, 0.39, z]} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.39, 0.39, 0.28, 12]} />
            <meshStandardMaterial color={charcoal} />
          </mesh>
        )),
      )}
    </group>
  );
}

export function ApexFlagship({
  layout,
  onEnter,
  onWalk,
}: {
  layout: ShowroomLayout;
  onEnter?: (() => void) | undefined;
  onWalk: (point: WalkPoint) => void;
}) {
  const { front, side, parking, frontPlanters } = primeRideSpaces(layout);
  const portalWidth = layout.entranceWidth + 3.1;
  const roof = 8.2;
  return (
    <group name="primeride-flagship">
      <Solid
        at={[3.5, -0.23, 3]}
        size={[layout.width + 17, 0.24, layout.depth + 22]}
        color={charcoal}
      />
      <group onClick={walkOn(onWalk)}>
        <Solid
          at={[0, -0.09, front + PRIMERIDE_FORECOURT_DEPTH / 2]}
          size={[layout.width, 0.18, PRIMERIDE_FORECOURT_DEPTH]}
          color={floor}
        />
        <Solid at={[0, 0.01, front + 1.45]} size={[layout.width, 0.045, 2.9]} color={concrete} />
        <Solid at={[0, 0.008, front + 6.7]} size={[4, 0.04, 8.6]} color={concrete} />
      </group>
      <Solid at={[0, 0, 0]} size={[layout.width, 0.2, layout.depth]} color={floor} />
      <Solid
        at={[0, roof, 0]}
        size={[layout.width + 0.72, 0.58, layout.depth + 0.75]}
        color={concrete}
      />
      <Solid at={[0, roof / 2, -front]} size={[layout.width, roof, 0.28]} color={navy} />
      {[-1, 1].map((sign) => {
        const width = side - portalWidth / 2;
        return (
          <group key={sign}>
            <group position={[sign * (side - width / 2), 0.2, front]}>
              <Glazing width={width} height={7.7} panes={5} />
            </group>
            <group position={[sign * side, 0.2, front - 4]} rotation-y={(sign * Math.PI) / 2}>
              <Glazing width={8} height={7.7} panes={3} />
            </group>
            <Solid
              at={[sign * side, roof / 2, -4]}
              size={[0.28, roof, layout.depth - 8]}
              color={navy}
            />
            <Solid at={[sign * side, roof / 2, front]} size={[0.42, roof, 0.44]} color={concrete} />
            <Solid
              at={[sign * (portalWidth / 2 - 0.3), 3.6, front + 0.39]}
              size={[0.63, 7.2, 0.86]}
              color={navy}
            />
            <Solid
              at={[sign * (portalWidth / 2 - 0.65), 2.05, front + 0.46]}
              size={[0.09, 4.1, 0.15]}
              color={brass}
            />
          </group>
        );
      })}
      <Solid at={[0, 5.51, front + 0.32]} size={[portalWidth, 3.39, 0.72]} color={navy} />
      <CanvasLabel
        text="PRIMERIDE"
        position={[0, 5.3, front + 0.7]}
        fontSize={1.15}
        color={brass}
      />
      <Solid at={[0, 3.58, front + 1]} size={[portalWidth - 0.65, 0.19, 1.95]} color={brass} />
      <group position={[0, 0.07, front + 0.35]} {...(onEnter ? { onClick: tap(onEnter) } : {})}>
        <Glazing width={portalWidth - 1.4} height={3.4} panes={2} />
        <Solid at={[0, -0.035, 0.48]} size={[portalWidth - 1, 0.07, 1.38]} color={concrete} />
      </group>
      {[-1, 1].flatMap((sign) =>
        [-1, 1].map((row) => (
          <Solid
            key={`${sign}:${row}`}
            at={[side - 6 + sign * 1.35, roof + 0.61, -front + 6 + row * 1.15]}
            size={[2.2, 0.65, 1.8]}
            color={steel}
          />
        )),
      )}
      {frontPlanters.map(({ x, z, width, depth }) => (
        <group key={x} position={[x, 0, z]}>
          <Solid at={[0, 0.15, 0]} size={[width, 0.3, depth]} color={concrete} />
          <Solid at={[0, 0.32, 0]} size={[width - 0.17, 0.08, depth - 0.15]} color="#586f43" />
          {[-0.38, -0.22, 0, 0.22, 0.38].map((factor) => (
            <mesh key={factor} position={[factor * width, 0.58, 0]} scale={[0.64, 0.56, 0.56]}>
              <dodecahedronGeometry args={[1, 0]} />
              <meshStandardMaterial color="#627d55" />
            </mesh>
          ))}
        </group>
      ))}
      {parking.flatMap(({ x, z, depth }) =>
        [-1, 1].map((sign) => (
          <Solid
            key={`${x}:${sign}`}
            at={[x + sign * 1.7, 0.018, z]}
            size={[0.07, 0.025, depth + 0.6]}
            color={concrete}
          />
        )),
      )}
      <WorldVehicles
        positions={parking
          .filter(({ occupied }) => occupied)
          .map(({ x, z }) => [x, z, Math.PI / 2])}
        size={5}
      />
      <WorldVehicles
        positions={layout.bays.slice(0, 4).map(({ x, z }) => [x, z, Math.PI / 2])}
        size={5}
        colorOffset={2}
      />
      <Solid at={[side + 3.65, -0.04, -1]} size={[6.6, 0.14, layout.depth - 2]} color="#6e7780" />
      <CommercialTruck at={[side + 3.6, 0, 4]} />
      <CommercialTruck at={[side + 3.6, 0, -6]} />
      <group position={[side + 0.2, 1.62, -front + 4.3]} rotation-y={Math.PI / 2}>
        <Solid at={[0, 0, 0]} size={[4, 3.22, 0.14]} color={steel} />
        <CanvasLabel text="DELIVERIES" position={[0, 2, 0.09]} fontSize={0.42} color={concrete} />
      </group>
    </group>
  );
}

function Desk({ at, width = 2.6 }: { at: Point; width?: number }) {
  return (
    <group position={at}>
      <Solid at={[0, 0.49, 0]} size={[width, 0.15, 1.05]} color={walnut} />
      {[-1, 1].map((side) => (
        <Solid
          key={side}
          at={[side * (width / 2 - 0.12), 0.22, 0]}
          size={[0.14, 0.48, 0.92]}
          color={navy}
        />
      ))}
      <Solid at={[0, 0.82, -0.16]} size={[0.65, 0.44, 0.12]} color={charcoal} />
      <Solid at={[0, 0.3, -0.9]} size={[0.48, 0.59, 0.52]} color={steel} />
    </group>
  );
}

export function ApexGroundRooms({
  layout,
  onPoint,
}: {
  layout: ShowroomLayout;
  onPoint?: ((id: string) => void) | undefined;
}) {
  const { salesPods, service, front, side } = primeRideSpaces(layout);
  return (
    <group name="primeride-ground-rooms">
      {salesPods.map(({ x, z, width, depth }) => (
        <group
          key={z}
          position={[x, 0, z]}
          {...(onPoint ? { onClick: tap(() => onPoint("sales")) } : {})}
        >
          <Solid at={[0, 0.015, 0]} size={[width, 0.06, depth]} color={steel} />
          <group position={[0, 0, depth / 2]}>
            <Glazing width={width} height={2.8} panes={3} />
          </group>
          <group position={[-width / 2, 0, 0]} rotation-y={Math.PI / 2}>
            <Glazing width={depth} height={2.8} panes={2} />
          </group>
          <Solid at={[0, 1.4, -depth / 2]} size={[width, 2.8, 0.15]} color={navy} />
          <Desk at={[0.2, 0.25, -0.15]} />
        </group>
      ))}
      <group
        position={[service.x, 0, service.z]}
        {...(onPoint ? { onClick: tap(() => onPoint("service")) } : {})}
      >
        <Solid at={[0, 0.026, 0]} size={[service.width, 0.08, service.depth]} color={steel} />
        {[-2.04, 2.04].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <Solid at={[0, 1.62, -service.depth / 2]} size={[3.65, 3.24, 0.16]} color={charcoal} />
            {Array.from({ length: 12 }, (_, i) => (
              <Solid
                key={i}
                at={[0, 0.19 + i * 0.25, -service.depth / 2 + 0.1]}
                size={[3.52, 0.04, 0.055]}
                color={steel}
              />
            ))}
            {[-1, 1].map((sign) => (
              <Solid
                key={sign}
                at={[sign * 1.55, 0.08, 0]}
                size={[0.08, 0.025, 5.5]}
                color={brass}
              />
            ))}
          </group>
        ))}
        <WorldVehicles
          positions={[
            [-2.04, 0, Math.PI / 2],
            [2.04, 0, Math.PI / 2],
          ]}
          size={5}
        />
      </group>
      <Solid at={[0, 3.95, -front + 0.13]} size={[layout.width, 0.15, 0.2]} color={navy} />
      <Solid at={[-side + 0.12, 3.95, 0]} size={[0.2, 0.15, layout.depth]} color={navy} />
    </group>
  );
}

function Sofa({ at, width }: { at: Point; width: number }) {
  return (
    <group position={at}>
      <Solid at={[0, 0.27, 0]} size={[width, 0.52, 1.18]} color="#687786" />
      <Solid at={[0, 0.62, -0.47]} size={[width, 0.62, 0.28]} color="#45556b" />
      {[-1, 1].map((sign) => (
        <Solid
          key={sign}
          at={[sign * (width / 2 - 0.12), 0.46, 0]}
          size={[0.24, 0.4, 1.18]}
          color="#45556b"
        />
      ))}
    </group>
  );
}

export function ApexMezzanine({
  layout,
  onWalk,
  onRoom,
  onStairs,
}: {
  layout: ShowroomLayout;
  onWalk: (point: WalkPoint) => void;
  onRoom: (id: string) => void;
  onStairs: () => void;
}) {
  const { front, side, galleryEdge, corridorWall, staircase, upperStops } = primeRideSpaces(layout);
  const height = PRIMERIDE_UPPER_Y;
  const railingStart = staircase.x + staircase.width / 2;
  const [finance, lounge, parts] = upperStops;
  const roomDepth = corridorWall + front;
  return (
    <group name="primeride-first-floor">
      <group position={[0, height, 0]}>
        <group onClick={walkOn(onWalk)}>
          <Solid
            at={[0, -0.115, (galleryEdge - front) / 2]}
            size={[layout.width, 0.23, galleryEdge + front]}
            color={floor}
          />
          <Solid
            at={[0, 0.009, galleryEdge - 2.3]}
            size={[layout.width - 0.12, 0.018, 4.54]}
            color="#687381"
          />
        </group>
        <Solid at={[0, 1.4, -front]} size={[layout.width, 2.8, 0.18]} color={navy} />
        <Solid
          at={[-side, 0.45, (galleryEdge - front) / 2]}
          size={[0.15, 0.9, galleryEdge + front]}
          color={navy}
        />
        {[-1, 1].map((sign) => (
          <Solid
            key={sign}
            at={[(sign * side) / 3, 1.25, (corridorWall - front) / 2]}
            size={[0.16, 2.5, roomDepth]}
            color={navy}
          />
        ))}
        <group position={[(side + railingStart) / 2, 0, galleryEdge]}>
          <Glazing width={side - railingStart} height={1.13} panes={10} />
          <Solid at={[0, 1.13, 0]} size={[side - railingStart, 0.07, 0.12]} color={brass} />
        </group>
        {upperStops.map(({ id, label, x }, index) => {
          const left = index === 0 ? -side : index === 1 ? -side / 3 : side / 3;
          const right = index === 0 ? -side / 3 : index === 1 ? side / 3 : side;
          const door = 2.3;
          return (
            <group key={id}>
              {[
                { start: left, end: x - door / 2 },
                { start: x + door / 2, end: right },
              ].map(({ start, end }) => (
                <group key={start} position={[(start + end) / 2, 0, corridorWall]}>
                  <Glazing width={end - start} height={2.45} panes={2} />
                </group>
              ))}
              <group onClick={tap(() => onRoom(id))}>
                <Solid at={[x, 2.33, corridorWall]} size={[door, 0.36, 0.24]} color={navy} />
                <CanvasLabel
                  text={label.toUpperCase()}
                  position={[x, 2.34, corridorWall + 0.13]}
                  fontSize={0.3}
                  color={concrete}
                />
              </group>
            </group>
          );
        })}
        {finance && (
          <group
            position={[finance.x, 0, finance.furnishingsZ]}
            onClick={tap(() => onRoom(finance.id))}
          >
            <Desk at={[-4, 0.25, -1]} />
            <Desk at={[-0.85, 0.25, -1]} />
            <Solid at={[3.45, 0.76, 0]} size={[3.7, 0.12, 1.6]} color={walnut} />
            {[-1.1, 0, 1.1].flatMap((offset) =>
              [-1.2, 1.2].map((z) => (
                <Solid
                  key={`${offset}:${z}`}
                  at={[offset + 3.45, 0.39, z]}
                  size={[0.48, 0.78, 0.49]}
                  color={charcoal}
                />
              )),
            )}
          </group>
        )}
        {lounge && (
          <group
            position={[lounge.x, 0, lounge.furnishingsZ]}
            onClick={tap(() => onRoom(lounge.id))}
          >
            <Solid at={[0, 0.017, -0.4]} size={[7.8, 0.034, 4.8]} color="#6e6c72" />
            <Sofa at={[0, 0, -2.4]} width={5.3} />
            <group position={[3, 0, -0.3]} rotation-y={-Math.PI / 2}>
              <Sofa at={[0, 0, 0]} width={2.5} />
            </group>
            <group position={[-3, 0, -0.3]} rotation-y={Math.PI / 2}>
              <Sofa at={[0, 0, 0]} width={2.5} />
            </group>
            <Solid at={[0, 0.37, -0.45]} size={[2.35, 0.19, 1.28]} color={walnut} />
          </group>
        )}
        {parts && (
          <group position={[parts.x, 0, parts.furnishingsZ]} onClick={tap(() => onRoom(parts.id))}>
            <Desk at={[0, 0.26, 1.2]} width={4.8} />
            {[-2.55, 2.55].map((x) => (
              <group key={x} position={[x, 0, -2.22]}>
                {[0.36, 1.1, 1.84].map((y) => (
                  <group key={y}>
                    <Solid at={[0, y, 0]} size={[4.7, 0.13, 0.79]} color={navy} />
                    {[-1.56, 0, 1.56].map((box) => (
                      <Solid
                        key={box}
                        at={[box, y + 0.33, 0]}
                        size={[1.17, 0.51, 0.63]}
                        color={box === 0 ? steel : "#ad9070"}
                      />
                    ))}
                  </group>
                ))}
              </group>
            ))}
          </group>
        )}
      </group>
      <ApexStairs layout={layout} onStairs={onStairs} />
    </group>
  );
}

export function ApexStairs({
  layout,
  onStairs,
}: {
  layout: ShowroomLayout;
  onStairs?: (() => void) | undefined;
}) {
  const { staircase, stairHead } = primeRideSpaces(layout);
  const risers = 22;
  const tread = staircase.depth / risers;
  const slopeLength = Math.hypot(staircase.depth, PRIMERIDE_UPPER_Y);
  return (
    <group name="primeride-stairs" {...(onStairs ? { onClick: tap(onStairs) } : {})}>
      {Array.from({ length: risers }, (_, i) => {
        const top = PRIMERIDE_UPPER_Y * (1 - i / risers);
        return (
          <Solid
            key={i}
            at={[staircase.x, top / 2, stairHead[1] + (i + 0.5) * tread]}
            size={[staircase.width, top, tread]}
            color={i % 2 ? steel : concrete}
          />
        );
      })}
      {[-1, 1].map((side) => (
        <group key={side} position={[staircase.x + side * staircase.width * 0.48, 0, staircase.z]}>
          <group
            position={[0, PRIMERIDE_UPPER_Y / 2 + 0.92, 0]}
            rotation-x={Math.atan2(PRIMERIDE_UPPER_Y, staircase.depth)}
          >
            <Solid at={[0, 0, 0]} size={[0.075, 0.075, slopeLength]} color={brass} />
          </group>
          {[-0.46, -0.24, 0, 0.24, 0.46].map((fraction) => (
            <Solid
              key={fraction}
              at={[0, PRIMERIDE_UPPER_Y * (0.5 - fraction) + 0.46, fraction * staircase.depth]}
              size={[0.06, 0.92, 0.06]}
              color={navy}
            />
          ))}
        </group>
      ))}
    </group>
  );
}
