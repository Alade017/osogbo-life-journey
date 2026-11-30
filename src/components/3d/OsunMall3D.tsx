import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Vector3, type Camera, type Group } from "three";
import type { Appearance } from "@/game/avatar-appearance";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  advanceCrowd,
  getShopperById,
  isPaying,
  payingCashierId,
  MALL_CROWD_TARGET,
  type MallShopper,
} from "@/game/mall-crowd";
import { createWalker, stepWalker, isSegmentWalkable, type MallWalker } from "@/game/mall-movement";
import {
  MALL_BOUNDS,
  MALL_ENTRANCE,
  MALL_OBSTACLES,
  MALL_RESTRICTED_ZONES,
  MALL_STAFF,
  type MallRect,
} from "@/game/osun-mall-layout";
import { staffLook, type MallGender } from "@/game/mall-appearance";
import { MALL_PROPS, MALL_CHAT_RADIUS, type MallPropId, type MallTarget } from "@/game/mall-reactions";
import type { AvatarEquipment } from "@/components/game/Avatar";
import { CanvasLabel } from "./CanvasLabel";
import { MallGroceryShelves } from "./MallGroceryShelves";
import { WorldCharacter } from "./WorldCharacter";
import { WorldLighting, WorldMaterial } from "./WorldScene";
import { SceneBoxGeometryProvider, useSceneBoxGeometry } from "./scene-box-geometries";

/** A cosmetic item the player has placed on the floor. */
export type PlacedProp = { id: MallPropId; position: WalkPoint };

/** A click counts only when the pointer barely moved, so dragging the camera never triggers it. */
function isClick(event: ThreeEvent<MouseEvent>) {
  return event.delta <= 5;
}

/** A person another player's device reports in the mall. Positions come from the server. */
export type MallPerson = {
  sessionId: string;
  name: string;
  gender: string;
  appearance: Appearance;
  position: WalkPoint;
};

/** Mutable simulation state shared by the scene parts. Lives in a ref, so frames never re-render React. */
export type MallSim = {
  player: { pos: WalkPoint; walker: MallWalker | null; moving: boolean; lastSent: number };
  shoppers: MallShopper[];
  nextSeed: number;
  people: MallPerson[];
};

/** Seconds between position reports while walking, so the server can check each step. */
const SEND_INTERVAL_MS = 200;
/** How often React re-renders for animation changes; positions move every frame without it. */
const SNAPSHOT_INTERVAL_MS = 250;

/** Hands the scene camera to the page, so the HTML speech bubbles can be placed on screen. */
function CameraSync({ cameraRef }: { cameraRef: { current: Camera | null } }) {
  const camera = useThree((state) => state.camera);
  useEffect(() => {
    cameraRef.current = camera;
    return () => {
      cameraRef.current = null;
    };
  }, [camera, cameraRef]);
  return null;
}

export function createMallSim(people: MallPerson[] = []): MallSim {
  return {
    player: { pos: [MALL_ENTRANCE[0], MALL_ENTRANCE[1]], walker: null, moving: false, lastSent: 0 },
    shoppers: [],
    nextSeed: 0,
    people,
  };
}

function Block({
  at,
  size,
  tone = "wall",
  color,
  onClick,
}: {
  at: [number, number, number];
  size: [number, number, number];
  tone?:
    "wall" | "tileLight" | "metal" | "timber" | "linen" | "concrete" | "slate" | "door" | "glass";
  color?: string | undefined;
  onClick?: (() => void) | undefined;
}) {
  const geometry = useSceneBoxGeometry(size);
  return (
    <mesh
      geometry={geometry}
      position={at}
      castShadow
      receiveShadow
      onClick={(event) => {
        if (!onClick || !isClick(event)) return;
        event.stopPropagation();
        onClick();
      }}
    >
      <WorldMaterial tone={tone} {...(color === undefined ? {} : { color })} />
    </mesh>
  );
}

/** Which kind of thing a click on each fixture means. Queue posts are not interactive. */
function targetForFixture(id: string): MallTarget | null {
  if (id === "mall-checkout") return { kind: "till", id };
  if (id === "mall-seats") return { kind: "seat", id };
  if (id === "mall-display" || id === "mall-gallery-shop") return { kind: "display", id };
  if (id === "mall-shelves" || id === "mall-essentials") return { kind: "shelf", id };
  return null;
}

function fixtureHeight(rect: MallRect) {
  if (rect.id.startsWith("queue-post")) return 1.1;
  if (rect.id === "mall-shelves" || rect.id === "mall-essentials") return 2;
  if (rect.id === "mall-display" || rect.id === "mall-gallery-shop") return 1.6;
  if (rect.id === "mall-seats") return 0.9;
  return 1; // checkout counter
}

/** Floor, walls and the restricted rooms. The floor is the click target for walking. */
function MallInterior({
  onWalk,
  onInteract,
  accent,
}: {
  onWalk: (point: WalkPoint) => void;
  onInteract: (target: MallTarget) => void;
  accent: string;
}) {
  const width = MALL_BOUNDS.maxX - MALL_BOUNDS.minX + 0.8;
  const depth = 14;
  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    if (!isClick(event)) return;
    event.stopPropagation();
    onWalk([event.point.x, event.point.z]);
  };
  return (
    <group>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        receiveShadow
        onClick={handleClick}
      >
        <planeGeometry args={[width, depth]} />
        <WorldMaterial tone="tileLight" color="#efe5d2" />
      </mesh>
      {/* Back wall and side walls; the front is open to the street. */}
      <Block at={[0, 1.8, -7]} size={[16, 3.6, 0.18]} color="#d9c9a8" />
      <Block at={[-8, 1.8, 0]} size={[0.18, 3.6, 14]} color="#d9c9a8" />
      <Block at={[8, 0.75, 0]} size={[0.18, 1.5, 14]} color="#d9c9a8" />
      <Block at={[3.78, 2.73, -6.88]} size={[6.1, 0.58, 0.08]} color="#87674e" />
      <CanvasLabel text="OSUN MALL SUPERMARKET" position={[3.78, 2.73, -6.827]} fontSize={1.34} />
      {MALL_RESTRICTED_ZONES.map((zone) => {
        const cx = (zone.minX + zone.maxX) / 2;
        const cz = (zone.minZ + zone.maxZ) / 2;
        const w = zone.maxX - zone.minX;
        const d = zone.maxZ - zone.minZ;
        return (
          <group key={zone.id}>
            {/* A low red strip marks the edge of the staff-only room. */}
            <Block at={[cx, 0.06, zone.maxZ]} size={[w, 0.12, 0.08]} color="#b3261e" />
            <Block at={[cx, 0.06, zone.minZ + 0.1]} size={[w, 0.12, 0.08]} color="#b3261e" />
            <mesh position={[cx, 1.2, cz]}>
              <boxGeometry args={[0.04, 2.4, d]} />
              <meshStandardMaterial color="#6b5b4a" transparent opacity={0.35} />
            </mesh>
          </group>
        );
      })}
      {MALL_OBSTACLES.map((rect, index) => {
        const x = (rect.minX + rect.maxX) / 2;
        const z = (rect.minZ + rect.maxZ) / 2;
        const w = rect.maxX - rect.minX;
        const d = rect.maxZ - rect.minZ;
        const h = fixtureHeight(rect);
        const target = targetForFixture(rect.id);
        if (target?.kind === "shelf") {
          return (
            <group key={rect.id} position={[x, 0, z]}>
              <group rotation-y={w >= d ? Math.PI / 2 : 0}>
                <MallGroceryShelves
                  width={Math.min(w, d)}
                  length={Math.max(w, d)}
                  assortment={index}
                />
              </group>
              <mesh
                position={[0, h / 2, 0]}
                onClick={(event) => {
                  if (!isClick(event)) return;
                  event.stopPropagation();
                  onInteract(target);
                }}
              >
                <boxGeometry args={[w, h, d]} />
                <meshBasicMaterial visible={false} />
              </mesh>
            </group>
          );
        }
        if (target?.kind === "till") {
          return (
            <group key={rect.id}>
              <Block
                at={[x, h / 2, z]}
                size={[w, h, d]}
                tone="timber"
                color="#a77e60"
                onClick={() => onInteract(target)}
              />
              <Block
                at={[x, h + 0.045, z]}
                size={[w, 0.09, d]}
                tone="slate"
                color={accent}
                onClick={() => onInteract(target)}
              />
              <CanvasLabel
                text="CHECKOUT"
                position={[x, h * 0.61, rect.maxZ + 0.018]}
                fontSize={0.72}
              />
            </group>
          );
        }
        return (
          <Block
            key={rect.id}
            at={[x, h / 2, z]}
            size={[w, h, d]}
            tone="linen"
            onClick={target ? () => onInteract(target) : undefined}
          />
        );
      })}
    </group>
  );
}

/** Fixed staff. Tills stand at the counter; the rest stand and face their way. */
function MallStaffLayer({
  sim,
  onInteract,
}: {
  sim: { current: MallSim };
  onInteract: (target: MallTarget) => void;
}) {
  // Cashiers reach forward to take money whenever a shopper is paying at a till.
  const [paying, setPaying] = useState<ReadonlySet<string>>(() => new Set());
  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = new Set(sim.current.shoppers.map(shopper => payingCashierId(shopper.walker)).filter((id): id is string => id !== null));
      setPaying(previous => previous.size === next.size && [...next].every(id => previous.has(id)) ? previous : next);
    }, SNAPSHOT_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [sim]);
  return (
    <group>
      {MALL_STAFF.map((member, index) => {
        const look = staffLook(member.role, index);
        return (
          <group
            key={member.id}
            position={[member.position[0], 0, member.position[1]]}
            onClick={(event) => {
              if (!isClick(event)) return;
              event.stopPropagation();
              onInteract({ kind: "staff", role: member.role, id: member.id });
            }}
          >
            <WorldCharacter
              gender={look.gender}
              appearance={look.appearance}
              name={member.id}
              facing={member.facing}
              animation={member.role === "till" ? (paying.has(member.id) ? "interact" : "work") : "idle"}
              position={[0, 0, 0]}
            />
          </group>
        );
      })}
    </group>
  );
}

/** One shopper. Position comes from the simulation every frame; only animation is React state. */
const ShopperFigure = memo(function ShopperFigure({
  id,
  moving,
  paying,
  distant,
  gender,
  appearance,
  sim,
  onInteract,
}: {
  id: string;
  moving: boolean;
  paying: boolean;
  distant: boolean;
  gender: MallGender;
  appearance: Appearance;
  sim: { current: MallSim };
  onInteract: (target: MallTarget) => void;
}) {
  const group = useRef<Group>(null);
  useFrame((_, delta) => {
    const shopper = getShopperById(sim.current.shoppers, id);
    const node = group.current;
    if (!node) return;
    node.visible = Boolean(shopper);
    if (!shopper) return;
    node.position.set(shopper.walker.pos[0], 0, shopper.walker.pos[1]);
    const target = shopper.walker.moving ? null : lookTargetFor(shopper, sim.current.player.pos);
    const yaw = target && !shopper.walker.moving ? Math.atan2(target[0], target[2]) : shopper.heading ?? 0;
    const difference = Math.atan2(Math.sin(yaw - node.rotation.y), Math.cos(yaw - node.rotation.y));
    node.rotation.y += difference * (1 - Math.exp(-10 * Math.min(delta, 0.1)));
  });
  return (
    <group
      ref={group}
      onClick={(event) => {
        if (!isClick(event)) return;
        event.stopPropagation();
        onInteract({ kind: "shopper", id });
      }}
    >
      <WorldCharacter
        gender={gender}
        appearance={appearance}
        name={id}
        facing="south"
        animation={paying ? "interact" : moving ? "walk" : "idle"}
        poseUpdateInterval={distant ? 1 / 15 : 0}
        held={paying ? <PaymentNote /> : null}
        position={[0, 0, 0]}
      />
    </group>
  );
});

/** The card or note a shopper hands over at the till. */
function PaymentNote() {
  return (
    <mesh position={[0, 0.02, 0.08]}>
      <boxGeometry args={[0.16, 0.02, 0.1]} />
      <meshStandardMaterial color="#f5f0e1" roughness={0.5} />
    </mesh>
  );
}

/** Where a shopper turns to look: a paying shopper faces the nearest cashier, and anyone close to the player faces them. */
function lookTargetFor(
  shopper: MallShopper,
  player: WalkPoint,
): readonly [number, number, number] | null {
  const [sx, sz] = shopper.walker.pos;
  if (isPaying(shopper.walker)) {
    let nearest: WalkPoint | null = null;
    let best = Infinity;
    for (const member of MALL_STAFF) {
      if (member.role !== "till") continue;
      const d = Math.hypot(member.position[0] - sx, member.position[1] - sz);
      if (d < best) {
        best = d;
        nearest = member.position;
      }
    }
    if (nearest) return [nearest[0] - sx, 0, nearest[1] - sz];
  }
  const toPlayer = Math.hypot(player[0] - sx, player[1] - sz);
  if (toPlayer < MALL_CHAT_RADIUS && toPlayer > 0.01 && isSegmentWalkable(shopper.walker.pos, player)) return [player[0] - sx, 0, player[1] - sz];
  return null;
}

/** Items the player has placed, drawn as simple coloured blocks on the floor. */
function PlacedPropsLayer({ placed }: { placed: readonly PlacedProp[] }) {
  return (
    <group>
      {placed.map((prop) => {
        const definition = MALL_PROPS.find((candidate) => candidate.id === prop.id);
        return (
          <mesh key={prop.id} position={[prop.position[0], 0.3, prop.position[1]]} castShadow>
            <boxGeometry args={[0.6, 0.6, 0.6]} />
            <meshStandardMaterial color={definition?.color ?? "#888888"} roughness={0.6} />
          </mesh>
        );
      })}
    </group>
  );
}

function CrowdLayer({
  sim,
  onInteract,
  crowdTarget,
}: {
  sim: { current: MallSim };
  crowdTarget: number;
  onInteract: (target: MallTarget) => void;
}) {
  const [snapshot, setSnapshot] = useState<
    Array<{
      id: string;
      moving: boolean;
      paying: boolean;
      distant: boolean;
      gender: MallGender;
      appearance: Appearance;
    }>
  >([]);
  useFrame((_, delta) => {
    const state = sim.current;
    const next = advanceCrowd(
      state.shoppers,
      Math.min(delta, 0.1),
      state.nextSeed,
      crowdTarget,
      [state.player.pos, ...state.people.map(person => person.position)],
    );
    state.shoppers = next.shoppers;
    state.nextSeed = next.nextSeed;
  });
  useEffect(() => {
    const timer = window.setInterval(() => {
      const player = sim.current.player.pos;
      const next = sim.current.shoppers.map((shopper) => ({
        id: shopper.id,
        moving: shopper.walker.moving,
        paying: isPaying(shopper.walker),
        distant: Math.hypot(shopper.walker.pos[0] - player[0], shopper.walker.pos[1] - player[1]) > MALL_CHAT_RADIUS * 4,
        gender: shopper.gender,
        appearance: shopper.appearance,
      }));
      setSnapshot(previous => previous.length === next.length && next.every((shopper, index) => {
        const old = previous[index];
        return old?.id === shopper.id && old.moving === shopper.moving &&
          old.paying === shopper.paying && old.distant === shopper.distant && old.gender === shopper.gender && old.appearance === shopper.appearance;
      }) ? previous : next);
    }, SNAPSHOT_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [sim]);
  return (
    <group>
      {snapshot.map((shopper) => (
        <ShopperFigure
          key={shopper.id}
          id={shopper.id}
          moving={shopper.moving}
          paying={shopper.paying}
          distant={shopper.distant}
          gender={shopper.gender}
          appearance={shopper.appearance}
          sim={sim}
          onInteract={onInteract}
        />
      ))}
    </group>
  );
}

/** The player's own character. Walks the path the server accepted, and reports each step. */
function PlayerFigure({
  sim,
  moving,
  gender,
  appearance,
  equipment,
  onMove,
}: {
  sim: { current: MallSim };
  moving: boolean;
  gender: string;
  appearance: Appearance;
  equipment: readonly AvatarEquipment[];
  onMove: (point: WalkPoint) => void;
}) {
  const group = useRef<Group>(null);
  useFrame((_, delta) => {
    const player = sim.current.player;
    if (player.walker) {
      const next = stepWalker(player.walker, Math.min(delta, 0.1));
      player.pos = next.pos;
      player.moving = next.moving;
      player.walker = next.done ? null : next;
      if (next.done) {
        player.moving = false;
        // Always report where the walk ended, so other players and the server agree.
        player.lastSent = performance.now();
        onMove(player.pos);
      }
    }
    const now = performance.now();
    if (player.moving && now - player.lastSent >= SEND_INTERVAL_MS) {
      player.lastSent = now;
      onMove(player.pos);
    }
    group.current?.position.set(player.pos[0], 0, player.pos[1]);
  });
  return (
    <group ref={group}>
      <WorldCharacter
        name="You"
        gender={gender}
        appearance={appearance}
        equipment={equipment}
        facing="south"
        animation={moving ? "walk" : "idle"}
        position={[0, 0, 0]}
      />
    </group>
  );
}

/** Another player. Moves smoothly toward the last position the server reported. */
function RemoteFigure({ person }: { person: MallPerson }) {
  const group = useRef<Group>(null);
  const current = useRef(new Vector3(person.position[0], 0, person.position[1]));
  const target = useRef(new Vector3());
  const [moving, setMoving] = useState(false);
  useFrame((_, delta) => {
    target.current.set(person.position[0], 0, person.position[1]);
    const gap = current.current.distanceTo(target.current);
    current.current.lerp(target.current, Math.min(1, delta * 8));
    group.current?.position.copy(current.current);
    const isMoving = gap > 0.05;
    if (isMoving !== moving) setMoving(isMoving);
  });
  return (
    <group ref={group}>
      <WorldCharacter
        gender={person.gender}
        appearance={person.appearance}
        name={person.name}
        facing="south"
        animation={moving ? "walk" : "idle"}
        position={[0, 0, 0]}
      />
    </group>
  );
}

/** Keeps the camera behind the player, so they stay in view as they walk. */
function FollowCamera({ sim }: { sim: { current: MallSim } }) {
  const { camera } = useThree();
  const target = useRef(new Vector3());
  // Reused every frame so the camera follow does not allocate garbage on low-end phones.
  const desired = useRef(new Vector3());
  useEffect(() => {
    if ("fov" in camera) {
      camera.fov = 40;
      camera.updateProjectionMatrix();
    }
  }, [camera]);
  useFrame((_, delta) => {
    const [x, z] = sim.current.player.pos;
    target.current.set(x, 0, z);
    desired.current.set(x, 14, z + 13);
    camera.position.lerp(desired.current, Math.min(1, delta * 4));
    camera.lookAt(target.current.x, 0.8, target.current.z);
  });
  return null;
}

/** The full mall scene: floor, fixtures, staff, the crowd, other players and the player. */
function OsunMallContents({
  sim,
  people,
  playerMoving,
  playerGender,
  playerAppearance,
  playerEquipment,
  placed,
  onWalk,
  onMove,
  onInteract,
  cameraRef,
  accent,
  crowdTarget = MALL_CROWD_TARGET,
}: {
  sim: { current: MallSim };
  people: MallPerson[];
  playerMoving: boolean;
  playerGender: string;
  playerAppearance: Appearance;
  playerEquipment: readonly AvatarEquipment[];
  placed: readonly PlacedProp[];
  onWalk: (point: WalkPoint) => void;
  onMove: (point: WalkPoint) => void;
  onInteract: (target: MallTarget) => void;
  cameraRef: { current: Camera | null };
  accent: string;
  crowdTarget?: number;
}) {
  return (
    <>
      <CameraSync cameraRef={cameraRef} />
      <FollowCamera sim={sim} />
      <WorldLighting size={16} />
      <MallInterior onWalk={onWalk} onInteract={onInteract} accent={accent} />
      <MallStaffLayer sim={sim} onInteract={onInteract} />
      <PlacedPropsLayer placed={placed} />
      <CrowdLayer sim={sim} onInteract={onInteract} crowdTarget={crowdTarget} />
      {people.map((person) => (
        <RemoteFigure key={person.sessionId} person={person} />
      ))}
      <PlayerFigure
        sim={sim}
        moving={playerMoving}
        gender={playerGender}
        appearance={playerAppearance}
        equipment={playerEquipment}
        onMove={onMove}
      />
    </>
  );
}

/** Each mounted mall owns its fixture geometry; NPC and interaction state stay local. */
export function OsunMall3D(props: Parameters<typeof OsunMallContents>[0]) {
  return (
    <SceneBoxGeometryProvider>
      <OsunMallContents {...props} />
    </SceneBoxGeometryProvider>
  );
}
