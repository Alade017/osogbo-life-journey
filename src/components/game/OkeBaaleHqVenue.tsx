import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { PerspectiveCamera } from "three";
import { OkeBaaleHqCamera, OkeBaaleHqScene } from "@/components/3d/OkeBaaleHqScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { Button } from "@/components/ui/button";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  civicHq,
  civicProjects,
  civicRoles,
  hqAreaNames,
  hqStops,
  municipalServices,
  readCivicProject,
  recordCivicProject,
  routeInHq,
  type CivicProject,
  type CivicRole,
  type HqArea,
  type HqStop,
} from "@/game/oke-baale-hq";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

const worldPoint = ([x, z]: WalkPoint, y = 0): [number, number, number] => [x, y + 0.04, z];

export function OkeBaaleHqVenue() {
  const { data: character } = useQuery(q.character());
  const { data: equipment } = useQuery(q.equipment());
  const appearance = useMemo(
    () => parseSavedAppearance(character?.appearance),
    [character?.appearance],
  );
  const outfit = useMemo(() => normalizeEquippedItems(equipment), [equipment]);
  const camera = useMemo(() => new PerspectiveCamera(42, 1, 0.1, 230), []);
  const walker = useVenueMovement(civicHq.slug, worldPoint(civicHq.spawn), 4.1);
  const [area, setArea] = useState<HqArea>("forecourt");
  const [crossing, setCrossing] = useState<"door" | "stairs">();
  const transitioning = useRef(false);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState("");
  const [stop, setStop] = useState<HqStop>();
  const [task, setTask] = useState<{ role: CivicRole; step: number }>();
  const [project, setProject] = useState<CivicProject>();
  const characterId = character?.id;

  useEffect(() => {
    setProject(characterId ? readCivicProject(characterId) : undefined);
  }, [characterId]);

  const y = area === "council" ? civicHq.firstFloor : 0;
  const nextStopId = task?.role.stops[task.step];
  const nextStop = Object.values(hqStops)
    .flat()
    .find((candidate) => candidate.id === nextStopId);

  function path(destination: WalkPoint) {
    const [x, , z] = walker.positionRef.current;
    const route = routeInHq(area, [x, z], destination);
    if (!route) setStatus("Choose a clear route.");
    return route?.map((point) => worldPoint(point, y));
  }

  async function walkTo(destination: WalkPoint, selected?: HqStop) {
    if (transitioning.current) return;
    const route = path(destination);
    if (!route) return;
    setStop(undefined);
    setStatus("");
    if (!(await walker.walk(route))) return;
    setStop(selected);
    if (selected) {
      setTask((current) => {
        if (current?.role.stops[current.step] !== selected.id) return current;
        return { ...current, step: current.step + 1 };
      });
    }
  }

  async function transition(kind: "door" | "stairs") {
    if (transitioning.current || failed) return;
    const outside = area === "forecourt";
    const upstairs = area === "council";
    const approach =
      kind === "door"
        ? outside
          ? civicHq.entry
          : civicHq.vestibule
        : upstairs
          ? civicHq.stairLanding
          : civicHq.stairFoot;
    const route = path(approach);
    if (!route) return;
    transitioning.current = true;
    setStop(undefined);
    setStatus("");
    try {
      if (!(await walker.walk(route))) return;
      setCrossing(kind);
      const destination =
        kind === "door"
          ? worldPoint(outside ? [0, -6.55] : [0, 7.75])
          : worldPoint(
              upstairs ? civicHq.stairFoot : civicHq.stairLanding,
              upstairs ? 0 : civicHq.firstFloor,
            );
      if (!(await walker.walk([destination]))) {
        walker.place(worldPoint(approach, y));
        return;
      }
      if (kind === "door") {
        walker.place(worldPoint(outside ? civicHq.vestibule : civicHq.entry));
        setArea(outside ? "registry" : "forecourt");
      } else {
        setArea(upstairs ? "registry" : "council");
      }
    } finally {
      transitioning.current = false;
      setCrossing(undefined);
    }
  }

  function vote(proposal: CivicProject) {
    if (!characterId || stop?.id !== "chamber" || walker.walking) return;
    setProject(proposal);
    const saved = recordCivicProject(characterId, proposal);
    setStatus(saved ? proposal.notice : "Proposal recorded for this visit.");
  }

  const service = stop ? municipalServices[stop.id] : undefined;
  const disabled = Boolean(crossing) || failed;
  const visit = (destination: HqStop) => void walkTo(destination.point, destination);
  return (
    <section className="destination-venue-root" aria-label={civicHq.name}>
      <header>
        <h2 className="font-bold">{civicHq.name}</h2>
        <p className="text-xs text-muted-foreground">{hqAreaNames[area]}</p>
        {project?.destination === civicHq.slug && <p className="text-xs">{project.notice}</p>}
      </header>
      <div data-venue-viewport>
        <VenueSceneBoundary
          onError={() => setFailed(true)}
          fallback={<p>The 3D headquarters could not load.</p>}
        >
          <WorldCanvas
            camera={camera}
            frameloop="demand"
            dpr={[1, 1.5]}
            gl={{ antialias: false, powerPreference: "low-power" }}
            aria-label={hqAreaNames[area]}
            onSceneError={() => setFailed(true)}
            fallback={<p>The 3D headquarters is unavailable on this device.</p>}
          >
            <color attach="background" args={["#e1d9c5"]} />
            <hemisphereLight args={["#fff1db", "#77745c", 2.1]} />
            <directionalLight position={[8, 17, 7]} intensity={2.1} color="#ffe6c5" />
            <OkeBaaleHqCamera area={area} />
            <OkeBaaleHqScene
              area={area}
              doorOpen={crossing === "door"}
              {...(project && { project })}
              onDoor={() => void transition("door")}
              onStair={() => void transition("stairs")}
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
        {failed && <p role="alert">The 3D headquarters is unavailable on this device.</p>}
        {area !== "council" && (
          <Button
            size="sm"
            className="rounded-full"
            disabled={disabled}
            onClick={() => void transition("door")}
          >
            {area === "forecourt" ? "Enter service hall" : "Return to forecourt"}
          </Button>
        )}
        {area !== "forecourt" && (
          <Button
            size="sm"
            variant="secondary"
            className="rounded-full"
            disabled={disabled}
            onClick={() => void transition("stairs")}
          >
            {area === "registry" ? "Go to council chamber" : "Go to service hall"}
          </Button>
        )}
        <details>
          <summary className="mt-2 text-sm">Find a destination</summary>
          <nav className="venue-waypoints" aria-label="HQ destinations">
            {hqStops[area].map((destination) => (
              <Button
                key={destination.id}
                type="button"
                size="sm"
                variant="ghost"
                className="rounded-full"
                disabled={disabled}
                aria-pressed={stop?.id === destination.id}
                onClick={() => visit(destination)}
              >
                {destination.label}
              </Button>
            ))}
          </nav>
        </details>
        {stop && service && (
          <div>
            <h3 className="text-sm font-bold">{stop.label}</h3>
            <p className="text-xs">{service.instruction}</p>
            <Button
              size="sm"
              variant="secondary"
              className="mt-2 rounded-full"
              onClick={() => setStatus(service.result)}
            >
              {service.action}
            </Button>
          </div>
        )}
        {stop?.id === "agenda" && (
          <p className="text-xs">
            Ward agenda · Road repairs, street lighting, market sanitation, and park upkeep. Visit
            the public hearing to vote.
          </p>
        )}
        {stop?.id === "offices" && (
          <p className="text-xs">
            Executive offices · Review the ward agenda or continue to the public hearing.
          </p>
        )}
        {stop?.id === "chamber" && (
          <div>
            <h3 className="text-sm font-bold">Public hearing · Session vote</h3>
            <div className="venue-waypoints">
              {civicProjects.map((proposal) => (
                <Button
                  key={proposal.id}
                  size="sm"
                  variant="ghost"
                  className="rounded-full"
                  disabled={!characterId}
                  aria-pressed={project?.id === proposal.id}
                  onClick={() => vote(proposal)}
                >
                  {proposal.label} · {proposal.name}
                </Button>
              ))}
            </div>
          </div>
        )}
        <details>
          <summary className="mt-2 text-sm">Municipal practice tasks</summary>
          <div className="venue-waypoints">
            {civicRoles.map((role) => (
              <Button
                key={role.id}
                size="sm"
                variant="ghost"
                className="rounded-full"
                disabled={disabled || walker.walking}
                aria-pressed={task?.role.id === role.id}
                onClick={() => setTask({ role, step: 0 })}
              >
                {role.label}
              </Button>
            ))}
          </div>
          {task && (
            <p role="status" className="text-xs">
              {nextStop ? `Next stop · ${nextStop.label}` : `${task.role.label} practice complete.`}
            </p>
          )}
          <Link to="/jobs" className="text-xs font-semibold underline">
            Open Career Life for paid shifts
          </Link>
        </details>
        <p role="status" className={status ? "text-xs" : "sr-only"}>
          {status}
        </p>
      </div>
    </section>
  );
}
