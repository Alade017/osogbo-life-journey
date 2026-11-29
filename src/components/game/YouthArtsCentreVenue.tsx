import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PerspectiveCamera } from "three";
import { ArtsCentreCamera, YouthArtsCentreScene } from "@/components/3d/YouthArtsCentreScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { WorldSceneReady } from "@/components/3d/WorldSceneReady";
import { Button } from "@/components/ui/button";
import { ARTS_CENTRE, artsFixtures, artsRoute } from "@/game/arts-centre-lot";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import { useHouseMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

const worldPoint = ([x, z]: WalkPoint): [number, number, number] => [x, 0.025, z];

export function YouthArtsCentreVenue({
  locationName,
  onOpenEvents,
}: {
  locationName: string;
  onOpenEvents?: (() => void) | undefined;
}) {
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
  const camera = useMemo(() => new PerspectiveCamera(43, 1, 0.1, 180), []);
  const walker = useHouseMovement("youth-arts-centre", worldPoint(ARTS_CENTRE.spawn));
  const [inside, setInside] = useState(false);
  const [busy, setBusy] = useState(false);
  const [doorOpen, setDoorOpen] = useState(false);
  const [wide, setWide] = useState(true);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState("");
  const crossing = useRef(false);
  const request = useRef(0);
  const markReady = useCallback(() => setReady(true), []);
  const markFailed = useCallback(() => setFailed(true), []);
  const area = inside ? "Gallery and studios" : "Courtyard";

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

  function pathTo(point: WalkPoint) {
    const [x, , z] = walker.positionRef.current;
    return artsRoute([x, z], point, inside)?.map(worldPoint);
  }

  async function walkTo(point: WalkPoint, label?: string) {
    if (crossing.current) return;
    const path = pathTo(point);
    if (!path) {
      setStatus("Choose a clear spot.");
      return;
    }
    const ticket = ++request.current;
    setWide(false);
    setStatus("");
    if ((await walker.walk(path)) && request.current === ticket && label) setStatus(label);
  }

  async function crossDoor() {
    if (crossing.current) return;
    const approach = inside ? ARTS_CENTRE.lobby : ARTS_CENTRE.porch;
    const path = pathTo(approach);
    if (!path) {
      setStatus("The entrance path is blocked.");
      return;
    }
    crossing.current = true;
    const ticket = ++request.current;
    setBusy(true);
    setWide(false);
    setStatus("");
    try {
      if (!(await walker.walk(path)) || request.current !== ticket) return;
      setDoorOpen(true);
      const arrived = await walker.walk([
        worldPoint(inside ? ARTS_CENTRE.porch : ARTS_CENTRE.lobby),
      ]);
      if (request.current !== ticket) return;
      if (arrived) setInside(!inside);
      else walker.place(worldPoint(approach));
    } finally {
      if (request.current === ticket) {
        crossing.current = false;
        setDoorOpen(false);
        setBusy(false);
      }
    }
  }

  return (
    <section className="destination-venue-root" aria-label={locationName}>
      <header>
        <h2 className="font-bold">{locationName}</h2>
        <span className="text-xs text-muted-foreground">{area}</span>
      </header>
      <div data-venue-viewport>
        <VenueSceneBoundary onError={markFailed}>
          <WorldCanvas
            camera={camera}
            frameloop="demand"
            dpr={[1, 1.25]}
            gl={{ antialias: false, powerPreference: "low-power" }}
            onSceneError={markFailed}
            fallback={<p>The arts centre scene is unavailable.</p>}
            aria-label={area}
          >
            <WorldSceneReady onReady={markReady} />
            <ArtsCentreCamera inside={inside} player={walker.position} wide={wide} />
            <YouthArtsCentreScene
              inside={inside}
              doorOpen={doorOpen}
              onDoor={() => void crossDoor()}
              onWalk={(point) => void walkTo(point)}
              onVisit={(label, point) => void walkTo(point, label)}
            />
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
      <div data-venue-controls>
        {failed && <p role="alert">The 3D arts centre scene could not load.</p>}
        <Button
          size="sm"
          className="rounded-full"
          disabled={busy || failed}
          onClick={() => void crossDoor()}
        >
          {inside ? "Return to courtyard" : "Enter arts centre"}
        </Button>
        {onOpenEvents && !inside && (
          <Button size="sm" className="ml-2 rounded-full" variant="outline" onClick={onOpenEvents}>
            Courtyard events
          </Button>
        )}
        <details key={area} className="mt-1">
          <summary>{inside ? "Gallery and studio destinations" : "Courtyard destinations"}</summary>
          <div className="flex flex-wrap gap-1">
            {artsFixtures[inside ? "interior" : "courtyard"].map(({ kind, label, approach }) => (
              <Button
                key={kind}
                size="sm"
                variant="ghost"
                className="rounded-full"
                disabled={busy || failed}
                onClick={() => void walkTo(approach, label)}
              >
                {label}
              </Button>
            ))}
          </div>
        </details>
        <span role="status" className="text-xs">
          {status}
        </span>
      </div>
    </section>
  );
}
