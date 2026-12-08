import { useEffect, useMemo } from "react";
import { useAnimations, useGLTF } from "@react-three/drei";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { DRACO_PATH } from "@/types/models";
import {
  discoverTransportVehicle,
  TRANSPORT_VEHICLE_ASSETS,
  type TransportVehicleKind,
} from "@/game/transport-vehicle-assets";

export function TransportVehicleModel({
  kind,
  rolling = false,
}: {
  kind: TransportVehicleKind;
  rolling?: boolean;
}) {
  const gltf = useGLTF(TRANSPORT_VEHICLE_ASSETS[kind], DRACO_PATH);
  const object = useMemo(() => clone(gltf.scene), [gltf.scene]);
  const asset = useMemo(
    () => discoverTransportVehicle(object, gltf.animations),
    [object, gltf.animations],
  );
  const { actions } = useAnimations(gltf.animations, object);

  useEffect(() => {
    const action = actions[asset.clips.get("wheel_roll_cycle")!.name];
    if (!action || !rolling) return;
    action.reset().play();
    return () => {
      action.stop();
    };
  }, [actions, asset, rolling]);

  return <primitive object={object} dispose={null} />;
}
