import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BukaCompoundScene } from "@/components/3d/BukaCompoundScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCamera, WorldLighting } from "@/components/3d/WorldScene";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { BukaPopulationActor } from "@/components/3d/BukaPopulationActor";
import { Button } from "@/components/ui/button";
import {
  bukaDoors,
  bukaLocation,
  bukaSpawn,
  bukaStops,
  routeInBuka,
  type BukaArea,
  type BukaDoor,
} from "@/game/buka-compound";
import type { WalkPoint } from "@/game/grid-walk-path";
import { parseSavedAppearance } from "@/game/character-animation";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import { FoodVenueServices } from "./FoodVenueServices";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

const areaLabels: Record<BukaArea, string> = {
  forecourt: "Forecourt",
  hall: "Buffet hall and dining",
  patio: "Suya grill and patio",
};

const areaCamera: Record<
  BukaArea,
  { width: number; depth: number; target: [number, number, number] }
> = {
  forecourt: { width: 37, depth: 29, target: [0, 1.6, 2.7] },
  hall: { width: 23, depth: 18, target: [-2.3, 0.83, -2.25] },
  patio: { width: 12, depth: 14, target: [11.5, 0.8, 0.25] },
};

const passages = Object.keys(bukaDoors) as BukaDoor[];
const atFloor = ([x, z]: WalkPoint): [number, number, number] => [x, 0.035, z];

export function BukaCompoundVenue({
  fromNeighborhood = false,
  onOpenFoodMenu,
}: {
  fromNeighborhood?: boolean;
  onOpenFoodMenu?: (() => void) | undefined;
}) {
  const { data: character } = useQuery(q.character());
  const { data: equipment } = useQuery(q.equipment());
  const appearance = useMemo(
    () => parseSavedAppearance(character?.appearance),
    [character?.appearance],
  );
  const outfit = useMemo(() => normalizeEquippedItems(equipment), [equipment]);
  const walker = useVenueMovement(
    bukaLocation.id,
    atFloor(fromNeighborhood ? bukaDoors.entrance.toPoint : bukaSpawn),
    4.4,
  );
  const [area, setArea] = useState<BukaArea>(fromNeighborhood ? "hall" : "forecourt");
  const [selection, setSelection] = useState<string>();
  const [arrived, setArrived] = useState<string>();
  const [showFood, setShowFood] = useState(false);
  const [crossing, setCrossing] = useState<BukaDoor | null>(null);
  const [openDoor, setOpenDoor] = useState<BukaDoor | null>(null);
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState("");
  const request = useRef(0);
  const busy = useRef(false);

  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );

  function pathTo(to: WalkPoint) {
    const [x, , z] = walker.positionRef.current;
    return routeInBuka(area, [x, z], to)?.map(atFloor);
  }

  async function walkTo(to: WalkPoint, stop?: (typeof bukaStops.hall)[number]) {
    if (busy.current) return;
    const ticket = ++request.current;
    walker.cancel();
    setSelection(stop?.id);
    setArrived(undefined);
    setShowFood(false);
    const path = pathTo(to);
    if (!path) {
      setMessage("Choose a clear spot or a station.");
      return;
    }
    setMessage(stop ? `Walking to ${stop.label}…` : "");
    const completed = await walker.walk(path);
    if (ticket === request.current) {
      setArrived(completed ? stop?.id : undefined);
      setMessage(completed ? (stop?.label ?? "Arrived.") : "Walk stopped.");
    }
  }

  function visit(id: string) {
    const stop = bukaStops[area].find((item) => item.id === id);
    if (stop) void walkTo(stop.approach, stop);
  }

  async function cross(id: BukaDoor) {
    if (busy.current) return;
    const door = bukaDoors[id];
    if (area !== door.from && area !== door.to) return;
    const forward = area === door.from;
    const start = forward ? door.fromPoint : door.toPoint;
    const end = forward ? door.toPoint : door.fromPoint;
    const next = forward ? door.to : door.from;
    const path = pathTo(start);
    if (!path) {
      setMessage("The passage is blocked.");
      return;
    }
    const ticket = ++request.current;
    busy.current = true;
    setCrossing(id);
    setSelection(undefined);
    setArrived(undefined);
    setShowFood(false);
    setMessage("");
    try {
      if (!(await walker.walk(path)) || ticket !== request.current) return;
      setOpenDoor(id);
      const completed = await walker.walk([atFloor(end)]);
      if (ticket !== request.current) return;
      if (completed) {
        setArea(next);
        setMessage(areaLabels[next]);
      } else {
        walker.place(atFloor(start));
        setMessage("Walk stopped.");
      }
    } finally {
      if (ticket === request.current) {
        busy.current = false;
        setCrossing(null);
        setOpenDoor(null);
      }
    }
  }

  const stop = bukaStops[area].find((item) => item.id === arrived);
  const atCounter = stop?.kind === "buffet" || stop?.kind === "grill";
  const interactiveDoor = (id: BukaDoor) => void cross(id);
  return (
    <section className="destination-venue-root" aria-label={bukaLocation.name}>
      <header>
        <h2 className="font-bold">{bukaLocation.name}</h2>
        <span className="text-xs text-muted-foreground">{areaLabels[area]}</span>
      </header>
      <div data-venue-viewport>
        <VenueSceneBoundary onError={() => setFailed(true)}>
          <WorldCanvas
            frameloop="demand"
            dpr={[1, 1.5]}
            gl={{ antialias: false, powerPreference: "low-power" }}
            onSceneError={() => setFailed(true)}
            fallback={<p>3D view unavailable. Use the venue controls below.</p>}
            aria-label={areaLabels[area]}
          >
            <color attach="background" args={[area === "forecourt" ? "#dddccf" : "#eee5d5"]} />
            <WorldCamera {...areaCamera[area]} stage zoom={area === "forecourt" ? 1.32 : 1.48} />
            <WorldLighting size={34} />
            <BukaCompoundScene
              area={area}
              openDoor={openDoor}
              selected={selection}
              onDoor={interactiveDoor}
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
            <BukaPopulationActor playerPosition={walker.positionRef} />
          </WorldCanvas>
        </VenueSceneBoundary>
      </div>
      <div data-venue-controls>
        {failed && (
          <p role="alert">The 3D view is unavailable. You can still use the venue controls.</p>
        )}
        <nav className="venue-waypoints" aria-label="Buka entrances">
          {passages.map((id) => {
            const door = bukaDoors[id];
            return (
              (area === door.from || area === door.to) && (
                <Button
                  key={id}
                  size="sm"
                  disabled={crossing !== null}
                  onClick={() => interactiveDoor(id)}
                >
                  {area === door.from ? door.title : door.reverseTitle}
                </Button>
              )
            );
          })}
        </nav>
        {bukaStops[area].length > 0 && (
          <nav className="venue-waypoints" aria-label="Buka stations">
            {bukaStops[area].map((point) => (
              <Button
                key={point.id}
                size="sm"
                variant="outline"
                aria-pressed={selection === point.id}
                disabled={crossing !== null}
                onClick={() => visit(point.id)}
              >
                {point.label}
              </Button>
            ))}
          </nav>
        )}
        <p role="status">{message}</p>
        {(atCounter || failed) && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => (onOpenFoodMenu ? onOpenFoodMenu() : setShowFood(true))}
          >
            View food offers
          </Button>
        )}
        {showFood && <FoodVenueServices initiallyOpen />}
      </div>
    </section>
  );
}
