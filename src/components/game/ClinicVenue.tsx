import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { ClinicJoystick } from "./ClinicJoystick";
import { useQuery } from "@tanstack/react-query";
import { q, rpc } from "@/lib/game";
import { toast } from "sonner";
import { PersonStanding } from "lucide-react";
import { isClinicOutside } from "@/game/clinic-navigation";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { parseSavedAppearance } from "@/game/character-animation";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { VenueTripPanel } from "@/components/game/trip/VenueTripPanel";
import { useOwnsCar } from "@/hooks/use-owns-car";
import { TRAVEL_MODES, allowedTravelModes } from "@/lib/transport-service";
import type { Appearance } from "@/game/avatar-appearance";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldSceneReady } from "@/components/3d/WorldSceneReady";
import { CommunityClinicScene } from "@/components/3d/CommunityClinicScene";
import { WorldCamera } from "@/components/3d/WorldScene";
import { VenueDaylightLighting, venueDaylightAt } from "@/components/3d/VenueDaylight";
import { useTradingClock } from "@/hooks/use-world-clock";
import { WORLD_PALETTE } from "@/components/3d/world-theme";
import { useClinicWalkthrough } from "@/hooks/use-clinic-walkthrough";
import { CLINIC_FIXTURE_ANCHORS } from "@/game/clinic-furniture";
import { CLINIC_FIXTURE_ROOMS, CLINIC_ROOMS, CLINIC_SCALE } from "@/game/community-clinic-layout";
import { ClinicFurnitureSheet } from "./ClinicFurnitureSheet";
import { clinicAccidentQuery, clinicInjuredLookQuery } from "@/lib/clinic-accident";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { VenueSceneBoundary } from "./VenueSceneBoundary";
import { WorldLoadingIndicator } from "./WorldLoadingIndicator";

/*
 * Camera distance on a phone (about 0.51 wide to tall) is set by the framed width, so these values
 * are chosen to land the camera about 10 m behind the player inside and about 23 m outside. The
 * character then stands roughly a fifth of the screen tall inside and a tenth outside.
 */
/** Inside: a close, character-following frame on the interior. */
const CLINIC_INSIDE_FRAME = { width: 4.9, depth: 4.9, distanceScale: 1.1, polar: 0.95 } as const;
/** Outside: a wider follow frame that shows the roof and the yard around the player. */
const CLINIC_OUTSIDE_FRAME = { width: 5.8, depth: 5.8, distanceScale: 1.6, polar: 1.1 } as const;
/**
 * Above: an overhead view of the whole clinic and its yard. It does not follow the player and
 * sits at 45 degrees, like a dollhouse. Interior walls and roof follow the same cutaway rules.
 */
const CLINIC_ABOVE_FRAME = {
  // A fixed world-unit frame, not tied to CLINIC_SCALE: the clinic sits at about half the frame
  // width so the yard, roads and neighbouring blocks show around it.
  width: 56,
  depth: 49,
  distanceScale: 0.7,
  polar: Math.PI / 4,
} as const;

export function ClinicVenue({
  slug,
  locationName,
  immersive = false,
}: {
  slug: string;
  locationName: string;
  immersive?: boolean | undefined;
}) {
  // The camera heading lets joystick directions follow what the player sees.
  const headingRef = useRef(0);
  const walk = useClinicWalkthrough(slug, headingRef);
  // The city clock drives the sun, sky, lamps and lit windows (the same clock as the header).
  const clock = useTradingClock();
  const daylight = venueDaylightAt(clock.hour, clock.minute);
  const { data: character } = useQuery(q.character());
  const { data: ownsCar = false } = useOwnsCar(character?.id);
  const { data: equipment } = useQuery(q.equipment());
  // A clinic accident is happening while this is set; it is checked on the server every few seconds.
  const { data: accident } = useQuery(clinicAccidentQuery(character?.id));
  const accidentActive = !!accident;
  const accidentStartedAt = accident ? Date.parse(accident.startsAt) : null;
  const { data: injured } = useQuery(clinicInjuredLookQuery(accidentActive));
  const playerEquipment = useMemo(() => normalizeEquippedItems(equipment), [equipment]);
  const rawAppearance = character?.appearance;
  const appearance = useMemo(
    () =>
      rawAppearance && typeof rawAppearance === "object" && !Array.isArray(rawAppearance)
        ? (rawAppearance as Appearance)
        : parseSavedAppearance(rawAppearance),
    [rawAppearance],
  );
  const venue = getLocationVenueDesign(slug, locationName);
  const heading = useId();
  const [room, setRoom] = useState("reception");
  const [fixture, setFixture] = useState("clinic-reception");
  const [openFurniture, setOpenFurniture] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">("loading");

  const unavailable = useCallback(() => setStatus("fallback"), []);
  const ready = useCallback(
    () => setStatus((current) => (current === "loading" ? "ready" : current)),
    [],
  );
  useEffect(() => {
    if (walk.room) setRoom(walk.room);
  }, [walk.room]);

  // Running costs energy: the server charges 1 point per full 30 seconds, so seconds that do not
  // complete a block carry over to the next run rather than being lost.
  const runActive = walk.running && (walk.steering || walk.walking);
  const outside = isClinicOutside(walk.position);
  const [cameraView, setCameraView] = useState<"follow" | "above">("follow");
  const aboveView = cameraView === "above";
  const frame = aboveView
    ? CLINIC_ABOVE_FRAME
    : outside
      ? CLINIC_OUTSIDE_FRAME
      : CLINIC_INSIDE_FRAME;
  const runRemainder = useRef(0);
  useEffect(() => {
    if (!runActive) return;
    const timer = window.setInterval(() => {
      runRemainder.current += 1;
      if (runRemainder.current < 30) return;
      runRemainder.current -= 30;
      rpc
        .runEnergyCost({ seconds: 30, requestId: crypto.randomUUID() })
        .catch(() => toast.error("Running energy could not be saved. Try again."));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [runActive]);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setStatus((current) => (current === "loading" ? "fallback" : current)),
      5000,
    );
    return () => window.clearTimeout(timer);
  }, []);

  const selectRoom = useCallback((roomId: string) => {
    setRoom(roomId);
  }, []);

  // Tapping a piece of furniture selects its area and opens its actions sheet.
  const tapFurniture = useCallback((fixtureId: string) => {
    setFixture(fixtureId);
    const roomId = CLINIC_FIXTURE_ROOMS[fixtureId];
    if (roomId) setRoom(roomId);
    setOpenFurniture(fixtureId);
  }, []);
  const closeFurniture = useCallback(() => setOpenFurniture(null), []);

  return (
    <section
      className={immersive ? "destination-venue-root" : "game-panel space-y-3 p-3 md:p-5"}
      aria-labelledby={heading}
    >
      <h2 id={heading} className="sr-only">
        {venue.name}
      </h2>

      <div
        data-venue-viewport
        className="relative h-[55svh] min-h-72 overflow-hidden rounded-lg border border-edge bg-muted"
      >
        {status !== "fallback" && (
          <VenueSceneBoundary resetKey={slug} onError={unavailable}>
            <WorldCanvas
              onSceneError={unavailable}
              shadows="percentage"
              frameloop="demand"
              dpr={[1, 1.25]}
              gl={{ antialias: false, powerPreference: "low-power" }}
              fallback={<p className="p-4">WebGL is unavailable. Use the clinic controls below.</p>}
              aria-label="Interactive community clinic and grounds"
            >
              {/* The camera follows the player both inside and outside, from a close third-person
                  angle. Inside is the tighter frame; outside pulls back to show the roof and yard. */}
              <WorldCamera
                width={frame.width}
                depth={frame.depth}
                stage
                target={[0, 1.2, 0]}
                zoom={1.08}
                polarAngle={frame.polar}
                distanceScale={frame.distanceScale}
                scaleDistanceLimits
                follow={
                  aboveView
                    ? undefined
                    : [walk.position[0] * CLINIC_SCALE, 1.2, walk.position[1] * CLINIC_SCALE]
                }
                horizontalOrbit={!aboveView}
                autoAlign={!aboveView}
                travelling={walk.walking || walk.steering}
                travelYaw={walk.steering ? walk.steerYaw : walk.yaw}
                headingRef={headingRef}
              />
              <VenueDaylightLighting hour={clock.hour} minute={clock.minute} size={64} />
              <CommunityClinicScene
                actors={[walk.position]}
                isNight={daylight.isNight}
                outside={outside}
                selectedRoom={room}
                onRoomSelect={selectRoom}
                onWalkTo={(point) => {
                  // A floor walk that ends beside the selected furniture finishes facing it.
                  const anchor = CLINIC_FIXTURE_ANCHORS[fixture];
                  const near =
                    anchor && Math.hypot(point[0] - anchor[0], point[1] - anchor[1]) <= 4;
                  walk.walkTo(point, near ? anchor : undefined);
                }}
                fixtures={venue.fixtures}
                selectedFixture={fixture}
                onSelectFixture={tapFurniture}
                accidentActive={accidentActive}
                accidentStartedAt={accidentStartedAt}
                injured={injured ?? null}
              />
              {character && (
                <WorldCharacter
                  name={character.name}
                  gender={character.gender}
                  appearance={appearance}
                  equipment={playerEquipment}
                  position={[
                    walk.position[0] * CLINIC_SCALE,
                    0.06,
                    walk.position[1] * CLINIC_SCALE,
                  ]}
                  facing={walk.facing}
                  animation={walk.walking || walk.steering ? "walk" : "idle"}
                  yaw={
                    walk.steering
                      ? walk.steerYaw
                      : walk.walking
                        ? walk.yaw
                        : (walk.arrivalYaw ?? undefined)
                  }
                  running={runActive}
                />
              )}
              <WorldSceneReady onReady={ready} />
            </WorldCanvas>
          </VenueSceneBoundary>
        )}
        {status !== "fallback" && !walk.walking && <ClinicJoystick onChange={walk.drive} />}
        {openFurniture && (
          <ClinicFurnitureSheet
            fixtureId={openFurniture}
            label={venue.fixtures.find((item) => item.id === openFurniture)?.label ?? "Furniture"}
            accidentActive={accidentActive}
            onClose={closeFurniture}
          />
        )}
        {status !== "fallback" && (
          <div role="group" aria-label="Camera view" className="clinic-camera-views">
            <button
              type="button"
              aria-label="Follow the character"
              title="Follow"
              aria-pressed={!aboveView}
              onClick={() => setCameraView("follow")}
            >
              <span aria-hidden="true">🧍</span>
            </button>
            <button
              type="button"
              aria-label="Overhead view"
              title="Above"
              aria-pressed={aboveView}
              onClick={() => setCameraView("above")}
            >
              <span aria-hidden="true">🗺️</span>
            </button>
          </div>
        )}
        {status !== "fallback" && !walk.walking && (
          <button
            type="button"
            className="clinic-run-toggle"
            aria-label="Run"
            aria-pressed={walk.running}
            data-active={walk.running ? "true" : undefined}
            onClick={() => {
              if (!isClinicOutside(walk.position)) {
                toast("Running is only available outside.");
                return;
              }
              walk.setRunning(!walk.running);
            }}
          >
            <PersonStanding aria-hidden="true" size={18} />
          </button>
        )}

        {status === "loading" && (
          <div className="absolute inset-0 grid place-items-center bg-background/70">
            <WorldLoadingIndicator
              title="Opening the community clinic"
              detail="Preparing the compound and clinical rooms…"
            />
          </div>
        )}
        {status === "fallback" && (
          <p role="note" className="p-4">
            The 3D scene is unavailable on this device. Travel remains available below.
          </p>
        )}
      </div>

      <VenueTripPanel
        currentSlug={slug}
        venueName={venue.name}
        district={locationName}
        modes={allowedTravelModes(TRAVEL_MODES, ownsCar)}
        renderCharacter={(pose) =>
          character ? (
            <WorldCharacter
              name={character.name}
              gender={character.gender}
              appearance={appearance}
              equipment={playerEquipment}
              position={pose.position}
              yaw={pose.yaw}
              animation={pose.animation}
              running={pose.running}
            />
          ) : null
        }
      />

      <p role="status" className="text-sm text-muted-foreground">
        {walk.message}
      </p>
    </section>
  );
}
