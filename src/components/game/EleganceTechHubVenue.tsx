import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { SceneObjectSheet } from "@/components/game/SceneObjectSheet";
import {
  sceneActionReceipt,
  sceneObjectActions,
  timedActionSeconds,
  type SceneAction,
} from "@/lib/scene-object-actions";
import { q } from "@/lib/game";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import { useRenderQuality } from "@/hooks/use-render-quality";
import { WORLD_RENDER_QUALITY } from "@/components/3d/render-quality";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCamera, WorldLighting } from "@/components/3d/WorldScene";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { EleganceTechHubScene } from "@/components/3d/EleganceTechHubScene";
import {
  eleganceTechHub as hub,
  hubPassages,
  hubRestroom,
  hubStations,
  hubWorldPoint,
  routeInHub,
  type HubArea,
  type HubPassage,
} from "@/game/elegance-tech-hub";
import type { WalkPoint } from "@/game/grid-walk-path";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

const areaLabels: Record<HubArea, string> = {
  forecourt: "Forecourt",
  showroom: "Ground floor · Computer showroom",
  workplace: "First floor · Coworking and training",
};

const passageIds = Object.keys(hubPassages) as HubPassage[];

export function EleganceTechHubVenue({
  onStationChange,
}: {
  onStationChange?: ((stationId: string | null) => void) | undefined;
} = {}) {
  const { data: character } = useQuery(q.character());
  const { data: equipment } = useQuery(q.equipment());
  const quality = WORLD_RENDER_QUALITY[useRenderQuality()];
  const outfit = useMemo(() => normalizeEquippedItems(equipment), [equipment]);
  const raw = character?.appearance;
  const appearance = useMemo(
    () =>
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as Appearance)
        : parseSavedAppearance(raw),
    [raw],
  );
  const walker = useVenueMovement(hub.slug, hubWorldPoint("forecourt", hub.spawn), 4.2);
  const [area, setArea] = useState<HubArea>("forecourt");
  const [selected, setSelected] = useState<string | null>(null);
  const [station, setStation] = useState<(typeof hubStations.showroom)[number] | null>(null);
  useEffect(() => {
    onStationChange?.(station?.id ?? null);
  }, [station, onStationChange]);
  // Reaching a showroom station opens its action sheet, like the venue scene objects do.
  const [stationSheetOpen, setStationSheetOpen] = useState(false);
  const [stationReceipt, setStationReceipt] = useState("");
  useEffect(() => {
    if (!station) return;
    setStationSheetOpen(true);
    setStationReceipt("");
  }, [station]);
  const stationActions: readonly SceneAction[] = station
    ? sceneObjectActions({
        venueSlug: hub.slug,
        fixtureId: station.id,
        kind: "display",
        seated: false,
      })
    : [];
  // A timed action seats the player at the table until it finishes, then they stand up.
  const [seatedStation, setSeatedStation] = useState<string | null>(null);
  const [compareProgress, setCompareProgress] = useState<number | null>(null);
  useEffect(() => {
    if (!seatedStation) return;
    const seconds = timedActionSeconds("compare-models") ?? 10;
    const started = Date.now();
    const timer = window.setInterval(() => {
      const progress = Math.min(1, (Date.now() - started) / (seconds * 1000));
      if (progress < 1) {
        setCompareProgress(progress);
        return;
      }
      window.clearInterval(timer);
      setSeatedStation(null);
      setCompareProgress(null);
      setStationReceipt(sceneActionReceipt("compare-models"));
    }, 100);
    return () => window.clearInterval(timer);
  }, [seatedStation]);
  const seatedStationPoint = seatedStation
    ? hubStations.showroom.find((item) => item.id === seatedStation)
    : undefined;
  const seatedPosition = seatedStationPoint
    ? hubWorldPoint("showroom", [seatedStationPoint.x, seatedStationPoint.z])
    : undefined;
  const handleStationAction = useCallback(
    (action: SceneAction) => {
      if (action.id === "compare-models") {
        if (!station || seatedStation) return;
        setSeatedStation(station.id);
        setCompareProgress(0);
        setStationReceipt("Comparing the two models…");
        return;
      }
      setStationReceipt(sceneActionReceipt(action.id));
    },
    [station, seatedStation],
  );
  const [message, setMessage] = useState("");
  const [crossing, setCrossing] = useState<HubPassage | null>(null);
  const [failed, setFailed] = useState(false);
  const crossingRef = useRef(false);
  const request = useRef(0);
  const onError = useCallback(() => setFailed(true), []);

  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );

  function routeTo(point: WalkPoint) {
    const [x, , z] = walker.positionRef.current;
    return routeInHub(area, [x, z], point)?.map((step) => hubWorldPoint(area, step));
  }

  async function walkTo(point: WalkPoint, stop?: (typeof hubStations.showroom)[number]) {
    if (crossingRef.current) return;
    const ticket = ++request.current;
    walker.cancel();
    const path = routeTo(point);
    setStation(null);
    setSelected(stop?.id ?? null);
    if (!path) {
      setMessage("That path is blocked. Choose a clear spot.");
      return;
    }
    setMessage(stop ? `Walking to ${stop.label}…` : "");
    const arrived = await walker.walk(path);
    if (request.current !== ticket) return;
    setStation(arrived ? (stop ?? null) : null);
    setMessage(arrived ? (stop?.label ?? "Arrived.") : "Walk stopped.");
  }

  function visit(id: string) {
    if (seatedStation) {
      setMessage("Finish comparing before you move.");
      return;
    }
    const stop = hubStations[area].find((item) => item.id === id);
    if (stop) void walkTo(stop.approach, stop);
  }

  async function cross(passage: HubPassage) {
    if (crossingRef.current) return;
    const { from, to, approaches } = hubPassages[passage];
    if (area !== from && area !== to) return;
    const forward = area === from;
    const next = forward ? to : from;
    const start = approaches[forward ? 0 : 1];
    const finish = approaches[forward ? 1 : 0];
    const path = routeTo(start);
    if (!path) {
      setMessage("The passage is blocked.");
      return;
    }
    crossingRef.current = true;
    const ticket = ++request.current;
    setSelected(null);
    setStation(null);
    setMessage("");
    setCrossing(passage);
    try {
      if (!(await walker.walk(path)) || ticket !== request.current) return;
      const points =
        passage === "stairs"
          ? [
              hubWorldPoint("showroom", [0, hub.stairs.bottom]),
              hubWorldPoint("workplace", [0, hub.stairs.top]),
            ]
          : [];
      if (!forward) points.reverse();
      const arrived = await walker.walk([...points, hubWorldPoint(next, finish)]);
      if (ticket !== request.current) return;
      if (!arrived) {
        walker.place(hubWorldPoint(area, start));
        setMessage("Walk stopped.");
        return;
      }
      setArea(next);
      setMessage(areaLabels[next]);
    } finally {
      if (ticket === request.current) {
        crossingRef.current = false;
        setCrossing(null);
      }
    }
  }

  const outside = area === "forecourt";
  return (
    <section className="destination-venue-root" aria-label={hub.name}>
      <header>
        <h2>{hub.name}</h2>
        <span className="text-xs text-muted-foreground">{areaLabels[area]}</span>
      </header>
      <div data-venue-viewport>
        <VenueSceneBoundary onError={onError}>
          <WorldCanvas
            frameloop="demand"
            dpr={[1, quality.maxDpr]}
            gl={{ antialias: false, powerPreference: "low-power" }}
            onSceneError={onError}
            fallback={<p>3D view unavailable. Use the venue controls below.</p>}
            aria-label={`Walk through ${hub.name}`}
          >
            <color attach="background" args={[outside ? "#dce5eb" : "#e7e3da"]} />
            <WorldCamera
              width={outside ? hub.lot.right - hub.lot.left : hub.width}
              depth={outside ? hub.lot.front - hub.lot.back : hub.depth}
              stage
              target={[
                outside ? 1.5 : walker.position[0] * 0.18,
                outside ? 2.1 : walker.position[1] + 0.85,
                outside ? 4 : walker.position[2] * 0.2,
              ]}
              zoom={outside ? 1.15 : 1.44}
            />
            <WorldLighting size={34} />
            <EleganceTechHubScene
              area={area}
              crossing={crossing}
              selected={selected}
              onWalk={(point) => void walkTo(point)}
              onPassage={(passage) => void cross(passage)}
              onVisit={visit}
            />
            {character && (
              <WorldCharacter
                position={seatedPosition ?? walker.position}
                taskPose={seatedStation ? "compare" : undefined}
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
          <p role="alert">The 3D view is unavailable. You can still use the venue controls.</p>
        )}
        <div className="flex flex-wrap gap-2">
          {passageIds.map((id) => {
            const { from, to, labels } = hubPassages[id];
            return (
              (from === area || to === area) && (
                <Button
                  key={id}
                  size="sm"
                  disabled={crossing !== null}
                  onClick={() => void cross(id)}
                >
                  {labels[from === area ? 0 : 1]}
                </Button>
              )
            );
          })}
        </div>
        {hubStations[area].length > 0 && (
          <details>
            <summary>Choose a station</summary>
            <div className="flex flex-wrap gap-2">
              {hubStations[area].map((stop) => (
                <Button
                  variant="outline"
                  size="sm"
                  key={stop.id}
                  disabled={crossing !== null}
                  aria-pressed={selected === stop.id}
                  onClick={() => visit(stop.id)}
                >
                  {stop.label}
                </Button>
              ))}
              {area === "workplace" && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={crossing !== null}
                  onClick={() => void walkTo(hubRestroom)}
                >
                  Restroom
                </Button>
              )}
            </div>
          </details>
        )}
        <p role="status">{message}</p>
        {station && <p className="text-sm">{station.detail}</p>}
        {station && stationSheetOpen && stationActions.length > 0 && (
          <SceneObjectSheet
            title={station.label}
            subtitle={station.kind === "counter" ? "Reception desk" : "Showroom"}
            actions={stationActions}
            receipt={stationReceipt}
            progress={compareProgress}
            onAction={handleStationAction}
            onClose={() => setStationSheetOpen(false)}
          />
        )}
        {station?.service === "jobs" && (
          <Button asChild>
            <Link to="/jobs">Jobs &amp; shifts</Link>
          </Button>
        )}
        {station?.service === "courses" && (
          <Button asChild>
            <Link to="/education">Courses</Link>
          </Button>
        )}
      </div>
    </section>
  );
}
