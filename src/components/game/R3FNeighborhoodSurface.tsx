import { useNeighborhoodCameraFollow } from "@/hooks/use-neighborhood-camera-follow";
import { NeighborhoodUtilities } from "@/components/3d/NeighborhoodUtilities";
import { neighborhoodLighting } from "@/game/neighborhood-lighting";
import type { GameTime } from "@/lib/game-time";
import { ResidentialCompoundScene } from "@/components/3d/ResidentialCompoundScene";
import { compoundSeat } from "@/game/compound-nearby-actions";
import { compoundPoint } from "@/game/residential-compound-placement";
import { residentialCompoundNavigation, RESIDENTIAL_COMPOUND_SPAWN } from "@/game/residential-compound-navigation";
import { residentialHomePresentation } from "@/game/residential-compound";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { ScreenCaptureBridge } from "@/components/3d/ScreenCaptureBridge";
import { InteractionMarker } from "@/components/3d/InteractionMarker";
import { useRenderQuality } from "@/hooks/use-render-quality";
import { WORLD_RENDER_QUALITY } from "@/components/3d/render-quality";
import {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type MutableRefObject,
} from "react";
import { Line, useGLTF } from "@react-three/drei";
import { SceneHtml as Html } from "@/components/3d/SceneHtml";
import type { NearbySceneActions } from "@/game/nearby-actions";
import { NearbyActionPills } from "@/components/game/NearbyActionPills";
import { fitFurniture } from "@/components/3d/VenueFurniture";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { npcVisualProfile } from "@/game/npc-visual-profile";
import { BuildingOcclusion } from "@/components/3d/BuildingOcclusion";
import { WaypointBeacon } from "./WaypointBeacon";
import { WorldStreetFurniture } from "@/components/3d/WorldStreetFurniture";
import { worldAppearance, worldEquipment } from "@/game/world-character-view";
import { useFrame, useThree } from "@react-three/fiber";
import { EffectComposer, Vignette } from "@react-three/postprocessing";
import { ACESFilmicToneMapping, type Group } from "three";
import type { NeighborhoodPlayerView, NeighborhoodSceneHandle } from "@/game/neighborhood-types";
import type { playableDistrictForLocation } from "@/game/playable-district";
import {
  neighborhoodSceneBounds,
  toScene,
  type NeighborhoodNpcView,
  type NeighborhoodObject,
} from "@/game/neighborhood-model";
import { neighborhoodBuildingFootprint } from "@/game/neighborhood-geometry";
import { neighborhoodObstacleFootprint } from "@/game/neighborhood-geometry";
import { NEIGHBORHOOD_TILE_SIZE } from "@/game/neighborhood-geometry";
import {
  NEIGHBORHOOD_NPC_ACTOR_SEPARATION,
  neighborhoodNpcAvoidanceBias,
  neighborhoodNpcAvoidanceStep,
  neighborhoodNpcRouteStatus,
  neighborhoodNpcPathWithFallback,
  neighborhoodNpcReplanDelay,
  neighborhoodNpcReservationPath,
  type NpcPoint,
} from "@/game/neighborhood-npc-layout";
import {
  WorldCamera,
  WorldHouse,
  WorldLighting,
  WorldMaterial,
  WorldPedestrianCrossings,
  WorldRoadMarkings,
  WorldRoads,
  WorldSidewalks,
  WorldStreetLights,
  WorldTrees,
  type WorldTree,
  WorldInstances,
  type WorldInstance,
} from "../3d/WorldScene";
import { ZoneNpcs } from "@/components/3d/ZoneNpcs";
import {
  ambientPauseMs,
  ambientResidentRoster,
  buildAmbientPlan,
  nextAmbientTarget,
  type AmbientPlan,
  type AmbientResident,
} from "@/game/neighborhood-residents";
import type { ZoneNpcSpec } from "@/game/neighborhood-interactions";
import { CHARACTER_MOTION } from "@/components/3d/character-config";
import { ProceduralProp } from "@/components/3d/props/ProceduralProp";
import {
  compoundParts,
  palmTreeParts,
} from "@/components/3d/props/procedural-props";
import type { NeighborhoodArea, WorldPoint } from "@/game/neighborhood-model";
import { dressingPartsFor } from "@/components/3d/props/dressing";
import { NEIGHBORHOOD_CAMERA, WORLD_PALETTE, WORLD_SCALE } from "../3d/world-theme";
import {
  pedestrianCrossings,
  pedestrianCrossingStripes,
  roadMarkings,
  roadMedians,
  sidewalksAndCurbs,
  environmentBounds,
  streetLightSpots,
  utilityRuns,
  treeVisualProfile,
  type DressingRect,
} from "@/game/neighborhood-dressing";

/** The nearest other character within range, so heads turn toward someone close by. */
function nearestCharacter(
  origin: readonly [number, number, number],
  others: readonly (readonly [number, number, number])[],
  range: number,
): readonly [number, number, number] | null {
  let best: readonly [number, number, number] | null = null;
  let bestDistance = range;
  for (const other of others) {
    const distance = Math.hypot(other[0] - origin[0], other[2] - origin[2]);
    if (distance > 0 && distance <= bestDistance) {
      best = other;
      bestDistance = distance;
    }
  }
  return best;
}

class NeighborhoodBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? (
      <p className="neighborhood-renderer-error" role="alert">
        The neighbourhood could not be drawn. Your saved world state is unchanged. Try a browser
        with WebGL support.
      </p>
    ) : (
      this.props.children
    );
  }
}

function ResidentNpcAnimationScheduler({ active }: { active: boolean }) {
  const { invalidate } = useThree();

  useEffect(() => {
    if (!active) return;

    const timer = window.setInterval(invalidate, 1000 / 15);

    return () => window.clearInterval(timer);
  }, [active, invalidate]);

  return null;
}

type NpcCollisionRect = { left: number; top: number; width: number; height: number };
type NpcPlannerGeometry = {
  bounds: NpcCollisionRect;
  occupied: readonly NpcCollisionRect[];
};

function npcPlannerRect(rect: NpcCollisionRect): NpcCollisionRect {
  const unit = WORLD_SCALE.neighborhoodUnit;
  return {
    left: rect.left / unit,
    top: rect.top / unit,
    width: rect.width / unit,
    height: rect.height / unit,
  };
}

// Maximum interval in the existing per-actor exponential replan backoff.
const NPC_REPLAN_MAX_DELAY_SECONDS = 8;

function NeighborhoodNpcActor({
  npc,
  start,
  target,
  actorPositions,
  actorRoutes,
  playerPositions,
  occupiedFootprints,
  sceneBounds,
  plannerGeometry,
  onSelect,
  onArrive,
  onBlocked,
  showLabel = true,
}: {
  showLabel?: boolean;
  npc: NeighborhoodNpcView;
  start: [number, number, number];
  target: [number, number, number];
  actorPositions: MutableRefObject<Map<string, NpcPoint>>;
  actorRoutes: React.MutableRefObject<Map<string, readonly NpcPoint[]>>;
  playerPositions: readonly (readonly [number, number, number])[];
  occupiedFootprints: readonly { left: number; top: number; width: number; height: number }[];
  sceneBounds: NpcCollisionRect;
  plannerGeometry: NpcPlannerGeometry;
  onSelect: () => void;
  onArrive: () => void;
  onBlocked?: (position: NpcPoint) => void;
}) {
  const group = useRef<Group>(null);
  const [walking, setWalking] = useState(false);
  const walkingRef = useRef(false);
  const visual = useMemo(() => npcVisualProfile(npc.id), [npc.id]);
  const { invalidate } = useThree();
  const targetKey = `${target[0].toFixed(2)}:${target[2].toFixed(2)}`;
  const route = useRef<readonly NpcPoint[]>([]);
  const waypointIndex = useRef(0);
  const targetKeyRef = useRef("");
  const confirmedStart = useRef<NpcPoint | null>(null);
  const blockedFor = useRef(0);
  const retryAfter = useRef(neighborhoodNpcReplanDelay(npc.id));
  const arrivedTarget = useRef<string | null>(null);
  const abandonedTarget = useRef<string | null>(null);
  const bias = neighborhoodNpcAvoidanceBias(npc.id);
  const targetX = target[0];
  const targetZ = target[2];

  const startX = start[0];
  const startY = start[1];
  const startZ = start[2];
  const rebuildRoute = useCallback(
    (origin: NpcPoint) => {
      const reservations: (readonly NpcPoint[])[] = [];

      for (const [id, path] of actorRoutes.current) {
        if (id !== npc.id && path.length > 1) {
          reservations.push(path);
        }
      }

      // The planner's footprint clearance and sampling distances are scene units.
      // Convert renderer coordinates consistently at the planning boundary.
      const unit = WORLD_SCALE.neighborhoodUnit;
      const toPlanner = (p: NpcPoint): NpcPoint => ({ x: p.x / unit, y: p.y / unit });
      const next = neighborhoodNpcPathWithFallback(
        toPlanner(origin),
        toPlanner({ x: targetX, y: targetZ }),
        plannerGeometry.occupied,
        plannerGeometry.bounds,
        reservations.map((path) => path.map(toPlanner)),
        NEIGHBORHOOD_TILE_SIZE / 2,
      );

      route.current = next?.map((p) => ({ x: p.x * unit, y: p.y * unit })) ?? [];
      waypointIndex.current = 0;
      blockedFor.current = 0;
      if (targetKeyRef.current !== targetKey) {
        arrivedTarget.current = null;
        abandonedTarget.current = null;
        retryAfter.current = neighborhoodNpcReplanDelay(npc.id);
      }
      targetKeyRef.current = targetKey;

      if (route.current.length > 1) {
        actorRoutes.current.set(npc.id, neighborhoodNpcReservationPath(origin, route.current));
      } else {
        actorRoutes.current.delete(npc.id);
      }
    },
    [actorRoutes, npc.id, plannerGeometry, targetX, targetZ, targetKey],
  );

  useEffect(() => {
    const actor = group.current;
    if (!actor) return;

    const current = {
      x: actor.position.x,
      y: actor.position.z,
    };

    if (confirmedStart.current && targetKeyRef.current !== targetKey && !npc.isPaused) {
      rebuildRoute(current);
      invalidate();
    }
  }, [rebuildRoute, targetKey, npc.isPaused, invalidate]);

  useEffect(() => {
    const actor = group.current;
    if (!actor) return;

    // Apply authoritative spawn/confirmed-position updates only when they differ
    // materially; ordinary parent renders must not snap a walking actor backwards.
    const known = confirmedStart.current;

    if (!known || Math.hypot(known.x - startX, known.y - startZ) > 1.5) {
      confirmedStart.current = { x: startX, y: startZ };
      actor.position.set(startX, startY, startZ);
      actorPositions.current.set(npc.id, {
        x: startX,
        y: startZ,
      });

      if (!npc.isPaused) rebuildRoute({ x: startX, y: startZ });
      invalidate();
    }
  }, [actorPositions, invalidate, npc.id, npc.isPaused, rebuildRoute, startX, startY, startZ]);

  useEffect(() => {
    if (npc.isPaused) {
      actorRoutes.current.delete(npc.id);
      route.current = [];
      waypointIndex.current = 0;
      targetKeyRef.current = "";
    }
    invalidate();
  }, [npc.isPaused, npc.id, actorRoutes, invalidate]);

  useEffect(
    () => () => {
      actorPositions.current.delete(npc.id);
      actorRoutes.current.delete(npc.id);
    },
    [actorPositions, actorRoutes, npc.id],
  );

  useFrame((_state, delta) => {
    const actor = group.current;
    if (!actor || !Number.isFinite(delta) || delta <= 0) return;
    if (npc.isPaused) {
      if (walkingRef.current) { walkingRef.current = false; setWalking(false); }
      return;
    }
    const current = { x: actor.position.x, y: actor.position.z };
    if (targetKeyRef.current !== targetKey) rebuildRoute(current);
    if (abandonedTarget.current === targetKey) {
      if (walkingRef.current) {
        walkingRef.current = false;
        setWalking(false);
      }
      return;
    }
    // Ambient actors can choose another stop after repeated failures. Story actors
    // retain their scheduled destination and continue collision-safe, backed-off retries.
    const retryBlockedRoute = (origin: NpcPoint) => {
      if (onBlocked && retryAfter.current >= NPC_REPLAN_MAX_DELAY_SECONDS) {
        abandonedTarget.current = targetKey;
        actorRoutes.current.delete(npc.id);
        route.current = [];
        waypointIndex.current = 0;
        onBlocked(origin);
        return;
      }
      rebuildRoute(origin);
      retryAfter.current = Math.min(retryAfter.current * 1.6, NPC_REPLAN_MAX_DELAY_SECONDS);
    };
    const waypoint = route.current[waypointIndex.current];
    const destination = { x: targetX, y: targetZ };
    const status = neighborhoodNpcRouteStatus(
      current,
      destination,
      route.current,
      waypointIndex.current,
    );
    let movedThisFrame = false;
    if (!waypoint) {
      if (status === "arrived") {
        actorRoutes.current.delete(npc.id);
        if (arrivedTarget.current !== targetKey) {
          arrivedTarget.current = targetKey;
          onArrive();
        }
      } else {
        blockedFor.current += Math.min(Math.max(delta, 0), 0.1);
        if (blockedFor.current >= retryAfter.current) {
          retryBlockedRoute(current);
        }
      }
    } else {
      const distance = Math.hypot(waypoint.x - current.x, waypoint.y - current.y);
      const desiredStep = Math.min(
        distance,
        Math.max(
          2.2 * Math.min(delta, 0.1),
          (1 - Math.exp(-Math.min(delta, 0.1) * 2.8)) * distance,
        ),
      );
      const blockers: NpcPoint[] = [];
      for (const [id, position] of actorPositions.current) {
        if (id !== npc.id) blockers.push(position);
      }
      for (const position of playerPositions) {
        blockers.push({ x: position[0], y: position[2] });
      }
      const next = neighborhoodNpcAvoidanceStep(
        current,
        waypoint,
        blockers,
        desiredStep,
        NEIGHBORHOOD_NPC_ACTOR_SEPARATION,
        occupiedFootprints,
        sceneBounds,
        bias,
      );
      const moved = Math.hypot(next.x - current.x, next.y - current.y);
      if (moved > 0.0001) {
        actor.position.x = next.x;
        actor.position.z = next.y;
        actor.rotation.y = Math.atan2(next.x - current.x, next.y - current.y);
        actorPositions.current.set(npc.id, next);
        movedThisFrame = true;
        arrivedTarget.current = null;
      }
      const remaining = Math.hypot(waypoint.x - next.x, waypoint.y - next.y);
      if (remaining <= 0.035) {
        waypointIndex.current += 1;
        blockedFor.current = 0;
        retryAfter.current = neighborhoodNpcReplanDelay(npc.id);
        if (waypointIndex.current >= route.current.length) {
          actorRoutes.current.delete(npc.id);
        } else {
          actorRoutes.current.set(
            npc.id,
            neighborhoodNpcReservationPath(next, route.current, waypointIndex.current),
          );
        }
      } else if (distance - remaining > 0.0001) {
        blockedFor.current = 0;
        retryAfter.current = neighborhoodNpcReplanDelay(npc.id);
      } else {
        blockedFor.current += Math.min(Math.max(delta, 0), 0.1);
        if (blockedFor.current >= retryAfter.current) {
          retryBlockedRoute(next);
        }
      }
    }
    if (abandonedTarget.current === targetKey) movedThisFrame = false;
    if (walkingRef.current !== movedThisFrame) {
      walkingRef.current = movedThisFrame;
      setWalking(movedThisFrame);
    }
    if (abandonedTarget.current !== targetKey && (movedThisFrame || npc.isMoving || status === "blocked")) invalidate();
  });

  return (
    <group ref={group}>
      <WorldCharacter
        name={npc.name}
        appearance={visual.appearance}
        gender={visual.gender}
        position={[0, 0, 0]}
        animation={npc.isPaused ? "idle" : walking ? "walk" : npc.activityKind === "working" ? "work" : npc.activityKind === "socializing" ? "talk" : npc.activityKind === "shopping" ? "interact" : "idle"}
        poseUpdateInterval={1 / 15}
      />
      {showLabel && (
        <mesh
          position={[0, 0.92, 0]}
          onClick={(event) => {
            event.stopPropagation();
            onSelect();
          }}
        >
          <cylinderGeometry args={[0.42, 0.42, 1.9, 10]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
      {showLabel && (
        <Html center position={[0, 2.05, 0]} distanceFactor={18} style={{ pointerEvents: "none" }}>
          <span className="world-place-label">{npc.name}</span>
        </Html>
      )}
    </group>
  );
}

/**
 * One ambient resident: walks between stops across the district, pauses, then walks on.
 * Shares the story NPCs' path planning and avoidance, so residents go around buildings,
 * each other and players.
 */
function AmbientResidentActor({
  resident,
  plan,
  point,
  actorPositions,
  actorRoutes,
  playerPositions,
  occupiedFootprints,
  sceneBounds,
  plannerGeometry,
}: {
  resident: AmbientResident;
  plan: AmbientPlan;
  point: (x: number, z: number) => [number, number, number];
  actorPositions: MutableRefObject<Map<string, NpcPoint>>;
  actorRoutes: MutableRefObject<Map<string, readonly NpcPoint[]>>;
  playerPositions: readonly (readonly [number, number, number])[];
  occupiedFootprints: readonly { left: number; top: number; width: number; height: number }[];
  sceneBounds: NpcCollisionRect;
  plannerGeometry: NpcPlannerGeometry;
}) {
  const [target, setTarget] = useState<NpcPoint>(resident.start);
  const [waiting, setWaiting] = useState(true);
  const step = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { invalidate } = useThree();

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const scheduleNext = useCallback((origin: NpcPoint) => {
    setWaiting(true);
    if (timer.current) clearTimeout(timer.current);
    const chooseNext = () => {
      step.current += 1;
      const next = nextAmbientTarget(plan, resident.index, step.current, origin);
      if ((next.x === origin.x && next.y === origin.y) ||
          (next.x === target.x && next.y === target.y)) {
        timer.current = setTimeout(chooseNext, ambientPauseMs(resident.index, step.current));
        return;
      }
      timer.current = null;
      setTarget(next);
      setWaiting(false);
      invalidate();
    };
    timer.current = setTimeout(chooseNext, ambientPauseMs(resident.index, step.current));
  }, [plan, resident.index, target, invalidate]);

  const onArrive = useCallback(() => scheduleNext(target), [scheduleNext, target]);
  const onBlocked = useCallback((position: NpcPoint) => {
    // Convert the live actor position back to authored scene coordinates.
    const [startX, , startZ] = point(resident.start.x, resident.start.y);
    const unit = WORLD_SCALE.neighborhoodUnit;
    scheduleNext({
      x: resident.start.x + (position.x - startX) / unit,
      y: resident.start.y + (position.y - startZ) / unit,
    });
  }, [point, resident.start, scheduleNext]);

  const npc = useMemo<NeighborhoodNpcView>(
    () => ({
      id: resident.id,
      name: resident.name,
      role: "Resident",
      activity: "Out and about",
      available: true,
      isPaused: false,
      activityKind: "walking",
      x: resident.start.x,
      y: resident.start.y,
      targetX: target.x,
      targetY: target.y,
      isMoving: !waiting,
    }),
    [resident, target, waiting],
  );

  return (
    <NeighborhoodNpcActor
      npc={npc}
      showLabel={false}
      start={point(resident.start.x, resident.start.y)}
      target={point(target.x, target.y)}
      actorPositions={actorPositions}
      actorRoutes={actorRoutes}
      playerPositions={playerPositions}
      occupiedFootprints={occupiedFootprints}
      sceneBounds={sceneBounds}
      plannerGeometry={plannerGeometry}
      onSelect={() => {}}
      onArrive={onArrive}
      onBlocked={onBlocked}
    />
  );
}

/** Whether an obstacle sits inside a real model's footprint, so its procedural stand-in is skipped. */

function insideEnvironment(
  environment: { x: number; y: number; width: number; height: number } | undefined,
  obstacle: { x: number; y: number },
) {
  if (!environment) return false;
  return (
    Math.abs(obstacle.x - environment.x) <= environment.width / 2 &&
    Math.abs(obstacle.y - environment.y) <= environment.height / 2
  );
}

function NeighborhoodEnvironment({
  url,
  position,
  width,
}: {
  url: string;
  position: [number, number, number];
  width: number;
}) {
  const gltf = useGLTF(url);
  const fitted = useMemo(() => fitFurniture(gltf.scene, width), [gltf.scene, width]);
  return (
    <primitive
      object={fitted.copy}
      scale={fitted.scale}
      position={[
        position[0] + fitted.offset[0],
        position[1] + fitted.offset[1],
        position[2] + fitted.offset[2],
      ]}
    />
  );
}

export function R3FNeighborhoodSurface({
  players,
  selfSessionId,
  homeTypeId,
  compoundOwnedModelId = null,
  district,
  npcs,
  interactionTargets,
  onSelectTarget,
  onNpcArrive,
  onScene,
  zoom,
  onZoomChange,
  onFollowStateChange,
  onGroundTap,
  groundTarget,
  plannedRoute = [],
  commuteTarget = null,
  nearbyZoneId = null,
  targetedZoneId = null,
  zoneNpcs = [],
  nearbyZoneNpcId = null,
  targetedZoneNpcId = null,
  onSelectZone,
  onSelectZoneNpc,
  onSelectFeature,
  onHoverZone,
  overview,
  nearbyActions = null,
  gameTime,
  markerKinds,
  showLandmarks = true,
}: {
  markerKinds?: readonly ("home" | "market" | "work")[];
  showLandmarks?: boolean;
  gameTime?: GameTime | undefined;
  onGroundTap: (point: { x: number; y: number }) => void;
  groundTarget: { x: number; y: number } | null;
  /** Validated world-space route. Never render a straight shortcut through buildings. */
  plannedRoute?: readonly { x: number; y: number }[] | undefined;
  /** Workplace beacon during an automatic commute; separate from the tapped destination. */
  commuteTarget?: { x: number; y: number } | null;
  players: readonly NeighborhoodPlayerView[];
  npcs: readonly NeighborhoodNpcView[];
  interactionTargets: readonly NeighborhoodObject[];
  onSelectTarget: (targetId: string) => void;
  onNpcArrive: (npcId: string, x: number, y: number) => void;
  selfSessionId: string;
  homeTypeId: string | null;
  compoundOwnedModelId?: string | null;
  district: NonNullable<ReturnType<typeof playableDistrictForLocation>>;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  onFollowStateChange?: (following: boolean, automatic: boolean) => void;
  onScene: (scene: NeighborhoodSceneHandle | null) => void;
  nearbyZoneId?: string | null;
  targetedZoneId?: string | null;
  zoneNpcs?: readonly ZoneNpcSpec[];
  nearbyZoneNpcId?: string | null;
  targetedZoneNpcId?: string | null;
  onSelectZone?: (zoneId: string) => void;
  onSelectZoneNpc?: (npcId: string) => void;
  /** A district feature block was clicked; receives the feature's label. */
  onSelectFeature?: (label: string) => void;
  onHoverZone?: (zoneId: string | null) => void;
  /** Reuse the playable world's geometry for the map without a second world definition. */
  overview?: { camera: ReactNode; markers: ReactNode };
  /** Action pills floating above the nearest interactable target, hidden while a panel is open. */
  nearbyActions?: NearbySceneActions | null;
}) {
  const renderQuality = useRenderQuality();
  const quality = WORLD_RENDER_QUALITY[renderQuality];
  const overlayHost = useRef<HTMLDivElement>(null!);
  const self = players.find((player) => player.sessionId === selfSessionId);
  const { following: follow, automatic: playerMoving, setManualFollow } =
    useNeighborhoodCameraFollow(selfSessionId, self?.x, self?.y, onZoomChange);
  useEffect(() => {
    onFollowStateChange?.(follow, playerMoving);
  }, [follow, playerMoving, onFollowStateChange]);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const area = district.area;
  const lighting = neighborhoodLighting(overview ? undefined : gameTime);
  const sky = lighting.daylight < 0.5 ? "#26354f" : WORLD_PALETTE.sky;
  const bounds = neighborhoodSceneBounds(district.origin);
  const unit = WORLD_SCALE.neighborhoodUnit;
  const centerX = bounds.left + bounds.width / 2;
  const centerZ = bounds.top + bounds.height / 2;
  const point = useCallback(
    (x: number, z: number): [number, number, number] => [
      (x - centerX) * unit,
      0,
      (z - centerZ) * unit,
    ],
    [centerX, centerZ, unit],
  );
  const routePoints = useMemo(
    () =>
      plannedRoute.map((waypoint): [number, number, number] => {
        const scene = toScene(waypoint, district.origin);
        const [x, , z] = point(scene.x, scene.y);
        return [x, 0.075, z];
      }),
    [plannedRoute, district.origin, point],
  );
  useEffect(() => {
    // Preserve the host's camera interface; network state stays React-owned.
    onScene({
      setPlayers: () => undefined,
      setZoom: (factor) =>
        onZoomChange(
          Math.max(
            NEIGHBORHOOD_CAMERA.minZoom,
            Math.min(NEIGHBORHOOD_CAMERA.maxZoom, zoomRef.current * factor),
          ),
        ),
      setFollow: setManualFollow,
    });
    return () => onScene(null);
  }, [onScene, onZoomChange, setManualFollow]);
  const roads = useMemo(
    (): WorldInstance[] =>
      (area.roads ?? []).map((road) => {
        const vertical = road.axis === "vertical";
        const start = road.start ?? (vertical ? bounds.top : bounds.left);
        const end =
          road.end ?? (vertical ? bounds.top + bounds.height : bounds.left + bounds.width);
        const p = point(
          vertical ? road.offset : (start + end) / 2,
          vertical ? (start + end) / 2 : road.offset,
        );
        return {
          position: [p[0], 0.03, p[2]],
          scale: vertical
            ? [road.width * unit, 0.06, (end - start) * unit]
            : [(end - start) * unit, 0.06, road.width * unit],
        };
      }),
    [area, bounds.left, bounds.top, bounds.width, bounds.height, point, unit],
  );
  const orientedRoads = useMemo(
    (): WorldInstance[] =>
      (area.orientedRoads ?? []).map((road) => {
        const p = point(road.center.x, road.center.y);
        return {
          position: [p[0], 0.03, p[2]],
          scale: [road.length * unit, 0.06, road.width * unit],
          rotation: road.rotation,
        };
      }),
    [area.orientedRoads, point, unit],
  );
  const orientedStreet = useMemo(() => {
    const sidewalks: WorldInstance[] = [];
    const curbs: WorldInstance[] = [];
    const markings: WorldInstance[] = [];
    const lights: [number, number][] = [];
    for (const road of area.orientedRoads ?? []) {
      const halfWidth = road.width / 2;
      const sideSetback = halfWidth + 10;
      for (const side of [-1, 1]) {
        const sideX = Math.sin(road.rotation) * sideSetback * side;
        const sideY = Math.cos(road.rotation) * sideSetback * side;
        const sidewalkPoint = point(road.center.x + sideX, road.center.y + sideY);
        sidewalks.push({
          position: [sidewalkPoint[0], 0.05, sidewalkPoint[2]],
          scale: [road.length * unit, 0.1, 16 * unit],
          rotation: road.rotation,
        });
        const curbX = Math.sin(road.rotation) * (halfWidth + 2) * side;
        const curbY = Math.cos(road.rotation) * (halfWidth + 2) * side;
        const curbPoint = point(road.center.x + curbX, road.center.y + curbY);
        curbs.push({
          position: [curbPoint[0], 0.09, curbPoint[2]],
          scale: [road.length * unit, 0.14, 4 * unit],
          rotation: road.rotation,
        });
      }
      for (let along = -road.length / 2 + 32; along < road.length / 2; along += 64) {
        const dashX = road.center.x + Math.cos(road.rotation) * along;
        const dashY = road.center.y - Math.sin(road.rotation) * along;
        const dash = point(dashX, dashY);
        markings.push({
          position: [dash[0], 0.07, dash[2]],
          scale: [26 * unit, 0.03, 4 * unit],
          rotation: road.rotation,
        });
      }
      for (let along = -road.length / 2 + 160; along < road.length / 2; along += 320) {
        for (const side of [-1, 1]) {
          const lightX = road.center.x + Math.cos(road.rotation) * along +
            Math.sin(road.rotation) * (halfWidth + 22) * side;
          const lightY = road.center.y - Math.sin(road.rotation) * along +
            Math.cos(road.rotation) * (halfWidth + 22) * side;
          const light = point(lightX, lightY);
          lights.push([light[0], light[2]]);
        }
      }
    }
    return { sidewalks, curbs, markings, lights };
  }, [area.orientedRoads, point, unit]);
  // Street dressing comes from the area's own roads, objects and stalls.
  const dressing = useMemo(() => {
    const kerbs = sidewalksAndCurbs(area, bounds);
    const crossings = pedestrianCrossings(area);
    return {
      markings: roadMarkings(area, bounds),
      medians: roadMedians(area, bounds),
      utilities: area.environment ? [] : utilityRuns(area, bounds),
      sidewalks: kerbs.sidewalks,
      curbs: kerbs.curbs,
      crossings,
      crossingStripes: pedestrianCrossingStripes(crossings),
      // Lamps stay inside the district's own streets, so the view is not lined with poles.
      lights: streetLightSpots(area, area.environment ? environmentBounds(area) : bounds),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [area, bounds.left, bounds.top, bounds.width, bounds.height]);
  const street = useMemo(() => {
    const flat = (rects: readonly DressingRect[], y: number, height: number): WorldInstance[] =>
      rects.map((rect) => {
        const p = point(rect.x, rect.y);
        return {
          position: [p[0], y, p[2]],
          scale: [rect.width * unit, height, rect.depth * unit],
        };
      });
    const onGround = (spots: readonly { x: number; y: number }[]): [number, number][] =>
      spots.map((spot) => {
        const p = point(spot.x, spot.y);
        return [p[0], p[2]];
      });
    return {
      markings: flat(dressing.markings, 0.07, 0.03),
      medians: flat(dressing.medians, 0.061, 0.002),
      crossings: flat(dressing.crossingStripes, 0.07, 0.03),
      sidewalks: flat(dressing.sidewalks, 0.05, 0.1),
      curbs: flat(dressing.curbs, 0.09, 0.14),
      lights: onGround(dressing.lights),
      utilities: dressing.utilities.map(onGround),
    };
  }, [dressing, point, unit]);
  const streetSize = WORLD_SCALE.neighborhoodStreetCell;
  const lookRange = CHARACTER_MOTION.lookRange * WORLD_SCALE.character;
  const scenePoints = useMemo(
    () =>
      players.map((player) => {
        const p = toScene(player, district.origin);
        return point(p.x, p.y);
      }),
    [district.origin, players, point],
  );
  const npcPoints = useMemo(() => npcs.map((npc) => point(npc.x, npc.y)), [npcs, point]);
  const ambientPlan = useMemo(
    () => buildAmbientPlan(area, { left: bounds.left, top: bounds.top, width: bounds.width, height: bounds.height }),
    [area, bounds.left, bounds.top, bounds.width, bounds.height],
  );
  const ambientRoster = useMemo(
    () => ambientResidentRoster(area, ambientPlan),
    [area, ambientPlan],
  );
  const actorPositions = useRef(new Map<string, NpcPoint>());
  const actorRoutes = useRef(new Map<string, readonly NpcPoint[]>());
  const movementBounds = useMemo(
    () => ({
      left: (-bounds.width * unit) / 2,
      top: (-bounds.height * unit) / 2,
      width: bounds.width * unit,
      height: bounds.height * unit,
    }),
    [bounds.width, bounds.height, unit],
  );
  const movementObstacles = useMemo(() => {
    const footprints = [
      ...area.objects
        .filter((object) => object.kind !== "npc" && !object.walkIn)
        .map(neighborhoodBuildingFootprint),
      ...(area.obstacles ?? []).map(neighborhoodObstacleFootprint),
    ];
    return footprints.map((footprint) => {
      const center = point(
        footprint.left + footprint.width / 2,
        footprint.top + footprint.height / 2,
      );
      return {
        left: center[0] - (footprint.width * unit) / 2,
        top: center[2] - (footprint.height * unit) / 2,
        width: footprint.width * unit,
        height: footprint.height * unit,
      };
    });
  }, [area, point, unit]);
  // One immutable planner geometry per district layout, shared by all NPC actors.
  const plannerGeometry = useMemo<NpcPlannerGeometry>(
    () => ({
      bounds: npcPlannerRect(movementBounds),
      occupied: movementObstacles.map(npcPlannerRect),
    }),
    [movementBounds, movementObstacles],
  );
  const selfPoint = self && toScene(self, district.origin);
  const entrance = toScene(district.origin, district.origin);
  const focus = area.residentialCompound && district.personalHome
    ? area.residentialCompound.center
    : entrance;
  const cameraFocus = follow && selfPoint ? selfPoint : focus;
  const target = point(cameraFocus.x, cameraFocus.y);
  const [lightX, , lightZ] = target;
  const nearbyStreetLights = useMemo(() => {
    if (overview || lighting.lamps <= 0) return [];
    const nearest: { position: [number, number]; distance: number }[] = [];
    for (const position of street.lights) {
      const dx = position[0] - lightX;
      const dz = position[1] - lightZ;
      const distance = dx * dx + dz * dz;
      const index = nearest.findIndex((entry) => distance < entry.distance);
      if (index === -1 && nearest.length >= 4) continue;
      nearest.splice(index === -1 ? nearest.length : index, 0, { position, distance });
      if (nearest.length > 4) nearest.pop();
    }
    return nearest.map((entry) => entry.position);
  }, [overview, lighting.lamps, street.lights, lightX, lightZ]);
  const occlusionSubject = selfPoint
    ? ([
        point(selfPoint.x, selfPoint.y)[0],
        WORLD_SCALE.character,
        point(selfPoint.x, selfPoint.y)[2],
      ] as const)
    : null;
  // Filler trees on the outer edge are palms; the rest keep the scene's generic trees.
  const palmParts = useMemo(
    () =>
      palmTreeParts({
        height: WORLD_SCALE.character * 3.4,
        frondLength: WORLD_SCALE.character * 1.5,
      }),
    [],
  );
  const palmSpots = (area.obstacles ?? [])
    .filter((o) => o.kind === "tree" && o.id.startsWith("perimeter-tree"))
    .map((o) => point(o.x, o.y));
  // Compounds: boundary wall, house and rusted roof, built in metres to fit each footprint.
  const compoundSpots = useMemo(
    () =>
      (area.obstacles ?? [])
        .filter((o) => !o.visualManaged && o.kind === "compound")
        .filter((o) => !insideEnvironment(area.environment, o))
        .map((o) => ({
          id: o.id,
          position: point(o.x, o.y),
          parts: compoundParts({
            width: o.width * unit,
            depth: o.height * unit,
            roof: [...o.id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 2 === 0 ? "roof" : "rust",
          }),
        })),
    [area, point, unit],
  );
  // These parts belong to this surface. Shared dressing-cache geometries do not.
  useEffect(() => () => {
    for (const item of compoundSpots) for (const part of item.parts) part.geometry.dispose();
  }, [compoundSpots]);
  useEffect(() => () => {
    for (const part of palmParts) part.geometry.dispose();
  }, [palmParts]);
  // Market umbrellas, jerrycans, tanks, vats and palms declared by the area; decorative only.
  const dressingSpots = useMemo(
    () =>
      (area.dressing ?? []).map((item) => ({
        id: item.id,
        kind: item.kind,
        position: point(item.x, item.y),
        rotation: item.rotation ?? 0,
      })),
    [area, point],
  );
  const trees: WorldTree[] = useMemo(
    () =>
      (area.obstacles ?? [])
        .filter((o) => o.kind === "tree" && !o.id.startsWith("perimeter-tree"))
        .map((obstacle) => {
          const p = point(obstacle.x, obstacle.y);
          const profile = treeVisualProfile(obstacle);
          return {
            position: [p[0], p[2]],
            height: profile.height,
            canopyScale: profile.canopyScale,
          };
        }),
    [area.obstacles, point],
  );
  return (
    <NeighborhoodBoundary>
      <div className="playable-neighborhood-canvas">
        <WorldCanvas
          persistent={!overview}
          orthographic={Boolean(overview)}
          shadows="percentage"
          frameloop="demand"
          dpr={[1, Math.min(1.25, quality.maxDpr)]}
          gl={{
            antialias: false,
            powerPreference: "low-power",
            toneMapping: ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
          }}
        >
          <ScreenCaptureBridge />
          {overview ? (
            overview.camera
          ) : (
            <WorldCamera
              width={Math.min(bounds.width * unit, follow ? NEIGHBORHOOD_CAMERA.framingWidth : NEIGHBORHOOD_CAMERA.explorationWidth)}
              depth={Math.min(bounds.height * unit, follow ? NEIGHBORHOOD_CAMERA.framingDepth : NEIGHBORHOOD_CAMERA.explorationDepth)}
              target={target}
              freeExplore={!follow}
              zoom={zoom}
              minZoom={NEIGHBORHOOD_CAMERA.minZoom}
              maxZoom={NEIGHBORHOOD_CAMERA.maxZoom}
              onZoomChange={onZoomChange}
            />
          )}
          <WorldLighting
            size={Math.max(bounds.width, bounds.height) * unit}
            animateFoliage={!overview}
            refined
            daylight={lighting.daylight}
            shadowMapSize={quality.shadowMapSize}
            contactShadows={quality.contactShadows}
          />
          {!overview && quality.postProcessing && (
            <EffectComposer multisampling={0}>
              <Vignette eskil={false} offset={0.28} darkness={0.42} />
            </EffectComposer>
          )}
          <color attach="background" args={[sky]} />
          <mesh position={[0, -0.24, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
            <planeGeometry args={[bounds.width * unit * 2.6, bounds.height * unit * 2.6]} />
            <meshBasicMaterial color={sky} />
          </mesh>
          <mesh position={[0, -0.12, 0]} receiveShadow raycast={() => null}>
            <boxGeometry args={[bounds.width * unit, 0.2, bounds.height * unit]} />
            <WorldMaterial
              tone="ground"
              color={`#${area.style.ground.toString(16).padStart(6, "0")}`}
            />
          </mesh>
          <WorldRoads items={[...roads, ...orientedRoads]} />
          <WorldInstances items={street.medians} tone="concrete" castShadow={false} />
          <WorldRoadMarkings items={[...street.markings, ...orientedStreet.markings]} />
          <WorldPedestrianCrossings items={street.crossings} />
          <WorldSidewalks sidewalks={[...street.sidewalks, ...orientedStreet.sidewalks]} curbs={[...street.curbs, ...orientedStreet.curbs]} />
          <WorldStreetLights positions={[...street.lights, ...orientedStreet.lights]} size={streetSize * 0.78} illumination={lighting.lamps} />
          <NeighborhoodUtilities runs={street.utilities} />
          {nearbyStreetLights.map(([x, z]) => (
            <pointLight key={`street-light:${x}:${z}`} position={[x + streetSize * 0.78 * 0.34, streetSize * 0.78 * 1.35 * 0.88, z]} color="#ffd59c" intensity={lighting.lamps * 38} distance={12} decay={2} />
          ))}
          {area.paths?.map((path) => {
            const p = point((path.from.x + path.to.x) / 2, (path.from.y + path.to.y) / 2);
            return (
              <mesh
                key={path.id}
                position={[p[0], 0.02, p[2]]}
                rotation={[0, -Math.atan2(path.to.y - path.from.y, path.to.x - path.from.x), 0]}
                receiveShadow
              >
                <boxGeometry
                  args={[
                    Math.hypot(path.to.x - path.from.x, path.to.y - path.from.y) * unit,
                    0.025,
                    path.width * unit,
                  ]}
                />
                <WorldMaterial tone="wall" />
              </mesh>
            );
          })}
          <WorldTrees positions={trees} />
          {palmSpots.map((spot, index) => (
            <ProceduralProp
              key={`palm-${index}`}
              parts={palmParts}
              position={[spot[0], 0, spot[2]]}
              rotation={index * 1.7}
            />
          ))}

          {dressingSpots.map((item) => (
            <ProceduralProp
              key={item.id}
              parts={dressingPartsFor(item.kind)}
              position={[item.position[0], 0, item.position[2]]}
              rotation={item.rotation}
            />
          ))}

          {zoneNpcs.length > 0 && onSelectZoneNpc && (
            <ZoneNpcs
              npcs={zoneNpcs}
              point={point}
              nearbyNpcId={nearbyZoneNpcId}
              targetedId={targetedZoneNpcId}
              onSelect={onSelectZoneNpc}
              {...(onHoverZone ? { onHoverChange: onHoverZone } : {})}
            />
          )}

          {area.residentialCompound && (
            <group
              position={point(area.residentialCompound.center.x, area.residentialCompound.center.y)}
              rotation={[0, area.residentialCompound.halfTurn ? Math.PI : 0, 0]}
              scale={area.residentialCompound.metresToScene * unit}
            >
              <ResidentialCompoundScene
                embedded
                illumination={lighting.lamps}
                home={residentialHomePresentation(homeTypeId)}
                selected={null}
                ownedModelId={compoundOwnedModelId}
                onWalk={([x, z]) => {
                  if (!overview && area.residentialCompound) {
                    onGroundTap(compoundPoint(area.residentialCompound, x, z));
                  }
                }}
                onSelect={(id) => {
                  if (overview || !area.residentialCompound) return;
                  if (id === "home-entry") {
                    const home = area.objects.find((object) => object.kind === "home");
                    if (home && interactionTargets.some((target) => target.id === home.id)) {
                      onSelectTarget(home.id);
                    }
                    return;
                  }
                  const route = residentialCompoundNavigation().approach(RESIDENTIAL_COMPOUND_SPAWN, id);
                  const approach = route?.[route.length - 1];
                  if (approach) onGroundTap(compoundPoint(area.residentialCompound, approach[0], approach[1]));
                }}
              />
            </group>
          )}
          {area.environment && (
            <Suspense fallback={null}>
              <NeighborhoodEnvironment
                url={area.environment.url}
                position={point(area.environment.x, area.environment.y)}
                width={area.environment.width * unit}
              />
            </Suspense>
          )}
          {area.obstacles
            ?.filter((o) => !o.visualManaged && ["shop", "kiosk"].includes(o.kind))
            .filter((o) => !insideEnvironment(area.environment, o))
            .map((o) => (
              <WorldHouse
                detailed
                key={o.id}
                position={point(o.x, o.y)}
                width={o.width * unit}
                depth={o.height * unit}
                height={WORLD_SCALE.neighborhoodBuildingHeight}
                shop
                variant={o.architectureVariant ?? (o.kind === "kiosk" ? "market" : "services")}
              />
            ))}
          {compoundSpots.map((item) => (
            <ProceduralProp
              key={item.id}
              parts={item.parts}
              illumination={lighting.lamps}
              position={[item.position[0], 0, item.position[2]]}
            />
          ))}
          <WorldStreetFurniture
            items={(area.obstacles ?? [])
              .filter(
                (o) => !o.visualManaged && !["tree", "compound", "shop", "kiosk"].includes(o.kind),
              )
              .map((o) => ({
                kind: o.kind,
                x: point(o.x, o.y)[0],
                z: point(o.x, o.y)[2],
                width: o.width * unit,
                depth: o.height * unit,
                ...(o.label !== undefined ? { label: o.label } : {}),
              }))}
          />
          {!overview &&
            (area.obstacles ?? [])
              .filter((obstacle) => obstacle.id.startsWith("district-feature-") && obstacle.label)
              .map((block) => {
                const p = point(block.x, block.y);
                return (
                  <mesh
                    key={`feature-hit-${block.id}`}
                    position={[p[0], 1.1, p[2]]}
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelectFeature?.(block.label ?? "");
                    }}
                  >
                    <boxGeometry args={[block.width * unit, 2.2, block.height * unit]} />
                    <meshBasicMaterial transparent opacity={0} depthWrite={false} />
                  </mesh>
                );
              })}
          {!overview && nearbyActions && nearbyActions.actions.length > 0 && (
            <Html
              portal={overlayHost}
              center
              position={[
                point(nearbyActions.x, nearbyActions.y)[0],
                nearbyActions.height,
                point(nearbyActions.x, nearbyActions.y)[2],
              ]}
              distanceFactor={18}
            >
              <NearbyActionPills
                actions={nearbyActions.actions}
                onAction={nearbyActions.onAction}
              />
            </Html>
          )}
          {!overview && showLandmarks &&
            area.obstacles
              ?.filter((obstacle) => obstacle.kind === "landmark" && obstacle.label)
              .map((landmark) => {
                const p = point(landmark.x, landmark.y);
                return (
                  <Html
                    key={landmark.id}
                    portal={overlayHost}
                    center
                    position={[p[0], 2.4, p[2]]}
                    distanceFactor={18}
                    style={{ pointerEvents: "none" }}
                  >
                    <span className="world-place-label">{landmark.label}</span>
                  </Html>
                );
              })}
          {area.objects
            .filter((o) => o.kind !== "npc")
            .map((o) => {
              const footprint = o.walkIn ? null : neighborhoodBuildingFootprint(o);
              return (
                <group key={o.id}>
                  {!overview && o.kind === "work" && (
                    <InteractionMarker
                      position={[point(o.x, o.y)[0], 0.035, point(o.x, o.y)[2]]}
                      color={WORLD_PALETTE.sign}
                      selected={Boolean(commuteTarget)}
                      radius={WORLD_SCALE.character * 0.4}
                    />
                  )}
                  {footprint && (
                    <WorldHouse
                      detailed
                      position={point(
                        footprint.left + footprint.width / 2,
                        footprint.top + footprint.height / 2,
                      )}
                      width={footprint.width * unit}
                      depth={footprint.height * unit}
                      height={WORLD_SCALE.neighborhoodBuildingHeight}
                      shop={o.kind !== "home"}
                      variant={
                        o.kind === "home"
                          ? "residential"
                          : o.kind === "market"
                            ? "market"
                            : "services"
                      }
                    />
                  )}
                  {!overview && o.kind !== "npc" && (!markerKinds || markerKinds.includes(o.kind)) && (
                    <Html
                      portal={overlayHost}
                      center
                      position={[point(o.x, o.y)[0], o.walkIn ? 4.8 : 3.7, point(o.x, o.y)[2]]}
                      distanceFactor={18}
                      style={{ pointerEvents: "none" }}
                    >
                      <span className="world-place-label">{o.name}</span>
                    </Html>
                  )}
                </group>
              );
            })}
          {players.map((player, index) => {
            const p = toScene(player, district.origin);
            const seat = player.compoundPose === "sit" && area.residentialCompound && player.sessionId === selfSessionId ? compoundSeat(area.residentialCompound) : null;
            const position = seat ? point(seat.point.x, seat.point.y) : point(p.x, p.y);
            const others = [...scenePoints.filter((_, other) => other !== index), ...npcPoints];
            return (
              <WorldCharacter
                key={player.sessionId}
                name={player.name}
                appearance={worldAppearance(player.appearance)}
                gender={player.gender}
                equipment={worldEquipment(player.equipment)}
                position={position}
                facing={seat?.facing ?? player.facing}
                animation={player.actionAnimation ?? "idle"}
                taskPose={player.compoundPose}
                lookAt={player.compoundPose ? null : nearestCharacter(position, others, lookRange)}
              />
            );
          })}
          <ResidentNpcAnimationScheduler
            active={npcs.some(
              (npc) =>
                !npc.isPaused &&
                (npc.isMoving || ["working", "shopping", "socializing"].includes(npc.activityKind)),
            )}
          />
          {npcs.map((npc) => (
            <NeighborhoodNpcActor
              key={npc.id}
              npc={npc}
              showLabel={!overview}
              start={point(npc.x, npc.y)}
              target={point(npc.targetX, npc.targetY)}
              actorPositions={actorPositions}
              actorRoutes={actorRoutes}
              playerPositions={scenePoints}
              occupiedFootprints={movementObstacles}
              sceneBounds={movementBounds}
              plannerGeometry={plannerGeometry}
              onSelect={() => onSelectTarget(npc.id)}
              onArrive={() => onNpcArrive(npc.id, npc.targetX, npc.targetY)}
            />
          ))}
          {/* Ambient residents live in the district and walk its streets all day. */}
          {!overview &&
            ambientRoster.map((resident) => (
              <AmbientResidentActor
                key={resident.id}
                resident={resident}
                plan={ambientPlan}
                point={point}
                actorPositions={actorPositions}
                actorRoutes={actorRoutes}
                playerPositions={scenePoints}
                occupiedFootprints={movementObstacles}
                sceneBounds={movementBounds}
              plannerGeometry={plannerGeometry}
              />
            ))}
          {/* Ground that takes taps and clicks: the character walks to the tapped point. */}
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, 0.02, 0]}
            onClick={(event) => {
              event.stopPropagation();
              onGroundTap({
                x: centerX + event.point.x / unit,
                y: centerZ + event.point.z / unit,
              });
            }}
          >
            <planeGeometry args={[bounds.width * unit, bounds.height * unit]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          {groundTarget && plannedRoute.length > 1 && (
            <Line
              points={routePoints}
              color={WORLD_PALETTE.sign}
              lineWidth={2}
              transparent
              opacity={0.65}
              raycast={() => null}
            />
          )}
          {groundTarget && <WaypointBeacon position={point(groundTarget.x, groundTarget.y)} />}
          {commuteTarget && <WaypointBeacon position={point(commuteTarget.x, commuteTarget.y)} />}
          {occlusionSubject && <BuildingOcclusion subject={occlusionSubject} />}
          {groundTarget && (
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[
                point(groundTarget.x, groundTarget.y)[0],
                0.12,
                point(groundTarget.x, groundTarget.y)[2],
              ]}
              raycast={() => null}
            >
              <ringGeometry
                args={[WORLD_SCALE.character * 0.1, WORLD_SCALE.character * 0.14, 24]}
              />
              <meshBasicMaterial
                color={WORLD_PALETTE.sign}
                transparent
                opacity={0.9}
                depthWrite={false}
              />
            </mesh>
          )}
          {interactionTargets
            .filter((target) => {
              if (target.kind === "npc") return false;
              return true;
            })
            .map((target) => {
              const anchor = point(target.x, target.y);
              const footprint =
                target.kind === "npc" || target.walkIn
                  ? null
                  : neighborhoodBuildingFootprint(target);
              return (
                <mesh
                  key={target.id}
                  position={[anchor[0], 1.3, anchor[2]]}
                  onClick={(event) => {
                    event.stopPropagation();
                    onSelectTarget(target.id);
                  }}
                >
                  {target.kind === "npc" ? (
                    <cylinderGeometry args={[0.58, 0.58, 2.6, 12]} />
                  ) : target.walkIn ? (
                    <boxGeometry args={[1.1, 2.4, 1.4]} />
                  ) : (
                    <boxGeometry args={[footprint!.width * unit, 2.6, footprint!.height * unit]} />
                  )}
                  <meshBasicMaterial transparent opacity={0} depthWrite={false} />
                </mesh>
              );
            })}
          {overview?.markers}
        </WorldCanvas>
        <div ref={overlayHost} className="world-label-layer" />
      </div>
    </NeighborhoodBoundary>
  );
}
