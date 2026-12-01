import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { q } from "@/lib/game";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { parseSavedAppearance } from "@/game/character-animation";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import type { Appearance } from "@/game/avatar-appearance";
import { Link } from "@tanstack/react-router";
import { SceneInteractionOverlay } from "@/components/3d/SceneInteractionOverlay";
import { ContextualVenueControls, useContextualVenueTarget, type ContextualVenueTarget } from "./ContextualVenueControls";
import { CAMPUS_ROOM_ENTRY, campusEntrance } from "@/game/campus-navigation";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldSceneReady } from "@/components/3d/WorldSceneReady";
import { SchoolCampusScene } from "@/components/3d/SchoolCampusScene";
import { WorldCamera, WorldLighting } from "@/components/3d/WorldScene";
import { CAMPUS_AREAS, campusArea } from "@/game/school-campus";
import { useCampusWalkthrough } from "@/hooks/use-campus-walkthrough";
import { VenueSceneBoundary } from "./VenueSceneBoundary";
import { WorldLoadingIndicator } from "./WorldLoadingIndicator";

/** Local scene tour. Education eligibility, fees and completion stay in education RPCs. */
export function SchoolCampusVenue({
  slug,
  locationName,
  immersive = false,
}: {
  slug: string;
  locationName: string;
  immersive?: boolean | undefined;
}) {
  const walk = useCampusWalkthrough(slug);
  const interaction = useContextualVenueTarget();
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
  const area = campusArea(walk.area);
  const heading = useId();
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">("loading");
  const unavailable = useCallback(() => setStatus("fallback"), []);
  const ready = useCallback(
    () => setStatus((status) => (status === "loading" ? "ready" : status)),
    [],
  );
  useEffect(() => {
    const timer = window.setTimeout(
      () => setStatus((previous) => (previous === "loading" ? "fallback" : previous)),
      5000,
    );
    return () => window.clearTimeout(timer);
  }, []);
  const targets: ContextualVenueTarget[] = CAMPUS_AREAS.filter((item) => item.id !== walk.area).map((item) => ({
    id: item.id, label: item.id === "courtyard" ? "Return to campus grounds" : "Enter " + item.name,
    point: walk.area === "courtyard" ? campusEntrance(item.id) : CAMPUS_ROOM_ENTRY,
    run: () => { interaction.clear(); void walk.selectArea(item.id); },
  }));
  const active = interaction.resolve(walk.area === "courtyard" ? targets : targets.filter((item) => item.id === "courtyard"),
    [walk.position[0],walk.position[2]], walk.walking || walk.entering || status !== "ready");
  return (
    <section
      className={immersive ? "destination-venue-root" : "game-panel space-y-3 p-3 md:p-5"}
      aria-labelledby={heading}
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm text-muted-foreground">{locationName}</p>
          <h2 id={heading} className="text-xl font-bold">
            {area.name}
          </h2>
        </div>
        <Link
          to="/education"
          className="rounded-lg border border-edge bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"
        >
          View courses
        </Link>
      </header>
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
              fallback={<p className="p-4">WebGL is unavailable. Use the campus controls below.</p>}
              aria-label="Interactive 3D school campus"
            >
              <WorldCamera
                width={area.width}
                depth={area.depth}
                stage
                target={[0, 1.2, 0]}
                zoom={1.35}
              />
              <WorldLighting size={Math.max(area.width, area.depth)} />
              <SchoolCampusScene
                area={walk.area}
                onAreaSelect={(id) => {
                  if (!walk.entering && !walk.walking) interaction.select(id);
                }}
                onWalkTo={(point) => {
                  interaction.clear();
                  void walk.walkTo(point);
                }}
              />
              {active && <SceneInteractionOverlay position={[active.point[0],2,active.point[1]]}
                targetId={active.id} targetLabel={active.label}
                actions={[{id:active.id,label:active.label,onSelect:active.run}]}
                onDismiss={()=>interaction.dismiss(active.id)} />}
              {character && (
                <WorldCharacter
                  name={character.name}
                  gender={character.gender}
                  appearance={appearance}
                  equipment={playerEquipment}
                  position={walk.position}
                  facing={walk.facing}
                  animation={walk.walking ? "walk" : "idle"}
                />
              )}
              <WorldSceneReady onReady={ready} />
            </WorldCanvas>
          </VenueSceneBoundary>
        )}
        {status === "loading" && (
          <div className="absolute inset-0 grid place-items-center bg-background/70">
            <WorldLoadingIndicator title="Opening the campus" detail="Preparing the grounds…" />
          </div>
        )}
        {status === "fallback" && (
          <p role="note" className="p-4">
            The 3D scene is unavailable on this device. Campus areas and courses remain available
            below.
          </p>
        )}
      </div>
      <ContextualVenueControls targets={targets} interaction={interaction}
        disabled={walk.entering || walk.walking} status={walk.message} failed={status === "fallback"} />
      <p className="text-sm">{area.detail}</p>
    </section>
  );
}
