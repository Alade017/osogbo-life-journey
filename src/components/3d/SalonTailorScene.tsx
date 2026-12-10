import type { ThreeEvent } from "@react-three/fiber";
import { CanvasLabel } from "./CanvasLabel";
import { WorldCamera, WorldVehicles } from "./WorldScene";
import {
  salonTailor as plan,
  type SalonTailorArea,
  type StudioPoint as Point,
} from "@/game/salon-tailor";
import type { WalkPoint } from "@/game/grid-walk-path";

const charcoal = "#30363e";
const warmWhite = "#ddd5c6";
const concrete = "#b8b4ac";
const wood = "#a77b57";
const brass = "#aa8455";
const blue = "#31465d";
const glass = "#a9c4c9";
const fabrics = ["#b04448", "#295e77", "#d3a643", "#307268", "#873b65", "#a87036"];
const facadeHeight = 4.25;
const depthDifference = plan.leftDepth - plan.rightDepth;

function Block({
  at,
  size,
  color,
  glazed,
}: {
  at: Point;
  size: Point;
  color: string;
  glazed?: boolean;
}) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        roughness={glazed ? 0.15 : 0.7}
        transparent={Boolean(glazed)}
        opacity={glazed ? 0.26 : 1}
        depthWrite={!glazed}
      />
    </mesh>
  );
}

function tap(action: () => void) {
  return (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta <= 5) action();
  };
}

function Windows({ width, height, panes }: { width: number; height: number; panes: number }) {
  return (
    <>
      <Block at={[0, 0, 0]} size={[width, height, 0.045]} color={glass} glazed />
      {Array.from({ length: panes + 1 }, (_, i) => (
        <Block
          key={i}
          at={[(i / panes - 0.5) * width, 0, 0.035]}
          size={[0.075, height, 0.11]}
          color={charcoal}
        />
      ))}
      {[-0.49, 0.17, 0.49].map((y) => (
        <Block key={y} at={[0, y * height, 0.042]} size={[width, 0.07, 0.12]} color={charcoal} />
      ))}
    </>
  );
}

function Planter({ x, z, width, depth }: { x: number; z: number; width: number; depth: number }) {
  return (
    <group position={[x, 0, z]}>
      <Block at={[0, 0.16, 0]} size={[width, 0.32, depth]} color={warmWhite} />
      <Block at={[0, 0.34, 0]} size={[width - 0.16, 0.06, depth - 0.12]} color="#6b7750" />
      {[-0.36, -0.18, 0, 0.18, 0.36].map((fraction) => (
        <mesh key={fraction} position={[fraction * width, 0.55, 0]} scale={[0.55, 0.46, 0.44]}>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color={fraction ? "#718260" : "#536943"} />
        </mesh>
      ))}
    </group>
  );
}

function SolarBank({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, facadeHeight + 0.31, z]}>
      {[-0.67, 0.67].map((row) => (
        <group key={row} position={[0, 0, row]} rotation-x={-0.09}>
          <Block at={[0, 0, 0]} size={[8.16, 0.07, 1.2]} color="#617180" />
          {Array.from({ length: 6 }, (_, i) => (
            <Block
              key={i}
              at={[(i - 2.5) * 1.32, 0.044, 0]}
              size={[1.25, 0.02, 1.09]}
              color="#364b69"
            />
          ))}
        </group>
      ))}
    </group>
  );
}

function Exterior({ onEnter }: { onEnter: () => void }) {
  const half = plan.width / 2;
  const windowWidth = half - plan.entranceWidth / 2;
  return (
    <>
      <Block at={[0, -0.2, -1.2]} size={[plan.lotWidth + 2, 0.25, 29.1]} color="#666869" />
      <Block at={[0, -0.018, 1.61]} size={[13.6, 0.039, 3.23]} color={warmWhite} />
      <Block at={[0, -0.016, 6.65]} size={[4, 0.038, 8.45]} color={warmWhite} />
      {([-1, 1] as const).map((side) => {
        const depth = side < 0 ? plan.leftDepth : plan.rightDepth;
        return (
          <group key={side}>
            <Block
              at={[(side * half) / 2, facadeHeight, -depth / 2]}
              size={[half, 0.36, depth + 0.42]}
              color={warmWhite}
            />
            <Block at={[(side * half) / 2, 1.98, -depth]} size={[half, 3.96, 0.2]} color={wood} />
            <Block
              at={[side * half, 1.92, -depth / 2 - 2.5]}
              size={[0.2, 3.84, depth - 5]}
              color={side > 0 ? wood : charcoal}
            />
            <group position={[side * half, 1.8, -2.5]} rotation-y={(side * Math.PI) / 2}>
              <Windows width={5} height={3.57} panes={4} />
            </group>
            <group position={[side * (half - windowWidth / 2), 1.8, 0.03]}>
              <Windows width={windowWidth} height={3.6} panes={7} />
            </group>
            <SolarBank x={side * 6.44} z={-depth / 2 - 1.4} />
            <Block
              at={[side * (half - 0.015), 2.05, 0.11]}
              size={[0.25, 4.1, 0.29]}
              color={charcoal}
            />
          </group>
        );
      })}
      <Block
        at={[-0.04, 1.91, -(plan.rightDepth + depthDifference / 2)]}
        size={[0.18, 3.82, depthDifference]}
        color={wood}
      />
      <Block at={[0, 3.83, 0.17]} size={[plan.width + 0.14, 0.65, 0.36]} color={charcoal} />
      <group position={[0, 3.84, 0.36]} scale-x={1.9}>
        <CanvasLabel
          text="HAIR SALON & TAILOR"
          position={[0, 0, 0]}
          fontSize={0.91}
          color="#fff3d9"
        />
      </group>
      <group onClick={tap(onEnter)}>
        <Block at={[0, 3.11, 1.52]} size={[11.5, 0.19, 3.13]} color={charcoal} />
        <Block at={[0, 3.22, 1.53]} size={[11.1, 0.045, 2.92]} color={glass} glazed />
        {[-4.85, 4.85].map((x) => (
          <group key={x} position={[x, 1.58, 2.71]} rotation-x={0.12}>
            <Block at={[0, 0, 0]} size={[0.18, 3.09, 0.19]} color={brass} />
          </group>
        ))}
      </group>
      {plan.planters.map((item) => (
        <Planter key={item.x} {...item} />
      ))}
      {plan.parking.flatMap(({ x, z, depth }) =>
        [-1, 1].map((side) => (
          <Block
            key={`${x}:${side}`}
            at={[x + side * 1.27, 0.008, z]}
            size={[0.05, 0.012, depth + 0.32]}
            color={warmWhite}
          />
        )),
      )}
      <WorldVehicles
        positions={plan.parking.map(({ x, z }) => [x, z, Math.PI / 2])}
        size={4.35}
        colorOffset={2}
      />
    </>
  );
}

function Reception({ onVisit }: { onVisit?: ((id: string) => void) | undefined }) {
  return (
    <group
      position={[plan.reception.x, 0, plan.reception.z]}
      {...(onVisit ? { onClick: tap(() => onVisit("reception")) } : {})}
    >
      {Array.from({ length: 13 }, (_, i) => {
        const angle = (i / 12) * Math.PI;
        return (
          <group
            key={i}
            position={[1.57 * Math.cos(angle), 0, -0.54 + 1.57 * Math.sin(angle)]}
            rotation-y={Math.PI / 2 - angle}
          >
            <Block
              at={[0, 0.49, 0]}
              size={[0.48, 0.98, 0.44]}
              color={i > 4 && i < 8 ? brass : concrete}
            />
            <Block at={[0, 1 + (i % 2) * 0.002, 0]} size={[0.51, 0.09, 0.55]} color={warmWhite} />
          </group>
        );
      })}
      <Block at={[0, 1.18, 0.87]} size={[0.51, 0.37, 0.12]} color={charcoal} />
      <CanvasLabel text="RECEPTION" position={[0, 0.59, 1.26]} fontSize={0.31} />
    </group>
  );
}

function FabricRack({ at, index }: { at: Point; index: number }) {
  return (
    <group position={at} rotation-y={Math.PI / 2}>
      <Block at={[0, 1.34, -0.5]} size={[2.42, 2.67, 0.18]} color={charcoal} />
      {[0.33, 1.05, 1.77, 2.47].map((y) => (
        <Block key={y} at={[0, y, -0.04]} size={[2.42, 0.08, 0.98]} color={wood} />
      ))}
      {[0.64, 1.36, 2.07].flatMap((y, row) =>
        Array.from({ length: 6 }, (_, i) => {
          const color = fabrics[(index + i + row * 2) % fabrics.length]!;
          const x = (i - 2.5) * 0.37;
          return (
            <group key={`${row}:${i}`} position={[x, y, 0]}>
              <Block at={[0, 0, 0]} size={[0.31, 0.52, 0.57]} color={color} />
              {[-0.14, 0, 0.14].map((stripe) => (
                <Block
                  key={stripe}
                  at={[stripe / 2, stripe, 0.291]}
                  size={[0.17, 0.033, 0.014]}
                  color={warmWhite}
                />
              ))}
            </group>
          );
        }),
      )}
    </group>
  );
}

function SewingTable({ at }: { at: Point }) {
  return (
    <group position={at}>
      <Block at={[0, 0.78, 0]} size={[1.8, 0.12, 1.15]} color={warmWhite} />
      {[-1, 1].map((s) => (
        <Block key={s} at={[s * 0.74, 0.38, 0]} size={[0.12, 0.76, 0.8]} color={charcoal} />
      ))}
      <Block at={[-0.28, 0.88, -0.15]} size={[0.84, 0.1, 0.42]} color={concrete} />
      <Block at={[-0.58, 1.02, -0.18]} size={[0.19, 0.33, 0.32]} color={warmWhite} />
      <Block at={[-0.34, 1.15, -0.19]} size={[0.65, 0.15, 0.3]} color={warmWhite} />
      <Block at={[-0.06, 1.064, -0.18]} size={[0.1, 0.15, 0.19]} color={warmWhite} />
      <Block at={[0.4, 0.855, 0.17]} size={[0.58, 0.025, 0.51]} color={fabrics[3]!} />
      <Block at={[0.04, 0.36, 0.66]} size={[0.46, 0.55, 0.42]} color={blue} />
    </group>
  );
}

function DressForm({ at, color }: { at: Point; color: string }) {
  return (
    <group position={at}>
      <Block at={[0, 0.065, 0]} size={[0.7, 0.13, 0.57]} color={wood} />
      <Block at={[0, 0.48, 0]} size={[0.095, 0.87, 0.096]} color={charcoal} />
      <mesh position={[0, 1.3, 0]} scale={[0.34, 0.53, 0.21]}>
        <sphereGeometry args={[1, 12, 10]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <Block at={[0, 1.77, 0]} size={[0.16, 0.22, 0.16]} color={wood} />
    </group>
  );
}

function FittingArea({ onVisit }: { onVisit?: ((id: string) => void) | undefined }) {
  const { x, z, width, depth } = plan.fitting;
  return (
    <group position={[x, 0, z]} {...(onVisit ? { onClick: tap(() => onVisit("fitting")) } : {})}>
      <Block at={[0, 0.011, 0]} size={[width, 0.022, depth]} color={wood} />
      {[-1.1, 0, 1.1].map((offset) => (
        <group key={offset} position={[offset, 1.3, -1.4]} rotation-y={offset * -0.16}>
          <Block at={[0, 0, 0]} size={[1.16, 2.48, 0.14]} color={brass} />
          <Block at={[0, 0, 0.075]} size={[1.02, 2.31, 0.035]} color="#aebdbe" />
        </group>
      ))}
      <DressForm at={[1.35, 0.05, 0.65]} color={charcoal} />
      <DressForm at={[-1.28, 0.05, 0.78]} color="#487a73" />
    </group>
  );
}

function SalonChair({ at, reclined = false }: { at: Point; reclined?: boolean }) {
  return (
    <group position={at}>
      <Block at={[0, 0.075, 0]} size={[0.78, 0.15, 0.69]} color={brass} />
      <Block at={[0, 0.33, 0]} size={[0.19, 0.46, 0.2]} color={charcoal} />
      <Block at={[0, 0.61, 0]} size={[0.81, 0.21, 0.77]} color={blue} />
      <group position={[0, 0.98, 0.31]} rotation-x={reclined ? 0.56 : 0.08}>
        <Block at={[0, 0, 0]} size={[0.78, 0.76, 0.22]} color={blue} />
      </group>
      {[-0.43, 0.43].map((x) => (
        <Block key={x} at={[x, 0.8, 0]} size={[0.12, 0.28, 0.73]} color={blue} />
      ))}
    </group>
  );
}

function Styling({ at }: { at: Point }) {
  return (
    <group position={at} rotation-y={-Math.PI / 4}>
      <Block at={[0, 0.44, -0.91]} size={[1.92, 0.88, 0.63]} color={warmWhite} />
      <Block at={[0, 0.92, -0.91]} size={[2.04, 0.08, 0.72]} color={concrete} />
      <mesh position={[0, 1.65, -1.16]}>
        <circleGeometry args={[0.59, 32]} />
        <meshStandardMaterial color="#a2b9c0" metalness={0.55} roughness={0.21} />
      </mesh>
      <mesh position={[0, 1.65, -1.145]}>
        <torusGeometry args={[0.6, 0.034, 8, 32]} />
        <meshStandardMaterial color="#fff0d6" emissive="#ffe4b7" emissiveIntensity={0.48} />
      </mesh>
      <Block at={[-0.67, 1.03, -0.7]} size={[0.13, 0.21, 0.13]} color={brass} />
      <SalonChair at={[0, 0, 0.44]} />
    </group>
  );
}

function Studio({ onVisit }: { onVisit?: ((id: string) => void) | undefined }) {
  const visit = (id: string) => (onVisit ? { onClick: tap(() => onVisit(id)) } : {});
  const half = plan.width / 2;
  return (
    <>
      {onVisit && (
        <>
          <Block
            at={[-half / 2, 1.65, -plan.leftDepth]}
            size={[half, 3.3, 0.18]}
            color={warmWhite}
          />
          <Block
            at={[half / 2, 1.65, -plan.rightDepth]}
            size={[half, 3.3, 0.18]}
            color={warmWhite}
          />
          <Block
            at={[-half, 1.65, -plan.leftDepth / 2]}
            size={[0.2, 3.3, plan.leftDepth]}
            color={warmWhite}
          />
          <Block
            at={[0, 1.65, -plan.rightDepth - depthDifference / 2]}
            size={[0.18, 3.3, depthDifference]}
            color={wood}
          />
          <Block
            at={[half, 0.15, -plan.rightDepth / 2]}
            size={[0.13, 0.3, plan.rightDepth]}
            color={charcoal}
          />
          <group position={[half, 1.47, -3.34]} rotation-y={-Math.PI / 2}>
            <Windows width={6.65} height={2.75} panes={5} />
          </group>
        </>
      )}
      <Block at={[-6.56, 0.006, -12.5]} size={[10.79, 0.012, 6.45]} color="#b5916c" />
      {Array.from({ length: 14 }, (_, i) => (
        <Block
          key={i}
          at={[-11.55 + i * 0.76, 0.014, -12.5]}
          size={[0.018, 0.003, 6.39]}
          color="#9a7956"
        />
      ))}
      <Block at={[0, 0.008, -2.28]} size={[4.7, 0.015, 4.51]} color="#c0a07d" />
      <Reception onVisit={onVisit} />
      <group {...visit("fabrics")}>
        {plan.fabricRacks.map(({ x, z }, i) => (
          <FabricRack key={z} at={[x, 0, z]} index={i} />
        ))}
      </group>
      <group {...visit("sewing")}>
        {plan.sewingTables.map(({ x, z }) => (
          <SewingTable key={`${x}:${z}`} at={[x, 0, z]} />
        ))}
      </group>
      <FittingArea onVisit={onVisit} />
      <group position={[plan.garmentRack.x, 0, plan.garmentRack.z]} {...visit("garments")}>
        <Block at={[0, 0.08, 0]} size={[2.55, 0.16, 0.93]} color={wood} />
        <Block at={[0, 1.91, 0]} size={[2.55, 0.06, 0.074]} color={brass} />
        {[-1.24, 1.24].map((x) => (
          <Block key={x} at={[x, 1, 0]} size={[0.07, 1.91, 0.07]} color={brass} />
        ))}
        {Array.from({ length: 8 }, (_, i) => (
          <Block
            key={i}
            at={[(i - 3.5) * 0.26, 1.37, 0]}
            size={[0.166, 0.91, 0.66]}
            color={fabrics[i % fabrics.length]!}
          />
        ))}
      </group>
      <group {...visit("styling")}>
        {plan.styling.map(({ x, z }) => (
          <Styling key={z} at={[x, 0, z]} />
        ))}
      </group>
      <group position={[plan.wash.x, 0, plan.wash.z]} rotation-y={-Math.PI / 2} {...visit("wash")}>
        <SalonChair at={[0, 0, 0.39]} reclined />
        <mesh position={[0, 1.14, -0.75]}>
          <cylinderGeometry args={[0.55, 0.36, 0.21, 24]} />
          <meshStandardMaterial color={warmWhite} />
        </mesh>
        <mesh position={[0, 1.25, -0.75]} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[0.38, 24]} />
          <meshStandardMaterial color="#6c797f" />
        </mesh>
      </group>
      <group position={[plan.productShelf.x, 0, plan.productShelf.z]}>
        <Block at={[0, 1.12, -0.37]} size={[3.35, 2.23, 0.16]} color={wood} />
        {[0.45, 1.05, 1.65, 2.16].map((y) => (
          <group key={y}>
            <Block at={[0, y, 0]} size={[3.35, 0.07, 0.61]} color={brass} />
            {y < 2 &&
              Array.from({ length: 9 }, (_, i) => (
                <Block
                  key={i}
                  at={[(i - 4) * 0.29, y + 0.173, 0.05]}
                  size={[0.14, 0.27, 0.17]}
                  color={i % 2 ? warmWhite : charcoal}
                />
              ))}
          </group>
        ))}
      </group>
    </>
  );
}

export function SalonTailorScene({
  area,
  doorOpen,
  onDoor,
  onWalk,
  onVisit,
}: {
  area: SalonTailorArea;
  doorOpen: boolean;
  onDoor: () => void;
  onWalk: (point: WalkPoint) => void;
  onVisit: (id: string) => void;
}) {
  const outside = area === "forecourt";
  const pickFloor = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta <= 5) onWalk([event.point.x, event.point.z]);
  };
  return (
    <group name={`hair-salon-tailor-${area}`}>
      {outside && <Exterior onEnter={onDoor} />}
      {outside && (
        <group onClick={pickFloor}>
          <Block
            at={[0, -0.065, plan.forecourtDepth / 2]}
            size={[plan.lotWidth, 0.1, plan.forecourtDepth]}
            color="#a4a59e"
          />
        </group>
      )}
      <group {...(!outside ? { onClick: pickFloor } : {})}>
        <Block
          at={[0, -0.052, -plan.rightDepth / 2]}
          size={[plan.width, 0.104, plan.rightDepth]}
          color={concrete}
        />
        <Block
          at={[-plan.width / 4, -0.052, -plan.rightDepth - depthDifference / 2]}
          size={[plan.width / 2, 0.104, depthDifference]}
          color={concrete}
        />
      </group>
      <Studio onVisit={outside ? undefined : onVisit} />
      <group position={[0, 0, 0.054]} onClick={tap(onDoor)}>
        <Block at={[0, 2.94, 0]} size={[plan.entranceWidth + 0.12, 0.12, 0.18]} color={charcoal} />
        {[-1, 1].map((side) => (
          <group
            key={side}
            position={[
              side * (doorOpen ? plan.entranceWidth * 0.55 : plan.entranceWidth / 4),
              1.45,
              -0.015,
            ]}
          >
            <Windows width={plan.entranceWidth / 2 - 0.025} height={2.9} panes={1} />
            <Block at={[-side * 0.61, 0, 0.11]} size={[0.06, 0.38, 0.08]} color={brass} />
          </group>
        ))}
      </group>
    </group>
  );
}

export function SalonTailorCamera({ area, player }: { area: SalonTailorArea; player: Point }) {
  const outside = area === "forecourt";
  return (
    <WorldCamera
      stage
      width={outside ? plan.lotWidth : plan.width}
      depth={outside ? 28 : plan.leftDepth}
      target={outside ? [0, 1.5, -1.5] : [player[0] * 0.24, 0.5, -7.3]}
      zoom={outside ? 1.1 : 1.22}
      minZoom={0.75}
      maxZoom={2.4}
      polarAngle={outside ? 0.89 : 0.78}
    />
  );
}
