/**
 * Bone names and procedural poses for the low-poly body. The names follow the biped convention the
 * wardrobe already looks up, so garments attach without changes. Forward is +z, matching the face mesh and WorldCharacter facing. Negative x on a
 * hanging limb swings it forward; positive x on a shin bends the knee back.
 */
export const BONE = {
  root: "Bip01",
  spine: "Bip01 Spine",
  spine1: "Bip01 Spine1",
  spine2: "Bip01 Spine2",
  neck: "Bip01 Neck",
  head: "Bip01 Head",
  lUpperArm: "Bip01 L UpperArm",
  lForearm: "Bip01 L Forearm",
  lHand: "Bip01 L Hand",
  rUpperArm: "Bip01 R UpperArm",
  rForearm: "Bip01 R Forearm",
  rHand: "Bip01 R Hand",
  lThigh: "Bip01 L Thigh",
  lCalf: "Bip01 L Calf",
  lFoot: "Bip01 L Foot",
  rThigh: "Bip01 R Thigh",
  rCalf: "Bip01 R Calf",
  rFoot: "Bip01 R Foot",
} as const;

export type BoneName = (typeof BONE)[keyof typeof BONE];
/** Height of the hips above the feet, in body-height units. */
export const ROOT_REST_Y = 0.5;

export type Euler3 = [number, number, number];
export type PoseMotion =
  | "Idle"
  | "Walk"
  | "Work"
  | "Talk"
  | "Interact"
  | "Sit"
  | "SitCompare"
  | "Wash"
  | "Cook"
  | "Collect"
  | "Stretch"
  | "Dance"
  | "Eat"
  | "Drink"
  | "Sleep"
  | "Rest"
  | "LieDown"
  | "Wake";
export type Pose = { bones: Partial<Record<BoneName, Euler3>>; rootY?: number };

/** Four-beat, in-place club groove. No world movement or simulation rewards are implied. */
export const DANCE_LOOP_SECONDS = 2;
export const EAT_LOOP_SECONDS = 3.6;
export const DRINK_LOOP_SECONDS = 4.2;

/** Smooth lift, hold and return envelope. No movement of the world root. */
function mealLift(t: number, period: number, holdEnd: number): number {
  const phase = ((((Number.isFinite(t) ? t : 0) % period) + period) % period) / period;
  const smooth = (value: number) => {
    const u = Math.max(0, Math.min(1, value));
    return u * u * (3 - 2 * u);
  };
  return smooth(phase / 0.28) * (1 - smooth((phase - holdEnd) / 0.25));
}

const sin = Math.sin;
const cos = Math.cos;

/** The pose a motion wants at `t` seconds. Pure, so it can be tested without a renderer. */
/** Per-body motion style. Hip sway is stronger on the female body, so her walk reads as hers. */
export const POSE_STYLE: Record<"female" | "male" | "business", { hipSway: number }> = {
  female: { hipSway: 1.8 },
  male: { hipSway: 1 },
  business: { hipSway: 1 },
};

export function poseFor(
  motion: PoseMotion,
  t: number,
  options: { hipSway: number } = { hipSway: 1 },
): Pose {
  switch (motion) {
    case "Dance": {
      const phase = (t * Math.PI * 2) / DANCE_LOOP_SECONDS;
      const sway = sin(phase),
        pulse = sin(phase * 4);
      const left = Math.max(0, sway),
        right = Math.max(0, -sway);
      return {
        rootY: -0.008 + pulse * 0.004,
        bones: {
          [BONE.root]: [0, sway * 0.12, sway * 0.035],
          [BONE.spine]: [0.04, -sway * 0.1, -sway * 0.025],
          [BONE.spine2]: [pulse * 0.025, sin(phase * 2) * 0.1, 0],
          [BONE.head]: [-0.035 + pulse * 0.035, -sway * 0.08, 0],
          [BONE.lUpperArm]: [-0.65 + sin(phase * 2) * 0.3, 0.1, 0.32 + sway * 0.12],
          [BONE.rUpperArm]: [-0.65 - sin(phase * 2) * 0.3, -0.1, -0.32 + sway * 0.12],
          [BONE.lForearm]: [-0.85 + pulse * 0.15, 0, 0],
          [BONE.rForearm]: [-0.85 - pulse * 0.15, 0, 0],
          [BONE.lHand]: [0, 0, sin(phase * 2) * 0.1],
          [BONE.rHand]: [0, 0, -sin(phase * 2) * 0.1],
          [BONE.lThigh]: [-0.06 - left * 0.16, 0, 0.015 + sway * 0.025],
          [BONE.rThigh]: [-0.06 - right * 0.16, 0, -0.015 + sway * 0.025],
          [BONE.lCalf]: [0.12 + left * 0.28, 0, 0],
          [BONE.rCalf]: [0.12 + right * 0.28, 0, 0],
          [BONE.lFoot]: [-0.06 - left * 0.12, 0, -sway * 0.02],
          [BONE.rFoot]: [-0.06 - right * 0.12, 0, -sway * 0.02],
        },
      };
    }
    case "Sleep":
    case "LieDown":
    case "Wake": {
      // Pose-only transition. The bed adapter must place the hip root at the
      // actual mattress anchor and reserve the bed before selecting this motion.
      // Existing exponential blending transitions between upright and lying poses.
      const lying = motion !== "Wake";
      const breath = motion === "Sleep" && Number.isFinite(t) ? sin(t * 1.5) * 0.008 : 0;
      return {
        bones: {
          [BONE.root]: [lying ? -Math.PI / 2 : 0, 0, 0],
          [BONE.spine]: [breath, 0, 0],
          [BONE.spine2]: [breath, 0, 0],
          [BONE.head]: [lying ? 0.04 : 0.06, 0, 0],
          [BONE.lUpperArm]: [lying ? -0.08 : 0, 0, 0.12],
          [BONE.rUpperArm]: [lying ? -0.08 : 0, 0, -0.12],
          [BONE.lForearm]: [-0.14, 0, 0],
          [BONE.rForearm]: [-0.14, 0, 0],
          [BONE.lThigh]: [lying ? -0.035 : 0, 0, 0.015],
          [BONE.rThigh]: [lying ? -0.035 : 0, 0, -0.015],
          [BONE.lCalf]: [lying ? 0.07 : 0, 0, 0],
          [BONE.rCalf]: [lying ? 0.07 : 0, 0, 0],
        },
      };
    }
    case "Rest": {
      const seated = poseFor("Sit", t, options);
      return {
        ...seated,
        bones: {
          ...seated.bones,
          [BONE.spine]: [0.08, 0, 0],
          [BONE.head]: [0.07, 0, 0],
          [BONE.spine2]: [Number.isFinite(t) ? sin(t * 1.4) * 0.012 : 0, 0, 0],
          [BONE.lUpperArm]: [-0.22, 0, 0.12],
          [BONE.rUpperArm]: [-0.22, 0, -0.12],
          [BONE.lForearm]: [-0.65, 0, 0],
          [BONE.rForearm]: [-0.65, 0, 0],
        },
      };
    }
    case "Eat": {
      const lift = mealLift(t, EAT_LOOP_SECONDS, 0.43);
      return {
        bones: {
          [BONE.spine]: [0.035 + lift * 0.045, 0, 0],
          [BONE.head]: [0.07 + lift * 0.08, 0, -lift * 0.025],
          [BONE.lUpperArm]: [-0.18, 0, 0.09],
          [BONE.lForearm]: [-0.45, 0, 0],
          [BONE.rUpperArm]: [-0.45 - lift * 0.65, -lift * 0.18, -0.06 + lift * 0.4],
          [BONE.rForearm]: [-0.55 - lift * 1.05, 0, lift * 0.12],
          [BONE.rHand]: [lift * 0.12, 0, 0],
        },
      };
    }
    case "Drink": {
      const lift = mealLift(t, DRINK_LOOP_SECONDS, 0.58);
      return {
        bones: {
          [BONE.spine]: [-lift * 0.04, 0, 0],
          [BONE.head]: [0.02 - lift * 0.23, 0, 0],
          [BONE.lUpperArm]: [-0.08, 0, 0.08],
          [BONE.lForearm]: [-0.18, 0, 0],
          [BONE.rUpperArm]: [-0.36 - lift * 0.79, -lift * 0.12, -0.06 + lift * 0.42],
          [BONE.rForearm]: [-0.48 - lift * 1.13, 0, lift * 0.1],
          [BONE.rHand]: [-lift * 0.36, 0, 0],
        },
      };
    }
    case "Walk": {
      const p = t * 6.2;
      const s = sin(p);
      // Each leg swings half a cycle apart. Calves bend smoothly during the forward swing
      // (no hard kinks), and the hips roll with a counter-rotating spine.
      const left = p;
      const right = p + Math.PI;
      const lift = (phase: number) => (1 + cos(phase + 0.6)) / 2;
      const hipSway = options.hipSway;
      return {
        rootY: Math.abs(cos(p)) * 0.025,
        bones: {
          // Pelvis rotates against the rib cage to keep the gait balanced.
          [BONE.root]: [0, 0, sin(p) * 0.035 * hipSway],
          [BONE.spine]: [0, -sin(p) * 0.045 * hipSway, 0],
          [BONE.spine2]: [0, sin(p) * 0.018, 0],
          [BONE.lThigh]: [-(sin(left) * 0.48), 0, 0],
          [BONE.rThigh]: [-(sin(right) * 0.48), 0, 0],
          // Knee flexion increases during swing and relaxes as the foot plants.
          [BONE.lCalf]: [0.72 * lift(left) * lift(left), 0, 0],
          [BONE.rCalf]: [0.72 * lift(right) * lift(right), 0, 0],
          // Ankles counter-rotate against shin flexion to keep the feet from pointing straight down.
          [BONE.lFoot]: [-(0.22 * lift(left) + 0.12 * sin(left)), 0, 0],
          [BONE.rFoot]: [-(0.22 * lift(right) + 0.12 * sin(right)), 0, 0],
          // Arms counter-swing with a relaxed elbow bend rather than rigid straight arms.
          [BONE.lUpperArm]: [s * 0.36, 0, 0.07],
          [BONE.rUpperArm]: [-(s * 0.36), 0, -0.07],
          [BONE.lForearm]: [-(0.18 + 0.16 * Math.max(0, -s)), 0, 0],
          [BONE.rForearm]: [-(0.18 + 0.16 * Math.max(0, s)), 0, 0],
        },
      };
    }
    case "Work":
      return {
        bones: {
          [BONE.spine]: [0.25, 0, 0],
          [BONE.head]: [0.35, 0, 0],
          [BONE.lUpperArm]: [-0.6, 0, 0.1],
          [BONE.rUpperArm]: [-0.6, 0, -0.1],
          [BONE.lForearm]: [-0.9 + sin(t * 6) * 0.06, 0, 0],
          [BONE.rForearm]: [-0.9 + sin(t * 6 + 1) * 0.06, 0, 0],
        },
      };
    case "Talk":
      return {
        bones: {
          [BONE.head]: [0.1, sin(t * 1.2) * 0.22, 0],
          [BONE.lUpperArm]: [-0.1, 0, 0.08],
          [BONE.lForearm]: [-0.2, 0, 0],
          [BONE.rUpperArm]: [-(0.5 + sin(t * 4) * 0.12), 0, -0.25],
          [BONE.rForearm]: [-0.9, 0, 0],
        },
      };
    case "Interact":
      return {
        bones: {
          [BONE.spine]: [0.12, 0, 0],
          [BONE.head]: [0.1, 0, 0],
          [BONE.lUpperArm]: [-0.1, 0, 0.08],
          [BONE.rUpperArm]: [-1.12 - sin(t * 2) * 0.08, 0, -0.15],
          [BONE.rForearm]: [-0.2, 0, 0],
        },
      };
    case "Sit":
      return {
        bones: {
          [BONE.spine]: [0.05, 0, 0],
          [BONE.lThigh]: [-1.45, 0, 0],
          [BONE.rThigh]: [-1.45, 0, 0],
          [BONE.lCalf]: [1.45, 0, 0],
          [BONE.rCalf]: [1.45, 0, 0],
          [BONE.lFoot]: [-0.28, 0, 0],
          [BONE.rFoot]: [-0.28, 0, 0],
          [BONE.lUpperArm]: [-0.35, 0, 0.1],
          [BONE.rUpperArm]: [-0.35, 0, -0.1],
          [BONE.lForearm]: [-0.9, 0, 0],
          [BONE.rForearm]: [-0.9, 0, 0],
        },
      };
    case "SitCompare":
      // Seated like Sit, with the right hand moving over a screen and the head turning between models.
      return {
        bones: {
          [BONE.spine]: [0.15, 0, 0],
          [BONE.head]: [0.2, sin(t * 0.8) * 0.18, 0],
          [BONE.lThigh]: [-1.45, 0, 0],
          [BONE.rThigh]: [-1.45, 0, 0],
          [BONE.lCalf]: [1.45, 0, 0],
          [BONE.rCalf]: [1.45, 0, 0],
          [BONE.lFoot]: [-0.28, 0, 0],
          [BONE.rFoot]: [-0.28, 0, 0],
          [BONE.lUpperArm]: [-0.45, 0, 0.1],
          [BONE.rUpperArm]: [-0.55, 0, -0.12 - sin(t * 0.8) * 0.06],
          [BONE.lForearm]: [-0.9, 0, 0],
          [BONE.rForearm]: [-1.0 + sin(t * 4) * 0.22, 0, 0],
        },
      };
    case "Wash":
      return {
        bones: {
          [BONE.spine]: [0.3, 0, 0],
          [BONE.head]: [0.25, 0, 0],
          [BONE.lUpperArm]: [-0.7, 0, 0.15],
          [BONE.lForearm]: [-0.6, 0, 0],
          [BONE.rUpperArm]: [-1, 0, -0.2],
          [BONE.rForearm]: [-(1.1 + sin(t * 7) * 0.25), 0, 0],
        },
      };
    case "Cook":
      return {
        bones: {
          [BONE.spine]: [0.15, 0, 0],
          [BONE.head]: [0.2, 0, 0],
          [BONE.lUpperArm]: [-0.9, 0, 0.08],
          [BONE.rUpperArm]: [-0.9, 0, -0.08],
          [BONE.lForearm]: [-(1.0 + sin(t * 3) * 0.15), 0, 0],
          [BONE.rForearm]: [-(1.0 + sin(t * 3 + 1) * 0.15), 0, 0],
        },
      };
    case "Collect":
      return {
        bones: {
          [BONE.spine]: [0.85 - sin(t * 1.5) * 0.12, 0, 0],
          [BONE.head]: [-0.2, 0, 0],
          [BONE.lUpperArm]: [-0.95, 0, 0.08],
          [BONE.rUpperArm]: [-0.95, 0, -0.08],
          [BONE.lForearm]: [-0.5, 0, 0],
          [BONE.rForearm]: [-0.5, 0, 0],
        },
      };
    case "Stretch":
      return {
        bones: {
          [BONE.spine]: [-0.12, 0, 0],
          [BONE.head]: [-0.2, 0, 0],
          [BONE.lUpperArm]: [2.9, 0, 0.25],
          [BONE.rUpperArm]: [2.9, 0, -0.25],
        },
      };
    case "Idle":
    default:
      return {
        rootY: 0,
        bones: {
          [BONE.spine2]: [-(sin(t * 1.6) * 0.02), 0, 0],
          [BONE.lUpperArm]: [0, 0, 0.08],
          [BONE.rUpperArm]: [0, 0, -0.08],
          [BONE.lForearm]: [-0.12, 0, 0],
          [BONE.rForearm]: [-0.12, 0, 0],
          [BONE.head]: [0, sin(t * 0.5) * 0.12, 0],
        },
      };
  }
}
