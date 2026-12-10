import {
  atlasDistrictContains,
  atlasDistricts,
  atlasHomes,
  atlasLandmarkPosition,
  atlasRiverDistance,
  atlasRiverLabel,
  districtBillboards,
} from "./atlas-geography";
import { hasSignatureLandmark } from "./atlas-parcels";
import { SignatureLandmark } from "./SignatureLandmark";
import { MapPointerGesture } from "./map-pointer-gesture";
import { MapMarkerLayout } from "./MapMarkerLayout";
import { SceneHtml } from "@/components/3d/SceneHtml";
import { DistrictZones } from "./DistrictZones";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { Canvas, type ThreeEvent } from "@react-three/fiber";
import town from "@/data/osogbo-town.json";
import { WorldTrees, type WorldTree } from "../3d/WorldScene";
import { WORLD_SCALE, WORLD_PALETTE } from "../3d/world-theme";
import { DistrictBillboards3D } from "./TownBrandBillboards3D";
import { HouseBlocks3D } from "./HouseBlocks3D";
import { TownBuilding3D } from "./TownBuilding3D";
import { townBuildingProfile } from "./town-building-profile";
import { LandmarkItem3D } from "./LandmarkItem3D";
import { SelectionRing3D } from "./SelectionRing3D";
import { MapCameraRig } from "./MapCameraRig";
import { AtlasGround, AtlasPlaceModels } from "./OsogboAtlas";
import { LockedPlaces3D, type LockedSourcePlace } from "./LockedPlaces3D";
import { validateTownMapData } from "@/game/town-map-validation";

export type TownMapPlace = {
  id: string;
  label: string;
  category: string;
  grid: { x: number; z: number };
};

export type TownMapData = {
  places: readonly TownMapPlace[];
  /** Landmarks the player cannot visit yet; drawn as locked pins. */
  lockedPlaces?: readonly LockedSourcePlace[] | undefined;
  playerLocation: import("@/components/map/MapCanvas").MapPlayerLocation | null | undefined;
  billboardMarkers: readonly import("@/components/map/MapCanvas").MapBillboardMarker[];
};

export type TownMapCallbacks = {
  onSelectLandmark: (id: string) => void;
};

type Props = TownMapData &
  TownMapCallbacks & {
    onReady: () => void;
    onUnavailable: () => void;
    searchTarget?: import("@/components/map/MapCanvas").MapSearchTarget | null | undefined;
    /** Frame the search target close up instead of the whole town (landing preview). */
    focusCloseUp?: boolean | undefined;
    selectedLandmarkId?: string | null | undefined;
    travelMode?: import("@/lib/transport-service").TravelMode | null | undefined;
    travelPending?: boolean | undefined;
    focusInsets?: import("./map-focus").MapFocusInsets | undefined;
  };

/** Close-up framing sits well inside the whole-town distance. */
const CLOSE_UP_DISTANCE_SCALE = 0.5;

const districtBoards = districtBillboards();

const townMapValidationErrors = validateTownMapData(town);

const gridCols = town.meta.grid.columns;
const gridRows = town.meta.grid.rows;
const cell = WORLD_SCALE.townCell;
const point = (x: number, z: number): [number, number, number] => [
  (x - (gridCols - 1) / 2) * cell,
  0,
  (z - (gridRows - 1) / 2) * cell,
];
const modelCell = cell * 0.57;
const placeAnchor = (place: Pick<TownMapPlace, "id" | "grid">) => {
  const { x, z } = atlasLandmarkPosition(place.id, place.grid);
  return point(x, z);
};
const atlasTrees: WorldTree[] = [];
for (let z = 1; z < gridRows - 1; z++) {
  for (let x = 1; x < gridCols - 1; x++) {
    const site = { x, z };
    const seed = (x * 17 + z * 31) % 100;
    const distance = atlasRiverDistance(site);
    if (
      distance < 0.62 ||
      atlasDistricts.some((district) => atlasDistrictContains(district, site, 1.1))
    )
      continue;
    if (seed > (distance < 1.6 ? 48 : 9)) continue;
    const [worldX, , worldZ] = point(x + 0.12, z);
    atlasTrees.push({
      position: [worldX, worldZ],
      height: 0.62 + (seed % 30) / 100,
      canopyScale: 0.71 + (seed % 35) / 100,
    });
  }
}

class SurfaceBoundary extends Component<
  { children: ReactNode; onUnavailable: () => void },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: Error) {
    console.error("The town map renderer could not start.", error);
    this.props.onUnavailable();
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}
function Ready({ onReady }: { onReady: () => void }) {
  useEffect(onReady, [onReady]);
  return null;
}

export function R3FTownSurface(props: Props) {
  const { onUnavailable } = props;
  const [cameraActive, setCameraActive] = useState(true);
  const [cameraReset, setCameraReset] = useState(0);
  const [followPlayer, setFollowPlayer] = useState(false);
  const [showNames, setShowNames] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  useEffect(() => {
    if (townMapValidationErrors.length > 0) onUnavailable();
  }, [onUnavailable]);
  const gesture = useRef(new MapPointerGesture());
  const [selectedTarget, setSelectedTarget] = useState<{
    id: string;
    position: [number, number, number];
  } | null>(null);
  const [hoveredTargetId, setHoveredTargetId] = useState<string | null>(null);
  useEffect(() => {
    setCameraActive(true);
    if (selectedTarget) setFollowPlayer(false);
    else if (props.selectedLandmarkId === null) setCameraActive(false);
  }, [selectedTarget, props.selectedLandmarkId]);

  useEffect(() => {
    if (!props.searchTarget) return;
    const targetId =
      typeof props.searchTarget === "string" ? props.searchTarget : props.searchTarget.id;
    const landmark = props.places.find((p) => p.id === targetId);
    if (landmark) {
      const [x, , z] = placeAnchor(landmark);
      setSelectedTarget({ id: landmark.id, position: [x, 0, z] });
    }
  }, [props.searchTarget, props.places]);
  useEffect(() => {
    if (props.selectedLandmarkId === undefined) return;
    if (props.selectedLandmarkId === null) {
      setCameraActive(false);
      setSelectedTarget(null);
      return;
    }
    const landmark = town.landmarks.find((p) => p.id === props.selectedLandmarkId);
    if (!landmark) return;
    setSelectedTarget({
      id: landmark.id,
      position: placeAnchor(landmark),
    });
  }, [props.selectedLandmarkId]);
  const closeUpTarget = props.focusCloseUp && selectedTarget ? selectedTarget.position : undefined;
  const currentSite = props.playerLocation
    ? atlasLandmarkPosition(props.playerLocation.landmarkId ?? "", {
        x: props.playerLocation.x,
        z: props.playerLocation.y,
      })
    : null;
  const playerPoint = currentSite ? point(currentSite.x, currentSite.z) : null;
  const select = (event: ThreeEvent<MouseEvent> | undefined, action: () => void) => {
    event?.stopPropagation();
    if ((event?.delta ?? 0) <= 5 && !gesture.current.moved) action();
  };
  if (townMapValidationErrors.length > 0) {
    return (
      <div role="alert" className="town-map-renderer-status">
        The authored town map has invalid data: {townMapValidationErrors.join(" ")}
      </div>
    );
  }
  return (
    <SurfaceBoundary onUnavailable={props.onUnavailable}>
      <div
        className="town-atlas-surface"
        style={{ position: "absolute", inset: 0, zIndex: 1 }}
        onPointerDownCapture={(event) =>
          gesture.current.down(event.pointerId, event.clientX, event.clientY)
        }
        onPointerMoveCapture={(event) => gesture.current.move(event.clientX, event.clientY)}
        onPointerUpCapture={(event) => gesture.current.up(event.pointerId)}
        onPointerCancelCapture={(event) => gesture.current.cancel(event.pointerId)}
        onKeyDownCapture={(event) => {
          if (event.key === "Enter" || event.key === " ") gesture.current.keyboard();
        }}
      >
        <div className="town-camera-tools" role="toolbar" aria-label="3D town camera">
          <button
            type="button"
            onClick={() => {
              setSelectedTarget(null);
              setFollowPlayer(false);
              setCameraReset((value) => value + 1);
              setCameraActive(true);
            }}
          >
            Centre city
          </button>
          <button
            type="button"
            disabled={!props.playerLocation}
            aria-pressed={followPlayer}
            onClick={() => {
              setFollowPlayer((value) => !value);
              setCameraActive(true);
            }}
          >
            My location
          </button>
          <button
            type="button"
            aria-label="Show destination names"
            aria-pressed={showNames}
            onClick={() => setShowNames((value) => !value)}
          >
            Names
          </button>
        </div>
        <div className="town-atlas-frame" aria-hidden="true" />
        <div className="town-atlas-compass" role="img" aria-label="North is up">
          <span aria-hidden="true">N</span>
          <span className="town-atlas-compass-rose" aria-hidden="true" />
        </div>
        <div className="town-atlas-legend" aria-label="Map legend">
          <span><i className="atlas-legend-district" />District zones</span>
          <span><i className="atlas-legend-road" />Major roads</span>
          <span><i className="atlas-legend-transit" />Transit hubs</span>
          <span><i className="atlas-legend-river" />Osun River</span>
          <span><i className="atlas-legend-green" />Parks & green space</span>
        </div>
        <Canvas
          orthographic

          frameloop="demand"
          dpr={[1, 1.5]}
          gl={{ antialias: true, powerPreference: "low-power" }}
          fallback={<span>WebGL is unavailable. Use the accessible map controls.</span>}
        >
          <MapMarkerLayout>
            <Ready onReady={props.onReady} />
            <MapCameraRig
              key={cameraReset}
              width={gridCols * cell}
              depth={gridRows * cell}
              target={
                followPlayer && playerPoint
                  ? playerPoint
                  : (selectedTarget?.position ?? closeUpTarget ?? [0, 0, 0])
              }
              zoom={
                closeUpTarget ? 1 / CLOSE_UP_DISTANCE_SCALE : props.selectedLandmarkId ? 2.4 : 1.1
              }
              focusInsets={props.selectedLandmarkId ? props.focusInsets : undefined}
              active={cameraActive}
              onManual={() => {
                setCameraActive(false);
                setFollowPlayer(false);
              }}
            />
            <color attach="background" args={["#d7bea0"]} />
            <hemisphereLight args={["#fff5df", "#afc4ad", 1.7]} />
            <directionalLight position={[18, 32, 12]} intensity={1.8} />
            {/* Fixed-angle maps need clear visibility across the full authored city. */}
            <AtlasGround width={gridCols * cell} depth={gridRows * cell} />
            <SceneHtml
              position={point(...atlasRiverLabel)}
              center
              zIndexRange={[9, 0]}
              pointerEvents="none"
            >
              <span className="town-atlas-river-name">Osun River</span>
            </SceneHtml>
            <AtlasPlaceModels places={props.places} anchor={placeAnchor} cell={modelCell} />

            <DistrictBillboards3D
              boards={districtBoards}
              campaigns={props.billboardMarkers}
              point={point}
              cell={cell}
            />
            <WorldTrees positions={atlasTrees} />
            <HouseBlocks3D homes={atlasHomes} point={point} cell={cell * 0.72} />
            {town.grid.buildings
              .filter((b) => !hasSignatureLandmark(b.placeId))
              .map((building) => (
                <TownBuilding3D
                  key={`building-${building.x}-${building.z}`}
                  building={building}
                  position={placeAnchor({ id: building.placeId, grid: building })}
                  cell={modelCell}
                />
              ))}
            {town.landmarks
              .filter((p) => hasSignatureLandmark(p.id))
              .map((p) => (
                <SignatureLandmark
                  key={p.id}
                  id={p.id}
                  position={placeAnchor(p)}
                  cell={modelCell}
                />
              ))}
            <LockedPlaces3D
              places={props.lockedPlaces ?? []}
              anchor={placeAnchor}
              onSelectLocked={(locked) => {
                setSelectedTarget({ id: locked.id, position: locked.position });
              }}
            />
            <DistrictZones districts={atlasDistricts} point={point} />
            {selectedTarget && (
              <SelectionRing3D
                position={selectedTarget.position}
                color="#a86d37"
                radius={cell * 0.75}
              />
            )}
            {props.places.map((place) => {
              const [x, , z] = placeAnchor(place);
              const buildingType =
                town.grid.buildings.find((building) => building.placeId === place.id)
                  ?.buildingType ?? place.category;
              const markerCategory =
                buildingType === "mosque"
                  ? "mosque"
                  : buildingType === "bank"
                    ? "bank"
                    : place.category;
              const markerHeight = Math.max(
                place.id === "olaiya-central" ? modelCell * 2.05 : 2.4,
                townBuildingProfile(buildingType, place.grid.x, place.grid.z, modelCell).height +
                  0.5,
              );

              return (
                <LandmarkItem3D
                  key={place.id}
                  place={{ ...place, category: markerCategory }}
                  position={[x, markerHeight, z]}
                  isSelected={selectedTarget?.id === place.id}
                  isHovered={hoveredTargetId === place.id}
                  showName={showNames}
                  onSelectLandmark={(id) =>
                    select(undefined, () => {
                      setSelectedTarget({
                        id,
                        position: [x, 0, z],
                      });
                      props.onSelectLandmark(id);
                    })
                  }
                  onPointerOver={(id, lbl) => {
                    setHoveredTargetId(id);
                    setHovered(lbl);
                  }}
                  onPointerOut={() => {
                    setHoveredTargetId(null);
                    setHovered(null);
                  }}
                />
              );
            })}
            {playerPoint && (
              <SelectionRing3D position={playerPoint} color="#084faf" radius={cell * 0.38} />
            )}
          </MapMarkerLayout>
        </Canvas>
        <div
          aria-label="Map camera controls"
          style={{
            position: "absolute",
            right: 12,
            bottom: 12,
            pointerEvents: "none",
            color: WORLD_PALETTE.timber,
            background: "rgba(241, 233, 217, 0.92)",
            border: "1px solid rgba(130, 112, 93, 0.28)",
            padding: "7px 10px",
            borderRadius: 8,
            fontSize: 11,
            lineHeight: 1.45,
            maxWidth: 230,
          }}
        >
          Drag to move · Pinch to zoom · Zoom in for more places
        </div>
        {hovered && (
          <div
            role="status"
            style={{
              position: "absolute",
              top: 64,
              left: 12,
              pointerEvents: "none",
              color: WORLD_PALETTE.timber,
              background: WORLD_PALETTE.linen,
              padding: "6px 10px",
              borderRadius: 6,
              fontSize: 12,
            }}
          >
            {hovered}
          </div>
        )}
      </div>
    </SurfaceBoundary>
  );
}
