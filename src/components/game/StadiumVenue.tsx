import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PerspectiveCamera } from "three";
import { StadiumCamera, StadiumScene } from "@/components/3d/StadiumScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { SceneInteractionOverlay } from "@/components/3d/SceneInteractionOverlay";
import { ContextualVenueControls, useContextualVenueTarget, type ContextualVenueTarget } from "./ContextualVenueControls";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  STADIUM,
  stadiumRoute,
  stadiumStops,
  stadiumWorldPoint,
  type StadiumStop,
} from "@/game/stadium-lot";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

export function StadiumVenue() {
  const { data: character } = useQuery(q.character());
  const { data: equipment } = useQuery(q.equipment());
  const rawAppearance = character?.appearance;
  const appearance = useMemo(
    () =>
      rawAppearance && typeof rawAppearance === "object" && !Array.isArray(rawAppearance)
        ? (rawAppearance as Appearance)
        : parseSavedAppearance(rawAppearance),
    [rawAppearance],
  );
  const outfit = useMemo(() => normalizeEquippedItems(equipment), [equipment]);
  const camera = useMemo(() => new PerspectiveCamera(43, 1, 2, 630), []);
  const { cancel, facing, position, positionRef, walk, walking } = useVenueMovement(
    "stadium",
    stadiumWorldPoint(STADIUM.spawn),
    4.8,
  );
  const [overview, setOverview] = useState(true);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState("");
  const interaction = useContextualVenueTarget();
  const clearInteraction = interaction.clear;
  const attempt = useRef(0);
  useEffect(
    () => () => {
      attempt.current++;
    },
    [],
  );

  const onFailure = useCallback(() => {
    attempt.current++;
    cancel();
    setFailed(true);
  }, [cancel]);

  const walkTo = useCallback(
    async (point: WalkPoint, label?: string) => {
      clearInteraction();
      const [x, , z] = positionRef.current;
      const route = stadiumRoute([x, z], point);
      if (!route) {
        setStatus("Choose an open path or a stair aisle.");
        return;
      }
      const request = ++attempt.current;
      setOverview(false);
      setStatus(label ? `Heading to ${label.toLowerCase()}…` : "");
      const arrived = await walk(route);
      if (request === attempt.current) setStatus(arrived && label ? label : "");
    },
    [positionRef, walk, clearInteraction],
  );

  const onWalk = useCallback((point: WalkPoint) => void walkTo(point), [walkTo]);
  const visit = useCallback(
    (id: StadiumStop) => {
      const stop = stadiumStops.find((entry) => entry.id === id);
      if (stop) void walkTo(stop.point, stop.label);
    },
    [walkTo],
  );

  const targets: ContextualVenueTarget[] = stadiumStops.map(item=>({id:item.id,label:item.label,point:item.point,run:()=>visit(item.id)}));
  const blocked = failed || walking;
  const active = interaction.resolve(targets,[position[0],position[2]],blocked);
  return (
    <section className="destination-venue-root" aria-label="Osogbo Township Stadium">
      <header>
        <h2 className="font-bold">Osogbo Township Stadium</h2>
      </header>
      <div data-venue-viewport>
        <VenueSceneBoundary onError={onFailure}>
          <WorldCanvas
            camera={camera}
            frameloop="demand"
            dpr={[1, 1.25]}
            gl={{ antialias: false, powerPreference: "low-power" }}
            aria-label="Walkable stadium"
            onSceneError={onFailure}
            fallback={<p>The stadium could not render on this device.</p>}
          >
            <StadiumCamera player={position} overview={overview} />
            <StadiumScene
              onWalk={onWalk}
              onVisit={(id)=>interaction.select(id)}
              cutaway={!overview && position[1] > 0.15}
            />
            {active && <SceneInteractionOverlay position={[active.point[0],stadiumWorldPoint(active.point)[1]+2,active.point[1]]}
              targetId={active.id} targetLabel={active.label}
              actions={[{id:active.id,label:active.label,onSelect:active.run}]}
              onDismiss={()=>interaction.dismiss(active.id)} />}
            {character && (
              <WorldCharacter
                name={character.name}
                gender={character.gender}
                appearance={appearance}
                equipment={outfit}
                position={position}
                facing={facing}
                animation={walking ? "walk" : "idle"}
              />
            )}
          </WorldCanvas>
        </VenueSceneBoundary>
      </div>
      <ContextualVenueControls targets={targets} interaction={interaction} disabled={blocked} status={status} failed={failed} />
      <button type="button" className="scene-interaction-pill" disabled={failed} onClick={()=>setOverview(value=>!value)}>{overview?"Follow character":"Stadium overview"}</button>
    </section>
  );
}
