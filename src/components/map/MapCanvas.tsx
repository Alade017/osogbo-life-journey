import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { STREET_OBJECT_LANDMARK_IDS } from "@/components/map/map-location-links";
import townData from "@/data/osogbo-town.json";
import { WORLD_PALETTE } from "@/components/3d/world-theme";
import { WorldLoadingIndicator } from "@/components/game/WorldLoadingIndicator";

const TownSurface3D = lazy(() =>
  import("./R3FTownSurface").then((module) => ({ default: module.R3FTownSurface })),
);

export type MapSearchTarget = string | { id: string; kind?: "landmark" };
export type MapPlayerLocation = {
  landmarkId?: string;
  x: number;
  y: number;
  label?: string | undefined;
  activity?: string | undefined;
  markerType?: "player" | "stall" | "job" | undefined;
};
export type MapBillboardMarker = {
  districtId: string;
  advertiserName: string;
  title?: string | undefined;
  imageUrl?: string | null | undefined;
};

export interface MapCanvasProps {
  onSelectLandmark: (id: string) => void;
  searchTarget?: MapSearchTarget | null | undefined;
  selectedLandmarkId?: string | null | undefined;
  travelMode?: import("@/lib/transport-service").TravelMode | null | undefined;
  travelPending?: boolean | undefined;
  trip?: import("@/game/map-trip").MapTripLeg | null | undefined;
  playerLocation?: MapPlayerLocation | null | undefined;
  billboardMarkers?: MapBillboardMarker[] | undefined;
  availableLandmarkIds?: readonly string[] | undefined;
}

export function MapCanvas({
  onSelectLandmark,
  searchTarget,
  selectedLandmarkId,
  travelMode,
  travelPending,
  trip,
  playerLocation,
  billboardMarkers = [],
  availableLandmarkIds,
}: MapCanvasProps) {
  const container = useRef<HTMLElement>(null);
  const [focusInsets, setFocusInsets] = useState({ right: 0, bottom: 0 });
  useEffect(() => {
    if (!selectedLandmarkId) return; // Closing must not move the camera back.
    const sheet = document.querySelector(".destination-sheet");
    const map = container.current;
    if (!sheet || !map || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const m = map.getBoundingClientRect(),
        s = sheet.getBoundingClientRect();
      const intersects =
        s.left < m.right && s.right > m.left && s.top < m.bottom && s.bottom > m.top;
      const mobile = window.matchMedia("(max-width: 640px)").matches;
      const next = !intersects
        ? { right: 0, bottom: 0 }
        : mobile
          ? { right: 0, bottom: Math.max(0, m.bottom - s.top) }
          : { right: Math.max(0, m.right - s.left), bottom: 0 };
      setFocusInsets((old) =>
        old.right === next.right && old.bottom === next.bottom ? old : next,
      );
    };
    const observer = new ResizeObserver(update);
    observer.observe(sheet);
    observer.observe(map);
    window.addEventListener("resize", update);
    update();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [selectedLandmarkId]);
  const [rendererState, setRendererState] = useState<"loading" | "ready" | "unavailable">(
    "loading",
  );

  const handledSearchTarget = useRef<MapCanvasProps["searchTarget"]>(undefined);
  useEffect(() => {
    // A search is a navigation request, not a command to replay on each parent render.
    if (handledSearchTarget.current === searchTarget) return;
    handledSearchTarget.current = searchTarget;
    if (!searchTarget) return;
    const id = typeof searchTarget === "string" ? searchTarget : searchTarget.id;
    if (townData.landmarks.some((landmark) => landmark.id === id)) {
      onSelectLandmark(id);
    }
  }, [onSelectLandmark, searchTarget]);

  const availablePlaces = useMemo(
    () =>
      townData.landmarks.filter(
        (place) =>
          !STREET_OBJECT_LANDMARK_IDS.has(place.id) &&
          (availableLandmarkIds === undefined || availableLandmarkIds.includes(place.id)),
      ),
    [availableLandmarkIds],
  );
  // Keep locked landmarks visible as non-interactive pins.
  const lockedPlaces = useMemo(
    () =>
      availableLandmarkIds === undefined
        ? []
        : townData.landmarks.filter(
            (place) =>
              !STREET_OBJECT_LANDMARK_IDS.has(place.id) &&
              !availableLandmarkIds.includes(place.id) &&
              place.mapObjectType !== "junction",
          ),
    [availableLandmarkIds],
  );

  const handleReady = useCallback(() => setRendererState("ready"), []);
  const handleUnavailable = useCallback(() => setRendererState("unavailable"), []);

  return (
    <section
      ref={container}
      className="map-canvas town-map-canvas"
      style={{ background: WORLD_PALETTE.ground }}
      aria-label="Interactive 3D town map with open camera exploration"
    >
      <Suspense fallback={null}>
        {rendererState !== "unavailable" && (
          <TownSurface3D
            places={availablePlaces}
            lockedPlaces={lockedPlaces}
            playerLocation={playerLocation}
            billboardMarkers={billboardMarkers}
            searchTarget={searchTarget ?? null}
            selectedLandmarkId={selectedLandmarkId}
            travelMode={travelMode}
            travelPending={travelPending}
            trip={trip}
            focusInsets={focusInsets}
            onSelectLandmark={onSelectLandmark}
            onReady={handleReady}
            onUnavailable={handleUnavailable}
          />
        )}
      </Suspense>
      {rendererState === "loading" && (
        <div className="town-map-renderer-status">
          <WorldLoadingIndicator
            presentation="screen"
            visual="ball"
            title="Opening the map"
            detail="Loading the town…"
          />
        </div>
      )}
      {rendererState === "unavailable" && (
        <div className="town-map-renderer-status" role="alert">
          <p>The 3D town could not start on this device.</p>
          <button
            type="button"
            className="phone-btn-primary"
            onClick={() => window.location.reload()}
          >
            Try again
          </button>
        </div>
      )}
      <ul className="town-map-accessible-list" aria-label="Places on the map">
        {availablePlaces.map((place) => (
          <li key={place.id}>
            <button type="button" onClick={() => onSelectLandmark(place.id)}>
              {place.label}, {place.category}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
