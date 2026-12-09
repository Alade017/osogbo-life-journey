import { Suspense, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { PerspectiveCamera, type Group, type Object3D } from "three";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { inRideProgress, type InRideTrip } from "@/game/inride";
import {
  INRIDE_DESTINATION_X,
  INRIDE_DOOR_OFFSET_X,
  INRIDE_HEADING,
  INRIDE_PICKUP_X,
  INRIDE_RIDER_SIDE_Z,
  inRidePose,
} from "@/game/inride-motion";

const MODEL_PATH = "/models/inride/inride-sedan.glb";
/** Radius of the sedan's wheels in model units, used to roll the wheels with the distance driven. */
const WHEEL_RADIUS = 0.35;
/** Angle the front-left passenger door swings open, in radians. */
const DOOR_OPEN_ANGLE = 1.05;
/** Camera height, distance behind the car, and the height it looks at. */
const CAMERA_HEIGHT = 1.9;
/** Negative z puts the camera on the passenger side, where the rider stands and the door opens. */
const CAMERA_Z = -7.5;
const LOOK_HEIGHT = 0.9;
const WHEEL_NAMES = ["wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr"];

useGLTF.preload(MODEL_PATH);

/** A small 3D view of the ride: the sedan drives to the rider, carries them, and stops at the destination. */
export function InRideScene({ trip }: { trip: InRideTrip }) {
  const camera = useMemo(() => {
    const created = new PerspectiveCamera(36, 1, 0.1, 200);
    created.position.set(INRIDE_PICKUP_X, CAMERA_HEIGHT, CAMERA_Z);
    created.lookAt(INRIDE_PICKUP_X, LOOK_HEIGHT, 0);
    return created;
  }, []);
  return (
    <div role="img" aria-label="Ride map" className="h-44 w-full overflow-hidden rounded-md">
      <WorldCanvas
        persistent={false}
        frameloop="always"
        dpr={[1, 1.5]}
        gl={{ antialias: true }}
        camera={camera}
        fallback={<p className="p-3 text-sm">WebGL is unavailable.</p>}
      >
        <Suspense fallback={null}>
          <RideWorld trip={trip} />
        </Suspense>
      </WorldCanvas>
    </div>
  );
}

function RideWorld({ trip }: { trip: InRideTrip }) {
  const { scene } = useGLTF(MODEL_PATH);
  const carRef = useRef<Group>(null);
  const riderRef = useRef<Group>(null);
  const wheelsRef = useRef<Object3D[]>([]);
  const doorRef = useRef<Object3D | null>(null);
  const doorAngle = useRef(0);
  const wheelSpin = useRef(0);
  const lastCarX = useRef<number | null>(null);
  const cameraX = useRef(INRIDE_PICKUP_X);

  useFrame((state, delta) => {
    if (!wheelsRef.current.length) {
      wheelsRef.current = WHEEL_NAMES.map((name) => scene.getObjectByName(name)).filter(
        (node): node is Object3D => node !== undefined,
      );
      doorRef.current = scene.getObjectByName("door_fl") ?? null;
    }

    const pose = inRidePose(trip.status, inRideProgress(trip, Date.now()));

    const car = carRef.current;
    if (car) {
      car.visible = pose.carVisible;
      car.position.x = pose.carX;
      if (lastCarX.current !== null && pose.moving) {
        wheelSpin.current += (pose.carX - lastCarX.current) / WHEEL_RADIUS;
      }
      for (const wheel of wheelsRef.current) wheel.rotation.x = wheelSpin.current;
      lastCarX.current = pose.carX;
    }

    const door = doorRef.current;
    if (door) {
      const target = pose.doorOpen ? DOOR_OPEN_ANGLE : 0;
      doorAngle.current += (target - doorAngle.current) * Math.min(1, delta * 6);
      door.rotation.y = doorAngle.current;
    }

    const rider = riderRef.current;
    if (rider) {
      rider.visible = pose.rider !== "inside";
      rider.position.x =
        (pose.rider === "destination" ? INRIDE_DESTINATION_X : INRIDE_PICKUP_X) +
        INRIDE_DOOR_OFFSET_X;
    }

    // The camera follows the car, and stays on the pickup point before a driver is assigned.
    const focusX = pose.carVisible ? pose.carX : INRIDE_PICKUP_X;
    cameraX.current += (focusX - cameraX.current) * Math.min(1, delta * 3);
    state.camera.position.set(cameraX.current, CAMERA_HEIGHT, CAMERA_Z);
    state.camera.lookAt(cameraX.current, LOOK_HEIGHT, 0);
  });

  return (
    <>
      <color attach="background" args={["#bfe3f5"]} />
      <ambientLight intensity={0.8} />
      <directionalLight position={[6, 10, 6]} intensity={1.1} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <planeGeometry args={[220, 60]} />
        <meshStandardMaterial color="#8fbf7a" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[220, 9]} />
        <meshStandardMaterial color="#3a3f47" />
      </mesh>
      {[-100, -90, -80, -70, -60, -50, -40, -30, -20, -10, 0, 10, 20, 30, 40, 50, 60, 70, 80].map(
        (x) => (
          <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.01, 0]}>
            <planeGeometry args={[4, 0.18]} />
            <meshStandardMaterial color="#f4f1e8" />
          </mesh>
        ),
      )}

      <Marker x={INRIDE_PICKUP_X + INRIDE_DOOR_OFFSET_X} color="#f5b301" />
      <Marker x={INRIDE_DESTINATION_X + INRIDE_DOOR_OFFSET_X} color="#2fb35b" />

      <group ref={carRef} rotation={[0, INRIDE_HEADING, 0]}>
        <primitive object={scene} />
      </group>

      <group
        ref={riderRef}
        position={[INRIDE_PICKUP_X + INRIDE_DOOR_OFFSET_X, 0, INRIDE_RIDER_SIDE_Z]}
      >
        <mesh position={[0, 0.55, 0]}>
          <capsuleGeometry args={[0.22, 0.6, 4, 8]} />
          <meshStandardMaterial color="#1f4e79" />
        </mesh>
        <mesh position={[0, 1.2, 0]}>
          <sphereGeometry args={[0.2, 12, 10]} />
          <meshStandardMaterial color="#c68642" />
        </mesh>
      </group>
    </>
  );
}

function Marker({ x, color }: { x: number; color: string }) {
  return (
    <mesh position={[x, 0.03, INRIDE_RIDER_SIDE_Z]} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[0.45, 24]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}
