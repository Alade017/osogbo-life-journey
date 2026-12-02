import { useCallback, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PerspectiveCamera } from "three";
import {
  CommunitySportsGroundScene,
  SportsGroundCamera,
} from "@/components/3d/CommunitySportsGroundScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { SceneInteractionOverlay } from "@/components/3d/SceneInteractionOverlay";
import { ContextualVenueControls, useContextualVenueTarget, type ContextualVenueTarget } from "./ContextualVenueControls";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  SPORTS_GROUND,
  insideSportsGym,
  sportsDestinations,
  sportsGroundRoute,
  type SportsDestination,
} from "@/game/sports-ground-lot";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

const worldPoint = ([x, z]: WalkPoint): [number, number, number] => [x, 0.037, z];

export function CommunitySportsGroundVenue({
  locationName,
  onOpenActivities,
}: {
  locationName: string;
  onOpenActivities?: (() => void) | undefined;
}) {
  const { data: character } = useQuery(q.character());
  const { data: equipment } = useQuery(q.equipment());
  const raw = character?.appearance;
  const appearance = useMemo(
    () =>
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as Appearance)
        : parseSavedAppearance(raw),
    [raw],
  );
  const outfit = useMemo(() => normalizeEquippedItems(equipment), [equipment]);
  const camera = useMemo(() => new PerspectiveCamera(45, 1, 0.1, 245), []);
  const walker = useVenueMovement("sports-ground", worldPoint(SPORTS_GROUND.spawn));
  const [overview, setOverview] = useState(true);
  const [status, setStatus] = useState("");
  const interaction = useContextualVenueTarget();
  const [failed, setFailed] = useState(false);
  const markFailed = useCallback(() => setFailed(true), []);
  const request = useRef(0);
  const [x, , z] = walker.position;
  const inGym = insideSportsGym([x, z]);

  async function walkTo(point: WalkPoint, label?: string) {
    if (failed) return;
    interaction.clear();
    const [currentX, , currentZ] = walker.positionRef.current;
    const route = sportsGroundRoute([currentX, currentZ], point);
    if (!route) {
      setStatus("Choose a clear spot or use a facility entrance.");
      return;
    }
    const ticket = ++request.current;
    setOverview(false);
    setStatus("");
    if ((await walker.walk(route.map(worldPoint))) && request.current === ticket && label)
      setStatus(label);
  }
  function visit(id: SportsDestination) {
    const destination = sportsDestinations.find((item) => item.id === id);
    if (destination) void walkTo(destination.point, destination.label);
  }

  const targets: ContextualVenueTarget[] = sportsDestinations.map(item=>({id:item.id,label:item.label,point:item.point,run:()=>visit(item.id)}));
  const blocked = failed || walker.walking;
  const active = interaction.resolve(targets,[walker.position[0],walker.position[2]],blocked);
  return (
    <section className="destination-venue-root" aria-label={locationName}>
      <header>
        <h2 className="font-bold">{locationName}</h2>
        <span className="text-xs text-muted-foreground">
          {inGym ? "Gym centre" : "Sports compound"}
        </span>
      </header>
      <div data-venue-viewport>
        <VenueSceneBoundary onError={markFailed}>
          <WorldCanvas
            camera={camera}
            frameloop="demand"
            dpr={[1, 1.25]}
            gl={{ antialias: false, powerPreference: "low-power" }}
            onSceneError={markFailed}
            fallback={<p>The sports ground scene is unavailable.</p>}
            aria-label="Sports compound"
          >
            <SportsGroundCamera player={walker.position} overview={overview} inGym={inGym} />
            <CommunitySportsGroundScene
              inGym={inGym}
              onWalk={(point) => void walkTo(point)}
              onDestination={(id)=>interaction.select(id)}
            />
            {active && <SceneInteractionOverlay position={[active.point[0],2,active.point[1]]}
              targetId={active.id} targetLabel={active.label}
              actions={[{id:active.id,label:active.label,onSelect:active.run}]}
              onDismiss={()=>interaction.dismiss(active.id)} />}
            {character && (
              <WorldCharacter
                position={walker.position}
                facing={walker.facing}
                animation={walker.walking ? "walk" : "idle"}
                name={character.name}
                gender={character.gender}
                appearance={appearance}
                equipment={outfit}
              />
            )}
          </WorldCanvas>
        </VenueSceneBoundary>
      </div>
      <ContextualVenueControls targets={targets} interaction={interaction} disabled={blocked} status={status} failed={failed} />
      <div className="flex flex-wrap gap-2"><button type="button" className="scene-interaction-pill" disabled={failed} aria-pressed={overview} onClick={()=>setOverview(value=>!value)}>Compound overview</button>{onOpenActivities && <button type="button" className="scene-interaction-pill" onClick={onOpenActivities}>Training and events</button>}</div>
    </section>
  );
}
