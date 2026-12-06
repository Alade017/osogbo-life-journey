import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { PerspectiveCamera } from "three";
import { LanternClubCamera, LanternClubScene } from "@/components/3d/LanternClubScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { WorldSceneReady } from "@/components/3d/WorldSceneReady";
import { Button } from "@/components/ui/button";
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
  const request = useRef(0);
  const locked = useRef(false);
  const markReady = useCallback(() => setReady(true), []);
  const markFailed = useCallback(() => {
    walker.cancel();
    setFailed(true);
    setDancing(false);
  }, [walker.cancel]);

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
    const ticket = ++request.current;
    walker.cancel();
    setDancing(false);
    const route = routeTo(point);
    if (!route) {
      setStatus("Choose a clear spot.");
      return;
    }
    setWide(false);
    setStatus("");
    if ((await walker.walk(route)) && ticket === request.current) {
      if (label) setStatus(label);
      setDancing(dance);
    }
  }
  function toggleDance() {
    if (area !== "club" || locked.current || failed) return;
    if (dancing) {
      setDancing(false);
      setStatus("");
    } else void walkTo(CLUB.dance, "Dancing", true);
  }
  async function change(kind: "door" | "stairs") {
    const door = kind === "door";
    if (locked.current || failed || (door ? area === "mezzanine" : area === "forecourt")) return;
    const outside = area === "forecourt";
    const upstairs = area === "mezzanine";
    const approach = door
      ? outside
        ? CLUB.porch
        : CLUB.entry
      : upstairs
        ? CLUB.stairTop
        : CLUB.stairFoot;
    walker.cancel();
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
              onDoor={() => void change("door")}
              onStairs={() => void change("stairs")}
              onWalk={(point) => void walkTo(point)}
              onDance={toggleDance}
              onFixture={(item) => void walkTo(item.approach, item.label)}
            />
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
      <div data-venue-controls>
        {failed && <p role="alert">The 3D club scene could not load.</p>}
        <div className="flex! flex-wrap gap-2! pt-0!">
          {area === "forecourt" && (
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              disabled={busy || failed}
              onClick={() => void walkTo(CLUB.spawn, "At the entrance")}
            >
              Return to entrance
            </Button>
          )}
          {area !== "mezzanine" && (
            <Button
              size="sm"
              className="rounded-full"
              disabled={busy || failed}
              onClick={() => void change("door")}
            >
              {area === "forecourt" ? "Enter club" : "Go outside"}
            </Button>
          )}
          {area === "club" && (
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              disabled={busy || failed}
              aria-pressed={dancing}
              onClick={toggleDance}
            >
              {dancing ? "Stop dancing" : "Dance"}
            </Button>
          )}
          {area !== "forecourt" && (
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              disabled={busy || failed}
              onClick={() => void change("stairs")}
            >
              {area === "club" ? "Up to mezzanine" : "Down to dance floor"}
            </Button>
          )}
          {area !== "forecourt" && hasPartyPage && (
            <Button asChild size="sm" variant="ghost" className="rounded-full">
              <Link
                to="/party"
                search={{ tab: "events" }}
                onClick={(event) => {
                  if (locked.current) {
                    event.preventDefault();
                    return;
                  }
                  ++request.current;
                  walker.cancel();
                  setDancing(false);
                }}
              >
                Club activities
              </Link>
            </Button>
          )}
        </div>
        {area !== "forecourt" && (
          <nav
            key={area}
            aria-label={area === "club" ? "Club destinations" : "Mezzanine destinations"}
            className="venue-waypoints"
          >
            {clubFixtures[area].map((item) => (
              <Button
                key={item.id}
                size="sm"
                variant="ghost"
                className="rounded-full"
                disabled={busy || failed}
                onClick={() => void walkTo(item.approach, item.label)}
              >
                {item.label}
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
