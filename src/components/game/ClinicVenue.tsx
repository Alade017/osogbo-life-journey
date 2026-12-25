import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { q } from "@/lib/game";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { parseSavedAppearance } from "@/game/character-animation";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import type { Appearance } from "@/game/avatar-appearance";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldSceneReady } from "@/components/3d/WorldSceneReady";
import { TierOneClinicScene } from "@/components/3d/TierOneClinicScene";
import { VenueVisitor } from "@/components/3d/VenueVisitor";
import { WorldCamera, WorldLighting } from "@/components/3d/WorldScene";
import { WORLD_PALETTE } from "@/components/3d/world-theme";
import { useClinicWalkthrough } from "@/hooks/use-clinic-walkthrough";
import { CLINIC_ROOM_APPROACH, CLINIC_SPAWN } from "@/game/clinic-navigation";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import type { ClinicVisit, ClinicVisitStatus } from "@/lib/clinic-visit";
import { ClinicVisitPanel } from "./ClinicVisitPanel";
import { ClinicFixtureSheet } from "./ClinicFixtureSheet";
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
  const walk = useClinicWalkthrough(slug);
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
  // The clinic stays on the inside view; the grounds toggle was removed with the other move-to controls.
  const exterior = false;
  const [room, setRoom] = useState("reception");
  const [openFixture, setOpenFixture] = useState<string | null>(null);
  const [visit, setVisit] = useState<ClinicVisit | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">("loading");
  const unavailable = useCallback(() => setStatus("fallback"), []);
  const ready = useCallback(
    () => setStatus((status) => (status === "loading" ? "ready" : status)),
    [],
  );
  useEffect(() => {
    if (walk.room) setRoom(walk.room);
  }, [walk.room]);
  useEffect(() => {
    const timer = window.setTimeout(
      () => setStatus((value) => (value === "loading" ? "fallback" : value)),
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
  const onStage = (stage: ClinicVisitStatus) => {
    const target =
      stage === "waiting"
        ? CLINIC_ROOM_APPROACH["waiting"]
        : stage === "examination"
          ? CLINIC_ROOM_APPROACH["exam"]
          : ["discharged", "cancelled"].includes(stage)
            ? CLINIC_SPAWN
            : null;
    if (target) walk.walkTo(target);
  };
  return (
    <section
      className={immersive ? "destination-venue-root" : "game-panel space-y-3 p-3 md:p-5"}
      aria-labelledby={heading}
    >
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
              aria-label="Interactive 3D clinic"
            >
              <WorldCamera
                width={exterior ? 34 : 24}
                depth={exterior ? 44 : 22}
                stage
                target={[0, 1.2, exterior ? 5 : 0]}
                zoom={1.65}
              />
              <WorldLighting size={44} />
              <TierOneClinicScene
                exterior={exterior}
                selectedRoom={room}
                onWalkTo={walk.walkTo}
                fixtures={venue.fixtures}
                selected={openFixture ?? ""}
                onSelect={setOpenFixture}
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
                  position={[-7.5, 0.06, -6]}
                  facing="south"
                  uniformColor={WORLD_PALETTE.linen}
                />
              )}
              <WorldSceneReady onReady={ready} />
            </WorldCanvas>
          </VenueSceneBoundary>
        )}
        {status === "loading" && (
          <div className="absolute inset-0 grid place-items-center bg-background/70">
            <WorldLoadingIndicator
              title="Opening the clinic"
              detail="Preparing the grounds and rooms…"
            />
          </div>
        )}
        {status === "fallback" && (
          <p role="note" className="p-4">
            The 3D scene is unavailable on this device. The clinic controls remain available below.
          </p>
        )}
      </div>
      <p role="status" className="text-sm text-muted-foreground">
        {walk.message}
      </p>
      <details data-venue-controls open={!immersive}>
        <summary>Clinic visits</summary>
        <div>
          <ClinicVisitPanel onStage={onStage} onVisit={setVisit} />
        </div>
      </details>
      <ClinicFixtureSheet
        open={openFixture !== null}
        onOpenChange={(next) => {
          if (!next) setOpenFixture(null);
        }}
        venueSlug={slug}
        fixture={venue.fixtures.find((item) => item.id === openFixture) ?? null}
      />
    </section>
  );
}
