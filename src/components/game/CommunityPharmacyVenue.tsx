import { Button } from "@/components/ui/button";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PerspectiveCamera } from "three";
import { useQuery } from "@tanstack/react-query";
import { CommunityPharmacyScene, PharmacyCamera } from "@/components/3d/CommunityPharmacyScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { WorldSceneReady } from "@/components/3d/WorldSceneReady";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import { PHARMACY, pharmacyFixtures, pharmacyRoute } from "@/game/pharmacy-lot";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { q } from "@/lib/game";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

const worldPoint = ([x, z]: WalkPoint): [number, number, number] => [x, 0.025, z];
type Fixture = (typeof pharmacyFixtures)[number];

export function CommunityPharmacyVenue({ locationName }: { locationName: string }) {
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
  const camera = useMemo(() => new PerspectiveCamera(43, 1, 0.1, 180), []);
  const walker = useVenueMovement("community-pharmacy", worldPoint(PHARMACY.spawn));
  const [inside, setInside] = useState(false);
  const [crossing, setCrossing] = useState(false);
  const [doorOpen, setDoorOpen] = useState(false);
  const [establishing, setEstablishing] = useState(true);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState("");
  const request = useRef(0);
  const doorBusy = useRef(false);
  const markReady = useCallback(() => setReady(true), []);
  const markFailed = useCallback(() => {
    if (!doorBusy.current) ++request.current;
    walker.cancel();
    setFailed(true);
  }, [walker.cancel]);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => setEstablishing(false), 1200);
    return () => window.clearTimeout(timer);
  }, [ready]);

  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );

  async function walkTo(destination: WalkPoint, label?: string) {
    if (doorBusy.current || failed) return;
    const ticket = ++request.current;
    walker.cancel();
    const [x, , z] = walker.positionRef.current;
    const route = pharmacyRoute([x, z], destination, inside);
    if (!route) {
      setStatus("Choose a clear spot.");
      return;
    }
    setEstablishing(false);
    setStatus("");
    const arrived = await walker.walk(route.map(worldPoint));
    if (arrived && request.current === ticket && label) setStatus(label);
  }

  async function crossDoor() {
    if (doorBusy.current || failed) return;
    const ticket = ++request.current;
    walker.cancel();
    const [x, , z] = walker.positionRef.current;
    const approach = inside ? PHARMACY.lobby : PHARMACY.porch;
    const route = pharmacyRoute([x, z], approach, inside);
    if (!route) {
      setStatus("The path to the door is blocked.");
      return;
    }
    doorBusy.current = true;
    setCrossing(true);
    setEstablishing(false);
    setStatus("");
    try {
      if (!(await walker.walk(route.map(worldPoint))) || request.current !== ticket) return;
      setDoorOpen(true);
      const destination = inside ? PHARMACY.porch : PHARMACY.lobby;
      if (await walker.walk([worldPoint(destination)])) {
        if (request.current === ticket) setInside(!inside);
      } else if (request.current === ticket) {
        walker.place(worldPoint(approach));
      }
    } finally {
      if (request.current === ticket) {
        doorBusy.current = false;
        setDoorOpen(false);
        setCrossing(false);
      }
    }
  }

  function visit(fixture: Fixture) {
    void walkTo(fixture.approach, fixture.label);
  }

  return (
    <section className="destination-venue-root" aria-label={locationName}>
      <header>
        <h2>{locationName}</h2>
      </header>
      <div data-venue-viewport>
        <VenueSceneBoundary onError={markFailed}>
          <WorldCanvas
            frameloop="demand"
            dpr={[1, 1.5]}
            camera={camera}
            gl={{ antialias: false, powerPreference: "low-power" }}
            onSceneError={markFailed}
            fallback={<p>The 3D pharmacy view is unavailable.</p>}
            aria-label={inside ? "Pharmacy shop floor" : "Pharmacy courtyard"}
          >
            <WorldSceneReady onReady={markReady} />
            <PharmacyCamera inside={inside} establishing={establishing} player={walker.position} />
            <CommunityPharmacyScene
              inside={inside}
              doorOpen={doorOpen}
              onDoor={() => void crossDoor()}
              onWalk={(point) => void walkTo(point)}
              onFixture={(id) => {
                const fixture = pharmacyFixtures.find((item) => item.id === id);
                if (fixture) visit(fixture);
              }}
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
        {failed && (
          <p role="alert">
            The 3D pharmacy view could not load. The location activities are still available.
          </p>
        )}
        <Button
          size="sm"
          type="button"
          disabled={failed || crossing}
          onClick={() => void crossDoor()}
        >
          {inside ? "Return to courtyard" : "Enter pharmacy"}
        </Button>
        {!inside && (
          <Button
            size="sm"
            variant="outline"
            className="rounded-full"
            disabled={crossing || failed}
            onClick={() => void walkTo(PHARMACY.spawn, "At the entrance")}
          >
            Return to entrance
          </Button>
        )}
        {inside && (
          <nav aria-label="Shop floor" className="venue-waypoints">
            {pharmacyFixtures.map((fixture) => (
              <Button
                key={fixture.id}
                type="button"
                size="sm"
                variant="outline"
                disabled={failed || crossing}
                onClick={() => visit(fixture)}
              >
                {fixture.label}
              </Button>
            ))}
          </nav>
        )}
        <span role="status">{status}</span>
      </div>
    </section>
  );
}
