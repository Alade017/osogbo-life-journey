import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PerspectiveCamera } from "three";
import { LagoonHotelCamera, LagoonHotelScene } from "@/components/3d/LagoonHotelScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { WorldSceneReady } from "@/components/3d/WorldSceneReady";
import { SceneInteractionOverlay } from "@/components/3d/SceneInteractionOverlay";
import { ContextualVenueControls, useContextualVenueTarget, type ContextualVenueTarget } from "./ContextualVenueControls";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  HOTEL,
  floorName,
  hotelFloors,
  hotelLobby,
  hotelPoint,
  hotelRooms,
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
  const camera = useMemo(() => new PerspectiveCamera(44, 1, 0.1, 220), []);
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
  const interaction = useContextualVenueTarget();
  const request = useRef(0);
  const locked = useRef(false);
  const markReady = useCallback(() => setReady(true), []);
  const markFailed = useCallback(() => setFailed(true), []);
  const sceneArea = transitionArea ?? area;
  const label =
    area === "forecourt"
      ? "Covered drop-off"
      : area === 0
        ? "Ground floor · Reception and lounges"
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
    interaction.clear();
    setLiftPicker(false);
    const route = routeTo(point);
    if (!route) {
      setStatus("Choose a clear spot.");
      return;
    }
    const ticket = ++request.current;
    setWide(false);
    setStatus("");
    if ((await walker.walk(route)) && request.current === ticket && name) setStatus(name);
  }

  function openLiftPicker() {
    if (!locked.current && area !== "forecourt") setLiftPicker((value) => !value);
  }

  async function move(kind: "entrance" | "stairs" | "lift", target: HotelArea) {
    if (locked.current || failed || target === area) return;
    interaction.clear();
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
    if (typeof area === "number" && area > 0)
      void walkTo(room.approach, `Room ${roomNumber(area, room.index)}`);
  }

  const targets: ContextualVenueTarget[] = [
    ...(area === "forecourt" || area === 0 ? [{id:"door",label:area === "forecourt" ? "Enter hotel" : "Return to drop-off",
      point:area === "forecourt" ? HOTEL.porch : HOTEL.lobby,run:()=>void move("entrance",area === "forecourt" ? 0 : "forecourt")}] : []),
    ...(area !== "forecourt" ? [
      {id:"lift",label:"Choose lift floor",point:HOTEL.liftApproach,run:()=>{interaction.clear();openLiftPicker();}},
      ...(area > 0 ? [{id:"down",label:"Stairs down",point:upperStairApproach,run:()=>takeStairs(-1)}] : []),
      ...(area < 3 ? [{id:"up",label:"Stairs up",point:HOTEL.stairs,run:()=>takeStairs(1)}] : []),
    ] : []),
    ...(area === 0 ? hotelLobby.map(item=>({id:item.id,label:item.label,point:item.approach,run:()=>void walkTo(item.approach,item.label)}))
      : typeof area === "number" ? hotelRooms.map(room=>({id:"room-"+room.index,label:"Room "+roomNumber(area,room.index),point:room.approach,run:()=>visit(room)})) : []),
  ];
  const blocked = failed || busy || walker.walking;
  const active = interaction.resolve(targets,[walker.position[0],walker.position[2]],blocked || !ready || liftPicker);
  return (
    <section className="destination-venue-root" aria-label={locationName}>
      <header>
        <h2 className="font-bold">{locationName}</h2>
        <span className="text-xs text-muted-foreground">{label}</span>
      </header>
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
              player={walker.position}
              entranceOpen={entranceOpen}
              liftOpen={liftOpen}
              riding={riding}
              onDoor={() => interaction.select("door")}
              onLift={() => {setLiftPicker(false);interaction.select("lift");}}
              onStairs={(direction) => interaction.select(direction === 1 ? "up" : "down")}
              onFloor={(point) => void walkTo(point)}
              onStation={(item) => interaction.select(item.id)}
              onRoom={(room) => interaction.select("room-"+room.index)}
            />
            {active && <SceneInteractionOverlay position={[active.point[0],hotelPoint(active.point,area)[1]+2,active.point[1]]}
              targetId={active.id} targetLabel={active.label}
              actions={[{id:active.id,label:active.label,onSelect:active.run}]}
              onDismiss={()=>interaction.dismiss(active.id)} />}
            {character && (
              <WorldCharacter
                position={walker.position}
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
      <ContextualVenueControls targets={targets} interaction={interaction} disabled={blocked}
        status={riding ? "Lift in motion" : status} failed={failed} />
      {liftPicker && area !== "forecourt" && !blocked && <div className="hospital-context-controls">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Lift floors">
          {hotelFloors.map(floor=><button key={floor} type="button" className="scene-interaction-pill"
            disabled={area===floor} aria-current={area===floor?"location":undefined} onClick={()=>void move("lift",floor)}>{floorName(floor)}</button>)}
          <button type="button" className="scene-interaction-pill" onClick={()=>setLiftPicker(false)}>Close lift</button>
        </div>
      </div>}
    </section>
  );
}
