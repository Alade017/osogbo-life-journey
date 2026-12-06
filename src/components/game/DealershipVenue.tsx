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
import { SHOWROOM_LOAD_RADIUS } from "@/components/3d/showroom-asset-config";
import { clearFailedShowroomAsset } from "@/components/3d/ShowroomAsset";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCamera, WorldLighting } from "@/components/3d/WorldScene";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { ApexMezzanine } from "@/components/3d/ApexFirstFloor";
import {
  createPrimeRideLayout,
  primeRideForecourt,
  primeRideGroundObstacles,
  primeRideSpaces,
  primeRideUpperFloor,
  PRIMERIDE_UPPER_Y,
} from "@/game/primeride-layout";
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
  const primeRide = slug === "car-dealership";
  const layout = useMemo(
    () => (primeRide ? createPrimeRideLayout(models.length) : createShowroomLayout(models.length)),
    [models.length, primeRide],
  );
  const spaces = useMemo(() => primeRideSpaces(layout), [layout]);
  const navigation = useMemo(
    () => showroomNavigation(layout, primeRide ? primeRideGroundObstacles(layout) : []),
    [layout, primeRide],
  );
  const forecourt = useMemo(() => primeRideForecourt(layout), [layout]);
  const upperFloor = useMemo(() => primeRideUpperFloor(layout), [layout]);
  const exteriorRoute = (from: WalkPoint, to: WalkPoint) =>
    primeRide ? forecourt.route(from, to) : showroomExteriorRoute(from, to, layout);
  const toUpper = ([x, z]: WalkPoint): [number, number, number] => [
    x,
    GROUND_Y + PRIMERIDE_UPPER_Y,
    z,
  ];
  const walker = useVenueMovement(slug, toRoom(layout.exteriorSpawn));
  const [inside, setInside] = useState(false);
  const [upstairs, setUpstairs] = useState(false);
  const [climbing, setClimbing] = useState(false);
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
    void walker.walk(path.map(upstairs ? toUpper : toRoom)).then((arrived) => {
      if (ticket !== request.current) return;
      setMessage(arrived ? "Arrived." : "Walk stopped.");
      if (arrived) after?.();
    });
  }
  function current(): WalkPoint {
    const [x, , z] = walker.positionRef.current;
    return [x, z];
  }
  async function climbStairs(up: boolean) {
    if (!inside || !character || sceneFailed || climbing || up === upstairs || crossing.current)
      return;
    const origin = up ? spaces.groundStairs : spaces.upperStairs;
    const originPoint = up ? toRoom : toUpper;
    const route = (up ? navigation : upperFloor).route(current(), origin);
    if (!route) {
      setMessage("Choose a clear route to the stairs.");
      return;
    }
    const ticket = ++request.current;
    cancel();
    setStation(null);
    setInspection(false);
    setClimbing(true);
    setMessage(up ? "Walking upstairs…" : "Walking downstairs…");
    let completed = false;
    try {
      if (!(await walker.walk(route.map(originPoint))) || ticket !== request.current) return;
      const lower = [toRoom(spaces.groundStairs), toRoom(spaces.stairFoot)];
      const upper = [toUpper(spaces.stairHead), toUpper(spaces.upperStairs)];
      const path = [...lower, ...upper];
      if (!(await walker.walk(up ? path : path.reverse())) || ticket !== request.current) return;
      completed = true;
      setUpstairs(up);
      setMessage(up ? "First floor" : "Ground floor");
    } finally {
      if (ticket === request.current) {
        setClimbing(false);
        if (!completed) {
          const canWalk = up ? navigation.canWalk : upperFloor.canWalk;
          if (!canWalk(current()) || walker.positionRef.current[1] !== originPoint(origin)[1]) {
            walker.place(originPoint(origin));
          }
          setMessage("Walk stopped.");
        }
      }
    }
  }

  function visitUpperRoom(id: string) {
    if (climbing) return;
    const room = spaces.upperStops.find((stop) => stop.id === id);
    if (room) walk(upperFloor.route(current(), room.point), () => setMessage(room.detail));
  }

  function visitGroundPoint(id: string) {
    if (climbing || crossing.current || upstairs) return;
    const stop = spaces.groundStops.find((point) => point.id === id);
    if (stop) walk(navigation.route(current(), stop.point), () => setMessage(stop.detail));
  }

  async function crossDoor(entering: boolean) {
    if (
      crossing.current ||
      climbing ||
      upstairs ||
      !character ||
      sceneFailed ||
      entering === inside
    )
      return;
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
        ? exteriorRoute(current(), layout.exteriorDoor)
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
          : !!exteriorRoute(position, layout.exteriorDoor);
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
    const expectedY = upstairs ? GROUND_Y + PRIMERIDE_UPPER_Y : GROUND_Y;
    if (
      walker.positionRef.current[1] !== expectedY ||
      !(inside
        ? (upstairs ? upperFloor : navigation).canWalk(current())
        : !!exteriorRoute(current(), layout.exteriorDoor))
    )
      walker.place(
        upstairs
          ? toUpper(spaces.upperStairs)
          : toRoom(inside ? layout.entrance : layout.exteriorDoor),
      );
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
    if (upstairs) {
      setMessage("Go back down the stairs before leaving.");
      return;
    }
    void crossDoor(false);
  }
  function go(point: WalkPoint) {
    if (crossing.current || climbing) return;
    if (upstairs) {
      walk(upperFloor.route(current(), point));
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
      walk(inside ? navigation.route(current(), point) : exteriorRoute(current(), point));
    }
  }
  function approach(index: number) {
    const model = models[index];
    if (crossing.current || climbing || upstairs || !inside || !model) return;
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
                width={
                  inspecting
                    ? layout.displayWidth + 1
                    : primeRide && !inside
                      ? layout.width + 14
                      : primeRide
                        ? 29
                        : 12
                }
                depth={
                  inspecting
                    ? layout.displayDepth + 1
                    : primeRide && !inside
                      ? layout.depth + 11
                      : primeRide
                        ? 27
                        : 12
                }
                stage
                horizontalOrbit={inspecting}
                verticalOrbit={inspecting}
                maxZoom={3}
                target={
                  inspecting && station !== null
                    ? [layout.bays[station]!.x, 0.9, layout.bays[station]!.z]
                    : upstairs && inside
                      ? [
                          walker.position[0] * 0.45,
                          PRIMERIDE_UPPER_Y + 0.55,
                          spaces.galleryEdge - 5,
                        ]
                      : primeRide && !inside
                        ? [2, 1.6, 3.5]
                        : [
                            walker.position[0],
                            1.2 + Math.max(0, walker.position[1] - GROUND_Y),
                            walker.position[2],
                          ]
                }
                zoom={
                  inspecting ? 1.65 : upstairs && inside ? 1.22 : primeRide && !inside ? 1 : 1.35
                }
              />
              <WorldLighting
                size={Math.max(layout.width, layout.depth) / 2 + 8}
                contactShadows={false}
              />
              {inside && upstairs ? (
                <ApexMezzanine
                  layout={layout}
                  onWalk={go}
                  onRoom={visitUpperRoom}
                  onStairs={() => void climbStairs(false)}
                />
              ) : inside ? (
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
                  onPoint={visitGroundPoint}
                  onStairs={() => void climbStairs(!upstairs)}
                  onAssetReady={assetReady}
                  onAssetError={assetError}
                  onAssetUnmounted={assetUnmounted}
                  attempts={attempts}
                />
              ) : (
                <DealershipExterior layout={layout} style={style} onEnter={enter} onWalk={go} />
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
          disabled={!character || sceneFailed || transitioning || climbing || upstairs}
          onClick={inside ? exit : enter}
          className="rounded-full border border-edge px-3 py-1.5 text-sm"
        >
          {inside ? "Walk to exit" : "Walk to entrance"}
        </button>
        {inside && primeRide && (
          <button
            type="button"
            disabled={!character || sceneFailed || climbing || transitioning}
            onClick={() => void climbStairs(!upstairs)}
            className="rounded-full border border-edge px-3 py-1.5 text-sm"
          >
            {upstairs ? "Ground floor" : "First floor"}
          </button>
        )}
        {inside &&
          primeRide &&
          (upstairs ? spaces.upperStops : spaces.groundStops).map(({ id, label }) => (
            <button
              key={id}
              type="button"
              disabled={!character || transitioning || climbing || sceneFailed}
              className="rounded-full border border-edge px-3 py-1.5 text-sm"
              onClick={() => (upstairs ? visitUpperRoom(id) : visitGroundPoint(id))}
            >
              {label}
            </button>
          ))}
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
