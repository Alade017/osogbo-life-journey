import { WorldCamera } from "@/components/3d/WorldScene";
import { useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { useQuery } from "@tanstack/react-query";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import {
  OsunMallStreet3D,
  createStreetSim,
  startStreetWalk,
  type StreetSim,
} from "@/components/3d/OsunMallStreet3D";
import type { Appearance } from "@/game/avatar-appearance";
import type { WalkPoint } from "@/game/grid-walk-path";
import { InRideApp } from "@/components/game/inride/InRideApp";
import { useInRideTrips } from "@/components/game/inride/use-inride";
import { canWalkOnStreet, findStreetPath, nextDriverTarget } from "@/game/osun-mall-street-layout";
import { PRESENCE_HEARTBEAT_MS, reportMallZone } from "@/lib/osun-mall-presence";
import { q } from "@/lib/game";

/**
 * The street outside the Osun Mall. Walking and the scene are local. InRide is server-authoritative:
 * the offer, the driver's answer and the ride all live on the server (see InRideApp).
 */
export function OsunMallStreet({
  onEnterMall,
  accent,
}: {
  onEnterMall: () => void;
  accent: string;
}) {
  const sim = useRef<StreetSim>(createStreetSim());
  const [message, setMessage] = useState<string | null>(null);
  const [riderOpen, setRiderOpen] = useState(false);
  const { data: character } = useQuery(q.character());
  const { data: equipment } = useQuery(q.equipment());
  const playerEquipment = normalizeEquippedItems(equipment);

  const trips = useInRideTrips();
  const driverTrip =
    trips.data?.find(
      (trip) => trip.status === "driver_en_route" || trip.status === "driver_arrived",
    ) ?? null;
  const driverTripId = driverTrip?.id ?? null;
  const [riderTarget, setRiderTarget] = useState<WalkPoint | null>(null);
  useEffect(() => {
    // The InRide driver drives to where the visitor is standing, and follows once the visitor stops.
    // Without a ride in progress, the driver goes back to the stand.
    if (!driverTripId) {
      setRiderTarget(null);
      return undefined;
    }
    const timer = window.setInterval(() => {
      const visitor = sim.current.player;
      setRiderTarget((previous) =>
        nextDriverTarget(previous ?? [visitor.pos[0], visitor.pos[1]], visitor.pos, visitor.moving),
      );
    }, 250);
    return () => window.clearInterval(timer);
  }, [driverTripId]);

  useEffect(() => {
    // The visitor is on the street: report it now and then, so the server accepts rides from here.
    const report = () => {
      reportMallZone("street").catch(() => undefined);
    };
    report();
    const timer = window.setInterval(report, PRESENCE_HEARTBEAT_MS);
    return () => window.clearInterval(timer);
  }, []);

  const onWalk = (point: WalkPoint) => {
    if (!canWalkOnStreet(point)) {
      setMessage("You can't walk there.");
      return;
    }
    const path = findStreetPath(sim.current.player.pos, point);
    if (!path) {
      setMessage("No clear route there.");
      return;
    }
    setMessage(null);
    startStreetWalk(sim, path);
  };

  const playerAppearance = (character?.appearance as Appearance | undefined) ?? {};

  return (
    <section className="relative" aria-label="Osun Mall street">
      <div
        data-venue-viewport
        className="relative h-[calc(100dvh-7rem)] min-h-[24rem] overflow-hidden bg-muted"
      >
        <Canvas
          shadows
          frameloop="always"
          dpr={[1, 1.25]}
          gl={{ antialias: false, powerPreference: "low-power" }}

          aria-label="Street outside the Osun Mall. Tap the ground to walk, the door to go in, or the InRide button to order a ride."
        >
          <WorldCamera
            width={20}
            depth={12}
            stage
            target={[0, 1.2, -0.5]}
            zoom={1.4}
            horizontalOrbit
            verticalOrbit
            polarAngle={Math.PI / 3}
          />
          <OsunMallStreet3D
            sim={sim}
            playerAppearance={playerAppearance}
            playerEquipment={playerEquipment}
            playerGender={character?.gender ?? "nonbinary"}
            onWalk={onWalk}
            onEnterMall={onEnterMall}
            onRider={() => setRiderOpen(true)}
            riderTarget={riderTarget}
          />
        </Canvas>

        <div className="pointer-events-none absolute left-3 top-3 rounded-md bg-background/90 px-3 py-1 text-xs font-semibold">
          Outside the Osun Mall · Tap the door to go back in
        </div>

        <div className="absolute inset-x-3 bottom-3 flex flex-col items-center gap-2">
          {message && (
            <p
              role="status"
              className="pointer-events-none rounded-md bg-background/90 px-3 py-1 text-sm"
            >
              {message}
            </p>
          )}
          <button
            type="button"
            onClick={() => setRiderOpen((open) => !open)}
            className="rounded-lg border-2 px-4 py-2 text-sm font-bold"
            style={{ borderColor: accent, background: "var(--background, #fff)" }}
            aria-expanded={riderOpen}
          >
            InRide
          </button>
        </div>

        {riderOpen && (
          <div
            role="dialog"
            aria-label="InRide"
            className="absolute inset-x-3 top-12 max-h-[80%] overflow-y-auto rounded-lg border-2 border-edge bg-background/95 p-3 shadow-lg"
          >
            <div className="mb-2 flex justify-end">
              <button type="button" className="font-semibold" onClick={() => setRiderOpen(false)}>
                Close
              </button>
            </div>
            <InRideApp />
          </div>
        )}
      </div>
    </section>
  );
}
