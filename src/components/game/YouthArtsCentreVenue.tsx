import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PerspectiveCamera } from "three";
import { ArtsCentreCamera, YouthArtsCentreScene } from "@/components/3d/YouthArtsCentreScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { WorldSceneReady } from "@/components/3d/WorldSceneReady";
import { Button } from "@/components/ui/button";
import {
  ARTS_CENTRE,
  ARTS_FOOT_CLEARANCE,
  artsFixtures,
  artsRoute,
  artsStairPath,
  type ArtsArea,
} from "@/game/arts-centre-lot";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

const worldPoint = ([x, z]: WalkPoint, area: ArtsArea): [number, number, number] => [
  x,
  ARTS_FOOT_CLEARANCE + (area === "studios" ? ARTS_CENTRE.upperHeight : 0),
  z,
];

const areaNames: Record<ArtsArea, string> = {
  courtyard: "Courtyard",
  gallery: "Ground floor · Lobby and exhibition hall",
  studios: "Upper floor · Art and music studios",
};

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
  const walker = useVenueMovement("youth-arts-centre", worldPoint(ARTS_CENTRE.spawn, "courtyard"));
  const [area, setArea] = useState<ArtsArea>("courtyard");
  const [descending, setDescending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [doorOpen, setDoorOpen] = useState(false);
  const [wide, setWide] = useState(true);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState("");
  const crossing = useRef(false);
  const request = useRef(0);
  const markReady = useCallback(() => setReady(true), []);
  const markFailed = useCallback(() => {
    walker.cancel();
    setFailed(true);
  }, [walker.cancel]);
  const sceneArea = descending ? "gallery" : area;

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
    return artsRoute([x, z], point, area)?.map((step) => worldPoint(step, area));
  }

  async function walkTo(point: WalkPoint, label?: string) {
    if (crossing.current || failed) return;
    const ticket = ++request.current;
    walker.cancel();
    const path = pathTo(point);
    if (!path) {
      setStatus("Choose a clear spot.");
      return;
    }
    setWide(false);
    setStatus("");
    if ((await walker.walk(path)) && request.current === ticket && label) setStatus(label);
  }

  async function cross(kind: "entrance" | "stairs") {
    const entrance = kind === "entrance";
    if (crossing.current || failed || (entrance ? area === "studios" : area === "courtyard"))
      return;
    const fromCourtyard = area === "courtyard";
    const fromStudios = area === "studios";
    const approach = entrance
      ? fromCourtyard
        ? ARTS_CENTRE.porch
        : ARTS_CENTRE.lobby
      : fromStudios
        ? ARTS_CENTRE.upperLanding
        : ARTS_CENTRE.stairFoot;
    const ticket = ++request.current;
    walker.cancel();
    const path = pathTo(approach);
    if (!path) {
      setStatus("The passage is blocked.");
      return;
    }

    const destination: ArtsArea = entrance
      ? fromCourtyard
        ? "gallery"
        : "courtyard"
      : fromStudios
        ? "gallery"
        : "studios";
    crossing.current = true;
    setBusy(true);
    setWide(false);
    setStatus("");
    try {
      if (!(await walker.walk(path)) || request.current !== ticket) return;
      if (entrance) setDoorOpen(true);
      else if (fromStudios) setDescending(true);
      const passage = entrance
        ? [worldPoint(fromCourtyard ? ARTS_CENTRE.lobby : ARTS_CENTRE.porch, destination)]
        : fromStudios
          ? [...artsStairPath].reverse().concat([worldPoint(ARTS_CENTRE.stairFoot, destination)])
          : artsStairPath;
      const arrived = await walker.walk(passage);
      if (request.current !== ticket) return;
      if (arrived) setArea(destination);
      else walker.place(worldPoint(approach, area));
    } finally {
      if (request.current === ticket) {
        crossing.current = false;
        setDoorOpen(false);
        setDescending(false);
        setBusy(false);
      }
    }
  }

  return (
    <section className="destination-venue-root" aria-label={locationName}>
      <header>
        <h2 className="font-bold">{locationName}</h2>
        <span className="text-xs text-muted-foreground">{areaNames[area]}</span>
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
            aria-label={areaNames[sceneArea]}
          >
            <WorldSceneReady onReady={markReady} />
            <ArtsCentreCamera area={sceneArea} player={walker.position} wide={wide} />
            <YouthArtsCentreScene
              area={sceneArea}
              doorOpen={doorOpen}
              onDoor={() => void cross("entrance")}
              onStairs={() => void cross("stairs")}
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
        <div className="flex! flex-wrap gap-2! pt-0!">
          {area === "courtyard" && (
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              disabled={busy || failed}
              onClick={() => void walkTo(ARTS_CENTRE.spawn, "At the entrance")}
            >
              Return to entrance
            </Button>
          )}
          {area !== "studios" && (
            <Button
              size="sm"
              className="rounded-full"
              disabled={busy || failed}
              onClick={() => void cross("entrance")}
            >
              {area === "courtyard" ? "Enter arts centre" : "Return to courtyard"}
            </Button>
          )}
          {area !== "courtyard" && (
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              disabled={busy || failed}
              onClick={() => void cross("stairs")}
            >
              {area === "studios" ? "Down to exhibition hall" : "Up to studios"}
            </Button>
          )}
          {onOpenEvents && area === "courtyard" && (
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              disabled={busy}
              onClick={() => {
                if (crossing.current) return;
                ++request.current;
                walker.cancel();
                onOpenEvents();
              }}
            >
              Courtyard events
            </Button>
          )}
        </div>
        <nav
          key={area}
          aria-label={
            area === "courtyard"
              ? "Courtyard destinations"
              : area === "gallery"
                ? "Gallery destinations"
                : "Studio destinations"
          }
          className="venue-waypoints"
        >
          {artsFixtures[area].map(({ kind, label, approach }) => (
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
        </nav>
        <span role="status" className="text-xs">
          {status}
        </span>
      </div>
    </section>
  );
}
