import { Suspense, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { PerspectiveCamera, type Group, type Object3D } from "three";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import type { AvatarEquipment } from "@/components/game/Avatar";
import type { Appearance } from "@/game/avatar-appearance";
import { inRideProgress, type InRideStatus, type InRideTrip } from "@/game/inride";
import {
  INRIDE_DESTINATION_X,
  INRIDE_DRIVER_SEAT,
  INRIDE_HEADING,
  INRIDE_PICKUP_X,
  INRIDE_REAR_SEAT,
  INRIDE_WAIT_Z,
  inRidePose,
  inRiderStandPoint,
} from "@/game/inride-motion";

const MODEL_PATH = "/models/inride/inride-sedan.glb";
/** Radius of the sedan's wheels in model units, used to roll the wheels with the distance driven. */
const WHEEL_RADIUS = 0.35;
/** How far the rider's door swings open, in radians. */
const DOOR_OPEN_ANGLE = 1.2;
/** Seat height above the ground, in model units, so the seated characters sit on the cushions. */
const SEAT_HEIGHT = 0.2;
/** Camera height, distance from the street, and the height it looks at. Negative z is the passenger side. */
const CAMERA_HEIGHT = 1.9;
const CAMERA_Z = -7.5;
const LOOK_HEIGHT = 0.9;
const DOOR_NAME = "door_rl";
const WHEEL_NAMES = ["wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr"];

useGLTF.preload(MODEL_PATH);

/** The rider's own character, as the rest of the game draws it. */
export type RideRider = {
  name: string;
  gender: string;
  appearance: Appearance;
  equipment: readonly AvatarEquipment[];
};

const DRIVER_NAME = "Driver";

/** A small 3D view of the ride: the driver drives the car to the rider, who walks over and sits in the rear seat. */
export function InRideScene({ trip, rider }: { trip: InRideTrip | null; rider: RideRider }) {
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
          <RideWorld trip={trip} rider={rider} />
        </Suspense>
      </WorldCanvas>
    </div>
  );
}

function RideWorld({ trip, rider }: { trip: InRideTrip | null; rider: RideRider }) {
  const { scene } = useGLTF(MODEL_PATH);
  const carRef = useRef<Group>(null);
  const wheelsRef = useRef<Object3D[]>([]);
  const wheelSpin = useRef(0);
  const doorRef = useRef<Object3D | null>(null);
  const doorAngle = useRef(0);
  const lastCarX = useRef<number | null>(null);
  const cameraX = useRef(INRIDE_PICKUP_X);

  useFrame((state, delta) => {
    if (!wheelsRef.current.length) {
      wheelsRef.current = WHEEL_NAMES.map((name) => scene.getObjectByName(name)).filter(
        (node): node is Object3D => node !== undefined,
      );
      doorRef.current = scene.getObjectByName(DOOR_NAME) ?? null;
    }

    const pose = inRidePose(trip?.status ?? null, trip ? inRideProgress(trip, Date.now()) : 0);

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

    // The rider's rear-left door swings outward on its front-edge hinge. Outward is negative rotation.
    const door = doorRef.current;
    if (door) {
      const target = pose.doorOpen ? -DOOR_OPEN_ANGLE : 0;
      doorAngle.current += (target - doorAngle.current) * Math.min(1, delta * 6);
      door.rotation.y = doorAngle.current;
    }

    // The camera follows the car, and stays on the pickup point before a driver is assigned.
    const focusX = pose.carVisible ? pose.carX : INRIDE_PICKUP_X;
    cameraX.current += (focusX - cameraX.current) * Math.min(1, delta * 3);
    state.camera.position.set(cameraX.current, CAMERA_HEIGHT, CAMERA_Z);
    state.camera.lookAt(cameraX.current, LOOK_HEIGHT, 0);
  });

  // The car only moves on the frame loop, so the stand point uses the car's stopped position.
  // Before a ride, the rider waits at the pickup point; there is no car until a driver accepts.
  const status = trip?.status ?? "searching";
  const stand = inRiderStandPoint(status, carStopX(status));
  const riderInside = trip?.status === "riding";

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

      <Marker x={INRIDE_PICKUP_X} color="#f5b301" />
      <Marker x={INRIDE_DESTINATION_X} color="#2fb35b" />

      <group ref={carRef} rotation={[0, INRIDE_HEADING, 0]}>
        <primitive object={scene} />
        {/* The driver is seated in the car, so they move with it. */}
        <WorldCharacter
          name={DRIVER_NAME}
          gender="male"
          appearance={{}}
          position={[INRIDE_DRIVER_SEAT.x, SEAT_HEIGHT, INRIDE_DRIVER_SEAT.z]}
          facing="south"
          taskPose="sit"
        />
        {riderInside && (
          <WorldCharacter
            name={rider.name}
            gender={rider.gender}
            appearance={rider.appearance}
            equipment={rider.equipment}
            position={[INRIDE_REAR_SEAT.x, SEAT_HEIGHT, INRIDE_REAR_SEAT.z]}
            facing="south"
            taskPose="sit"
          />
        )}
      </group>

      {stand && !riderInside && (
        <WorldCharacter
          name={rider.name}
          gender={rider.gender}
          appearance={rider.appearance}
          equipment={rider.equipment}
          position={[stand.x, 0, stand.z]}
          facing={stand.facing}
          animation="idle"
        />
      )}
    </>
  );
}

/** The x position the car stops at for each status: the pickup, the destination, or elsewhere in transit. */
function carStopX(status: InRideStatus): number {
  return status === "completed" ? INRIDE_DESTINATION_X : INRIDE_PICKUP_X;
}

function Marker({ x, color }: { x: number; color: string }) {
  return (
    <mesh position={[x, 0.03, INRIDE_WAIT_Z]} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[0.45, 24]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}
