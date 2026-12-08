import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PerspectiveCamera } from "three";
import { useQuery } from "@tanstack/react-query";
import { PostOfficeScene, PostOfficeCamera } from "@/components/3d/PostOfficeScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { WorldSceneReady } from "@/components/3d/WorldSceneReady";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  POST_OFFICE,
  postalFixtures,
  postalRoute,
  type PostalFixture,
} from "@/game/post-office-lot";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { Button } from "@/components/ui/button";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

const worldPoint = ([x, z]: WalkPoint): [number, number, number] => [x, 0.025, z];

export function PostOfficeVenue({ locationName }: { locationName: string }) {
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
  const walker = useVenueMovement("post-office", worldPoint(POST_OFFICE.spawn));
  const [inside, setInside] = useState(false);
  const [crossing, setCrossing] = useState(false);
  const [doorOpen, setDoorOpen] = useState(false);
  const [establishing, setEstablishing] = useState(true);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState("");
  const request = useRef(0);
  const doorBusy = useRef(false);
  const markReady = useCallback(() => setReady(true), []);
  const markFailed = useCallback(() => {
    walker.cancel();
    setFailed(true);
  }, [walker.cancel]);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => setEstablishing(false), 1200);
    return () => window.clearTimeout(timer);
  }, [ready]);

  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );

  async function walkTo(destination: WalkPoint, label?: string) {
    if (doorBusy.current || failed) return;
    const ticket = ++request.current;
    walker.cancel();
    const [x, , z] = walker.positionRef.current;
    const route = postalRoute([x, z], destination, inside);
    if (!route) {
      setStatus("Choose a clear spot.");
      return;
    }
    setEstablishing(false);
    setStatus("");
    const arrived = await walker.walk(route.map(worldPoint));
    if (arrived && request.current === ticket && label) setStatus(label);
  }

  async function crossDoor() {
    if (doorBusy.current || failed) return;
    const ticket = ++request.current;
    walker.cancel();
    const [x, , z] = walker.positionRef.current;
    const approach = inside ? POST_OFFICE.lobby : POST_OFFICE.porch;
    const route = postalRoute([x, z], approach, inside);
    if (!route) {
      setStatus("The path to the door is blocked.");
      return;
    }
    doorBusy.current = true;
    setCrossing(true);
    setEstablishing(false);
    setStatus("");
    try {
      if (!(await walker.walk(route.map(worldPoint))) || request.current !== ticket) return;
      setDoorOpen(true);
      const destination = inside ? POST_OFFICE.porch : POST_OFFICE.lobby;
      if (await walker.walk([worldPoint(destination)])) {
        if (request.current === ticket) setInside(!inside);
      } else if (request.current === ticket) {
        walker.place(worldPoint(approach));
      }
    } finally {
      if (request.current === ticket) {
        doorBusy.current = false;
        setDoorOpen(false);
        setCrossing(false);
      }
    }
  }

  function visit(fixture: PostalFixture) {
    void walkTo(fixture.approach, fixture.label);
  }

  return (
    <section className="destination-venue-root" aria-label={locationName}>
      <header>
        <h2 className="font-bold">{locationName}</h2>
        <span className="text-xs text-muted-foreground">
          {inside ? "Postal hall" : "Forecourt"}
        </span>
      </header>
      <div data-venue-viewport>
        <VenueSceneBoundary onError={markFailed}>
          <WorldCanvas
            frameloop="demand"
            dpr={[1, 1.5]}
            camera={camera}
            gl={{ antialias: false, powerPreference: "low-power" }}
            onSceneError={markFailed}
            fallback={<p>The 3D post office view is unavailable.</p>}
            aria-label={inside ? "Postal hall" : "Post Office forecourt"}
          >
            <WorldSceneReady onReady={markReady} />
            <PostOfficeCamera
              inside={inside}
              establishing={establishing}
              player={walker.position}
            />
            <PostOfficeScene
              inside={inside}
              doorOpen={doorOpen}
              onDoor={() => void crossDoor()}
              onWalk={(point) => void walkTo(point)}
              onVisit={visit}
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
        {failed && (
          <p role="alert">
            The 3D post office view could not load. The location activities are still available.
          </p>
        )}
        <Button
          type="button"
          size="sm"
          className="rounded-full"
          disabled={crossing || failed}
          onClick={() => void crossDoor()}
        >
          {inside ? "Return to forecourt" : "Enter post office"}
        </Button>
        {!inside && (
          <Button
            size="sm"
            variant="outline"
            className="rounded-full"
            disabled={crossing || failed}
            onClick={() => void walkTo(POST_OFFICE.spawn, "At the entrance")}
          >
            Return to entrance
          </Button>
        )}
        <nav
          key={inside ? "lobby" : "courtyard"}
          aria-label={inside ? "Postal hall destinations" : "Forecourt destinations"}
          className="venue-waypoints"
        >
          {postalFixtures[inside ? "lobby" : "courtyard"].map((fixture) => (
            <Button
              key={fixture.id}
              type="button"
              variant="ghost"
              size="sm"
              className="rounded-full"
              disabled={crossing || failed}
              onClick={() => visit(fixture)}
            >
              {fixture.label}
            </Button>
          ))}
        </nav>
        <span role="status">{status}</span>
      </div>
    </section>
  );
}
