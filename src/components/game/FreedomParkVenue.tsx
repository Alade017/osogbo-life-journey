import { CivicWorksSign } from "@/components/3d/CivicWorksSign";
import { useCivicProject } from "@/hooks/use-civic-project";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PerspectiveCamera } from "three";
import { FreedomParkCamera, FreedomParkScene } from "@/components/3d/FreedomParkScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { Button } from "@/components/ui/button";
import { useVenueMovement } from "@/hooks/use-house-movement";
import {
  freedomPark,
  routeInPark,
  parkStops,
  type ParkArea,
  type ParkStop,
} from "@/game/freedom-park";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import { SceneObjectSheet } from "@/components/game/SceneObjectSheet";
import {
  parkStopActions,
  sceneActionReceipt,
  timedActionSeconds,
  type SceneAction,
} from "@/lib/scene-object-actions";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

const worldPoint = ([x, z]: WalkPoint): [number, number, number] => [x, 0.04, z];

export function FreedomParkVenue({
  locationName,
  onOpenActivities,
}: {
  locationName: string;
  onOpenActivities?: (() => void) | undefined;
}) {
  const { data: character } = useQuery(q.character());
  const civicProject = useCivicProject(character?.id, freedomPark.slug);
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
  const walker = useVenueMovement(freedomPark.slug, worldPoint(freedomPark.spawn), 3.6);
  const [area, setArea] = useState<ParkArea>("grounds");
  const [doorOpen, setDoorOpen] = useState(false);
  const [crossing, setCrossing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState("");
  const doorBusy = useRef(false);
  const markFailed = useCallback(() => setFailed(true), []);
  const [sheetStop, setSheetStop] = useState<ParkStop | null>(null);
  const [sheetReceipt, setSheetReceipt] = useState("");
  const [seatedStop, setSeatedStop] = useState<ParkStop | null>(null);
  const [sheetProgress, setSheetProgress] = useState<number | null>(null);

  // The swing stands the player up after its timed duration.
  useEffect(() => {
    if (seatedStop?.id !== "swings") return;
    const seconds = timedActionSeconds("swing") ?? 10;
    const started = Date.now();
    const timer = window.setInterval(() => {
      const progress = Math.min(1, (Date.now() - started) / (seconds * 1000));
      if (progress < 1) {
        setSheetProgress(progress);
        return;
      }
      window.clearInterval(timer);
      setSeatedStop(null);
      setSheetProgress(null);
      setSheetReceipt(sceneActionReceipt("swing"));
    }, 100);
    return () => window.clearInterval(timer);
  }, [seatedStop]);

  async function walkTo(destination: WalkPoint, stop?: ParkStop) {
    if (doorBusy.current) return;
    if (seatedStop) {
      setStatus("Stand up to move.");
      return;
    }
    const [x, , z] = walker.positionRef.current;
    const route = routeInPark(area, [x, z], destination);
    if (!route) {
      setStatus("Choose a clear spot.");
      return;
    }
    setStatus("");
    if ((await walker.walk(route.map(worldPoint))) && stop) {
      setStatus(stop.label);
      if (stop.id === "playground") {
        onOpenActivities?.();
      } else {
        setSheetReceipt("");
        setSheetStop(stop);
      }
    }
  }

  async function crossDoor() {
    if (doorBusy.current) return;
    if (seatedStop) {
      setStatus("Stand up to move.");
      return;
    }
    const outside = area === "grounds";
    const approach = outside ? freedomPark.outsideDoor : freedomPark.insideDoor;
    const destination = outside ? freedomPark.insideDoor : freedomPark.outsideDoor;
    const [x, , z] = walker.positionRef.current;
    const route = routeInPark(area, [x, z], approach);
    if (!route) {
      setStatus("The path to the entrance is blocked.");
      return;
    }
    doorBusy.current = true;
    setCrossing(true);
    setStatus("");
    try {
      if (!(await walker.walk(route.map(worldPoint)))) return;
      setDoorOpen(true);
      if (await walker.walk([worldPoint(destination)])) {
        setArea(outside ? "pavilion" : "grounds");
      } else {
        walker.place(worldPoint(approach));
      }
    } finally {
      doorBusy.current = false;
      setDoorOpen(false);
      setCrossing(false);
    }
  }

  const visit = (stop: ParkStop) => {
    // Tapping the object you are sitting on reopens its sheet, so you can stand up.
    if (seatedStop?.id === stop.id) {
      setSheetReceipt("");
      setSheetStop(stop);
      return;
    }
    void walkTo(stop.point, stop);
  };

  function handleSheetAction(action: SceneAction) {
    const stop = sheetStop;
    if (!stop) return;
    if (action.id === "sit-down" || action.id === "swing") {
      setSeatedStop(stop);
      setSheetReceipt(action.id === "swing" ? "Swinging…" : sceneActionReceipt(action.id));
      if (action.id === "swing") setSheetProgress(0);
      return;
    }
    if (action.id === "stand-up") {
      setSeatedStop(null);
    }
    setSheetReceipt(sceneActionReceipt(action.id));
  }

  const sheetActions = sheetStop
    ? parkStopActions({ stopId: sheetStop.id, seated: seatedStop?.id === sheetStop.id })
    : [];
  const inside = area === "pavilion";

  return (
    <section className="destination-venue-root" aria-label={locationName}>
      <header>
        <h2 className="font-bold">{locationName}</h2>
        <span className="text-xs text-muted-foreground">
          {inside ? "Pavilion" : "Park grounds"}
        </span>
        {civicProject && <p className="text-xs">{civicProject.notice}</p>}
      </header>
      <div data-venue-viewport>
        <VenueSceneBoundary onError={markFailed} fallback={<p>The 3D park could not load.</p>}>
          <WorldCanvas
            camera={camera}
            frameloop="demand"
            dpr={[1, 1.5]}
            gl={{ antialias: false, powerPreference: "low-power" }}
            aria-label={inside ? "Freedom Park pavilion" : "Freedom Park grounds"}
            onSceneError={markFailed}
            fallback={<p>The 3D park is unavailable on this device.</p>}
          >
            <color attach="background" args={["#e2e8d5"]} />
            <hemisphereLight args={["#fff5e2", "#7d8076", 1.85]} />
            <directionalLight position={[8, 16, 6]} intensity={2.1} color="#ffe9c8" />
            <FreedomParkCamera area={area} player={walker.position} />
            {civicProject && area === "grounds" && (
              <CivicWorksSign at={[-8.5, 0, 11.65]} text="PARK UPKEEP" />
            )}
            <FreedomParkScene
              area={area}
              doorOpen={doorOpen}
              onDoor={() => void crossDoor()}
              onWalk={(point) => void walkTo(point)}
              onVisit={visit}
            />
            {character && (
              <WorldCharacter
                position={seatedStop ? worldPoint(seatedStop.point) : walker.position}
                taskPose={seatedStop ? "sit" : undefined}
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
      {sheetStop && (
        <SceneObjectSheet
          title={sheetStop.label}
          subtitle={inside ? "Pavilion" : "Park grounds"}
          actions={sheetActions}
          receipt={sheetReceipt}
          progress={sheetProgress}
          onAction={handleSheetAction}
          onClose={() => setSheetStop(null)}
        />
      )}
      <div data-venue-controls>
        {failed && <p role="alert">You can still open the park’s activities.</p>}
        <Button
          size="sm"
          className="rounded-full"
          disabled={crossing || failed}
          onClick={() => void crossDoor()}
        >
          {inside ? "Return to park" : "Enter pavilion"}
        </Button>
        <nav
          className="venue-waypoints"
          aria-label={inside ? "Pavilion destinations" : "Park grounds destinations"}
        >
          {parkStops[area].map((stop) => (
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
