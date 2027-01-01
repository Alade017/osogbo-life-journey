import { useRenderQuality } from "@/hooks/use-render-quality";
import { WORLD_RENDER_QUALITY } from "./render-quality";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { MeshBasicMaterial, type MeshStandardMaterial } from "three";
import { applyFoliageSway, FOLIAGE_SWAY, foliageSwayAmplitude } from "./foliage-sway";
import { PITCH_DISTANCE_BLEND, TwinCameraBlend, type CameraPose } from "./camera-transitions";
import { useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import { CanvasLabel } from "@/components/3d/CanvasLabel";
import { Object3D, Vector3, type InstancedMesh, type PerspectiveCamera, type Texture } from "three";
import type { OrbitControls as Controls } from "three-stdlib";
import { getDistrictArchitecture, getPitchedRoofPanel } from "@/game/district-architecture";
import {
  WORLD_CAMERA,
  WORLD_MATERIAL,
  WORLD_PALETTE,
  WORLD_SCALE,
  type WorldTone,
} from "./world-theme";

export function WorldMaterial({
  tone = "wall",
  color,
  map,
}: {
  tone?: WorldTone | undefined;
  color?: string | undefined;
  map?: Texture | null;
}) {
  return (
    <meshStandardMaterial
      {...WORLD_MATERIAL}
      color={color ?? WORLD_PALETTE[tone]}
      map={map ?? null}
      ref={(material: MeshStandardMaterial | null) => {
        if (material && tone === "foliage") applyFoliageSway(material);
      }}
    />
  );
}

/** Sky, ground bounce and warm sun colours for the refined neighbourhood light. */
const WORLD_LIGHT = {
  sky: "#dbeaf7",
  ground: "#b89a6a",
  sun: "#fff1d6",
} as const;

export function WorldLighting({
  size = 30,
  dimmed = false,
  animateFoliage = false,
  refined = false,
  shadowMapSize,
  contactShadows,
}: {
  size?: number;
  dimmed?: boolean;
  /** Lets foliage sway in this scene. Off by default so static scenes never lean. */
  animateFoliage?: boolean;
  /** Sky-and-ground fill and higher-quality sun shadows, for the neighbourhood view. */
  refined?: boolean;
  shadowMapSize?: number;
  contactShadows?: boolean;
}) {
  const quality = WORLD_RENDER_QUALITY[useRenderQuality()];
  const { invalidate } = useThree();
  useEffect(() => {
    if (!animateFoliage) {
      FOLIAGE_SWAY.amplitude.value = 0;
      return;
    }
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    FOLIAGE_SWAY.amplitude.value = foliageSwayAmplitude({ reducedMotion });
    if (reducedMotion) return;
    const timer = window.setInterval(
      () => {
        if (!document.hidden) invalidate();
      },
      1000 / (coarse ? 10 : 15),
    );
    return () => {
      window.clearInterval(timer);
      FOLIAGE_SWAY.amplitude.value = 0;
    };
  }, [animateFoliage, invalidate]);
  useFrame(({ clock }) => {
    if (animateFoliage) FOLIAGE_SWAY.time.value = clock.elapsedTime;
  });
  const shadowResolution = shadowMapSize ?? Math.min(quality.shadowMapSize, refined ? 2048 : 1024);
  return (
    <>
      <color attach="background" args={[WORLD_PALETTE.ground]} />
      {refined ? (
        <hemisphereLight args={[WORLD_LIGHT.sky, WORLD_LIGHT.ground, 1.1]} />
      ) : (
        <ambientLight intensity={dimmed ? 0.5 : 1.4} />
      )}
      <directionalLight
        position={[size * 0.3, size, size * 0.4]}
        intensity={refined ? 2.4 : dimmed ? 0.7 : 2}
        {...(refined ? { color: WORLD_LIGHT.sun } : {})}
        castShadow
        shadow-mapSize={[shadowResolution, shadowResolution]}
        shadow-radius={refined ? 4 : 1}
        shadow-bias={-0.001}
        shadow-normalBias={0.04}
        shadow-camera-left={-size}
        shadow-camera-right={size}
        shadow-camera-top={size}
        shadow-camera-bottom={-size}
        shadow-camera-far={size * 3}
      />
      {(contactShadows ?? quality.contactShadows) && (
        <ContactShadows
          position={[0, 0.015, 0]}
          scale={size * 2}
          opacity={0.1}
          blur={3}
          far={8}
          resolution={256}
          frames={Infinity}
          color={WORLD_PALETTE.timber}
        />
      )}
    </>
  );
}

/** Responsive framing is derived from scene extents, including portrait screens. */
/** How quickly the camera swings behind the direction of travel, per second. */
const WORLD_CAMERA_ALIGN_RATE = 3;
/** How long after a drag the auto-align waits before it resumes. */
const ALIGN_RESUME_MS = 1200;

/** Wraps an angle into (-π, π] so turns always take the shorter way round. */
function wrapAngle(angle: number) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

/** How quickly the follow camera catches up with its target, per second (higher is snappier). */
const WORLD_CAMERA_FOLLOW_RATE = 6;

export function WorldCamera({
  width,
  depth,
  stage = false,
  enabled = true,
  target,
  zoom = 1,
  minZoom = WORLD_CAMERA.minZoom,
  maxZoom = WORLD_CAMERA.maxZoom,
  polarAngle,
  onZoomChange,
  horizontalOrbit = false,
  orbitArc = (Math.PI * 2) / 3,
  verticalOrbit = false,
  distanceScale = 1,
  scaleDistanceLimits = false,
  freeExplore = false,
  follow,
  headingRef,
  autoAlign = false,
  travelling = false,
  travelYaw = 0,
}: {
  width: number;
  depth: number;
  stage?: boolean;
  enabled?: boolean;
  target?: [number, number, number] | undefined;
  zoom?: number;
  minZoom?: number;
  maxZoom?: number;
  polarAngle?: number;
  onZoomChange?: (zoom: number) => void;
  horizontalOrbit?: boolean;
  orbitArc?: number;
  verticalOrbit?: boolean;
  /** Scales the camera distance past the zoom clamp, for close-up framing. */
  distanceScale?: number;
  /** Applies distanceScale to the orbit limits too, so a close-up framing is not pushed back out. */
  scaleDistanceLimits?: boolean;
  freeExplore?: boolean;
  /** When set, the camera keeps this point centred (e.g. the player) while preserving its orbit. */
  follow?: readonly [number, number, number] | undefined;
  /** Receives the camera's heading in radians every frame, for direction-relative controls. */
  headingRef?: { current: number } | undefined;
  /**
   * While the followed character is moving, the camera swings round to sit behind its direction of
   * travel. Pauses while the player drags the view, and resumes shortly after.
   */
  autoAlign?: boolean;
  /** Whether the followed character is moving right now. */
  travelling?: boolean;
  /** The followed character's facing in radians (same convention as the character's yaw). */
  travelYaw?: number;
}) {
  const { camera, size, invalidate } = useThree();
  const controls = useRef<Controls>(null);
  const aspect = size.width / Math.max(1, size.height);
  const framedWidth = stage ? (width + depth) / Math.SQRT2 : width;
  const distance =
    Math.max(depth, framedWidth / Math.min(aspect, 1.7), stage ? WORLD_SCALE.door * 2 : 0) * 1.55;
  // The orbit limits follow the same distance as the camera when the caller opts in.
  const limitDistance = scaleDistanceLimits ? distance * distanceScale : distance;
  const polar = polarAngle ?? (stage ? Math.PI / 4 : WORLD_CAMERA.polar);
  const azimuth = WORLD_CAMERA.azimuth;
  const [x, y, z] = target ?? [0, stage ? WORLD_SCALE.door * 0.65 : 0, 0];
  const framing = useRef<{ distance: number; polar: number; d: number } | null>(null);
  const offset = useMemo(() => new Vector3(), []);
  // The blend follows the live framing: the effect below refreshes this on every change.
  const livePose = useRef<() => CameraPose>(() => ({
    position: new Vector3(),
    target: new Vector3(),
  }));
  const blend = useRef<TwinCameraBlend | null>(null);
  const followX = follow?.[0];
  const followY = follow?.[1];
  const followZ = follow?.[2];
  const followAt = useRef<[number, number, number] | null>(null);
  // Auto-align state: the azimuth the camera is easing toward, and when the player last dragged.
  const alignAzimuth = useRef(azimuth);
  const userDragging = useRef(false);
  const resumeAlignAt = useRef(0);
  useLayoutEffect(() => {
    followAt.current =
      followX === undefined || followY === undefined || followZ === undefined
        ? null
        : [followX, followY, followZ];
    invalidate();
  }, [followX, followY, followZ, invalidate]);
  useLayoutEffect(() => {
    const previous = framing.current;
    const orbit = controls.current;
    const d = (distance / Math.max(minZoom, Math.min(maxZoom, zoom))) * distanceScale;
    const framingChanged =
      !!previous && (previous.distance !== distance || previous.polar !== polar);
    const reducedMotion =
      typeof window !== "undefined" &&
      !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const startBlend = framingChanged && !!orbit && !reducedMotion;
    livePose.current = () => {
      // A view change blends toward the followed character, not the fixed target, so the
      // character stays in frame when the framing changes outside the building.
      const goal = followAt.current;
      const target = goal ? new Vector3(goal[0], goal[1], goal[2]) : new Vector3(x, y, z);
      const position = new Vector3(
        Math.sin(azimuth) * Math.sin(polar),
        Math.cos(polar),
        Math.cos(azimuth) * Math.sin(polar),
      )
        .multiplyScalar(d)
        .add(target);
      return { position, target };
    };
    if (startBlend && orbit) {
      blend.current = new TwinCameraBlend(
        { position: camera.position.clone(), target: orbit.target.clone() },
        () => livePose.current(),
        PITCH_DISTANCE_BLEND,
      );
      orbit.enabled = false;
    }
    // While a blend runs it owns the camera; otherwise place it immediately as before.
    if (!startBlend && !blend.current) {
      if (!previous || previous.distance !== distance || previous.polar !== polar || !orbit) {
        offset
          .set(
            Math.sin(azimuth) * Math.sin(polar),
            Math.cos(polar),
            Math.cos(azimuth) * Math.sin(polar),
          )
          .multiplyScalar(d);
      } else {
        // Follow by translating the existing orbit, preserving touch/wheel framing.
        offset.copy(camera.position).sub(orbit.target);
        if (previous.d !== d) offset.setLength(d);
      }
      camera.position.copy(offset);
      camera.position.x += x;
      camera.position.y += y;
      camera.position.z += z;
      camera.lookAt(x, y, z);
      controls.current?.target.set(x, y, z);
      controls.current?.update();
    }
    framing.current = { distance, polar, d };
    const perspective = camera as PerspectiveCamera;
    perspective.fov = WORLD_CAMERA.fov;
    perspective.far = Math.max(200, distance * 4);
    perspective.updateProjectionMatrix();
    invalidate();
  }, [
    camera,
    distance,
    azimuth,
    polar,
    x,
    y,
    z,
    zoom,
    minZoom,
    maxZoom,
    distanceScale,
    invalidate,
    offset,
  ]);
  useFrame((_, dt) => {
    if (headingRef) {
      // The direction from the look-at point back toward the camera, as an angle on the ground.
      const forward = camera.getWorldDirection(new Vector3());
      headingRef.current = Math.atan2(-forward.x, -forward.z);
    }
    const active = blend.current;
    if (!active) {
      const goal = followAt.current;
      const orbit = controls.current;
      if (goal && orbit) {
        // Ease the camera and its orbit target together, so the view angle is kept.
        const step = new Vector3(goal[0], goal[1], goal[2]).sub(orbit.target);
        if (step.lengthSq() > 1e-6) {
          step.multiplyScalar(1 - Math.exp(-dt * WORLD_CAMERA_FOLLOW_RATE));
          orbit.target.add(step);
          camera.position.add(step);
          orbit.update();
          invalidate();
        }
      }
      if (orbit) {
        const aligning =
          autoAlign &&
          travelling &&
          !userDragging.current &&
          performance.now() >= resumeAlignAt.current;
        if (aligning) {
          // Sit behind the direction of travel: the travel direction is (sin yaw, cos yaw), so the
          // camera's azimuth is yaw + π, eased by the shortest turn.
          const turn = wrapAngle(travelYaw + Math.PI - alignAzimuth.current);
          alignAzimuth.current += turn * (1 - Math.exp(-dt * WORLD_CAMERA_ALIGN_RATE));
          const dist = framing.current?.d ?? orbit.getDistance();
          const t = orbit.target;
          camera.position.set(
            t.x + Math.sin(alignAzimuth.current) * Math.sin(polar) * dist,
            t.y + Math.cos(polar) * dist,
            t.z + Math.cos(alignAzimuth.current) * Math.sin(polar) * dist,
          );
          orbit.update();
          invalidate();
        } else {
          // Not aligning: remember the camera's current angle so the next turn starts from it.
          const t = orbit.target;
          alignAzimuth.current = Math.atan2(camera.position.x - t.x, camera.position.z - t.z);
        }
      }
      return;
    }
    const pose = active.step(dt);
    camera.position.copy(pose.position);
    camera.lookAt(pose.target);
    controls.current?.target.copy(pose.target);
    controls.current?.update();
    if (active.done) {
      blend.current = null;
      if (controls.current) controls.current.enabled = enabled;
    }
    invalidate();
  });
  return (
    <OrbitControls
      ref={controls}
      enabled={enabled}
      enablePan={freeExplore}
      enableDamping={false}
      enableRotate={!stage || horizontalOrbit || verticalOrbit}
      onStart={() => {
        userDragging.current = true;
      }}
      onEnd={() => {
        userDragging.current = false;
        resumeAlignAt.current = performance.now() + ALIGN_RESUME_MS;
        if (!controls.current || !onZoomChange) return;
        onZoomChange(
          Math.max(minZoom, Math.min(maxZoom, distance / controls.current.getDistance())),
        );
      }}
      minDistance={limitDistance / maxZoom}
      maxDistance={limitDistance / minZoom}
      minPolarAngle={
        freeExplore
          ? 0.35
          : verticalOrbit
            ? Math.max(0.35, polar - 0.35)
            : polar - (stage ? 0 : 0.08)
      }
      maxPolarAngle={
        freeExplore
          ? 1.25
          : verticalOrbit
            ? Math.min(1.25, polar + 0.35)
            : polar + (stage ? 0 : 0.08)
      }
      minAzimuthAngle={
        freeExplore || autoAlign
          ? -Infinity
          : azimuth - (horizontalOrbit ? orbitArc / 2 : stage ? 0 : 0.14)
      }
      maxAzimuthAngle={
        freeExplore || autoAlign
          ? Infinity
          : azimuth + (horizontalOrbit ? orbitArc / 2 : stage ? 0 : 0.14)
      }
    />
  );
}

export type WorldInstance = {
  position: [number, number, number];
  scale?: [number, number, number];
  rotation?: number;
  roll?: number;
};
export function WorldInstances({
  items,
  tone,
  color,
  shape = "box",
  castShadow = true,
  animate,
}: {
  items: readonly WorldInstance[];
  tone: WorldTone;
  /** Optional colour that replaces the tone's palette colour for these instances. */
  color?: string | undefined;
  shape?: "box" | "sphere";
  castShadow?: boolean;
  animate?: ((object: Object3D, index: number, seconds: number) => void) | undefined;
}) {
  const mesh = useRef<InstancedMesh>(null);
  const { invalidate } = useThree();
  const animatedObject = useMemo(() => new Object3D(), []);
  const isAnimated = Boolean(animate);
  useEffect(() => {
    if (!isAnimated) return;
    const timer = window.setInterval(invalidate, 1000 / 15);
    return () => window.clearInterval(timer);
  }, [isAnimated, invalidate]);
  useFrame(({ clock }) => {
    if (!animate || !mesh.current) return;
    items.forEach((item, index) => {
      animatedObject.position.set(...item.position);
      animatedObject.scale.set(...(item.scale ?? [1, 1, 1]));
      animatedObject.rotation.set(0, item.rotation ?? 0, item.roll ?? 0, "YXZ");
      animate(animatedObject, index, clock.elapsedTime);
      animatedObject.updateMatrix();
      mesh.current!.setMatrixAt(index, animatedObject.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.computeBoundingSphere();
  });
  useLayoutEffect(() => {
    if (!mesh.current) return;
    const object = new Object3D();
    items.forEach((item, index) => {
      object.position.set(...item.position);
      object.scale.set(...(item.scale ?? [1, 1, 1]));
      object.rotation.set(0, item.rotation ?? 0, item.roll ?? 0, "YXZ");
      object.updateMatrix();
      mesh.current!.setMatrixAt(index, object.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.computeBoundingSphere();
  }, [items]);
  if (!items.length) return null;
  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, items.length]}
      castShadow={castShadow}
      receiveShadow
    >
      {shape === "box" ? <boxGeometry /> : <sphereGeometry args={[0.5, 8, 6]} />}
      <WorldMaterial tone={tone} {...(color ? { color } : {})} />
    </instancedMesh>
  );
}
export function WorldRoads({ items }: { items: readonly WorldInstance[] }) {
  return <WorldInstances items={items} tone="road" castShadow={false} />;
}
export function WorldRoadMarkings({ items }: { items: readonly WorldInstance[] }) {
  return <WorldInstances items={items} tone="linen" castShadow={false} />;
}
export function WorldPedestrianCrossings({ items }: { items: readonly WorldInstance[] }) {
  return <WorldInstances items={items} tone="linen" castShadow={false} />;
}
export function WorldTrafficLights({
  positions,
  size,
  getSignalState,
}: {
  positions: readonly [number, number, string][];
  size: number;
  getSignalState: (junctionId: string) => "stop" | "caution" | "go";
}) {
  const poleHeight = size * 1.15;

  return (
    <>
      {positions.map(([x, z, junctionId], index) => (
        <TrafficLightSignal
          key={junctionId || `traffic-light-${index}`}
          x={x}
          z={z}
          junctionId={junctionId}
          size={size}
          poleHeight={poleHeight}
          getSignalState={getSignalState}
        />
      ))}
    </>
  );
}

function TrafficLightSignal({
  x,
  z,
  junctionId,
  size,
  poleHeight,
  getSignalState,
}: {
  x: number;
  z: number;
  junctionId: string;
  size: number;
  poleHeight: number;
  getSignalState: (junctionId: string) => "stop" | "caution" | "go";
}) {
  const red = useRef<MeshBasicMaterial>(null);
  const amber = useRef<MeshBasicMaterial>(null);
  const green = useRef<MeshBasicMaterial>(null);
  const lastSignalState = useRef<"stop" | "caution" | "go" | null>(null);

  useFrame(() => {
    const state = getSignalState(junctionId);
    if (state === lastSignalState.current || !red.current || !amber.current || !green.current)
      return;

    red.current.color.set(state === "stop" ? "#ef2929" : "#401b1b");
    amber.current.color.set(state === "caution" ? "#f59e0b" : "#49320d");
    green.current.color.set(state === "go" ? "#22c55e" : "#173b27");
    lastSignalState.current = state;
  });

  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, poleHeight / 2, 0]} castShadow>
        <boxGeometry args={[size * 0.045, poleHeight, size * 0.045]} />
        <WorldMaterial tone="metal" />
      </mesh>
      <mesh position={[0, poleHeight * 0.85, 0]} castShadow>
        <boxGeometry args={[size * 0.19, size * 0.42, size * 0.13]} />
        <WorldMaterial tone="slate" />
      </mesh>
      <mesh position={[0, poleHeight * 0.96, size * 0.071]}>
        <sphereGeometry args={[size * 0.045, 8, 8]} />
        <meshBasicMaterial ref={red} color="#401b1b" />
      </mesh>
      <mesh position={[0, poleHeight * 0.85, size * 0.071]}>
        <sphereGeometry args={[size * 0.045, 8, 8]} />
        <meshBasicMaterial ref={amber} color="#49320d" />
      </mesh>
      <mesh position={[0, poleHeight * 0.74, size * 0.071]}>
        <sphereGeometry args={[size * 0.045, 8, 8]} />
        <meshBasicMaterial ref={green} color="#173b27" />
      </mesh>
    </group>
  );
}
export function WorldCars({
  positions,
  size,
  colorOffset = 0,
}: {
  positions: readonly [number, number, number?][];
  size: number;
  /** Shifts the body colour so single cars in a group can still look different. */
  colorOffset?: number;
}) {
  const bodyColors = ["#c94b36", "#e3b542", "#276b9a", "#43845c"];

  const length = size * 0.82;
  const width = size * 0.42;
  const bodyHeight = size * 0.18;
  const wheelRadius = size * 0.095;

  return (
    <>
      {positions.map(([x, z, rotation = 0], index) => {
        const bodyColor = bodyColors[(index + colorOffset) % bodyColors.length] ?? "#c94b36";

        return (
          <group key={`car-${index}`} position={[x, 0, z]} rotation={[0, rotation, 0]}>
            {/* Main vehicle body */}
            <mesh position={[0, size * 0.2, 0]} castShadow receiveShadow>
              <boxGeometry args={[length, bodyHeight, width]} />
              <WorldMaterial tone="concrete" color={bodyColor} />
            </mesh>

            {/* Raised cabin */}
            <mesh position={[-size * 0.015, size * 0.39, 0]} castShadow>
              <boxGeometry args={[length * 0.48, size * 0.22, width * 0.76]} />
              <WorldMaterial tone="linen" />
            </mesh>

            {/* Side windows */}
            {[-1, 1].map((side) => (
              <mesh key={`window-${side}`} position={[0, size * 0.4, side * width * 0.39]}>
                <boxGeometry args={[length * 0.35, size * 0.12, size * 0.012]} />
                <WorldMaterial tone="glass" />
              </mesh>
            ))}

            {/* Front windscreen */}
            <mesh position={[length * 0.245, size * 0.4, 0]}>
              <boxGeometry args={[size * 0.012, size * 0.13, width * 0.62]} />
              <WorldMaterial tone="glass" />
            </mesh>

            {/* Rear windscreen */}
            <mesh position={[-length * 0.245, size * 0.4, 0]}>
              <boxGeometry args={[size * 0.012, size * 0.12, width * 0.62]} />
              <WorldMaterial tone="glass" />
            </mesh>

            {/* Four wheels */}
            {[-1, 1].flatMap((sideX) =>
              [-1, 1].map((sideZ) => (
                <mesh
                  key={`wheel-${sideX}-${sideZ}`}
                  position={[
                    sideX * length * 0.29,
                    wheelRadius + size * 0.035,
                    sideZ * width * 0.51,
                  ]}
                  rotation={[Math.PI / 2, 0, 0]}
                  castShadow
                >
                  <cylinderGeometry args={[wheelRadius, wheelRadius, size * 0.07, 10]} />
                  <WorldMaterial tone="slate" />
                </mesh>
              )),
            )}

            {/* Front headlights — vehicle faces +X */}
            {[-1, 1].map((side) => (
              <mesh
                key={`headlight-${side}`}
                position={[length * 0.49, size * 0.22, side * width * 0.3]}
              >
                <boxGeometry args={[size * 0.025, size * 0.055, size * 0.075]} />
                <WorldMaterial tone="linen" />
              </mesh>
            ))}

            {/* Rear lights */}
            {[-1, 1].map((side) => (
              <mesh
                key={`taillight-${side}`}
                position={[-length * 0.49, size * 0.22, side * width * 0.3]}
              >
                <boxGeometry args={[size * 0.025, size * 0.055, size * 0.075]} />
                <WorldMaterial tone="clay" />
              </mesh>
            ))}
          </group>
        );
      })}
    </>
  );
}
export function WorldSidewalks({
  sidewalks,
  curbs,
}: {
  sidewalks: readonly WorldInstance[];
  curbs: readonly WorldInstance[];
}) {
  return (
    <>
      <WorldInstances items={sidewalks} tone="concrete" castShadow={false} />
      <WorldInstances items={curbs} tone="slate" castShadow={false} />
    </>
  );
}
export function WorldStreetLights({
  positions,
  size,
}: {
  positions: readonly [number, number][];
  size: number;
}) {
  const poleHeight = size * 1.35;

  return (
    <>
      {/* Vertical poles */}
      <WorldInstances
        tone="metal"
        items={positions.map(([x, z]) => ({
          position: [x, poleHeight / 2, z],
          scale: [size * 0.035, poleHeight, size * 0.035],
        }))}
      />

      {/* Horizontal arms */}
      <WorldInstances
        tone="metal"
        items={positions.map(([x, z]) => ({
          position: [x + size * 0.18, poleHeight * 0.91, z],
          scale: [size * 0.36, size * 0.035, size * 0.035],
        }))}
      />

      {/* Lamp heads */}
      <WorldInstances
        tone="linen"
        shape="sphere"
        items={positions.map(([x, z]) => ({
          position: [x + size * 0.34, poleHeight * 0.88, z],
          scale: [size * 0.12, size * 0.09, size * 0.12],
        }))}
      />
    </>
  );
}
export function WorldWasteBins({
  positions,
  size,
}: {
  positions: readonly [number, number][];
  size: number;
}) {
  return (
    <>
      <WorldInstances
        tone="foliage"
        items={positions.map(([x, z]) => ({
          position: [x, size * 0.24, z],
          scale: [size * 0.32, size * 0.48, size * 0.32],
        }))}
      />
      <WorldInstances
        tone="slate"
        items={positions.map(([x, z]) => ({
          position: [x, size * 0.5, z],
          scale: [size * 0.38, size * 0.07, size * 0.38],
        }))}
      />
    </>
  );
}
export function WorldBusStops({
  positions,
  size,
}: {
  positions: readonly [number, number][];
  size: number;
}) {
  const roofHeight = size * 0.95;
  const shelterWidth = size * 1.15;
  const shelterDepth = size * 0.65;

  return (
    <>
      {positions.map(([x, z], index) => (
        <group key={`bus-stop-${index}`} position={[x, 0, z]}>
          {/* Shelter roof */}
          <mesh position={[0, roofHeight, 0]} castShadow>
            <boxGeometry args={[shelterWidth, size * 0.12, shelterDepth]} />
            <WorldMaterial tone="accent" />
          </mesh>

          {/* Four support pillars */}
          {[-1, 1].flatMap((sideX) =>
            [-1, 1].map((sideZ) => (
              <mesh
                key={`pillar-${sideX}-${sideZ}`}
                position={[
                  sideX * shelterWidth * 0.43,
                  roofHeight * 0.48,
                  sideZ * shelterDepth * 0.4,
                ]}
                castShadow
              >
                <boxGeometry args={[size * 0.055, roofHeight * 0.96, size * 0.055]} />
                <WorldMaterial tone="metal" />
              </mesh>
            )),
          )}

          {/* Rear shelter panel */}
          <mesh position={[0, roofHeight * 0.48, -shelterDepth * 0.4]}>
            <boxGeometry args={[shelterWidth * 0.82, roofHeight * 0.85, size * 0.045]} />
            <WorldMaterial tone="concrete" />
          </mesh>

          {/* Passenger bench */}
          <mesh position={[0, size * 0.29, -shelterDepth * 0.2]}>
            <boxGeometry args={[shelterWidth * 0.62, size * 0.07, size * 0.2]} />
            <WorldMaterial tone="timber" />
          </mesh>

          {/* Bus stop sign pole */}
          <mesh position={[shelterWidth * 0.58, roofHeight * 0.5, shelterDepth * 0.15]}>
            <boxGeometry args={[size * 0.035, roofHeight, size * 0.035]} />
            <WorldMaterial tone="metal" />
          </mesh>

          {/* Bus stop sign */}
          <mesh position={[shelterWidth * 0.58, roofHeight * 0.88, shelterDepth * 0.15]}>
            <boxGeometry args={[size * 0.3, size * 0.24, size * 0.07]} />
            <WorldMaterial tone="sign" />
          </mesh>
          <CanvasLabel
            position={[shelterWidth * 0.58, roofHeight * 0.88, shelterDepth * 0.15 + size * 0.04]}
            fontSize={size * 0.085}
            text="BUS"
          />
        </group>
      ))}
    </>
  );
}
type RoadSign = {
  position: [number, number];
  destination: string;
  direction: "left" | "right";
};

export function WorldRoadSigns({
  positions,
  size,
}: {
  positions: readonly RoadSign[];
  size: number;
}) {
  const poleHeight = size * 1.15;
  const boardWidth = size * 1.05;
  const boardHeight = size * 0.28;

  return (
    <>
      {positions.map((sign, index) => {
        const arrowRotation = sign.direction === "right" ? -Math.PI / 2 : Math.PI / 2;

        return (
          <group key={`road-sign-${index}`} position={[sign.position[0], 0, sign.position[1]]}>
            {/* Metal support pole */}
            <mesh position={[0, poleHeight / 2, 0]} castShadow>
              <boxGeometry args={[size * 0.045, poleHeight, size * 0.045]} />
              <WorldMaterial tone="metal" />
            </mesh>

            {/* Directional sign panel */}
            <mesh position={[0, poleHeight * 0.78, 0]} castShadow>
              <boxGeometry args={[boardWidth, boardHeight, size * 0.075]} />
              <WorldMaterial tone="foliage" />
            </mesh>

            {/* Destination label */}
            <CanvasLabel
              position={[-size * 0.13, poleHeight * 0.78, size * 0.041]}
              fontSize={size * 0.105}
              text={sign.destination}
            />

            {/* Arrow shaft */}
            <mesh position={[size * 0.38, poleHeight * 0.78, size * 0.045]}>
              <boxGeometry args={[size * 0.16, size * 0.035, size * 0.025]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>

            {/* Arrow head */}
            <mesh
              position={[size * 0.46, poleHeight * 0.78, size * 0.045]}
              rotation={[0, 0, arrowRotation]}
            >
              <coneGeometry args={[size * 0.085, size * 0.13, 3]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          </group>
        );
      })}
    </>
  );
}
export function WorldRoadsideShops({
  positions,
  size,
}: {
  positions: readonly [number, number][];
  size: number;
}) {
  const shopWidth = size * 0.85;
  const shopDepth = size * 0.75;
  const wallHeight = size * 0.65;

  return (
    <>
      {positions.map(([x, z], index) => (
        <group key={`roadside-shop-${index}`} position={[x, 0, z]}>
          {/* Shop floor */}
          <mesh position={[0, size * 0.025, 0]} receiveShadow>
            <boxGeometry args={[shopWidth, size * 0.05, shopDepth]} />
            <WorldMaterial tone="concrete" />
          </mesh>

          {/* Left wall */}
          <mesh position={[-shopWidth * 0.46, wallHeight / 2, 0]} castShadow>
            <boxGeometry args={[size * 0.07, wallHeight, shopDepth]} />
            <WorldMaterial tone="clay" />
          </mesh>

          {/* Right wall */}
          <mesh position={[shopWidth * 0.46, wallHeight / 2, 0]} castShadow>
            <boxGeometry args={[size * 0.07, wallHeight, shopDepth]} />
            <WorldMaterial tone="clay" />
          </mesh>

          {/* Back wall */}
          <mesh position={[0, wallHeight / 2, -shopDepth * 0.46]} castShadow>
            <boxGeometry args={[shopWidth, wallHeight, size * 0.07]} />
            <WorldMaterial tone="clay" />
          </mesh>

          {/* Roof */}
          <mesh position={[0, wallHeight + size * 0.07, 0]} castShadow>
            <boxGeometry args={[shopWidth * 1.12, size * 0.14, shopDepth * 1.12]} />
            <WorldMaterial tone="accent" />
          </mesh>

          {/* Front counter */}
          <mesh position={[0, size * 0.24, shopDepth * 0.43]} castShadow>
            <boxGeometry args={[shopWidth * 0.72, size * 0.42, size * 0.12]} />
            <WorldMaterial tone="timber" />
          </mesh>

          {/* Shop signboard */}
          <mesh position={[0, wallHeight * 0.88, shopDepth * 0.49]}>
            <boxGeometry args={[shopWidth * 0.78, size * 0.17, size * 0.055]} />
            <WorldMaterial tone="sign" />
          </mesh>

          <CanvasLabel
            position={[0, wallHeight * 0.88, shopDepth * 0.49 + size * 0.03]}
            fontSize={size * 0.105}
            text="SHOP"
          />

          {/* Product crates */}
          {[-1, 1].map((side) => (
            <mesh
              key={`crate-${side}`}
              position={[side * shopWidth * 0.42, size * 0.12, shopDepth * 0.72]}
              castShadow
            >
              <boxGeometry args={[size * 0.2, size * 0.24, size * 0.2]} />
              <WorldMaterial tone="timber" />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}
export function WorldMotorcycles({
  positions,
  size,
}: {
  positions: readonly [number, number][];
  size: number;
}) {
  const colors = ["#c94b36", "#276b9a", "#43845c"];

  return (
    <>
      {positions.map(([x, z], index) => {
        const color = colors[index % colors.length] ?? "#c94b36";

        return (
          <group key={`motorcycle-${index}`} position={[x, 0, z]} rotation={[0, Math.PI / 2, 0]}>
            {/* Front wheel */}
            <mesh position={[0, size * 0.12, size * 0.3]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[size * 0.12, size * 0.035, 8, 16]} />
              <WorldMaterial tone="slate" />
            </mesh>

            {/* Rear wheel */}
            <mesh position={[0, size * 0.12, -size * 0.3]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[size * 0.12, size * 0.035, 8, 16]} />
              <WorldMaterial tone="slate" />
            </mesh>

            {/* Main motorcycle body */}
            <mesh position={[0, size * 0.3, 0]} castShadow>
              <boxGeometry args={[size * 0.15, size * 0.18, size * 0.48]} />
              <WorldMaterial tone="accent" color={color} />
            </mesh>

            {/* Fuel tank */}
            <mesh position={[0, size * 0.43, size * 0.04]} castShadow>
              <boxGeometry args={[size * 0.19, size * 0.15, size * 0.23]} />
              <WorldMaterial tone="metal" color={color} />
            </mesh>

            {/* Seat */}
            <mesh position={[0, size * 0.51, -size * 0.16]}>
              <boxGeometry args={[size * 0.17, size * 0.055, size * 0.25]} />
              <WorldMaterial tone="slate" />
            </mesh>

            {/* Handlebar */}
            <mesh position={[0, size * 0.57, size * 0.29]}>
              <boxGeometry args={[size * 0.38, size * 0.035, size * 0.045]} />
              <WorldMaterial tone="metal" />
            </mesh>

            {/* Headlight */}
            <mesh position={[0, size * 0.43, size * 0.3]}>
              <sphereGeometry args={[size * 0.065, 10, 10]} />
              <WorldMaterial tone="linen" />
            </mesh>

            {/* Exhaust */}
            <mesh position={[size * 0.12, size * 0.19, -size * 0.2]}>
              <cylinderGeometry args={[size * 0.025, size * 0.025, size * 0.3, 8]} />
              <WorldMaterial tone="metal" />
            </mesh>
          </group>
        );
      })}
    </>
  );
}
export function WorldTricycles({
  positions,
  size,
}: {
  positions: readonly [number, number][];
  size: number;
}) {
  const colors = ["#e3b542", "#43845c", "#d97732"];

  const wheelRadius = size * 0.13;

  return (
    <>
      {positions.map(([x, z], index) => {
        const bodyColor = colors[index % colors.length] ?? "#e3b542";

        return (
          <group key={`tricycle-${index}`} position={[x, 0, z]} rotation={[0, Math.PI / 2, 0]}>
            {/* Front wheel */}
            <mesh
              position={[0, wheelRadius, size * 0.38]}
              rotation={[0, Math.PI / 2, 0]}
              castShadow
            >
              <torusGeometry args={[wheelRadius, size * 0.035, 8, 16]} />
              <WorldMaterial tone="slate" />
            </mesh>

            {/* Rear left wheel */}
            <mesh
              position={[-size * 0.25, wheelRadius, -size * 0.28]}
              rotation={[0, Math.PI / 2, 0]}
              castShadow
            >
              <torusGeometry args={[wheelRadius, size * 0.035, 8, 16]} />
              <WorldMaterial tone="slate" />
            </mesh>

            {/* Rear right wheel */}
            <mesh
              position={[size * 0.25, wheelRadius, -size * 0.28]}
              rotation={[0, Math.PI / 2, 0]}
              castShadow
            >
              <torusGeometry args={[wheelRadius, size * 0.035, 8, 16]} />
              <WorldMaterial tone="slate" />
            </mesh>

            {/* Lower body */}
            <mesh position={[0, size * 0.28, -size * 0.02]} castShadow>
              <boxGeometry args={[size * 0.65, size * 0.28, size * 0.62]} />
              <WorldMaterial tone="accent" color={bodyColor} />
            </mesh>

            {/* Passenger cabin */}
            <mesh position={[0, size * 0.57, -size * 0.08]} castShadow>
              <boxGeometry args={[size * 0.58, size * 0.38, size * 0.4]} />
              <WorldMaterial tone="accent" color={bodyColor} />
            </mesh>

            {/* Front windshield */}
            <mesh position={[0, size * 0.59, size * 0.14]}>
              <boxGeometry args={[size * 0.46, size * 0.27, size * 0.025]} />
              <WorldMaterial tone="linen" color="#b9d9e8" />
            </mesh>

            {/* Roof canopy */}
            <mesh position={[0, size * 0.79, -size * 0.07]} castShadow>
              <boxGeometry args={[size * 0.72, size * 0.08, size * 0.56]} />
              <WorldMaterial tone="timber" color={bodyColor} />
            </mesh>

            {/* Driver seat */}
            <mesh position={[0, size * 0.43, size * 0.19]}>
              <boxGeometry args={[size * 0.28, size * 0.08, size * 0.2]} />
              <WorldMaterial tone="slate" />
            </mesh>

            {/* Headlight */}
            <mesh position={[0, size * 0.38, size * 0.3]}>
              <sphereGeometry args={[size * 0.055, 8, 8]} />
              <WorldMaterial tone="linen" />
            </mesh>
          </group>
        );
      })}
    </>
  );
}
export function WorldStreetVendors({
  positions,
  size,
}: {
  positions: readonly [number, number][];
  size: number;
}) {
  const canopyColors = ["#c94b36", "#e3b542", "#43845c"];

  return (
    <>
      {positions.map(([x, z], index) => {
        const canopyColor = canopyColors[index % canopyColors.length] ?? "#c94b36";

        return (
          <group key={`street-vendor-${index}`} position={[x, 0, z]}>
            {/* Stall table */}
            <mesh position={[0, size * 0.3, 0]} castShadow>
              <boxGeometry args={[size * 0.75, size * 0.12, size * 0.48]} />
              <WorldMaterial tone="timber" />
            </mesh>

            {/* Table support legs */}
            {[-1, 1].flatMap((sideX) =>
              [-1, 1].map((sideZ) => (
                <mesh
                  key={`leg-${sideX}-${sideZ}`}
                  position={[sideX * size * 0.3, size * 0.14, sideZ * size * 0.17]}
                >
                  <boxGeometry args={[size * 0.045, size * 0.28, size * 0.045]} />
                  <WorldMaterial tone="timber" />
                </mesh>
              )),
            )}

            {/* Umbrella canopy */}
            <mesh position={[0, size * 1.05, 0]} castShadow>
              <cylinderGeometry args={[size * 0.58, size * 0.58, size * 0.09, 8]} />
              <WorldMaterial tone="accent" color={canopyColor} />
            </mesh>

            {/* Umbrella centre pole */}
            <mesh position={[0, size * 0.68, 0]}>
              <cylinderGeometry args={[size * 0.025, size * 0.025, size * 0.75, 8]} />
              <WorldMaterial tone="metal" />
            </mesh>

            {/* Produce display */}
            {[-1, 0, 1].map((side, itemIndex) => (
              <mesh
                key={`produce-${itemIndex}`}
                position={[side * size * 0.2, size * 0.43, 0]}
                castShadow
              >
                <sphereGeometry args={[size * 0.095, 8, 8]} />
                <WorldMaterial tone={itemIndex === 1 ? "clay" : "foliage"} />
              </mesh>
            ))}

            {/* Storage crate */}
            <mesh position={[size * 0.48, size * 0.13, -size * 0.12]}>
              <boxGeometry args={[size * 0.22, size * 0.26, size * 0.22]} />
              <WorldMaterial tone="timber" />
            </mesh>
          </group>
        );
      })}
    </>
  );
}
export type WorldTree = {
  position: [number, number];
  height: number;
  canopyScale: number;
};

export function WorldTrees({ positions }: { positions: readonly WorldTree[] }) {
  const h = WORLD_SCALE.character;

  return (
    <>
      {/* Tree trunks */}
      <WorldInstances
        tone="timber"
        items={positions.map((tree) => ({
          position: [tree.position[0], h * tree.height * 0.47, tree.position[1]],
          scale: [h * 0.15, h * tree.height * 0.94, h * 0.15],
        }))}
      />

      {/* Tree canopies */}
      <WorldInstances
        tone="foliage"
        shape="sphere"
        items={positions.map((tree) => ({
          position: [tree.position[0], h * tree.height * 1.18, tree.position[1]],
          scale: [h * tree.canopyScale, h * tree.canopyScale * 1.12, h * tree.canopyScale],
        }))}
      />
    </>
  );
}
export function WorldPeople({
  positions,
  activities = [],
}: {
  positions: readonly [number, number][];
  activities?: readonly (string | undefined)[];
}) {
  const h = WORLD_SCALE.character;
  const active = activities.some((activity) => activity && activity !== "idle");
  return (
    <>
      <WorldInstances
        tone="slate"
        items={positions.map(([x, z]) => ({
          position: [x, h * 0.57, z],
          scale: [h * 0.27, h * 0.38, h * 0.2],
        }))}
      />
      <WorldInstances
        tone="timber"
        items={positions.flatMap(([x, z]) =>
          [-1, 1].map((side) => ({
            position: [x + side * h * 0.08, h * 0.19, z],
            scale: [h * 0.11, h * 0.38, h * 0.15],
          })),
        )}
      />
      <WorldInstances
        tone="clay"
        animate={
          active
            ? (object, index, seconds) => {
                const activity = activities[Math.floor(index / 2)];
                if (!activity || activity === "idle") return;
                const side = index % 2 ? 1 : -1;
                object.rotation.z = side * (0.4 + Math.sin(seconds * 3) * 0.2);
                object.position.y += h * 0.12;
              }
            : undefined
        }
        items={positions.flatMap(([x, z]) =>
          [-1, 1].map((side) => ({
            position: [x + side * h * 0.19, h * 0.52, z],
            scale: [h * 0.1, h * 0.4, h * 0.13],
          })),
        )}
      />
      <WorldInstances
        tone="clay"
        shape="sphere"
        items={positions.map(([x, z]) => ({
          position: [x, h * 0.85, z],
          scale: [h * 0.3, h * 0.3, h * 0.3],
        }))}
      />
    </>
  );
}

export function WorldHouse({
  position,
  width = WORLD_SCALE.door * 1.43,
  depth = WORLD_SCALE.door * 1.24,
  height = WORLD_SCALE.door * 1.4,
  shop = false,
  detailed = false,
  rotation = 0,
  variant = "residential",
}: {
  position: [number, number, number];
  width?: number;
  depth?: number;
  shop?: boolean;
  detailed?: boolean;
  rotation?: number;
  variant?: string;
  height?: number;
}) {
  const isMarket = variant === "market" || variant === "food";
  const isBank = variant === "bank";
  const isCivic = variant === "civic" || variant === "public-service";
  const isHealth = variant === "health" || variant === "clinic";
  const isSchool = variant === "school";
  const isChurch = variant === "church";
  const isMosque = variant === "mosque";
  const isWorship = variant === "worship" || isChurch || isMosque;
  const architecture = getDistrictArchitecture(variant);

  const roofTone = isMarket
    ? "accent"
    : isMosque
      ? "slate"
      : isWorship
        ? "clay"
        : isBank || isCivic
          ? "slate"
          : "roof";

  const windowCount = isBank || isCivic || isSchool ? 3 : 2;
  const windowPositions = Array.from(
    { length: windowCount },
    (_, index) => ((index - (windowCount - 1) / 2) * width) / (windowCount + 1),
  );

  return (
    <group position={position} rotation={[0, rotation, 0]} userData={{ occluder: true }}>
      {/* Foundation */}
      <mesh position={[0, 0.09, 0]} receiveShadow castShadow>
        <boxGeometry args={[width + 0.16, 0.18, depth + 0.16]} />
        <WorldMaterial tone="concrete" />
      </mesh>

      {/* Main structure */}
      <mesh position={[0, height / 2 + 0.18, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, height, depth]} />
        <WorldMaterial tone="wall" />
      </mesh>

      {/* Main roof */}
      {architecture.roof !== "pitched" && (
        <mesh position={[0, height + 0.31, 0]} castShadow receiveShadow>
          <boxGeometry args={[width + 0.32, 0.24, depth + 0.32]} />
          <WorldMaterial tone={roofTone} />
        </mesh>
      )}

      {/* Roof edge */}
      {architecture.roof !== "pitched" && (
        <mesh position={[0, height + 0.45, 0]}>
          <boxGeometry args={[width + 0.18, 0.07, depth + 0.18]} />
          <WorldMaterial tone="concrete" />
        </mesh>
      )}

      {/* Raised sheet-metal seams add a subtle corrugated-roof finish to market blocks. */}
      {isMarket &&
        architecture.roof !== "pitched" &&
        Array.from({ length: 7 }, (_, seam) => (
          <mesh
            key={`market-roof-seam-${seam}`}
            position={[((seam - 3) / 3) * width * 0.46, height + 0.505, 0]}
            castShadow
          >
            <boxGeometry args={[0.035, 0.025, depth * 0.82]} />
            <WorldMaterial tone="metal" />
          </mesh>
        ))}

      {/* Market roof drainage: shallow eaves channels and a corner downpipe. */}
      {isMarket && architecture.roof !== "pitched" && (
        <group>
          {[-1, 1].map((side) => (
            <group
              key={`market-gutter-${side}`}
              position={[0, height + 0.285, side * (depth / 2 + 0.16)]}
            >
              <mesh>
                <boxGeometry args={[width + 0.3, 0.055, 0.09]} />
                <WorldMaterial tone="metal" />
              </mesh>
              {[-1, 1].map((lip) => (
                <mesh key={`gutter-lip-${lip}`} position={[0, 0.035, lip * 0.035]}>
                  <boxGeometry args={[width + 0.3, 0.035, 0.018]} />
                  <WorldMaterial tone="metal" />
                </mesh>
              ))}
            </group>
          ))}
          {/* The downpipe runs from the gutter to ground level instead of stopping above the foundation. */}
          <mesh position={[width * 0.47, height * 0.5 + 0.155, depth / 2 + 0.16]}>
            <boxGeometry args={[0.055, height + 0.31, 0.055]} />
            <WorldMaterial tone="metal" />
          </mesh>
          <mesh position={[width * 0.47, 0.3, depth / 2 + 0.12]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.028, 0.028, 0.12, 8]} />
            <WorldMaterial tone="metal" />
          </mesh>
        </group>
      )}

      {/* Front entrance */}
      <mesh position={[0, WORLD_SCALE.door / 2 + 0.18, depth / 2 + 0.04]}>
        <boxGeometry args={[isMarket ? width * 0.48 : width * 0.3, WORLD_SCALE.door, 0.08]} />
        <WorldMaterial tone="timber" />
      </mesh>

      {detailed && (
        <group position={[0, 0, depth / 2 + 0.095]}>
          {[-1, 1].map((side) => (
            <mesh
              key={`door-jamb-${side}`}
              position={[
                side * ((isMarket ? width * 0.48 : width * 0.3) / 2 + 0.035),
                WORLD_SCALE.door / 2 + 0.18,
                0,
              ]}
            >
              <boxGeometry args={[0.055, WORLD_SCALE.door + 0.08, 0.045]} />
              <WorldMaterial tone="concrete" />
            </mesh>
          ))}
          <mesh position={[0, WORLD_SCALE.door + 0.22, 0]}>
            <boxGeometry args={[(isMarket ? width * 0.48 : width * 0.3) + 0.12, 0.065, 0.055]} />
            <WorldMaterial tone="concrete" />
          </mesh>
        </group>
      )}

      {/* Detailed windows */}
      {detailed &&
        windowPositions.map((x, index) => (
          <group key={`window-${index}`} position={[x, height * 0.65 + 0.18, depth / 2 + 0.045]}>
            <mesh>
              <boxGeometry args={[width * 0.2, height * 0.29, 0.08]} />
              <WorldMaterial tone="windowFrame" />
            </mesh>

            <mesh position={[0, 0, 0.045]}>
              <boxGeometry args={[width * 0.16, height * 0.25, 0.025]} />
              <WorldMaterial tone="glass" />
            </mesh>

            <mesh position={[0, 0, 0.065]}>
              <boxGeometry args={[0.035, height * 0.25, 0.025]} />
              <WorldMaterial tone="metal" />
            </mesh>
            <mesh position={[0, height * 0.16, 0.015]}>
              <boxGeometry args={[width * 0.23, Math.max(0.035, height * 0.035), 0.065]} />
              <WorldMaterial tone="concrete" />
            </mesh>
            <mesh position={[0, -height * 0.16, 0.015]}>
              <boxGeometry args={[width * 0.24, Math.max(0.04, height * 0.045), 0.085]} />
              <WorldMaterial tone="concrete" />
            </mesh>
          </group>
        ))}

      {detailed &&
        architecture.windowGrilles &&
        windowPositions.map((x, index) => (
          <group
            key={`security-grille-${index}`}
            position={[x, height * 0.65 + 0.18, depth / 2 + 0.105]}
          >
            {[-1, 0, 1].map((bar) => (
              <mesh key={`grille-bar-${bar}`} position={[bar * 0.045, 0, 0]}>
                <boxGeometry args={[0.025, height * 0.3, 0.025]} />
                <WorldMaterial tone="metal" />
              </mesh>
            ))}
          </group>
        ))}

      {/* MARKET AND FOOD BUILDINGS */}
      {/* Market awnings are supplied by the district frontage profile below. */}

      {/* BANK AND CIVIC BUILDINGS */}
      {/* Bank and civic portico columns are supplied by the district frontage profile below. */}

      {/* HEALTH BUILDINGS */}
      {isHealth && (
        <mesh position={[0, height * 0.96, depth / 2 + 0.04]}>
          <boxGeometry args={[width * 0.55, 0.13, 0.08]} />
          <WorldMaterial tone="foliage" />
        </mesh>
      )}

      {/* SCHOOL AND LIBRARY BUILDINGS */}
      {/* School, club and service roof details are supplied by their roof profiles below. */}

      {/* WORSHIP BUILDINGS */}
      {isChurch && (
        <>
          {/* Pitched roof and compact bell tower distinguish the chapel silhouette. */}
          <mesh position={[-width * 0.2, height + 0.48, 0]} rotation={[0, 0, -0.42]} castShadow>
            <boxGeometry args={[width * 0.58, 0.16, depth + 0.24]} />
            <WorldMaterial tone="clay" />
          </mesh>
          <mesh position={[width * 0.2, height + 0.48, 0]} rotation={[0, 0, 0.42]} castShadow>
            <boxGeometry args={[width * 0.58, 0.16, depth + 0.24]} />
            <WorldMaterial tone="clay" />
          </mesh>
          <mesh position={[-width * 0.34, height + 0.42, 0]} castShadow>
            <boxGeometry args={[width * 0.2, height * 0.42, depth * 0.22]} />
            <WorldMaterial tone="linen" />
          </mesh>
          {/* Simple cross above the bell tower. */}
          <mesh position={[-width * 0.34, height + 0.82, depth * 0.02]}>
            <boxGeometry args={[0.07, 0.34, 0.07]} />
            <WorldMaterial tone="roof" />
          </mesh>
          <mesh position={[-width * 0.34, height + 0.83, depth * 0.02]}>
            <boxGeometry args={[0.24, 0.07, 0.07]} />
            <WorldMaterial tone="roof" />
          </mesh>
        </>
      )}

      {isMosque && (
        <>
          {/* A low dome and slender minaret create a distinct mosque profile. */}
          <mesh
            position={[0, height + 0.48, 0]}
            scale={[width * 0.24, height * 0.15, width * 0.24]}
            castShadow
          >
            <sphereGeometry args={[1, 12, 10]} />
            <WorldMaterial tone="roofLight" />
          </mesh>
          <mesh position={[width * 0.36, height * 0.58, 0]} castShadow>
            <cylinderGeometry args={[0.07, 0.09, height * 1.08, 8]} />
            <WorldMaterial tone="linen" />
          </mesh>
          <mesh position={[width * 0.36, height * 1.16, 0]} castShadow>
            <coneGeometry args={[0.13, 0.3, 8]} />
            <WorldMaterial tone="roof" />
          </mesh>
          <mesh position={[width * 0.36, height * 1.34, 0]}>
            <sphereGeometry args={[0.055, 8, 8]} />
            <WorldMaterial tone="sign" />
          </mesh>
        </>
      )}

      {variant === "worship" && (
        <>
          <mesh position={[width * 0.3, height + 0.72, 0]}>
            <boxGeometry args={[0.22, 0.85, 0.22]} />
            <WorldMaterial tone="linen" />
          </mesh>
          <mesh position={[width * 0.3, height + 1.2, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[0.2, 0.38, 4]} />
            <WorldMaterial tone="roof" />
          </mesh>
        </>
      )}

      {/* TRANSPORT BUILDINGS */}
      {/* Transit canopies are supplied by the district frontage profile below. */}

      {/* SPORTS AND RECREATION BUILDINGS */}
      {/* Sports roof details are supplied by the district roof/frontage profiles below. */}

      {/* District roof profiles add recognizable local rooflines without changing footprints. */}
      {architecture.roof === "pitched" && (
        <>
          <mesh
            position={[getPitchedRoofPanel("left", width).positionX, height + 0.43, 0]}
            rotation={[0, 0, getPitchedRoofPanel("left", width).rotation]}
            castShadow
          >
            <boxGeometry args={[getPitchedRoofPanel("left", width).width, 0.13, depth + 0.38]} />
            <WorldMaterial tone={architecture.accent} />
          </mesh>
          <mesh
            position={[getPitchedRoofPanel("right", width).positionX, height + 0.43, 0]}
            rotation={[0, 0, getPitchedRoofPanel("right", width).rotation]}
            castShadow
          >
            <boxGeometry args={[getPitchedRoofPanel("right", width).width, 0.13, depth + 0.38]} />
            <WorldMaterial tone={architecture.accent} />
          </mesh>
        </>
      )}
      {architecture.roof === "parapet" && (
        <>
          <mesh position={[0, height + 0.53, depth * 0.43]} castShadow>
            <boxGeometry args={[width + 0.12, 0.2, 0.1]} />
            <WorldMaterial tone={architecture.accent} />
          </mesh>
          <mesh position={[-width * 0.48, height + 0.53, 0]} castShadow>
            <boxGeometry args={[0.1, 0.2, depth]} />
            <WorldMaterial tone={architecture.accent} />
          </mesh>
          <mesh position={[width * 0.48, height + 0.53, 0]} castShadow>
            <boxGeometry args={[0.1, 0.2, depth]} />
            <WorldMaterial tone={architecture.accent} />
          </mesh>
        </>
      )}

      {/* Shaded frontages vary by district: compound veranda, market awning, civic portico or transit canopy. */}
      {architecture.frontage === "veranda" && (
        <group position={[0, height * 0.62, depth / 2 + 0.28]}>
          <mesh castShadow>
            <boxGeometry args={[width * 0.9, 0.09, 0.62]} />
            <WorldMaterial tone="roof" />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={`veranda-post-${side}`} position={[side * width * 0.38, -height * 0.3, 0.2]}>
              <boxGeometry args={[0.07, height * 0.6, 0.07]} />
              <WorldMaterial tone="concrete" />
            </mesh>
          ))}
        </group>
      )}
      {architecture.frontage === "awning" && (
        <group position={[0, height * 0.78, depth / 2 + 0.3]}>
          <mesh castShadow>
            <boxGeometry args={[width * 1.12, 0.13, 0.62]} />
            <WorldMaterial tone={architecture.accent} />
          </mesh>
          {[-1, 0, 1].map((segment) => (
            <mesh key={`awning-panel-${segment}`} position={[segment * width * 0.34, -0.08, 0.02]}>
              <boxGeometry args={[width * 0.27, 0.035, 0.57]} />
              <WorldMaterial tone={segment === 0 ? "linen" : architecture.accent} />
            </mesh>
          ))}
          {[-1, 1].map((side) => (
            <mesh
              key={`awning-support-${side}`}
              position={[side * width * 0.44, -height * 0.35, 0.22]}
            >
              <boxGeometry args={[0.055, height * 0.7, 0.055]} />
              <WorldMaterial tone="metal" />
            </mesh>
          ))}
          {/* Small bracket arms visually tie the awning back into the facade. */}
          {[-1, 1].map((side) => (
            <mesh
              key={`awning-bracket-${side}`}
              position={[side * width * 0.37, -height * 0.05, -0.04]}
              rotation={[0, 0, side * -0.32]}
            >
              <boxGeometry args={[0.045, height * 0.32, 0.055]} />
              <WorldMaterial tone="metal" />
            </mesh>
          ))}
          {/* Food premises get a short segmented fabric valance beneath the serving awning. */}
          {variant === "food" &&
            Array.from({ length: 5 }, (_, segment) => (
              <mesh
                key={`food-awning-valance-${segment}`}
                position={[(segment - 2) * width * 0.215, -0.145, 0.31]}
                castShadow
              >
                <boxGeometry args={[width * 0.19, 0.12, 0.045]} />
                <WorldMaterial tone={segment % 2 === 0 ? "linen" : architecture.accent} />
              </mesh>
            ))}
        </group>
      )}
      {architecture.frontage === "portico" && (
        <group position={[0, height * 0.55, depth / 2 + 0.22]}>
          <mesh castShadow>
            <boxGeometry args={[width * 0.72, 0.13, 0.58]} />
            <WorldMaterial tone={architecture.accent} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh
              key={`portico-column-${side}`}
              position={[side * width * 0.29, -height * 0.25, 0.18]}
              castShadow
            >
              <boxGeometry args={[0.13, height * 0.5, 0.13]} />
              <WorldMaterial tone="linen" />
            </mesh>
          ))}
        </group>
      )}
      {architecture.frontage === "canopy" && (
        <group position={[0, height * 0.78, depth / 2 + 0.34]}>
          <mesh castShadow>
            <boxGeometry args={[width * 1.18, 0.11, 0.82]} />
            <WorldMaterial tone={architecture.accent} />
          </mesh>
          {[-1, 0, 1].map((side) => (
            <mesh
              key={`canopy-support-${side}`}
              position={[side * width * 0.42, -height * 0.38, 0.28]}
            >
              <boxGeometry args={[0.07, height * 0.76, 0.07]} />
              <WorldMaterial tone="metal" />
            </mesh>
          ))}
        </group>
      )}
      {architecture.frontage === "recessed" && (
        <>
          <mesh position={[0, 0.13, depth / 2 + 0.23]} receiveShadow>
            <boxGeometry args={[width * 0.58, 0.18, 0.48]} />
            <WorldMaterial tone="concrete" />
          </mesh>
          <mesh position={[0, WORLD_SCALE.door * 0.92 + 0.18, depth / 2 + 0.085]}>
            <boxGeometry args={[width * 0.42, 0.12, 0.12]} />
            <WorldMaterial tone={architecture.accent} />
          </mesh>
        </>
      )}

      {/* SHOPFRONT / BUILDING STEP */}
      {detailed && architecture.frontage !== "recessed" && (
        <mesh position={[0, 0.13, depth / 2 + 0.2]} receiveShadow>
          <boxGeometry args={[width * 0.55, 0.16, 0.38]} />
          <WorldMaterial tone="concrete" />
        </mesh>
      )}
    </group>
  );
}
