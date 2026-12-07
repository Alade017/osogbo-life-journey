import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import { Vector3, type Mesh } from "three";
import {
  applyOccluderOpacity,
  blockingOccluders,
  easeOccluderOpacity,
  OCCLUDER_FLAG,
} from "./occluder-fade";

/**
 * Fades the home's walls that stand between the camera and the avatar, so the character
 * stays visible in the low interior view. Walls are flagged with userData.occluder.
 */
export function OcclusionFade({ target }: { target: readonly [number, number, number] }) {
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const focus = useRef(new Vector3());
  useFrame((state, dt) => {
    focus.current.set(target[0], target[1], target[2]);
    const blocked = blockingOccluders(scene, camera.position, focus.current);
    let moving = false;
    scene.traverse((object) => {
      if (object.userData[OCCLUDER_FLAG] !== true || !(object as Mesh).isMesh) return;
      const mesh = object as Mesh;
      const current =
        typeof mesh.userData["fadeOpacity"] === "number" ? mesh.userData["fadeOpacity"] : 1;
      const next = easeOccluderOpacity(current, blocked.has(mesh), dt);
      if (Math.abs(next - current) > 0.0005 || (next > 0 && next < 1)) moving = true;
      applyOccluderOpacity(mesh, next < 0.0005 ? 0 : next > 0.9995 ? 1 : next);
    });
    // The scene renders on demand, so keep frames coming until every wall has settled.
    if (moving) state.invalidate();
  });
  return null;
}
