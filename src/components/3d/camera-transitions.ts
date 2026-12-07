import { Vector3 } from "three";

/** Easing curves named in the camera spec's transition matrix. */
export type BlendCurve =
  "linear" | "ease-in" | "ease-out" | "ease-in-out" | "smoothstep" | "instant";

export type BlendSpec = { duration: number; curve: BlendCurve };

export type CameraPose = { position: Vector3; target: Vector3 };

const CURVES: Record<BlendCurve, (t: number) => number> = {
  linear: (t) => t,
  "ease-in": (t) => t * t,
  "ease-out": (t) => 1 - (1 - t) * (1 - t),
  "ease-in-out": (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  smoothstep: (t) => t * t * (3 - 2 * t),
  instant: (t) => (t >= 1 ? 1 : 0),
};

/** Spec row "Pitch / Distance Blend": used when a view changes its angle or distance. */
export const PITCH_DISTANCE_BLEND: BlendSpec = { duration: 0.3, curve: "ease-out" };

/** Spec rows that have a matching scene pair in this game, keyed "from>to". */
export const SCENE_BLENDS: Record<string, BlendSpec> = {
  // Market (Outdoor) -> Buka (Indoor): lower the pitch to horizontal, fade the roof.
  "street>home": { duration: 0.3, curve: "ease-out" },
  // Exploration (Walk) -> Crafting Game: lift and tilt, then switch to orthographic.
  "walk>crafting": { duration: 0.4, curve: "ease-in" },
};

export function blendFor(from: string, to: string): BlendSpec | null {
  return SCENE_BLENDS[`${from}>${to}`] ?? null;
}

export function easeBlend(curve: BlendCurve, t: number) {
  return CURVES[curve](Math.min(1, Math.max(0, t)));
}

/**
 * Two virtual cameras and a render camera. The start pose is frozen (vCamA); the target
 * pose is evaluated again on every step (vCamB), so the blend follows a moving avatar.
 * The render camera takes the eased mix of the two.
 */
export class TwinCameraBlend {
  private elapsed = 0;
  private readonly start: CameraPose;
  private readonly live: () => CameraPose;
  private readonly spec: BlendSpec;

  constructor(start: CameraPose, live: () => CameraPose, spec: BlendSpec) {
    this.start = { position: start.position.clone(), target: start.target.clone() };
    this.live = live;
    this.spec = spec;
  }

  get done() {
    return this.elapsed >= this.spec.duration;
  }

  /** Advances the blend by dt seconds and returns the pose the render camera should use. */
  step(dt: number): CameraPose {
    this.elapsed += Math.max(0, dt);
    const end = this.live();
    const weight =
      this.spec.duration > 0 ? easeBlend(this.spec.curve, this.elapsed / this.spec.duration) : 1;
    return {
      position: this.start.position.clone().lerp(end.position, weight),
      target: this.start.target.clone().lerp(end.target, weight),
    };
  }
}
