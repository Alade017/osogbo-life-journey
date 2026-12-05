import { useProductInspection } from "@/hooks/use-product-inspection";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { q } from "@/lib/game";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { parseSavedAppearance } from "@/game/character-animation";
import type { Appearance } from "@/game/avatar-appearance";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { useRenderQuality } from "@/hooks/use-render-quality";
import { WORLD_RENDER_QUALITY } from "@/components/3d/render-quality";
import { SHOWROOM_LOAD_RADIUS, clearFailedShowroomAsset } from "@/components/3d/ShowroomAsset";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCamera, WorldLighting } from "@/components/3d/WorldScene";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { DealershipExterior, DealershipInterior } from "@/components/3d/DealershipEnvironment";
import {
  createShowroomLayout,
  showroomNavigation,
  showroomExteriorRoute,
} from "@/game/showroom-navigation";
import type { WalkPoint } from "@/game/grid-walk-path";
import { getShowroomModels } from "@/data/showroom-models";
import { showroomDestinations } from "@/data/showroom-destinations";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

type DealershipId = "car-dealership" | "cinema-event-hall";
const height = 0.06;
/** Standing height of the avatar on the ground floor; climbing adds to it. */
const GROUND_Y = height;
const toRoom = ([x, z]: WalkPoint): [number, number, number] => [x, height, z];

export default function DealershipVenue({ slug }: { slug: DealershipId }) {
  const { data: character } = useQuery(q.character());
  const { data: equipment } = useQuery(q.equipment());
  const renderQuality = useRenderQuality();
  const quality = WORLD_RENDER_QUALITY[renderQuality];
  const loadRadius = SHOWROOM_LOAD_RADIUS[renderQuality];
  const outfit = useMemo(() => normalizeEquippedItems(equipment), [equipment]);
  const raw = character?.appearance;
  const appearance = useMemo(
    () =>
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as Appearance)
        : parseSavedAppearance(raw),
    [raw],
  );
  const models = useMemo(() => getShowroomModels(slug), [slug]);
  const layout = useMemo(() => createShowroomLayout(models.length), [models.length]);
  const navigation = useMemo(() => showroomNavigation(layout), [layout]);
  const walker = useVenueMovement(slug, toRoom(layout.exteriorSpawn));
  const [inside, setInside] = useState(false);
  const [upstairs, setUpstairs] = useState(false);
  const [climbing, setClimbing] = useState(false);
  const climbLock = useRef(false);
  const crossing = useRef(false);
  const [transitioning, setTransitioning] = useState(false);
  const [message, setMessage] = useState("Walk to the entrance to enter.");
  const {
    attempts,
    retryAsset,
    assets,
    station,
    setStation,
    inspection,
    setInspection,
    assetReady,
    assetError,
    assetUnmounted,
  } = useProductInspection();
  const product = station === null ? undefined : models[station];
  const canInspect = !!product && assets[product.id] === "ready";
  const inspecting = inspection && canInspect;
  const [sceneFailed, setSceneFailed] = useState(false);
  const [sceneAttempt, setSceneAttempt] = useState(0);
  const style =
    slug === "cinema-event-hall" ? "exotic" : slug === "car-dealership" ? "apex" : "standard";
  const request = useRef(0);
  const { cancel } = walker;
  useEffect(
    () => () => {
      request.current++;
      cancel();
    },
    [cancel],
  );
  const onError = useCallback(() => {
    request.current++;
    cancel();
    crossing.current = false;
    setTransitioning(false);
    climbLock.current = false;
    setClimbing(false);
    setSceneFailed(true);
    setStation(null);
    setInspection(false);
    setMessage("The 3D environment is unavailable.");
  }, [cancel, setStation, setInspection]);

  function walk(path: WalkPoint[] | null, after?: () => void) {
    const ticket = ++request.current;
    walker.cancel();
    setStation(null);
    setInspection(false);
    if (!character || !path || sceneFailed) {
      setMessage(
        sceneFailed
          ? "The 3D environment is unavailable."
          : character
            ? "Choose a clear walking route."
            : "Your character is not ready.",
      );
      return;
    }
    setMessage("Walking…");
    void walker.walk(path.map(toRoom)).then((arrived) => {
      if (ticket !== request.current) return;
      setMessage(arrived ? "Arrived." : "Walk stopped.");
      if (arrived) after?.();
    });
  }
  function current(): WalkPoint {
    const [x, , z] = walker.positionRef.current;
    return [x, z];
  }
  // Staircase in the apex showroom (see ApexStairs): it runs from the ground at stairBottom up to
  // the mezzanine at stairTop, 4.1 m higher. Both points sit on the left side, clear of the bays.
  const stairHeight = 4.1;
  const stairX = -layout.width / 2 + 1;
  const stairBottom: WalkPoint = [stairX, -2];
  const stairTop: WalkPoint = [stairX, layout.depth / 2 - 14 + 1.2];
  /** Moves the avatar along the stairs while its height changes. Resolves false if cancelled. */
  function animateClimb(
    from: WalkPoint,
    to: WalkPoint,
    heightFrom: number,
    heightTo: number,
    ticket: number,
  ) {
    const duration = 3200;
    return new Promise<boolean>((resolve) => {
      const started = performance.now();
      const step = (now: number) => {
        if (ticket !== request.current) {
          resolve(false);
          return;
        }
        const t = Math.max(0, Math.min(1, (now - started) / duration));
        // The height rides in the walker's y value, so one state update per frame moves the avatar.
        const rise = heightFrom + (heightTo - heightFrom) * t;
        walker.place([from[0], GROUND_Y + rise, from[1] + (to[1] - from[1]) * t]);
        if (t < 1) requestAnimationFrame(step);
        else resolve(true);
      };
      requestAnimationFrame(step);
    });
  }
  /** Walks to the foot of the stairs and climbs (or descends) them, then switches floor. */
  async function climbStairs(up: boolean) {
    if (!inside || !character || sceneFailed || climbLock.current || up === upstairs || crossing.current)
      return;
    const ticket = ++request.current;
    cancel();
    setStation(null);
    setInspection(false);
    climbLock.current = true;
    setClimbing(true);
    try {
      if (up) {
        setMessage("Walking to the stairs…");
        const path = navigation.route(current(), stairBottom);
        if (!path || !(await walker.walk(path.map(toRoom))) || ticket !== request.current) return;
        setMessage("Climbing the stairs…");
        if (!(await animateClimb(stairBottom, stairTop, 0, stairHeight, ticket))) return;
        setUpstairs(true);
        setMessage("First floor. Use the stairs to go back down.");
      } else {
        setMessage("Going down the stairs…");
        if (!(await animateClimb(stairTop, stairBottom, stairHeight, 0, ticket))) return;
        setUpstairs(false);
        setMessage("Ground floor.");
      }
    } finally {
      if (ticket === request.current) {
        climbLock.current = false;
        setClimbing(false);
      }
    }
  }
  async function crossDoor(entering: boolean) {
    if (crossing.current || climbLock.current || !character || sceneFailed || entering === inside) return;
    const ticket = ++request.current;
    crossing.current = true;
    setTransitioning(true);
    cancel();
    setStation(null);
    setInspection(false);
    setMessage(entering ? "Entering showroom…" : "Leaving showroom…");
    let crossed = false;
    try {
      const path = entering
        ? showroomExteriorRoute(current(), layout.exteriorDoor, layout)
        : navigation.route(current(), layout.entrance);
      if (!path || !(await walker.walk(path.map(toRoom))) || ticket !== request.current) return;
      if (!(await walker.walk([toRoom(layout.threshold)])) || ticket !== request.current) return;
      crossed = true;
      setInside(entering);
      const destination = entering ? layout.entrance : layout.exteriorDoor;
      if (!(await walker.walk([toRoom(destination)])) || ticket !== request.current) {
        if (ticket === request.current) walker.place(toRoom(destination));
        return;
      }
      setMessage(
        entering
          ? "Tap the floor to walk or approach a vehicle."
          : "You are outside the dealership.",
      );
    } finally {
      if (ticket === request.current) {
        // A cancelled crossing must not strand the avatar on the non-walkable threshold.
        const position = current();
        const settledInside = crossed ? entering : inside;
        const valid = settledInside
          ? navigation.canWalk(position)
          : !!showroomExteriorRoute(position, layout.exteriorDoor, layout);
        if (!valid) walker.place(toRoom(settledInside ? layout.entrance : layout.exteriorDoor));
        crossing.current = false;
        setTransitioning(false);
        setMessage((previous) =>
          previous === "Entering showroom…" || previous === "Leaving showroom…"
            ? "Walk stopped."
            : previous,
        );
      }
    }
  }
  function retryScene() {
    if (!sceneFailed) return;
    request.current++;
    cancel();
    const height = walker.positionRef.current[1];
    if (inside && Math.abs(height - (GROUND_Y + (upstairs ? stairHeight : 0))) > 0.01) {
      const landing = upstairs ? stairTop : stairBottom;
      walker.place([landing[0], GROUND_Y + (upstairs ? stairHeight : 0), landing[1]]);
    }
    if (
      !upstairs && !(inside
        ? navigation.canWalk(current())
        : !!showroomExteriorRoute(current(), layout.exteriorDoor, layout))
    )
      walker.place(toRoom(inside ? layout.entrance : layout.exteriorDoor));
    setStation(null);
    setInspection(false);
    setSceneFailed(false);
    setSceneAttempt((previous) => previous + 1);
    setMessage(
      inside ? "Tap the floor to walk or approach a vehicle." : "Walk to the entrance to enter.",
    );
  }
  function enter() {
    void crossDoor(true);
  }
  function exit() {
    if (climbLock.current || crossing.current) return;
    if (upstairs) {
      setMessage("Go back down the stairs before leaving.");
      return;
    }
    void crossDoor(false);
  }
  function go(point: WalkPoint) {
    if (crossing.current || climbLock.current) return;
    if (upstairs) {
      setMessage("Use the stairs to go back down to the ground floor.");
      return;
    }
    if (
      !inside &&
      Math.abs(point[0]) <= layout.entranceWidth / 2 &&
      point[1] <= layout.exteriorDoor[1] + 0.35
    ) {
      enter();
    } else if (
      inside &&
      Math.abs(point[0]) <= layout.entranceWidth / 2 &&
      point[1] >= layout.entrance[1]
    ) {
      exit();
    } else {
      walk(
        inside
          ? navigation.route(current(), point)
          : showroomExteriorRoute(current(), point, layout),
      );
    }
  }
  function approach(index: number) {
    const model = models[index];
    if (crossing.current || climbLock.current || upstairs || !inside || !model) return;
    walk(navigation.approach(current(), index), () => {
      setStation(index);
      setMessage("Vehicle display reached.");
    });
  }

  return (
    <section className="destination-venue-root" aria-label={showroomDestinations[slug].name}>
      <header>
        <h2>{showroomDestinations[slug].name}</h2>
      </header>
      <div data-venue-viewport>
        {sceneFailed ? (
          <p role="alert">The 3D environment could not load. Use Retry scene below.</p>
        ) : (
          <VenueSceneBoundary
            key={sceneAttempt}
            onError={onError}
            fallback={<p role="alert">The 3D environment could not load.</p>}
          >
            <WorldCanvas
              frameloop="demand"
              dpr={[1, quality.maxDpr]}
              gl={{ antialias: false, powerPreference: "low-power" }}
              onSceneError={onError}
              fallback={<p>WebGL is unavailable.</p>}
            >
              <WorldCamera
                width={inspecting ? layout.displayWidth + 1 : style === "apex" ? 26 : 12}
                depth={inspecting ? layout.displayDepth + 1 : style === "apex" ? 26 : 12}
                stage
                horizontalOrbit={inspecting}
                verticalOrbit={inspecting}
                maxZoom={3}
                target={
                  inspecting && station !== null
                    ? [layout.bays[station]!.x, 0.9, layout.bays[station]!.z]
                    : upstairs && inside
                      ? [0, 4.5, layout.depth / 2 - 7]
                      : [
                          walker.position[0],
                          1.2 + Math.max(0, walker.position[1] - GROUND_Y),
                          walker.position[2],
                        ]
                }
                zoom={inspecting ? 1.65 : upstairs && inside ? 1.6 : style === "apex" ? 1.3 : 1.5}
              />
              <WorldLighting
                size={Math.max(layout.width, layout.depth) / 2 + 8}
                contactShadows={false}
              />
              {inside ? (
                <DealershipInterior
                  loadRadius={loadRadius}
                  layout={layout}
                  viewer={[walker.position[0], walker.position[2]]}
                  style={style}
                  activeBay={station}
                  models={models}
                  onWalk={go}
                  onSelect={approach}
                  onExit={exit}
                  onInfo={setMessage}
                  onStairs={() => void climbStairs(!upstairs)}
                  onAssetReady={assetReady}
                  onAssetError={assetError}
                  onAssetUnmounted={assetUnmounted}
                  attempts={attempts}
                />
              ) : (
                <DealershipExterior
                  layout={layout}
                  style={style}
                  onEnter={enter}
                  onWalk={go}
                  onInfo={setMessage}
                />
              )}
              {character && (
                <group position={[walker.position[0], walker.position[1], walker.position[2]]}>
                  <WorldCharacter
                    position={[0, 0, 0]}
                    facing={walker.facing}
                    animation={walker.walking || climbing ? "walk" : "idle"}
                    name={character.name}
                    gender={character.gender}
                    appearance={appearance}
                    equipment={outfit}
                  />
                </group>
              )}
            </WorldCanvas>
          </VenueSceneBoundary>
        )}
      </div>
      <div data-venue-controls>
        <p role="status">{message}</p>
        {sceneFailed && (
          <button
            type="button"
            onClick={retryScene}
            className="rounded-full border border-edge px-3 py-1.5 text-sm"
          >
            Retry scene
          </button>
        )}
        <button
          type="button"
          disabled={!character || sceneFailed || transitioning || climbing}
          onClick={inside ? exit : enter}
          className="rounded-full border border-edge px-3 py-1.5 text-sm"
        >
          {inside ? "Walk to exit" : "Walk to entrance"}
        </button>
        {!inside && (
          <button
            type="button"
            disabled={!character || sceneFailed || transitioning || climbing}
            onClick={() => walk(showroomExteriorRoute(current(), layout.exteriorSpawn, layout))}
            className="rounded-full border border-edge px-3 py-1.5 text-sm"
          >
            Return to entrance
          </button>
        )}
        {inside && style === "apex" && (
          <button
            type="button"
            disabled={climbing || transitioning || sceneFailed}
            onClick={() => void climbStairs(!upstairs)}
            className="rounded-full border border-edge px-3 py-1.5 text-sm"
          >
            {upstairs ? "Ground floor" : "First floor"}
          </button>
        )}
        {inside && station !== null && !walker.walking && !sceneFailed && (
          <div className="flex flex-wrap items-center gap-2" aria-label="Vehicle interactions">
            <span className="text-sm font-medium capitalize">{models[station]?.label}</span>
            {canInspect ? (
              <button
                type="button"
                aria-pressed={inspecting}
                onClick={() => setInspection((value) => !value)}
                className="rounded-full border border-edge px-3 py-1.5 text-sm"
              >
                {inspecting ? "Return to character" : "Inspect vehicle"}
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span role="status" className="text-xs">
                  {product && assets[product.id] === "failed"
                    ? "Model unavailable."
                    : "Loading model…"}
                </span>
                {product && assets[product.id] === "failed" && (
                  <button
                    type="button"
                    className="rounded-full border border-edge px-3 py-1.5 text-sm"
                    onClick={() => {
                      clearFailedShowroomAsset(product.url);
                      retryAsset(product.id);
                    }}
                  >
                    Retry model
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
