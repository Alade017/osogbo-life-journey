import type { AnimationClip, Object3D } from "three";

export const TRANSPORT_VEHICLE_ASSETS = {
  korope: "/models/transport/korope-minibus.glb",
  keke: "/models/transport/keke-napep.glb",
  okada: "/models/transport/okada-motorcycle.glb",
} as const;

export type TransportVehicleKind = keyof typeof TRANSPORT_VEHICLE_ASSETS;

export function discoverTransportVehicle(root: Object3D, animations: readonly AnimationClip[]) {
  const passengers: Object3D[] = [];
  const wheels: Object3D[] = [];
  let driver: Object3D | undefined;
  root.traverse((node) => {
    if (node.name === "seat_driver") driver = node;
    else if (/^seat_pax_\d+$/.test(node.name)) passengers.push(node);
    else if (/^wheel_/.test(node.name)) wheels.push(node);
  });
  passengers.sort((a, b) => Number(a.name.split("_").at(-1)) - Number(b.name.split("_").at(-1)));
  if (!driver || passengers.length === 0 || wheels.length === 0) {
    throw new Error("Transport asset lacks required driver, passenger or wheel nodes");
  }
  const clips = new Map(animations.map((clip) => [clip.name, clip]));
  if (!clips.has("wheel_roll_cycle")) throw new Error("Transport asset lacks wheel animation");
  return { driver, passengers, wheels, clips };
}
