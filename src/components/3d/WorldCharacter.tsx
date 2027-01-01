import { resolveEquippedHeadwear, resolveNormalizedWornOutfit } from "@/game/wearable-outfits";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, Vector3, type Group } from "three";
import { normalizeAvatarAppearance, type Appearance } from "@/game/avatar-appearance";
import type { AvatarAnimationState, AvatarEquipment } from "@/components/game/Avatar";
import { WORLD_SCALE } from "./world-theme";
import { CHARACTER_GROUND, CHARACTER_MOTION } from "./character-config";
import { bodyVariantFor, CharacterBody, motionFor, type BodyVariant } from "./CharacterBody";
import {
  followStep,
  measuredSpeed,
  shortestFacingDifference,
  lookAtBodyTurn,
  walkingCadence,
  type Vec3,
} from "./character-follow";
import { WORN_ITEM_MODELS } from "./world-item-models";
import { WORN_ATTACHMENTS } from "./worn-accessories";

export type TaskPose = "sit" | "wash" | "cook" | "collect" | "stretch";

const blend = (rate: number, delta: number) => 1 - Math.exp(-rate * delta);

/** Stand-in run: stride cycles this many times faster than a walk. */
const RUN_STRIDE_RATE = 1.6;
/** Stand-in run: torso lean forward in radians. */
const RUN_LEAN = 0.16;

const FACING_YAW: Record<string, number> = {
  north: Math.PI,
  east: Math.PI / 2,
  south: 0,
  west: -Math.PI / 2,
};

/**
 * Portraits and world scenes share the same saved skin, hair, fitted outfit and proportions.
 * Stable biped bones preserve every task pose, held item and equipment socket.
 */
export function WorldCharacter({
  appearance = {},
  gender = "nonbinary",
  equipment = [],
  position,
  facing = "south",
  yaw: steerYaw,
  animation = "idle",
  name = "Resident",
  taskPose,
  lookAt = null,
  held = null,
  poseUpdateInterval = 0,
  body,
  running = false,
}: {
  appearance?: Appearance;
  gender?: string;
  equipment?: readonly AvatarEquipment[];
  position: [number, number, number];
  facing?: string;
  /** Continuous facing in radians, used while the player steers freely; overrides facing. */
  yaw?: number | undefined;
  /** "interact" reaches forward with the right hand; the others match the 2D avatar states. */
  animation?: AvatarAnimationState | "interact";
  name?: string;
  taskPose?: TaskPose | undefined;
  /** World point to turn toward, such as a nearby character. */
  lookAt?: readonly [number, number, number] | null;
  /** Something carried in the right hand, such as a package. Follows the hand bone. */
  held?: ReactNode;
  poseUpdateInterval?: number;
  /** Forces a specific body, such as the bank staff body. Defaults from the saved gender. */
  body?: BodyVariant | undefined;
  /**
   * Temporary run stand-in: while moving, the stride cycles faster and the torso leans forward.
   * Idle, turning, talking and every task pose are unchanged.
   */
  running?: boolean;
}) {
  const safe = normalizeAvatarAppearance(appearance, gender);
  const outfit = resolveNormalizedWornOutfit(safe, equipment);
  // Only inventory items with a supported 3D headwear model render on the rig.
  const equippedHeadwear = resolveEquippedHeadwear(equipment);
  // Inventory headwear takes precedence, but an empty equipment slot must not erase
  // the character's saved appearance from character creation.
  if (equippedHeadwear > 0) safe.headwear = equippedHeadwear;
  if (outfit.hasWearables) safe.clothed = true;
  const h = WORLD_SCALE.character * ([0.92, 1, 1.06][safe.stature] ?? 1);
  const variant = body ?? bodyVariantFor(gender);
  const bodyRef = useRef<Group>(null);
  const { invalidate } = useThree();
  const [reduced, setReduced] = useState(false);
  const [walking, setWalking] = useState(false);
  const cadence = useRef(1);
  const walkingRef = useRef(false);
  // The root glides toward `position` each frame, so a new spot is walked to rather than jumped to.
  const root = useRef<Group>(null);
  const goal = useRef<Vector3 | null>(null);
  const goalPosition =
    goal.current ??
    (goal.current = new Vector3(
      ...(position.every(Number.isFinite) ? position : ([0, 0, 0] as Vec3)),
    ));
  const [movementBuffers] = useState(() => ({
    current: [0, 0, 0] as Vec3,
    goal: [0, 0, 0] as Vec3,
    output: [0, 0, 0] as Vec3,
  }));
  // Speed of the server's last update, so the glide keeps pace with the walk rather than easing off.
  const speed = useRef(0);
  const updateAt = useRef(performance.now());
  const previousGoal = useRef<Vec3>(position.every(Number.isFinite) ? position : [0, 0, 0]);
  const validPosition = position.every(Number.isFinite) ? position : previousGoal.current;
  const [x, y, z] = validPosition;
  if (
    previousGoal.current[0] !== x ||
    previousGoal.current[1] !== y ||
    previousGoal.current[2] !== z
  ) {
    const now = performance.now();
    speed.current = measuredSpeed(
      previousGoal.current,
      validPosition,
      (now - updateAt.current) / 1000,
    );
    updateAt.current = now;
    previousGoal.current = [...validPosition];
  }
  goalPosition.set(x, y, z);
  useLayoutEffect(() => {
    root.current?.position.copy(goalPosition);
  }, [goalPosition]);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(media.matches);
    const change = () => setReduced(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  const lookX = lookAt?.[0];
  const lookY = lookAt?.[1];
  const lookZ = lookAt?.[2];
  useEffect(() => {
    invalidate();
  }, [lookX, lookY, lookZ, invalidate]);
  useEffect(() => {
    if ((reduced || taskPose || animation === "sleep") && walkingRef.current) {
      walkingRef.current = false;
      setWalking(false);
    }
    invalidate();
  }, [x, y, z, animation, taskPose, reduced, invalidate]);
  const yaw = steerYaw ?? FACING_YAW[facing] ?? 0;
  const initialYaw = useRef(yaw);
  const lookAtCache = useRef<{
    targetX: number;
    targetZ: number;
    x: number;
    z: number;
    facingYaw: number;
    turn: number;
  } | null>(null);
  useEffect(() => {
    invalidate();
  }, [yaw, invalidate]);
  useFrame((_state, frameDelta) => {
    if (!Number.isFinite(frameDelta) || frameDelta <= 0) return;
    const delta = Math.min(frameDelta, 0.1);
    const rootGroup = root.current;
    if (rootGroup) {
      const difference = shortestFacingDifference(yaw, rootGroup.rotation.y);
      if (Math.abs(difference) > 0.002) {
        rootGroup.rotation.y += reduced
          ? difference
          : difference * blend(CHARACTER_MOTION.headTurnRate, delta);
        invalidate();
      } else rootGroup.rotation.y = yaw;
    }
    let travelled = 0;
    const settledPose = !!taskPose || animation === "sleep";
    if (rootGroup && (reduced || settledPose)) {
      rootGroup.position.copy(goalPosition);
    } else if (rootGroup && rootGroup.position.distanceToSquared(goalPosition) > 0.000001) {
      const here = rootGroup.position;
      const currentCoords = movementBuffers.current;
      currentCoords[0] = here.x;
      currentCoords[1] = here.y;
      currentCoords[2] = here.z;

      const goalCoords = movementBuffers.goal;
      goalCoords[0] = goalPosition.x;
      goalCoords[1] = goalPosition.y;
      goalCoords[2] = goalPosition.z;

      const [nx, ny, nz] = followStep(
        currentCoords,
        goalCoords,
        delta,
        speed.current,
        CHARACTER_MOTION.glideRate,
        movementBuffers.output,
      );
      travelled = Math.hypot(nx - here.x, nz - here.z);
      rootGroup.position.set(nx, ny, nz);
      invalidate();
    } else if (rootGroup) {
      rootGroup.position.copy(goalPosition);
    }
    const travelling = !reduced && !settledPose && travelled > 0.000001;
    cadence.current = travelling
      ? walkingCadence(travelled, delta, h) * (running ? RUN_STRIDE_RATE : 1)
      : animation === "walk" && !settledPose && !reduced
        ? 1
        : 0;
    if (walkingRef.current !== travelling) {
      walkingRef.current = travelling;
      setWalking(travelling);
      // Travel already requested a frame above; stopping needs its own invalidation.
      if (!travelling) invalidate();
    }
    const group = bodyRef.current;
    if (!group) return;
    // Running leans the torso forward (+z is the body's front); walking and standing stay upright.
    const leanTarget = running && travelling && !reduced ? RUN_LEAN : 0;
    if (Math.abs(group.rotation.x - leanTarget) > 0.002) {
      group.rotation.x = MathUtils.lerp(
        group.rotation.x,
        leanTarget,
        blend(CHARACTER_MOTION.headTurnRate, delta),
      );
      if (Math.abs(group.rotation.x - leanTarget) <= 0.002) group.rotation.x = leanTarget;
      invalidate();
    }
    // A look at a nearby character turns the body a little, measured relative to its facing.
    let turn = 0;
    if (lookAt && !reduced) {
      const targetX = lookAt[0];
      const targetZ = lookAt[2];
      const facingYaw = rootGroup?.rotation.y ?? yaw;
      const cached = lookAtCache.current;
      if (
        cached &&
        cached.targetX === targetX &&
        cached.targetZ === targetZ &&
        cached.x === x &&
        cached.z === z &&
        cached.facingYaw === facingYaw
      ) {
        turn = cached.turn;
      } else {
        turn = lookAtBodyTurn(targetX, targetZ, x, z, facingYaw);
        lookAtCache.current = { targetX, targetZ, x, z, facingYaw, turn };
      }
    }
    if (Math.abs(group.rotation.y - turn) > 0.002) {
      group.rotation.y = MathUtils.lerp(
        group.rotation.y,
        turn,
        blend(CHARACTER_MOTION.headTurnRate, delta),
      );
      if (Math.abs(group.rotation.y - turn) <= 0.002) {
        group.rotation.y = turn;
      }
      invalidate();
    }
  });
  const moving = walking && !reduced && !taskPose && animation !== "sleep";
  const motion = motionFor(reduced && animation === "walk" ? "idle" : animation, moving, taskPose);
  const wornAccessory = equipment.find((item) => item.slot === "accessory") as
    { item?: { slug?: string } | null } | undefined;
  const AccessoryModel = wornAccessory?.item?.slug
    ? WORN_ITEM_MODELS[wornAccessory.item.slug]
    : undefined;
  // Accessories carried on a bone (face, neck, wrist, or a carried bag), one per slot.
  const carried = equipment.flatMap((entry) => {
    const attachment = entry.item?.slug ? WORN_ATTACHMENTS[entry.item.slug] : undefined;
    return attachment
      ? [
          {
            key: entry.slot,
            bone: attachment.bone,
            offset: attachment.offset,
            node: attachment.node(),
          },
        ]
      : [];
  });
  return (
    <group ref={root} name={`character:${name}`} rotation={[0, initialYaw.current, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} renderOrder={-1}>
        <circleGeometry args={[h * CHARACTER_GROUND.shadowRadius, 20]} />
        <meshBasicMaterial
          color={CHARACTER_GROUND.shadowColor}
          transparent
          opacity={CHARACTER_GROUND.shadowOpacity}
          depthWrite={false}
        />
      </mesh>
      <group
        position={
          animation === "sleep"
            ? [0, 0.5, h * 0.5]
            : taskPose === "sit"
              ? [0, -h * 0.24, 0]
              : [0, 0, 0]
        }
        rotation={[animation === "sleep" ? -Math.PI / 2 : 0, 0, 0]}
      >
        <group ref={bodyRef}>
          <CharacterBody
            outfit={outfit}
            variant={variant}
            height={h}
            motion={motion}
            animated={!reduced}
            poseUpdateInterval={poseUpdateInterval}
            walkCadence={cadence}
            held={held}
            backAccessory={AccessoryModel ? <AccessoryModel h={1} /> : null}
            wornAccessories={carried}
            appearance={safe}
            gender={gender}
          />
        </group>
      </group>
    </group>
  );
}
