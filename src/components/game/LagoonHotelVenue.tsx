import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { OrthographicCamera } from "three";
import { LagoonHotelCamera, LagoonHotelScene } from "@/components/3d/LagoonHotelScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { WorldSceneReady } from "@/components/3d/WorldSceneReady";
import { Button } from "@/components/ui/button";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  HOTEL,
  floorName,
  hotelFloors,
  hotelLobby,
  hotelLeisure,
  hotelPoint,
  hotelRooms,
  hotelRoomsForFloor,
  hotelRoute,
  roomNumber,
  stairPath,
  upperStairApproach,
  type HotelArea,
  type HotelFloor,
  type HotelRoom,
} from "@/game/lagoon-hotel-lot";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import { VenueSceneBoundary } from "./VenueSceneBoundary";
import { useWorldClock } from "@/hooks/use-world-clock";
import { INITIAL_GAME_TIME } from "@/lib/game-time";
import { dayPhaseAt } from "@/lib/world-simulation";

export function LagoonHotelVenue({ locationName }: { locationName: string }) {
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
  const camera = useMemo(() => new OrthographicCamera(-27, 27, 27, -27, 0.1, 260), []);
  const worldClock = useWorldClock();
  const dayPhase = dayPhaseAt(worldClock.data ?? INITIAL_GAME_TIME);
  const walker = useVenueMovement("lagoon-hotel", hotelPoint(HOTEL.spawn, "forecourt"));
  const [area, setArea] = useState<HotelArea>("forecourt");
  const [transitionArea, setTransitionArea] = useState<HotelFloor | null>(null);
  const [entranceOpen, setEntranceOpen] = useState(false);
  const [liftOpen, setLiftOpen] = useState(false);
  const [riding, setRiding] = useState(false);
  const [liftPicker, setLiftPicker] = useState(false);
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
    setLiftPicker(false);
  }, [walker.cancel]);
  const sceneArea = transitionArea ?? area;
  const label =
    area === "forecourt"
      ? "Covered drop-off"
      : area === 0
        ? "Ground floor · Reception and hospitality"
        : area === 3
          ? "Guest rooms & gym"
          : `${floorName(area)} · Guest rooms`;

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => setWide(false), 1350);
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
    return hotelRoute([x, z], point, area)?.map((step) => hotelPoint(step, area));
  }

  async function walkTo(point: WalkPoint, name?: string) {
    if (locked.current || failed) return;
    const ticket = ++request.current;
    walker.cancel();
    setLiftPicker(false);
    const route = routeTo(point);
    if (!route) {
      setStatus("Choose a clear spot.");
      return;
    }
    setWide(false);
    setStatus("");
    if ((await walker.walk(route)) && request.current === ticket && name) setStatus(name);
  }

  function openLiftPicker() {
    if (locked.current || failed || area === "forecourt") return;
    ++request.current;
    walker.cancel();
    setLiftPicker((value) => !value);
  }

  async function move(kind: "entrance" | "stairs" | "lift", target: HotelArea) {
    if (locked.current || failed || target === area) return;
    if (kind !== "entrance" && (area === "forecourt" || target === "forecourt")) return;
    const downstairs = typeof area === "number" && typeof target === "number" && target < area;
    const approach =
      kind === "entrance"
        ? area === "forecourt"
          ? HOTEL.porch
          : HOTEL.lobby
        : kind === "lift"
          ? HOTEL.liftApproach
          : downstairs
            ? upperStairApproach
            : HOTEL.stairs;
    walker.cancel();
    const route = routeTo(approach);
    if (!route) {
      setStatus("The passage is blocked.");
      return;
    }
    const ticket = ++request.current;
    locked.current = true;
    setBusy(true);
    setWide(false);
    setLiftPicker(false);
    setStatus("");
    const current = () => request.current === ticket;
    const step = async (points: Parameters<typeof walker.walk>[0]) =>
      (await walker.walk(points)) && current();
    let arrived = false;
    let reachedLiftFloor = false;
    let leftApproach = false;
    try {
      if (!(await step(route))) return;
      leftApproach = true;
      if (kind === "entrance") {
        setEntranceOpen(true);
        arrived = await step([
          hotelPoint(target === "forecourt" ? HOTEL.porch : HOTEL.lobby, target),
        ]);
      } else if (typeof area === "number" && typeof target === "number") {
        if (kind === "stairs") {
          if (downstairs) setTransitionArea(target);
          arrived = await step(stairPath(area, target));
        } else {
          setLiftOpen(true);
          if (!(await step([hotelPoint(HOTEL.liftCabin, area)]))) return;
          setLiftOpen(false);
          setRiding(true);
          if (!(await step([hotelPoint(HOTEL.liftCabin, target)]))) return;
          reachedLiftFloor = true;
          setTransitionArea(target);
          setRiding(false);
          setLiftOpen(true);
          arrived = await step([hotelPoint(HOTEL.liftApproach, target)]);
        }
      }
    } finally {
      if (current()) {
        if (arrived || reachedLiftFloor) {
          setArea(target);
          if (!arrived) walker.place(hotelPoint(HOTEL.liftApproach, target));
        } else if (leftApproach) {
          walker.place(hotelPoint(approach, area));
        }
        setTransitionArea(null);
        setEntranceOpen(false);
        setLiftOpen(false);
        setRiding(false);
        setBusy(false);
        locked.current = false;
      }
    }
  }

  function takeStairs(direction: -1 | 1) {
    if (area === "forecourt") return;
    const floor = hotelFloors[area + direction];
    if (floor !== undefined) void move("stairs", floor);
  }

  function visit(room: HotelRoom) {
    if (area === 1 || area === 2 || area === 3)
      void walkTo(room.approach, `Room ${roomNumber(area, room.index)}`);
  }

  return (
    <section className="destination-venue-root" aria-label={locationName}>
      <div data-venue-viewport>
        <VenueSceneBoundary onError={markFailed}>
          <WorldCanvas
            camera={camera}
            frameloop="demand"
            dpr={[1, 1.25]}
            gl={{ antialias: false, powerPreference: "low-power" }}
            onSceneError={markFailed}
            fallback={<p>The hotel scene is unavailable.</p>}
            aria-label={label}
          >
            <WorldSceneReady onReady={markReady} />
            <LagoonHotelCamera area={sceneArea} player={walker.position} wide={wide} />
            <LagoonHotelScene
              area={sceneArea}
              dayPhase={dayPhase}
              player={walker.position}
              entranceOpen={entranceOpen}
              liftOpen={liftOpen}
              riding={riding}
              onDoor={() => void move("entrance", area === "forecourt" ? 0 : "forecourt")}
              onLift={openLiftPicker}
              onStairs={takeStairs}
              onFloor={(point) => void walkTo(point)}
              onStation={(item) => void walkTo(item.approach, item.label)}
              onRoom={visit}
            />
            {character && (
              <WorldCharacter
                position={[walker.position[0] * 1.18, walker.position[1], walker.position[2] * 1.18]}
                facing={walker.facing}
                animation={walker.walking && !riding ? "walk" : "idle"}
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
        {failed && <p role="alert">The 3D hotel scene could not load.</p>}
        <div className="flex! flex-wrap gap-2! pt-0!">
          {area === "forecourt" && (
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              disabled={busy || failed}
              onClick={() => void walkTo(HOTEL.spawn, "At the entrance")}
            >
              Return to entrance
            </Button>
          )}
          {(area === "forecourt" || area === 0) && (
            <Button
              size="sm"
              className="rounded-full"
              disabled={busy || failed}
              onClick={() => void move("entrance", area === "forecourt" ? 0 : "forecourt")}
            >
              {area === "forecourt" ? "Enter hotel" : "Return to drop-off"}
            </Button>
          )}
          {area !== "forecourt" && (
            <>
              <Button
                size="sm"
                variant="outline"
                className="rounded-full"
                disabled={busy || failed}
                aria-expanded={liftPicker}
                onClick={openLiftPicker}
              >
                Lift
              </Button>
              {area > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="rounded-full"
                  disabled={busy || failed}
                  onClick={() => takeStairs(-1)}
                >
                  Stairs down
                </Button>
              )}
              {area < 3 && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="rounded-full"
                  disabled={busy || failed}
                  onClick={() => takeStairs(1)}
                >
                  Stairs up
                </Button>
              )}
            </>
          )}
        </div>
        {liftPicker && area !== "forecourt" && (
          <div className="flex! flex-wrap gap-1" aria-label="Lift floors">
            {hotelFloors.map((floor) => (
              <Button
                key={floor}
                size="sm"
                variant="outline"
                className="rounded-full"
                disabled={busy || failed || area === floor}
                aria-current={area === floor ? "location" : undefined}
                onClick={() => void move("lift", floor)}
              >
                {floorName(floor)}
              </Button>
            ))}
          </div>
        )}
        {area !== "forecourt" && (
          <nav
            key={area}
            aria-label={area === 0 ? "Lobby destinations" : area === 3 ? "Guest rooms and gym" : "Guest rooms"}
            className="venue-waypoints"
          >
            {area === 0
              ? hotelLobby.map((item) => (
                  <Button
                    key={item.id}
                    size="sm"
                    variant="ghost"
                    disabled={busy || failed}
                    className="rounded-full"
                    onClick={() => void walkTo(item.approach, item.label)}
                  >
                    {item.label}
                  </Button>
                ))
              : area === 3
                ? <>
                    {hotelRoomsForFloor(area).map((room) => (
                      <Button
                        key={room.index}
                        size="sm"
                        variant="ghost"
                        disabled={busy || failed}
                        className="rounded-full"
                        onClick={() => visit(room)}
                      >
                        Room {roomNumber(area, room.index)}
                      </Button>
                    ))}
                    {hotelLeisure.filter((item) => item.id === "gym").map((item) => (
                      <Button
                        key={item.id}
                        size="sm"
                        variant="ghost"
                        disabled={busy || failed}
                        className="rounded-full"
                        onClick={() => void walkTo(item.approach, item.label)}
                      >
                        {item.label}
                      </Button>
                    ))}
                  </>
                : hotelRooms.map((room) => (
                  <Button
                    key={room.index}
                    size="sm"
                    variant="ghost"
                    disabled={busy || failed}
                    className="rounded-full"
                    onClick={() => visit(room)}
                  >
                    Room {roomNumber(area, room.index)}
                  </Button>
                ))}
          </nav>
        )}
        <span role="status" className="text-xs">
          {riding ? "Lift in motion" : status}
        </span>
      </div>
    </section>
  );
}
