import { useCallback, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { q } from "@/lib/game";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import { useRenderQuality } from "@/hooks/use-render-quality";
import { WORLD_RENDER_QUALITY } from "@/components/3d/render-quality";
import { SceneInteractionOverlay } from "@/components/3d/SceneInteractionOverlay";
import { ContextualVenueControls, useContextualVenueTarget, type ContextualVenueTarget } from "./ContextualVenueControls";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCamera, WorldLighting } from "@/components/3d/WorldScene";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { WorkplaceScene } from "@/components/3d/WorkplaceScene";
import { WORKPLACE_LAYOUT } from "@/game/workplace-layout";
import { workplaceNavigation, workplaceSpawn } from "@/game/workplace-navigation";
import type { WalkPoint } from "@/game/grid-walk-path";
import { useHouseMovement } from "@/hooks/use-house-movement";
import type { LocationVenueDesign, VenueFixture } from "@/lib/location-venue-designs";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

export default function HarvestTechHubVenue({ venue }: { venue: LocationVenueDesign }) {
  const { data: character } = useQuery(q.character());
  const { data: equipment } = useQuery(q.equipment());
  const quality = WORLD_RENDER_QUALITY[useRenderQuality()];
  const outfit = useMemo(() => normalizeEquippedItems(equipment), [equipment]);
  const raw = character?.appearance;
  const appearance = useMemo(
    () =>
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as Appearance)
        : parseSavedAppearance(raw),
    [raw],
  );
  const walker = useHouseMovement(venue.name, [workplaceSpawn[0], 0.06, workplaceSpawn[1]]);
  const navigation = useMemo(() => workplaceNavigation(venue.fixtures), [venue.fixtures]);
  const interaction = useContextualVenueTarget();
  const [station, setStation] = useState<VenueFixture | null>(null);
  const [selected, setSelected] = useState("");
  const [message, setMessage] = useState("Tap the floor to walk or choose a station.");
  const [failed, setFailed] = useState(false);
  const request = useRef(0);
  const onError = useCallback(() => setFailed(true), []);
  function go(target: WalkPoint | VenueFixture) {
    interaction.clear();
    const ticket = ++request.current;
    walker.cancel();
    const [x, , z] = walker.positionRef.current;
    const fixture = "id" in target ? target : null;
    const path =
      "id" in target ? navigation.approach([x, z], target) : navigation.route([x, z], target);
    setStation(null);
    setSelected(fixture?.id ?? "");
    if (!path) {
      setMessage("That path is blocked. Choose a clear spot.");
      return;
    }
    setMessage(fixture ? "Walking to " + fixture.label + "…" : "Walking…");
    void walker.walk(path.map(([x, z]) => [x, 0.06, z])).then((arrived) => {
      if (ticket !== request.current) return;
      setStation(arrived ? fixture : null);
      setMessage(arrived ? (fixture?.label ?? "Arrived.") : "Walk stopped.");
    });
  }
  const feature = station?.workplaceFeature;
  const job = feature === "workstations" || feature === "reception";
  const course = feature === "training" || feature === "presentation";
  const linkStyle = "scene-interaction-pill";
  const targets: ContextualVenueTarget[] = venue.fixtures.map((f) => ({id:f.id,label:f.label,point:f.position,run:()=>go(f)}));
  const active = interaction.resolve(targets,[walker.position[0],walker.position[2]],failed || walker.walking || station !== null);
  return (
    <section className="destination-venue-root" aria-label={venue.name}>
      <header>
        <h2>{venue.name}</h2>
      </header>
      <div data-venue-viewport>
        <VenueSceneBoundary onError={onError}>
          <WorldCanvas
            frameloop="demand"
            dpr={[1, quality.maxDpr]}
            gl={{ antialias: false, powerPreference: "low-power" }}
            onSceneError={onError}
            fallback={<p>3D unavailable. Choose a station below.</p>}
            aria-label="Walk through Harvest Tech Hub"
          >
            <WorldCamera
              width={WORKPLACE_LAYOUT.cameraWidth}
              depth={WORKPLACE_LAYOUT.cameraDepth}
              stage
              target={[0, 1.2, 0]}
              zoom={1.2}
            />
            <WorldLighting size={14} />
            <WorkplaceScene
              fixtures={venue.fixtures}
              floorColor={venue.floorColor}
              wallColor={venue.wallColor}
              accentColor={venue.accentColor}
              selected={selected}
              onWalk={go}
              onSelect={(id) => {
                if (!walker.walking && !failed) { setStation(null); interaction.select(id); }
              }}
            />
            {active && <SceneInteractionOverlay position={[active.point[0],2,active.point[1]]}
              targetId={active.id} targetLabel={active.label}
              actions={[{id:active.id,label:"Approach "+active.label,onSelect:active.run}]}
              onDismiss={()=>interaction.dismiss(active.id)} />}
            {station && !walker.walking && !failed && (job || course) && <SceneInteractionOverlay
              position={[station.position[0],2,station.position[1]]} targetId={station.id} targetLabel={station.label}
              actions={[{id:"service",label:job?"Jobs & shifts":"Courses",onSelect:()=>window.location.assign(job?"/jobs":"/education")}]}
              onDismiss={()=>{interaction.dismiss(station.id);setStation(null);}} />}
            {character && (
              <group position={walker.position}>
                <WorldCharacter
                  position={[0, 0, 0]}
                  facing={walker.facing}
                  animation={walker.walking ? "walk" : "idle"}
                  name={character.name}
                  gender={character.gender}
                  appearance={appearance}
                  equipment={outfit}
                />
              </group>
            )}
          </WorldCanvas>
        </VenueSceneBoundary>
      </div>
      <ContextualVenueControls targets={targets} interaction={interaction} disabled={walker.walking}
        status={message} failed={failed} />
      <div className="flex flex-wrap gap-2">
        {job && <Link to="/jobs" className={linkStyle}>Jobs &amp; shifts</Link>}
        {course && <Link to="/education" className={linkStyle}>Courses</Link>}
        {feature === "equipment" && <p>{station?.detail}</p>}
      </div>
    </section>
  );
}
