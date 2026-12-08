import { Box3, Matrix4, Vector3, type Object3D } from "three";

export function measureTransportGeometry(root: Object3D, wheels: readonly Object3D[]) {
  root.updateWorldMatrix(true, true);
  const inverse = new Matrix4().copy(root.matrixWorld).invert();
  const measured = wheels.map((wheel) => {
    const center = wheel.getWorldPosition(new Vector3()).applyMatrix4(inverse);
    // Measure in wheel-local coordinates to exclude the angled steering parent.
    const localInverse = new Matrix4().copy(wheel.matrixWorld).invert();
    const bounds = new Box3();
    wheel.traverse((node) => {
      if (!("geometry" in node)) return;
      const geometry = (node as import("three").Mesh).geometry;
      geometry.computeBoundingBox();
      if (geometry.boundingBox) {
        bounds.union(geometry.boundingBox.clone().applyMatrix4(
          new Matrix4().multiplyMatrices(localInverse, node.matrixWorld),
        ));
      }
    });
    const size = bounds.getSize(new Vector3());
    const relativeScale = new Vector3().setFromMatrixScale(
      new Matrix4().multiplyMatrices(inverse, wheel.matrixWorld),
    );
    const radius = Math.max(size.y * relativeScale.y, size.z * relativeScale.z) / 2;
    if (!Number.isFinite(radius) || radius <= 0) throw new Error("Invalid wheel radius");
    return { name: wheel.name, center, radius };
  });
  const front = measured.filter(({ name }) => /^wheel_f/.test(name));
  const rear = measured.filter(({ name }) => /^wheel_r/.test(name));
  if (!front.length || !rear.length) throw new Error("Missing vehicle axles");
  const meanZ = (axle: typeof measured) =>
    axle.reduce((sum, wheel) => sum + wheel.center.z, 0) / axle.length;
  const wheelbase = meanZ(front) - meanZ(rear);
  if (!Number.isFinite(wheelbase) || wheelbase <= 0) throw new Error("Invalid +Z vehicle wheelbase");
  const bounds = new Box3().setFromObject(root);
  return {
    wheelbase,
    wheels: measured,
    bounds,
  };
}
