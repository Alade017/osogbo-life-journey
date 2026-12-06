import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PerspectiveCamera } from "three";
import {
  EastTransitTerminalCamera,
  EastTransitTerminalScene,
} from "@/components/3d/EastTransitTerminalScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { Button } from "@/components/ui/button";
import { useVenueMovement } from "@/hooks/use-house-movement";
import {
  EAST_TRANSIT_TERMINAL_SLUG,
  terminal,
  terminalRoute,
  terminalStations,
  terminalStops,
  type TerminalArea,
  type TerminalStop,
} from "@/game/east-transit-terminal";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

const worldPoint = ([x, z]: WalkPoint): [number, number, number] => [x, 0.04, z];

export function EastTransitTerminalVenue({
  locationName,
  onOpenActivities,
}: {
  locationName: string;
  onOpenActivities?: (() => void) | undefined;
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
  const camera = useMemo(() => new PerspectiveCamera(45, 1, 0.1, 220), []);
  const walker = useVenueMovement(EAST_TRANSIT_TERMINAL_SLUG, worldPoint(terminal.spawn), 3.6);
  const [area, setArea] = useState<TerminalArea>("forecourt");
  const [doorOpen, setDoorOpen] = useState(false);
  const [crossing, setCrossing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState("");
  const doorBusy = useRef(false);
  const request = useRef(0);
  useEffect(
    () => () => {
      ++request.current;
    },
    [],
  );
  const markFailed = useCallback(() => {
    // Let an in-flight doorway transaction perform its existing rollback.
    if (!doorBusy.current) ++request.current;
    walker.cancel();
    setFailed(true);
  }, [walker.cancel]);

  async function walkTo(destination: WalkPoint, stop?: TerminalStop) {
    if (doorBusy.current || failed) return;
    const ticket = ++request.current;
    walker.cancel();
    const [x, , z] = walker.positionRef.current;
    const route = terminalRoute(area, [x, z], destination);
    if (!route) {
      setStatus("Choose a clear spot.");
      return;
    }
    setStatus("");
    if ((await walker.walk(route.map(worldPoint))) && ticket === request.current && stop) {
      setStatus(stop.label);
      if (stop.id === terminalStations.porter.id) onOpenActivities?.();
    }
  }

  async function crossDoor() {
    if (doorBusy.current || failed) return;
    const ticket = ++request.current;
    walker.cancel();
    const outside = area === "forecourt";
    const approach = outside ? terminal.outsideDoor : terminal.insideDoor;
    const destination = outside ? terminal.insideDoor : terminal.outsideDoor;
    const [x, , z] = walker.positionRef.current;
    const route = terminalRoute(area, [x, z], approach);
    if (!route) {
      setStatus("The path to the entrance is blocked.");
      return;
    }
    doorBusy.current = true;
    setCrossing(true);
    setStatus("");
    try {
      if (!(await walker.walk(route.map(worldPoint))) || ticket !== request.current) return;
      setDoorOpen(true);
      const arrived = await walker.walk([worldPoint(destination)]);
      if (ticket !== request.current) return;
      if (arrived) {
        setArea(outside ? "hall" : "forecourt");
      } else {
        walker.place(worldPoint(approach));
      }
    } finally {
      if (ticket === request.current) {
        doorBusy.current = false;
        setDoorOpen(false);
        setCrossing(false);
      }
    }
  }

  const visit = (stop: TerminalStop) => void walkTo(stop.approach, stop);
  const inside = area === "hall";

  return (
    <section className="destination-venue-root" aria-label={locationName}>
      <header>
        <h2 className="font-bold">{locationName}</h2>
        <span className="text-xs text-muted-foreground">
          {inside ? "Ticketing hall" : "Forecourt"}
        </span>
      </header>
      <div data-venue-viewport>
        <VenueSceneBoundary onError={markFailed} fallback={<p>The 3D terminal could not load.</p>}>
          <WorldCanvas
            camera={camera}
            frameloop="demand"
            dpr={[1, 1.5]}
            gl={{ antialias: false, powerPreference: "low-power" }}
            aria-label={
              inside ? "East Transit Terminal ticketing hall" : "East Transit Terminal bus bays"
            }
            onSceneError={markFailed}
            fallback={<p>The 3D terminal is unavailable on this device.</p>}
          >
            <color attach="background" args={["#e7dfd1"]} />
            <hemisphereLight args={["#fff5e2", "#7d8076", 1.85]} />
            <directionalLight position={[8, 16, 6]} intensity={2.1} color="#ffe9c8" />
            <EastTransitTerminalCamera area={area} player={walker.position} />
            <EastTransitTerminalScene
              area={area}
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
        {failed && <p role="alert">You can still open the terminal’s location activities.</p>}
        <Button
          size="sm"
          className="rounded-full"
          disabled={crossing || failed}
          onClick={() => void crossDoor()}
        >
          {inside ? "Return to bus bays" : "Enter ticketing hall"}
        </Button>
        {!inside && (
          <Button
            size="sm"
            variant="outline"
            className="rounded-full"
            disabled={crossing || failed}
            onClick={() => void walkTo(terminal.spawn)}
          >
            Return to entrance
          </Button>
        )}
        <nav
          className="venue-waypoints"
          aria-label={inside ? "Hall destinations" : "Forecourt destinations"}
        >
          {terminalStops[area].map((stop) => (
            <Button
              key={stop.id}
              size="sm"
              variant="ghost"
              className="rounded-full"
              disabled={crossing || failed}
              onClick={() => visit(stop)}
            >
              {stop.label}
            </Button>
          ))}
        </nav>
        <p role="status" className={status ? "text-xs text-muted-foreground" : "sr-only"}>
          {status}
        </p>
      </div>
    </section>
  );
}
