import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { ClinicJoystick } from "./ClinicJoystick";
import { useQuery } from "@tanstack/react-query";
import { q } from "@/lib/game";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { parseSavedAppearance } from "@/game/character-animation";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import type { Appearance } from "@/game/avatar-appearance";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldSceneReady } from "@/components/3d/WorldSceneReady";
import { CommunityClinicScene } from "@/components/3d/CommunityClinicScene";
import { VenueVisitor } from "@/components/3d/VenueVisitor";
import { WorldCamera, WorldLighting } from "@/components/3d/WorldScene";
import { WORLD_PALETTE } from "@/components/3d/world-theme";
import { useClinicWalkthrough } from "@/hooks/use-clinic-walkthrough";
import {
  CLINIC_FIXTURE_ROOMS,
  CLINIC_ROOM_ACTIONS,
  CLINIC_ROOM_APPROACH,
  CLINIC_STABLE_APPROACH,
  CLINIC_ROOMS,
  CLINIC_SPAWN,
} from "@/game/community-clinic-layout";
import type { ClinicVisit, ClinicVisitStatus } from "@/lib/clinic-visit";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { ClinicVisitPanel } from "./ClinicVisitPanel";
import { VenueActivitiesSheet } from "./VenueActivitiesSheet";
import { VenueSceneBoundary } from "./VenueSceneBoundary";
import { WorldLoadingIndicator } from "./WorldLoadingIndicator";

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
  const { data: character } = useQuery(q.character());
  const { data: equipment } = useQuery(q.equipment());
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
  const [exterior, setExterior] = useState(false);
  const [room, setRoom] = useState("reception");
  const [fixture, setFixture] = useState("clinic-reception");
  const [activitiesOpen, setActivitiesOpen] = useState(false);
  const [visit, setVisit] = useState<ClinicVisit | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">("loading");

  const unavailable = useCallback(() => setStatus("fallback"), []);
  const ready = useCallback(
    () => setStatus((current) => (current === "loading" ? "ready" : current)),
    [],
  );
  const cancel = walk.cancel;
  const roomActions = CLINIC_ROOM_ACTIONS[room] ?? [];
  const selectedRoom = CLINIC_ROOMS.find((item) => item.id === room) ?? CLINIC_ROOMS[0]!;

  useEffect(() => {
    if (exterior) cancel();
  }, [exterior, cancel]);

  useEffect(() => {
    if (walk.room) setRoom(walk.room);
  }, [walk.room]);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setStatus((current) => (current === "loading" ? "fallback" : current)),
      5000,
    );
    return () => window.clearTimeout(timer);
  }, []);

  const staff =
    visit?.status === "examination"
      ? visit.assignedStaff
      : visit?.staff?.onDuty
        ? visit.staff
        : null;
  const staffPosition =
    visit?.status === "examination" ? ([-16.2, 0.06, -11] as const) : ([7, 0.06, -11] as const);

  const selectRoom = useCallback((roomId: string) => {
    setRoom(roomId);
  }, []);

  const selectFixture = useCallback(
    (fixtureId: string) => {
      setFixture(fixtureId);
      const roomId = CLINIC_FIXTURE_ROOMS[fixtureId];
      if (!roomId) return;
      setRoom(roomId);
      const target = CLINIC_ROOM_APPROACH[roomId];
      if (exterior) {
        setExterior(false);
        if (target) walk.walkTo(target);
      } else if (target) {
        walk.walkTo(target);
      }
      if ((CLINIC_ROOM_ACTIONS[roomId] ?? []).length > 0) setActivitiesOpen(true);
    },
    [exterior, walk.walkTo],
  );

  const chooseRoomFromControls = (roomId: string) => {
    setRoom(roomId);
    const target = CLINIC_ROOM_APPROACH[roomId];
    if (target) walk.walkTo(target);
  };

  const onStage = (stage: ClinicVisitStatus) => {
    const destination =
      stage === "waiting"
        ? { roomId: "patient-waiting", target: CLINIC_STABLE_APPROACH.waiting }
        : stage === "examination"
          ? { roomId: "doctor-consultation-1", target: CLINIC_STABLE_APPROACH.exam }
          : ["discharged", "cancelled"].includes(stage)
            ? { roomId: "reception", target: CLINIC_SPAWN }
            : null;
    if (!destination) return;
    setExterior(false);
    setRoom(destination.roomId);
    walk.walkTo(destination.target);
  };

  return (
    <section
      className={immersive ? "destination-venue-root" : "game-panel space-y-3 p-3 md:p-5"}
      aria-labelledby={heading}
    >
      <h2 id={heading} className="sr-only">
        {venue.name}
      </h2>

      <div
        data-venue-toolbar
        role="group"
        aria-label="Clinic view"
        className="flex flex-wrap gap-2"
      >
        <button
          type="button"
          aria-pressed={!exterior}
          onClick={() => setExterior(false)}
          className="rounded-full border border-edge bg-card px-3 py-3 text-sm aria-pressed:bg-primary aria-pressed:text-primary-foreground"
        >
          Interior cutaway
        </button>
        <button
          type="button"
          aria-pressed={exterior}
          onClick={() => setExterior(true)}
          className="rounded-full border border-edge bg-card px-3 py-3 text-sm aria-pressed:bg-primary aria-pressed:text-primary-foreground"
        >
          Clinic grounds
        </button>
      </div>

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
              aria-label="Interactive community clinic exterior and interior cutaway"
            >
              <WorldCamera
                width={exterior ? 68 : 48}
                depth={exterior ? 58 : 40}
                stage
                target={[0, 1.2, exterior ? 0 : 0]}
                zoom={exterior ? 1.02 : 1.08}
                distanceScale={exterior ? 0.78 : 0.66}
                // The camera follows the player by default; players can still rotate and zoom.
                follow={exterior ? undefined : [walk.position[0], 1.2, walk.position[1]]}
                horizontalOrbit={!exterior}
                headingRef={headingRef}
              />
              <WorldLighting size={64} />
              <CommunityClinicScene
                exterior={exterior}
                selectedRoom={room}
                onRoomSelect={selectRoom}
                onWalkTo={walk.walkTo}
                fixtures={venue.fixtures}
                selectedFixture={fixture}
                onSelectFixture={selectFixture}
              />
              {!exterior && character && (
                <WorldCharacter
                  name={character.name}
                  gender={character.gender}
                  appearance={appearance}
                  equipment={playerEquipment}
                  position={[walk.position[0], 0.06, walk.position[1]]}
                  facing={walk.facing}
                  animation={walk.walking ? "walk" : "idle"}
                />
              )}
              {!exterior && staff && (
                <VenueVisitor
                  position={staffPosition}
                  facing="south"
                  uniformColor={WORLD_PALETTE.linen}
                />
              )}
              <WorldSceneReady onReady={ready} />
            </WorldCanvas>
          </VenueSceneBoundary>
        )}
        {status !== "fallback" && !exterior && !activitiesOpen && !walk.walking && (
          <ClinicJoystick onChange={walk.drive} />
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
            The 3D scene is unavailable on this device. Clinic visits and mapped activities remain
            available below.
          </p>
        )}

        {!exterior && (
          <div className="absolute inset-x-3 bottom-3 z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-edge bg-background/90 p-2 shadow-lg">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{selectedRoom.name}</p>
              <p className="truncate text-xs text-muted-foreground">{selectedRoom.description}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {roomActions.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActivitiesOpen(true)}
                  className="rounded-full border border-edge bg-card px-3 py-2 text-xs font-semibold"
                >
                  Room activities
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setExterior(false);
                  setRoom("reception");
                  walk.walkTo(CLINIC_STABLE_APPROACH.reception);
                }}
                className="rounded-full border border-edge bg-card px-3 py-2 text-xs font-semibold"
              >
                Go to reception
              </button>
            </div>
          </div>
        )}
      </div>

      <p role="status" className="text-sm text-muted-foreground">
        {walk.message}
      </p>

      <details data-venue-controls open={!immersive}>
        <summary>Clinic rooms & patient services</summary>
        <div className="space-y-3">
          {!exterior && (
            <>
              <div role="group" aria-label="Clinic rooms" className="flex flex-wrap gap-2">
                {CLINIC_ROOMS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={room === item.id}
                    onClick={() => chooseRoomFromControls(item.id)}
                    className="rounded-full border border-edge bg-card px-3 py-2 text-sm aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                  >
                    {item.name}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => walk.walkTo(CLINIC_SPAWN)}
                  className="rounded-full border border-edge bg-card px-3 py-2 text-sm"
                >
                  Return to entrance
                </button>
              </div>
              <p className="text-sm text-muted-foreground">{selectedRoom.description}</p>
            </>
          )}

          <div data-clinic-visit>
            <ClinicVisitPanel onStage={onStage} onVisit={setVisit} />
          </div>
        </div>
      </details>

      <VenueActivitiesSheet
        open={activitiesOpen}
        onOpenChange={setActivitiesOpen}
        landmarkId="community-clinic"
        actionIds={roomActions}
      />
    </section>
  );
}
