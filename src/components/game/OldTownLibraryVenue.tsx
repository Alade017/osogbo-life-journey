import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PerspectiveCamera } from "three";
import { LibraryCamera, OldTownLibraryScene } from "@/components/3d/OldTownLibraryScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { WorldSceneReady } from "@/components/3d/WorldSceneReady";
import { Button } from "@/components/ui/button";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  LIBRARY,
  LIBRARY_FOOT_CLEARANCE,
  libraryFixtures,
  libraryRoute,
  libraryStairs,
  type LibraryArea,
  type LibraryPosition,
} from "@/game/library-lot";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

function worldPoint([x, z]: WalkPoint, area: LibraryArea): LibraryPosition {
  return [x, (area === "archives" ? LIBRARY.upperHeight : 0) + LIBRARY_FOOT_CLEARANCE, z];
}

const areaNames: Record<LibraryArea, string> = {
  courtyard: "Forecourt",
  "reading hall": "Ground floor · Reading hall",
  archives: "First floor · Archives and study rooms",
};

export function OldTownLibraryVenue({ locationName }: { locationName: string }) {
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
  const camera = useMemo(() => new PerspectiveCamera(44, 1, 0.1, 180), []);
  const walker = useVenueMovement("old-town-library", worldPoint(LIBRARY.spawn, "courtyard"));
  const [area, setArea] = useState<LibraryArea>("courtyard");
  const [descending, setDescending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [doorOpen, setDoorOpen] = useState(false);
  const [wide, setWide] = useState(true);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState("");
  const transition = useRef(false);
  const action = useRef(0);
  const markReady = useCallback(() => setReady(true), []);
  const markFailed = useCallback(() => {
    walker.cancel();
    setFailed(true);
  }, [walker.cancel]);
  const sceneArea = descending ? "reading hall" : area;

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => setWide(false), 1300);
    return () => window.clearTimeout(timer);
  }, [ready]);

  useEffect(
    () => () => {
      action.current++;
    },
    [],
  );

  function routeTo(destination: WalkPoint) {
    const [x, , z] = walker.positionRef.current;
    return libraryRoute([x, z], destination, area)?.map((point) => worldPoint(point, area));
  }

  async function walkTo(destination: WalkPoint, label?: string) {
    if (transition.current || failed) return;
    const ticket = ++action.current;
    walker.cancel();
    const route = routeTo(destination);
    if (!route) {
      setStatus("Choose a clear spot.");
      return;
    }
    setWide(false);
    setStatus("");
    if ((await walker.walk(route)) && ticket === action.current && label) setStatus(label);
  }

  async function changeArea(kind: "door" | "stairs") {
    if (
      transition.current ||
      failed ||
      (kind === "door" && area === "archives") ||
      (kind === "stairs" && area === "courtyard")
    )
      return;
    const downstairs = area === "archives";
    const outside = area === "courtyard";
    const door = kind === "door";
    const approach = door
      ? outside
        ? LIBRARY.porch
        : LIBRARY.lobby
      : downstairs
        ? LIBRARY.upperLanding
        : LIBRARY.stairFoot;
    const ticket = ++action.current;
    walker.cancel();
    const route = routeTo(approach);
    if (!route) {
      setStatus("The passage is blocked.");
      return;
    }
    const next = door
      ? outside
        ? "reading hall"
        : "courtyard"
      : downstairs
        ? "reading hall"
        : "archives";
    transition.current = true;
    setBusy(true);
    setWide(false);
    setStatus("");
    try {
      if (!(await walker.walk(route)) || ticket !== action.current) return;
      if (door) setDoorOpen(true);
      if (!door && downstairs) setDescending(true);
      const passage = door
        ? [worldPoint(outside ? LIBRARY.lobby : LIBRARY.porch, next)]
        : downstairs
          ? [...libraryStairs].reverse().concat([worldPoint(LIBRARY.stairFoot, next)])
          : libraryStairs;
      const arrived = await walker.walk(passage);
      if (ticket !== action.current) return;
      if (arrived) setArea(next);
      else walker.place(worldPoint(approach, area));
    } finally {
      if (ticket === action.current) {
        transition.current = false;
        setBusy(false);
        setDescending(false);
        setDoorOpen(false);
      }
    }
  }

  function visit(id: string) {
    const fixture = libraryFixtures[area].find((item) => item.id === id);
    if (fixture) void walkTo(fixture.approach, fixture.label);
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
            fallback={<p>The library scene is unavailable.</p>}
            aria-label={areaNames[sceneArea]}
          >
            <WorldSceneReady onReady={markReady} />
            <LibraryCamera area={sceneArea} player={walker.position} wide={wide} />
            <OldTownLibraryScene
              area={sceneArea}
              doorOpen={doorOpen}
              onDoor={() => void changeArea("door")}
              onStairs={() => void changeArea("stairs")}
              onWalk={(point) => void walkTo(point)}
              onVisit={visit}
            />
            {character && (
              <WorldCharacter
                position={walker.position}
                animation={walker.walking ? "walk" : "idle"}
                facing={walker.facing}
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
        {failed && <p role="alert">The 3D library scene could not load.</p>}
        <div className="flex! flex-wrap gap-2! pt-0!">
          {area === "courtyard" && (
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              disabled={busy || failed}
              onClick={() => void walkTo(LIBRARY.spawn, "At the entrance")}
            >
              Return to entrance
            </Button>
          )}
          {area !== "archives" && (
            <Button
              size="sm"
              className="rounded-full"
              disabled={busy || failed}
              onClick={() => void changeArea("door")}
            >
              {area === "courtyard" ? "Enter library" : "Return to forecourt"}
            </Button>
          )}
          {area !== "courtyard" && (
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              disabled={busy || failed}
              onClick={() => void changeArea("stairs")}
            >
              {area === "archives" ? "Down to reading hall" : "Up to archives"}
            </Button>
          )}
        </div>
        {area !== "courtyard" && (
          <nav aria-label="Library destinations" className="venue-waypoints">
            {libraryFixtures[area].map((fixture) => (
              <Button
                key={fixture.id}
                size="sm"
                variant="ghost"
                className="rounded-full"
                disabled={busy || failed}
                onClick={() => visit(fixture.id)}
              >
                {fixture.label}
              </Button>
            ))}
          </nav>
        )}
        <span role="status" className="text-xs">
          {status}
        </span>
      </div>
    </section>
  );
}
