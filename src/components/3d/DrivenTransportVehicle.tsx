import { Suspense, useMemo, useRef, type ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Group, Quaternion, Vector3 } from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { VenueSceneBoundary } from "@/components/game/VenueSceneBoundary";
import { DRACO_PATH } from "@/types/models";
import { discoverTransportVehicle, TRANSPORT_VEHICLE_ASSETS, type TransportVehicleKind } from "@/game/transport-vehicle-assets";
import { measureTransportGeometry } from "@/game/transport-geometry";
import { stepTransportMotion, transportLean, type TransportClearance, type TransportInput, type TransportMotion, type TransportMotionConfig } from "@/game/transport-motion";

type Props = {
  kind: TransportVehicleKind;
  initialMotion: TransportMotion;
  config: Omit<TransportMotionConfig, "wheelbase">;
  readInput: () => TransportInput;
  canMove: TransportClearance;
  gravity: number;
  maxLeanAngle: number;
  fallback?: ReactNode;
  onError?: () => void;
  onMotion?: (motion: TransportMotion) => void;
};

function DrivenModel(props: Props) {
  const gltf = useGLTF(TRANSPORT_VEHICLE_ASSETS[props.kind], DRACO_PATH);
  const object = useMemo(() => clone(gltf.scene), [gltf.scene]);
  const rig = useMemo(() => {
    const asset = discoverTransportVehicle(object, gltf.animations);
    const geometry = measureTransportGeometry(object, asset.wheels);
    const wheels = geometry.wheels.map((measurement, index) => {
      const node = asset.wheels[index]!;
      return { node, radius: measurement.radius, rest: node.quaternion.clone(), angle: 0 };
    });
    const pivots = asset.wheels.filter((wheel) => /^wheel_f/.test(wheel.name))
      .map((wheel) => wheel.parent)
      .filter((parent) => parent !== null && /^steer_pivot_/.test(parent.name));
    return {
      geometry,
      wheels,
      pivots: [...new Set(pivots)].map((node) => ({ node, rest: node.quaternion.clone() })),
      spin: new Quaternion(),
      steer: new Quaternion(),
      xAxis: new Vector3(1, 0, 0),
      yAxis: new Vector3(0, 1, 0),
    };
  }, [object, gltf.animations]);
  const motion = useRef(props.initialMotion);
  const carrier = useRef<Group>(null);
  const lean = useRef<Group>(null);

  useFrame((_, delta) => {
    if (!carrier.current || !lean.current) return;
    const before = motion.current;
    const config = { ...props.config, wheelbase: rig.geometry.wheelbase };
    const after = stepTransportMotion(before, props.readInput(), config, delta, props.canMove);
    const yawDelta = Math.atan2(Math.sin(after.yaw - before.yaw), Math.cos(after.yaw - before.yaw));
    const chord = Math.hypot(after.x - before.x, after.z - before.z);
    const distance = chord * (Math.abs(yawDelta) < 1e-8 ? 1 : yawDelta / (2 * Math.sin(yawDelta / 2)));
    const direction = Math.sign((before.speed + after.speed) / 2);
    for (const wheel of rig.wheels) {
      wheel.angle = (wheel.angle + direction * distance / wheel.radius) % (2 * Math.PI);
      wheel.node.quaternion.copy(wheel.rest).multiply(rig.spin.setFromAxisAngle(rig.xAxis, wheel.angle));
    }
    for (const pivot of rig.pivots) {
      pivot.node.quaternion.copy(pivot.rest).multiply(
        rig.steer.setFromAxisAngle(rig.yAxis, after.steering * config.maxSteeringAngle),
      );
    }
    carrier.current.position.set(after.x, 0, after.z);
    carrier.current.rotation.y = after.yaw;
    const dt = Math.min(delta, config.maxStepSeconds);
    lean.current.rotation.z = props.kind === "okada" && dt > 0
      ? transportLean(after.speed, yawDelta / dt, props.gravity, props.maxLeanAngle) * -1
      : 0;
    motion.current = after;
    props.onMotion?.(after);
  });

  return (
    <group ref={carrier} position={[props.initialMotion.x, 0, props.initialMotion.z]} rotation-y={props.initialMotion.yaw} dispose={null}>
      <group ref={lean}>
        <group position-y={-rig.geometry.bounds.min.y}>
          <primitive object={object} dispose={null} />
        </group>
      </group>
    </group>
  );
}

/** Local simulation only. Input and clearance are supplied by the owning world. */
export function DrivenTransportVehicle(props: Props) {
  return (
    <VenueSceneBoundary resetKey={props.kind} fallback={props.fallback} onError={() => props.onError?.()}>
      <Suspense fallback={props.fallback ?? null}>
        <DrivenModel key={props.kind} {...props} />
      </Suspense>
    </VenueSceneBoundary>
  );
}
