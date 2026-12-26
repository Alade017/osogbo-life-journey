import { Object3D, Raycaster, Vector3, type Material, type Mesh } from "three";

/** Spec tracking speed for the fade: opacity eases toward its target with 1 - exp(-speed * dt). */
export const OCCLUDER_FADE_SPEED = 8.5;
/** Below this opacity a wall is hidden entirely, so fully faded walls cost nothing to draw. */
export const OCCLUDER_HIDDEN_BELOW = 0.02;
/** Stops a wall right beside the avatar from counting as blocking the view. */
const CLEARANCE = 0.3;

/** Walls are flagged with this so only they fade, never furniture or the avatar. */
export const OCCLUDER_FLAG = "occluder";

export function easeOccluderOpacity(current: number, blocked: boolean, dt: number) {
  const target = blocked ? 0 : 1;
  return current + (target - current) * (1 - Math.exp(-OCCLUDER_FADE_SPEED * Math.max(0, dt)));
}

/** Flagged meshes that sit on the straight line between the camera and its target. */
export function blockingOccluders(
  scene: Object3D,
  camera: Vector3,
  target: Vector3,
  raycaster: Raycaster = new Raycaster(),
): Set<Object3D> {
  const occluders: Object3D[] = [];
  scene.traverse((object) => {
    if (object.userData[OCCLUDER_FLAG] === true) occluders.push(object);
  });
  const direction = target.clone().sub(camera);
  const distance = direction.length();
  if (occluders.length === 0 || distance <= CLEARANCE) return new Set();
  raycaster.set(camera, direction.normalize());
  raycaster.far = distance - CLEARANCE;
  return new Set(raycaster.intersectObjects(occluders, false).map((hit) => hit.object));
}

/** Applies an opacity to a mesh's material(s) and hides it once it is effectively gone. */
export function applyOccluderOpacity(mesh: Mesh, opacity: number) {
  mesh.userData["fadeOpacity"] = opacity;
  mesh.visible = opacity > OCCLUDER_HIDDEN_BELOW;
  const materials: Material[] = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  for (const material of materials) {
    const transparent = opacity < 0.999;
    if (material.transparent !== transparent) {
      material.transparent = transparent;
      material.needsUpdate = true;
    }
    material.opacity = opacity;
    material.depthWrite = !transparent;
  }
}
