import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  Color,
  Object3D,
  Vector3,
  type Mesh,
  type MeshBasicMaterial,
  type SpotLight,
} from "three";

const fixtures = [
  { position: [-4.5, 5.42, -2.65], hue: 0.54, phase: 0 },
  { position: [0, 5.42, -2.65], hue: 0.83, phase: Math.PI / 2 },
  { position: [4.5, 5.42, -2.65], hue: 0.08, phase: Math.PI },
] as const;
const up = new Vector3(0, 1, 0);
const spotAngle = 0.16;

export function LanternDiscoLights() {
  const invalidate = useThree((state) => state.invalidate);
  const animate = useRef(false);
  const time = useRef(0);
  const rigs = useMemo(
    () =>
      fixtures.map((fixture) => ({
        ...fixture,
        source: new Vector3(...fixture.position),
        target: new Object3D(),
        color: new Color(),
        lamp: null as SpotLight | null,
        cone: null as Mesh | null,
        beam: null as MeshBasicMaterial | null,
        diffuser: null as MeshBasicMaterial | null,
      })),
    [],
  );
  const direction = useMemo(() => new Vector3(), []);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      animate.current = !motion.matches && !document.hidden;
      invalidate();
    };
    update();
    motion.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    const timer = window.setInterval(() => {
      if (animate.current) invalidate();
    }, 1000 / 30);
    return () => {
      window.clearInterval(timer);
      motion.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [invalidate]);

  useFrame((_, delta) => {
    if (animate.current) time.current += Math.min(delta, 0.06);
    const elapsed = time.current;
    for (const rig of rigs) {
      const { lamp, cone, beam, diffuser, source, target, phase } = rig;
      if (!lamp || !cone || !beam || !diffuser) continue;
      target.position.set(
        Math.sin(elapsed * 0.59 + phase) * 2.55,
        0.05,
        1.08 + Math.cos(elapsed * 0.48 + phase) * 1.65,
      );
      rig.color.setHSL((rig.hue + elapsed * 0.036) % 1, 0.93, 0.57);
      lamp.color.copy(rig.color);
      diffuser.color.copy(rig.color);
      beam.color.copy(rig.color);
      direction.subVectors(source, target.position);
      const length = direction.length();
      const radius = Math.tan(spotAngle) * length;
      cone.position.copy(source).lerp(target.position, 0.5);
      cone.quaternion.setFromUnitVectors(up, direction.normalize());
      cone.scale.set(radius, length, radius);
    }
  });

  return (
    <>
      <mesh position={[0, 5.66, -2.65]}>
        <boxGeometry args={[10.8, 0.14, 0.21]} />
        <meshStandardMaterial color="#30384e" roughness={0.66} />
      </mesh>
      {rigs.map((rig) => (
        <group key={rig.hue}>
          <primitive object={rig.target} />
          <spotLight
            ref={(value) => {
              rig.lamp = value;
            }}
            position={rig.position}
            target={rig.target}
            angle={spotAngle}
            penumbra={0.52}
            intensity={108}
            distance={13}
          />
          <mesh position={rig.position}>
            <boxGeometry args={[0.37, 0.35, 0.43]} />
            <meshStandardMaterial color="#252a3a" roughness={0.64} />
          </mesh>
          <mesh position={[rig.position[0], rig.position[1] - 0.19, rig.position[2]]}>
            <sphereGeometry args={[0.114, 8, 6]} />
            <meshBasicMaterial
              ref={(value) => {
                rig.diffuser = value;
              }}
              toneMapped={false}
            />
          </mesh>
          <mesh
            ref={(value) => {
              rig.cone = value;
            }}
            raycast={() => null}
          >
            <coneGeometry args={[1, 1, 12, 1, true]} />
            <meshBasicMaterial
              ref={(value) => {
                rig.beam = value;
              }}
              transparent
              opacity={0.13}
              blending={AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
    </>
  );
}
