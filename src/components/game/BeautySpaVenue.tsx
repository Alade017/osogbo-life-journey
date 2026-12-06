import { useCallback, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BeautySpaCamera, BeautySpaScene } from "@/components/3d/BeautySpaScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import {
  BEAUTY_SPA_ID,
  BEAUTY_SPA_ZONE,
  crossesSpaDoor,
  spaExteriorDoors,
  spaGate,
  spaInteriorDoors,
  spaPoint,
  spaRoute,
  spaSpawn,
  spaStops,
  type SpaArea,
  type SpaExteriorDoor,
  type SpaInteriorDoor,
} from "@/game/beauty-spa";
import type { WalkPoint } from "@/game/grid-walk-path";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import type { LocationVenueDesign } from "@/lib/location-venue-designs";
import { NeighborhoodPersonalService } from "./NeighborhoodPersonalService";
import { SpecializedVenueFallback } from "./SpecializedVenueFallback";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

export function BeautySpaVenue({
  venue,
  immersive,
}: {
  venue: LocationVenueDesign;
  immersive: boolean;
}) {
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
  const walker = useVenueMovement(BEAUTY_SPA_ID, spaPoint("forecourt", spaSpawn), 4);
  const [area, setArea] = useState<SpaArea>("forecourt");
  const [gateOpen, setGateOpen] = useState(false);
  const [openExterior, setOpenExterior] = useState<SpaExteriorDoor | null>(null);
  const [openInterior, setOpenInterior] = useState<SpaInteriorDoor[]>([]);
  const [crossing, setCrossing] = useState(false);
  const [failure, setFailure] = useState(false);
  const [notice, setNotice] = useState("");
  const [station, setStation] = useState<string | null>(null);
  const [serviceBusy, setServiceBusy] = useState(false);
  const [serviceOpen, setServiceOpen] = useState(false);
  const crossingRef = useRef(false);
  const markFailed = useCallback(() => setFailure(true), []);
  const stops = spaStops[area];
  const outside = area === "forecourt";
  const areaLabel = outside ? "Street and garden entrance" : "Reception, salon and private spa";

  async function walkPath(point: WalkPoint) {
    const [x, , z] = walker.positionRef.current;
    const path = spaRoute(area, [x, z], point);
    if (!path) {
      setNotice("Choose a clear spot in the venue.");
      return false;
    }
    setNotice("");
    if (outside && crossesSpaDoor(path, spaGate)) setGateOpen(true);
    if (!outside) {
      const crossed = (Object.keys(spaInteriorDoors) as SpaInteriorDoor[]).filter((id) =>
        crossesSpaDoor(path, spaInteriorDoors[id]),
      );
      if (crossed.length) setOpenInterior((open) => [...new Set([...open, ...crossed])]);
    }
    return walker.walk(path.map((p) => spaPoint(area, p)));
  }

  function walkTo(point: WalkPoint) {
    if (crossingRef.current) return;
    setStation(null);
    void walkPath(point);
  }

  async function visit(id: string) {
    if (crossingRef.current) return;
    const stop = stops.find((item) => item.id === id);
    if (!stop) return;
    setStation(null);
    if (await walkPath(stop.point)) setStation(id);
  }

  function useGate() {
    if (crossingRef.current) return;
    const [, , z] = walker.positionRef.current;
    walkTo([spaGate.x, z > spaGate.z ? 8.5 : 10.5]);
  }

  function useInteriorDoor(id: SpaInteriorDoor) {
    if (crossingRef.current) return;
    const door = spaInteriorDoors[id];
    const [, , z] = walker.positionRef.current;
    walkTo([door.x, door.z + (z > door.z ? -1 : 1)]);
  }

  async function crossDoor(id: SpaExteriorDoor) {
    if (crossingRef.current) return;
    crossingRef.current = true;
    setCrossing(true);
    setStation(null);
    const next = outside ? "salon" : "forecourt";
    try {
      if (!(await walkPath(spaExteriorDoors[id][area]))) return;
      setOpenExterior(id);
      if (await walker.walk([spaPoint(next, spaExteriorDoors[id][next])])) setArea(next);
      else walker.place(spaPoint(area, spaExteriorDoors[id][area]));
    } finally {
      setOpenExterior(null);
      setCrossing(false);
      crossingRef.current = false;
    }
  }

  if (failure) return <SpecializedVenueFallback locationName={venue.name} venue={venue} />;
  return (
    <section
      className={immersive ? "destination-venue-root" : "game-panel space-y-3 p-4"}
      aria-label={venue.name}
    >
      <header>
        <h2 className="font-bold">{venue.name}</h2>
        <span className="text-xs text-muted-foreground">{areaLabel}</span>
      </header>
      <div data-venue-viewport className="relative h-72 overflow-hidden rounded-lg sm:h-96">
        <VenueSceneBoundary onError={markFailed}>
          <WorldCanvas
            frameloop="demand"
            dpr={[1, 1.25]}
            gl={{ antialias: false, powerPreference: "low-power" }}
            onSceneError={markFailed}
            fallback={<p role="note">The salon scene could not load.</p>}
            aria-label={areaLabel}
          >
            <color attach="background" args={["#e9e4da"]} />
            <hemisphereLight args={["#fbf6eb", "#786d63", 1.66]} />
            <directionalLight position={[8, 13, 7]} color="#fff3df" intensity={1.9} />
            <BeautySpaCamera area={area} />
            <BeautySpaScene
              area={area}
              gateOpen={gateOpen}
              openExterior={openExterior}
              openInterior={openInterior}
              onWalk={walkTo}
              onGate={useGate}
              onExteriorDoor={(id) => void crossDoor(id)}
              onInteriorDoor={useInteriorDoor}
              onVisit={(id) => void visit(id)}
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
        <nav className="venue-waypoints" aria-label="Beauty Salon and Spa destinations">
          <Button
            type="button"
            size="sm"
            className="rounded-full"
            disabled={crossing}
            onClick={() => void crossDoor("front")}
          >
            {outside ? "Enter main doors" : "Exit to street"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={crossing}
            onClick={() => void crossDoor("garden")}
          >
            {outside ? "Enter garden door" : "Exit to garden"}
          </Button>
          {stops.map(({ id, label }) => (
            <Button
              key={id}
              type="button"
              size="sm"
              variant="ghost"
              disabled={crossing}
              aria-pressed={station === id}
              onClick={() => void visit(id)}
            >
              {label}
            </Button>
          ))}
        </nav>
        {(station === "styling" || station === "reception") && (
          <Dialog
            open={serviceOpen}
            onOpenChange={(open) => {
              if (open || !serviceBusy) setServiceOpen(open);
            }}
          >
            <DialogTrigger asChild>
              <Button type="button" size="sm" variant="outline" className="mt-2">
                Choose hairstyle
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[80dvh] overflow-y-auto">
              <DialogTitle>Hair styling</DialogTitle>
              <DialogDescription>
                Choose a cut and colour from the salon’s existing service.
              </DialogDescription>
              <NeighborhoodPersonalService
                zoneId={BEAUTY_SPA_ZONE}
                kind="barber"
                onBusyChange={setServiceBusy}
              />
            </DialogContent>
          </Dialog>
        )}
        <p
          role="status"
          className={notice || station ? "text-xs text-muted-foreground" : "sr-only"}
        >
          {notice ||
            (station ? `At ${stops.find((stop) => stop.id === station)?.label ?? venue.name}` : "")}
        </p>
      </div>
    </section>
  );
}
