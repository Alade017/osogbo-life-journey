import { useCallback, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Bell, MapPin, Settings, Wallet } from "lucide-react";
import { openNotificationsPopup } from "@/components/game/notifications-popup-store";
import { OsunHighCourtCamera, OsunHighCourtScene } from "@/components/3d/OsunHighCourtScene";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { Button } from "@/components/ui/button";
import type { Appearance } from "@/game/avatar-appearance";
import { parseSavedAppearance } from "@/game/character-animation";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  court,
  courtFixtures,
  courtPoint,
  courtRoute,
  courtTransition,
  type CourtArea,
  type CourtPassage,
} from "@/game/osun-high-court";
import { useVenueMovement } from "@/hooks/use-house-movement";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { formatNaira, q } from "@/lib/game";
import type { LocationVenueDesign } from "@/lib/location-venue-designs";
import { osunHighCourt } from "@/lib/osun-high-court-location";
import { VenueActivitiesSheet } from "@/components/game/VenueActivitiesSheet";
import { MAP_LANDMARK_LOCATION_SLUG } from "@/components/map/map-location-links";
import { isDoubleTap, type FixtureViewAction } from "@/lib/venue-fixture-actions";
import { SpecializedVenueFallback } from "./SpecializedVenueFallback";
import { VenueSceneBoundary } from "./VenueSceneBoundary";

const labels: Record<CourtArea, string> = {
  courtyard: "Forecourt",
  ground: "Ground floor · Public registry and Courtroom No. 1",
  upper: "First floor · Courtroom, law reading room and bar lounge",
};

export function OsunHighCourtVenue({
  venue,
  immersive,
}: {
  venue: LocationVenueDesign;
  immersive: boolean;
  /** Kept for callers; activities now open from a double tap on the floor. */
  onOpenActivities?: (() => void) | undefined;
}) {
  const { data: character } = useQuery(q.character());
  const { data: equipment } = useQuery(q.equipment());
  const { data: wallet } = useQuery(q.wallet());
  const rawAppearance = character?.appearance;
  const appearance = useMemo(
    () =>
      rawAppearance && typeof rawAppearance === "object" && !Array.isArray(rawAppearance)
        ? (rawAppearance as Appearance)
        : parseSavedAppearance(rawAppearance),
    [rawAppearance],
  );
  const outfit = useMemo(() => normalizeEquippedItems(equipment), [equipment]);
  const walker = useVenueMovement(osunHighCourt.slug, courtPoint("courtyard", court.spawn), 4.2);
  const [area, setArea] = useState<CourtArea>("courtyard");
  const [crossing, setCrossing] = useState<CourtPassage | null>(null);
  const [doorOpen, setDoorOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState("");
  const [ring, setRing] = useState<{
    objectId: string;
    actions: FixtureViewAction[];
    run: Record<string, () => void>;
  } | null>(null);
  const [activitiesOpen, setActivitiesOpen] = useState(false);
  const lastFloorTap = useRef(0);
  const activityLandmarkId = useMemo(
    () =>
      Object.entries(MAP_LANDMARK_LOCATION_SLUG).find(
        ([, locationSlug]) => locationSlug === osunHighCourt.slug,
      )?.[0],
    [],
  );
  const busy = useRef(false);
  const markFailed = useCallback(() => setFailed(true), []);

  function pathTo(point: WalkPoint) {
    const [x, , z] = walker.positionRef.current;
    return courtRoute(area, [x, z], point)?.map((step) => courtPoint(area, step));
  }

  async function walkTo(point: WalkPoint, detail = "") {
    if (busy.current) return;
    const path = pathTo(point);
    if (!path) {
      setStatus("Choose a clear spot in the public area.");
      return;
    }
    setStatus("");
    if ((await walker.walk(path)) && !busy.current) {
      setStatus(detail);
    }
  }

  function visit(id: string) {
    const fixture = courtFixtures[area].find((item) => item.id === id);
    if (fixture?.approach) void walkTo(fixture.approach, fixture.detail);
  }

  async function cross(passage: CourtPassage) {
    if (busy.current) return;
    const transition = courtTransition(area, passage);
    if (!transition) return;
    const path = pathTo(transition.approach);
    if (!path) {
      setStatus("The path to the passage is blocked.");
      return;
    }
    busy.current = true;
    setStatus("");
    setCrossing(passage);
    try {
      if (!(await walker.walk(path))) return;
      if (passage === "entrance") setDoorOpen(true);
      if (await walker.walk([...transition.path])) setArea(transition.destination);
      else walker.place(courtPoint(area, transition.approach));
    } finally {
      setDoorOpen(false);
      setCrossing(null);
      busy.current = false;
    }
  }

  // Floor: one tap walks, a double tap opens this court's activities.
  function handleFloorTap(point: WalkPoint) {
    const now = Date.now();
    if (isDoubleTap(lastFloorTap.current, now)) {
      lastFloorTap.current = 0;
      if (activityLandmarkId) setActivitiesOpen(true);
      return;
    }
    lastFloorTap.current = now;
    setRing(null);
    void walkTo(point);
  }

  // Objects: a tap shows that object's actions as a ring around it.
  function openDoorRing() {
    setRing({
      objectId: "entrance",
      actions: [
        {
          id: "cross",
          label: area === "courtyard" ? "Enter courthouse" : "Return to forecourt",
          text: "",
        },
      ],
      run: { cross: () => void cross("entrance") },
    });
  }

  function openStairsRing() {
    if (area === "courtyard") return;
    setRing({
      objectId: "stairs",
      actions: [
        {
          id: "cross",
          label: area === "upper" ? "Down to public registry" : "Up to first floor",
          text: "",
        },
      ],
      run: { cross: () => void cross("stairs") },
    });
  }

  function openFixtureRing(id: string) {
    const fixture = courtFixtures[area].find((item) => item.id === id);
    if (!fixture?.approach) return;
    setRing({
      objectId: id,
      actions: [{ id: "visit", label: fixture.label, text: "" }],
      run: { visit: () => visit(id) },
    });
  }

  function handleRingAction(action: FixtureViewAction) {
    const run = ring?.run[action.id];
    setRing(null);
    run?.();
  }

  if (failed) return <SpecializedVenueFallback locationName={osunHighCourt.name} venue={venue} />;

  // The same status bar as the home dashboard: area chip, wallet, notifications and settings.
  const statusBar = (
    <div className="home-dashboard court-status-bar">
      <header className="hd-status" aria-label="Venue status">
        <div className="hd-area">
          <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hd-area-copy">
            <h2 className="truncate font-bold">{osunHighCourt.name}</h2>
            <small>{labels[area]}</small>
          </span>
        </div>
        <div className="hd-status-actions">
          <Link
            to="/wallet"
            className="hd-balance"
            aria-label={`Wallet ${formatNaira(wallet?.balance ?? 0)}`}
          >
            <Wallet size={24} aria-hidden="true" />
            <span>{formatNaira(wallet?.balance ?? 0)}</span>
          </Link>
          <button
            type="button"
            className="hd-icon-button"
            aria-label="Notifications"
            title="Notifications"
            onClick={(event) => openNotificationsPopup(event.currentTarget)}
          >
            <Bell className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
          <Link
            to="/settings"
            className="hd-icon-button hd-settings"
            aria-label="Settings"
            title="Settings"
          >
            <Settings className="h-4.5 w-4.5" aria-hidden="true" />
          </Link>
        </div>
      </header>
    </div>
  );

  return (
    <section
      className={immersive ? "destination-venue-root" : "game-panel space-y-3 p-4"}
      aria-label={osunHighCourt.name}
    >
      {immersive ? (
        statusBar
      ) : (
        <header>
          <h2 className="font-bold">{osunHighCourt.name}</h2>
          <span className="text-xs text-muted-foreground">{labels[area]}</span>
        </header>
      )}
      <div data-venue-viewport className="relative h-72 overflow-hidden rounded-lg sm:h-96">
        <VenueSceneBoundary onError={markFailed}>
          <WorldCanvas
            frameloop="demand"
            dpr={[1, 1.25]}
            gl={{ antialias: false, powerPreference: "low-power" }}
            onSceneError={markFailed}
            fallback={<p role="note">The 3D courthouse could not load.</p>}
            aria-label={labels[area]}
          >
            <color attach="background" args={["#dbded0"]} />
            <hemisphereLight args={["#fff6e0", "#8d8a77", 1.72]} />
            <directionalLight position={[6, 16, 9]} intensity={2.05} color="#fff0d5" />
            <OsunHighCourtCamera area={area} player={walker.position} />
            <OsunHighCourtScene
              area={area}
              doorOpen={doorOpen}
              onDoor={openDoorRing}
              onStairs={openStairsRing}
              onWalk={handleFloorTap}
              onVisit={openFixtureRing}
              ring={ring}
              onRingAction={handleRingAction}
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
        {!status && (
          <p className="text-xs text-muted-foreground">
            Tap an object for its actions. Double tap the floor for activities.
          </p>
        )}
        <p role="status" className={status ? "text-xs text-muted-foreground" : "sr-only"}>
          {status}
        </p>
        {activityLandmarkId && (
          <VenueActivitiesSheet
            open={activitiesOpen}
            onOpenChange={setActivitiesOpen}
            landmarkId={activityLandmarkId}
          />
        )}
      </div>
    </section>
  );
}
