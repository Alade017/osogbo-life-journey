import { Group, Mesh, MeshStandardMaterial, BoxGeometry, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import {
  applyOccluderOpacity,
  blockingOccluders,
  easeOccluderOpacity,
  OCCLUDER_FLAG,
} from "@/components/game/housing/occluder-fade";

function wall(x: number, z: number, flagged = true) {
  const mesh = new Mesh(new BoxGeometry(2, 2, 0.2), new MeshStandardMaterial());
  mesh.position.set(x, 1, z);
  if (flagged) mesh.userData[OCCLUDER_FLAG] = true;
  return mesh;
}

describe("occluder fade", () => {
  it("eases toward the target at the spec's tracking speed and never overshoots", () => {
    const fadingOut = easeOccluderOpacity(1, true, 0.1);
    expect(fadingOut).toBeLessThan(1);
    expect(fadingOut).toBeGreaterThan(0);
    expect(easeOccluderOpacity(0.2, false, 0.1)).toBeGreaterThan(0.2);
    expect(easeOccluderOpacity(1, true, 10)).toBeCloseTo(0, 6);
    expect(easeOccluderOpacity(0, false, 10)).toBeCloseTo(1, 6);
  });

  it("flags only the wall between the camera and the avatar", () => {
    const scene = new Group();
    const between = wall(0, 0);
    const beside = wall(4, 0);
    const behind = wall(0, -4);
    const furniture = wall(0, 0.5, false);
    scene.add(between, beside, behind, furniture);
    scene.updateMatrixWorld(true);
    const blocked = blockingOccluders(scene, new Vector3(0, 1, 4), new Vector3(0, 1, -2));
    expect(blocked.has(between)).toBe(true);
    expect(blocked.has(beside)).toBe(false);
    expect(blocked.has(behind)).toBe(false);
    expect(blocked.has(furniture)).toBe(false);
  });

  it("does not fade a wall right beside the avatar", () => {
    const scene = new Group();
    const near = wall(0, -1.9);
    scene.add(near);
    scene.updateMatrixWorld(true);
    const blocked = blockingOccluders(scene, new Vector3(0, 1, 4), new Vector3(0, 1, -2));
    expect(blocked.has(near)).toBe(false);
  });

  it("hides a fully faded wall and makes it transparent only while fading", () => {
    const mesh = wall(0, 0);
    applyOccluderOpacity(mesh, 0);
    expect(mesh.visible).toBe(false);
    const material = mesh.material as MeshStandardMaterial;
    expect(material.opacity).toBe(0);
    expect(material.transparent).toBe(true);
    applyOccluderOpacity(mesh, 1);
    expect(mesh.visible).toBe(true);
    expect(material.transparent).toBe(false);
    expect(material.depthWrite).toBe(true);
  });
});
