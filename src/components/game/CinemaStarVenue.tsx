import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PerspectiveCamera } from "three";
import { CinemaCamera, CinemaStarScene } from "@/components/3d/CinemaStarScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { WorldSceneReady } from "@/components/3d/WorldSceneReady";
import { Button } from "@/components/ui/button";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import {
  CINEMA,
  cinemaDoors,
  cinemaRoute,
  cinemaRows,
  cinemaStations,
  cinemaWorldPoint,
  seatApproach,
  seatX,
  type CinemaArea,
  type CinemaDoor,
  type CinemaRow,
} from "@/game/cinema-star-lot";
import type { WalkPoint } from "@/game/grid-walk-path";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

const labels = {
  forecourt: "Forecourt",
  lobby: "Ticket and concession lobby",
  auditorium: "Screening auditorium",
};
const primaryActions: Record<CinemaArea, { label: string; door: CinemaDoor }[]> = {
  forecourt: [{ label: "Enter cinema", door: "entrance" }],
  lobby: [
    { label: "Enter auditorium", door: "screening" },
    { label: "Return to forecourt", door: "entrance" },
  ],
  auditorium: [{ label: "Return to lobby", door: "screening" }],
};

export function CinemaStarVenue({ locationName }: { locationName: string }) {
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
  const walker = useVenueMovement("cinema-star", cinemaWorldPoint(CINEMA.spawn, "forecourt"));
  const [area, setArea] = useState<CinemaArea>("forecourt");
  const [openDoor, setOpenDoor] = useState<CinemaDoor | null>(null);
  const [busy, setBusy] = useState(false);
  const [wide, setWide] = useState(true);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState("");
  const [seated, setSeated] = useState<CinemaRow | null>(null);
  const transition = useRef(false);
  const request = useRef(0);
  const markReady = useCallback(() => setReady(true), []);
  const markFailed = useCallback(() => {
    walker.cancel();
    setFailed(true);
    setSeated(null);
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

  function routeTo(pos: WalkPoint) {
    const [x, , z] = walker.positionRef.current;
    return cinemaRoute([x, z], pos, area)?.map((point) => cinemaWorldPoint(point, area));
  }

  async function walkTo(pos: WalkPoint, label?: string, seat?: CinemaRow) {
    if (transition.current || failed) return;
    const ticket = ++request.current;
    walker.cancel();
    setSeated(null);
    const route = routeTo(pos);
    if (!route) {
      setStatus("Choose a clear spot.");
      return;
    }
    setWide(false);
    setStatus("");
    if ((await walker.walk(route)) && request.current === ticket) {
      if (label) setStatus(label);
      if (seat) setSeated(seat);
    }
  }

  async function cross(kind: CinemaDoor) {
    const door = cinemaDoors[kind];
    if (transition.current || failed || (area !== door.outside && area !== door.inside)) return;
    const direction = area === door.outside ? 0 : 1;
    const approach = door.approaches[direction];
    walker.cancel();
    const route = routeTo(approach);
    if (!route) {
      setStatus("The doorway is blocked.");
      return;
    }
    const destination = direction === 0 ? door.inside : door.outside;
    transition.current = true;
    const ticket = ++request.current;
    setSeated(null);
    setBusy(true);
    setWide(false);
    setStatus("");
    try {
      if (!(await walker.walk(route)) || request.current !== ticket) return;
      setOpenDoor(kind);
      const arrived = await walker.walk([
        cinemaWorldPoint(door.approaches[direction === 0 ? 1 : 0], destination),
      ]);
      if (request.current !== ticket) return;
      if (arrived) setArea(destination);
      else walker.place(cinemaWorldPoint(approach, area));
    } finally {
      if (request.current === ticket) {
        transition.current = false;
        setOpenDoor(null);
        setBusy(false);
      }
    }
  }

  function selectSeat(row: CinemaRow) {
    void walkTo(seatApproach(row), `Seated in ${row.label}`, row);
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
            fallback={<p>The cinema scene is unavailable.</p>}
            aria-label={labels[area]}
          >
            <WorldSceneReady onReady={markReady} />
            <CinemaCamera area={area} player={walker.position} wide={wide} />
            <CinemaStarScene
              area={area}
              openDoor={openDoor}
              onDoor={(kind) => void cross(kind)}
              onWalk={(point) => void walkTo(point)}
              onStation={(station) => void walkTo(station.approach, station.label)}
              onSeat={selectSeat}
            />
            {character && (
              <WorldCharacter
                position={seated ? [seatX, seated.height + 0.48, seated.z] : walker.position}
                facing={seated ? "north" : walker.facing}
                taskPose={seated ? "sit" : undefined}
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
        {failed && <p role="alert">The 3D cinema scene could not load.</p>}
        <div className="flex! flex-wrap gap-2! pt-0!">
          {area === "forecourt" && (
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              disabled={busy || failed}
              onClick={() => void walkTo(CINEMA.spawn, "At the entrance")}
            >
              Return to entrance
            </Button>
          )}
          {primaryActions[area].map(({ label, door }, index) => (
            <Button
              key={door}
              size="sm"
              variant={index === 0 ? "default" : "outline"}
              className="rounded-full"
              disabled={busy || failed}
              onClick={() => void cross(door)}
            >
              {label}
            </Button>
          ))}
        </div>
        <nav
          key={area}
          aria-label={area === "auditorium" ? "Choose a row" : "Cinema destinations"}
          className="venue-waypoints"
        >
          {area === "auditorium"
            ? cinemaRows.map((row) => (
                <Button
                  key={row.label}
                  size="sm"
                  variant="ghost"
                  className="rounded-full"
                  disabled={busy || failed}
                  aria-pressed={seated === row}
                  onClick={() => selectSeat(row)}
                >
                  {row.label}
                </Button>
              ))
            : cinemaStations[area].map((station) => (
                <Button
                  key={station.label}
                  size="sm"
                  variant="ghost"
                  className="rounded-full"
                  disabled={busy || failed}
                  onClick={() => void walkTo(station.approach, station.label)}
                >
                  {station.label}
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
