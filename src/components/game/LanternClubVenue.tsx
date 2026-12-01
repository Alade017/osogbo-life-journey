import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { PerspectiveCamera } from "three";
import { LanternClubCamera, LanternClubScene } from "@/components/3d/LanternClubScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { WorldSceneReady } from "@/components/3d/WorldSceneReady";
import { SceneInteractionOverlay } from "@/components/3d/SceneInteractionOverlay";
import { ContextualVenueControls, useContextualVenueTarget, type ContextualVenueTarget } from "./ContextualVenueControls";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import {
  CLUB,
  clubFixtures,
  clubPoint,
  clubRoute,
  clubStairPath,
  type ClubArea,
} from "@/game/lantern-club-lot";
import type { WalkPoint } from "@/game/grid-walk-path";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

const labels = {
  forecourt: "Entrance",
  club: "Dance floor and bar",
  mezzanine: "Mezzanine lounge",
};

export function LanternClubVenue({
  locationName,
  hasPartyPage,
}: {
  locationName: string;
  hasPartyPage: boolean;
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
  const camera = useMemo(() => new PerspectiveCamera(44, 1, 0.1, 220), []);
  const walker = useVenueMovement("lantern-club", clubPoint(CLUB.spawn, "forecourt"));
  const [area, setArea] = useState<ClubArea>("forecourt");
  const [doorOpen, setDoorOpen] = useState(false);
  const [dancing, setDancing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wide, setWide] = useState(true);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState("");
  const interaction = useContextualVenueTarget();
  const request = useRef(0);
  const locked = useRef(false);
  const markReady = useCallback(() => setReady(true), []);
  const markFailed = useCallback(() => setFailed(true), []);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => setWide(false), 1250);
    return () => window.clearTimeout(timer);
  }, [ready]);
  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );

  function routeTo(point: WalkPoint) {
    const [x, , z] = walker.positionRef.current;
    return clubRoute([x, z], point, area)?.map((step) => clubPoint(step, area));
  }
  async function walkTo(point: WalkPoint, label?: string, dance = false) {
    if (locked.current || failed) return;
    interaction.clear();
    const route = routeTo(point);
    if (!route) {
      setStatus("Choose a clear spot.");
      return;
    }
    const ticket = ++request.current;
    setDancing(false);
    setWide(false);
    setStatus("");
    if ((await walker.walk(route)) && ticket === request.current) {
      if (label) setStatus(label);
      setDancing(dance);
    }
  }
  function toggleDance() {
    if (area !== "club" || locked.current) return;
    if (dancing) {
      setDancing(false);
      setStatus("");
    } else void walkTo(CLUB.dance, "Dancing", true);
  }
  async function change(kind: "door" | "stairs") {
    const door = kind === "door";
    if (locked.current || (door ? area === "mezzanine" : area === "forecourt")) return;
    interaction.clear();
    const outside = area === "forecourt";
    const upstairs = area === "mezzanine";
    const approach = door
      ? outside
        ? CLUB.porch
        : CLUB.entry
      : upstairs
        ? CLUB.stairTop
        : CLUB.stairFoot;
    const route = routeTo(approach);
    if (!route) {
      setStatus("The passage is blocked.");
      return;
    }
    const next: ClubArea = door
      ? outside
        ? "club"
        : "forecourt"
      : upstairs
        ? "club"
        : "mezzanine";
    locked.current = true;
    const ticket = ++request.current;
    setDancing(false);
    setBusy(true);
    setWide(false);
    setStatus("");
    try {
      if (!(await walker.walk(route)) || request.current !== ticket) return;
      if (door) setDoorOpen(true);
      const passage = door
        ? [clubPoint(outside ? CLUB.entry : CLUB.porch, next)]
        : upstairs
          ? [...clubStairPath].reverse()
          : clubStairPath;
      const arrived = await walker.walk(passage);
      if (request.current !== ticket) return;
      if (arrived) setArea(next);
      else walker.place(clubPoint(approach, area));
    } finally {
      if (request.current === ticket) {
        setDoorOpen(false);
        setBusy(false);
        locked.current = false;
      }
    }
  }
  const targets: ContextualVenueTarget[] = [
    ...(area !== "mezzanine" ? [{id:"door",label:area==="forecourt"?"Enter club":"Go outside",point:area==="forecourt"?CLUB.porch:CLUB.entry,run:()=>void change("door")}] : []),
    ...(area !== "forecourt" ? [{id:"stairs",label:area==="club"?"Up to mezzanine":"Down to dance floor",point:area==="club"?CLUB.stairFoot:CLUB.stairTop,run:()=>void change("stairs")},
      ...clubFixtures[area].map(item=>({id:item.id,label:item.label,point:item.approach,run:()=>void walkTo(item.approach,item.label)}))] : []),
    ...(area==="club" ? [{id:"dance",label:dancing?"Stop dancing":"Dance",point:CLUB.dance,run:toggleDance}] : []),
  ];
  const blocked = failed || busy || walker.walking;
  const active = interaction.resolve(targets,[walker.position[0],walker.position[2]],blocked || !ready);
  return (
    <section className="destination-venue-root" aria-label={locationName}>
      <header>
        <h2 className="font-bold">{locationName}</h2>
        <span className="text-xs text-muted-foreground">{labels[area]}</span>
      </header>
      <div data-venue-viewport>
        <VenueSceneBoundary onError={markFailed}>
          <WorldCanvas
            camera={camera}
            frameloop="demand"
            dpr={[1, 1.25]}
            gl={{ antialias: false, powerPreference: "low-power" }}
            onSceneError={markFailed}
            fallback={<p>The club scene is unavailable.</p>}
            aria-label={labels[area]}
          >
            <WorldSceneReady onReady={markReady} />
            <LanternClubCamera area={area} player={walker.position} wide={wide} />
            <LanternClubScene
              area={area}
              doorOpen={doorOpen}
              onDoor={() => interaction.select("door")}
              onStairs={() => interaction.select("stairs")}
              onWalk={(point) => void walkTo(point)}
              onDance={()=>interaction.select("dance")}
              onFixture={(item) => interaction.select(item.id)}
            />
            {active && <SceneInteractionOverlay position={[active.point[0],clubPoint(active.point,area)[1]+2,active.point[1]]}
              targetId={active.id} targetLabel={active.label}
              actions={[{id:active.id,label:active.label,onSelect:active.run}]}
              onDismiss={()=>interaction.dismiss(active.id)} />}
            {character && (
              <WorldCharacter
                position={walker.position}
                facing={dancing ? "north" : walker.facing}
                animation={dancing ? "dance" : walker.walking ? "walk" : "idle"}
                name={character.name}
                gender={character.gender}
                appearance={appearance}
                equipment={outfit}
              />
            )}
          </WorldCanvas>
        </VenueSceneBoundary>
      </div>
      <ContextualVenueControls targets={targets} interaction={interaction} disabled={blocked}
        status={status} failed={failed} />
      {area !== "forecourt" && hasPartyPage && <Link className="scene-interaction-pill" to="/party" search={{tab:"events"}}>Club activities</Link>}
    </section>
  );
}
