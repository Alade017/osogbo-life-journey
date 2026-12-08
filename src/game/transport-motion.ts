export type TransportPose = Readonly<{ x: number; z: number; yaw: number }>;
export type TransportMotion = TransportPose & Readonly<{ speed: number; steering: number }>;

export type TransportMotionConfig = Readonly<{
  forwardSpeed: number;
  reverseSpeed: number;
  acceleration: number;
  braking: number;
  wheelbase: number;
  maxSteeringAngle: number;
  steeringRate: number;
  maxStepSeconds: number;
}>;

export type TransportInput = Readonly<{ throttle: number; steering: number; brake: boolean }>;

/** Caller supplies swept-footprint clearance using the existing world collision data. */
export type TransportClearance = (from: TransportPose, to: TransportPose) => boolean;

const finite = (value: number) => Number.isFinite(value);
const clampUnit = (value: number) => finite(value) ? Math.max(-1, Math.min(1, value)) : 0;
const approach = (value: number, target: number, amount: number) =>
  value + Math.sign(target - value) * Math.min(Math.abs(target - value), amount);

export function stepTransportMotion(
  state: TransportMotion,
  input: TransportInput,
  config: TransportMotionConfig,
  seconds: number,
  canMove: TransportClearance,
): TransportMotion {
  if (!Object.values(config).every((value) => finite(value) && value > 0) ||
      config.maxSteeringAngle >= Math.PI / 2) {
    throw new RangeError("Invalid transport motion configuration");
  }
  if (![state.x, state.z, state.yaw, state.speed, state.steering].every(finite)) {
    throw new RangeError("Invalid transport motion state");
  }
  if (!finite(seconds) || seconds <= 0) return state;
  // Do not catch up an unbounded background-tab delay in a single update.
  const dt = Math.min(seconds, config.maxStepSeconds);
  const throttle = clampUnit(input.throttle);
  const steering = approach(clampUnit(state.steering), clampUnit(input.steering), config.steeringRate * dt);
  const requested = input.brake ? 0 : throttle * (throttle < 0 ? config.reverseSpeed : config.forwardSpeed);
  const previousSpeed = Math.max(-config.reverseSpeed, Math.min(config.forwardSpeed, state.speed));
  const reversing = previousSpeed * requested < 0;
  const target = reversing ? 0 : requested;
  const slowing = Math.abs(target) < Math.abs(previousSpeed);
  const speed = approach(previousSpeed, target, (slowing ? config.braking : config.acceleration) * dt);
  const distance = (previousSpeed + speed) * dt / 2;
  const turn = distance * Math.tan(steering * config.maxSteeringAngle) / config.wheelbase;
  // Local +Z is the controller's forward axis; adapt imported models at the renderer boundary.
  const midpointYaw = state.yaw + turn / 2;
  const arcScale = Math.abs(turn) < 1e-8 ? 1 : Math.sin(turn / 2) / (turn / 2);
  const yaw = Math.atan2(Math.sin(state.yaw + turn), Math.cos(state.yaw + turn));
  const next = {
    x: state.x + Math.sin(midpointYaw) * distance * arcScale,
    z: state.z + Math.cos(midpointYaw) * distance * arcScale,
    yaw,
    speed,
    steering,
  };
  if (![next.x, next.z, next.yaw].every(finite) || !canMove(state, next)) {
    return { ...state, speed: 0, steering };
  }
  return next;
}

/** One wheel clip cycle represents one revolution; radius is in world units. */
export function transportWheelRollRate(speed: number, radius: number, cycleSeconds: number): number {
  if (![speed, radius, cycleSeconds].every(finite) || radius <= 0 || cycleSeconds <= 0) return 0;
  const rate = speed * cycleSeconds / (2 * Math.PI * radius);
  return finite(rate) ? rate : 0;
}

/** Visual lean only; caller chooses the maximum angle and renderer sign convention. */
export function transportLean(speed: number, yawRate: number, gravity: number, maxAngle: number): number {
  if (![speed, yawRate, gravity, maxAngle].every(finite) || gravity <= 0 || maxAngle < 0) return 0;
  return Math.max(-maxAngle, Math.min(maxAngle, Math.atan2(speed * yawRate, gravity)));
}
