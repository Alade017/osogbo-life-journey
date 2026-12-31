import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { OlaiyaStreetArchitecture } from "@/components/3d/OlaiyaStreetArchitecture";
import { ScreenCaptureBridge } from "@/components/3d/ScreenCaptureBridge";
import { InteractionMarker } from "@/components/3d/InteractionMarker";
import {
  POPULATION_RENDER_BUDGET,
  selectPopulationRenderIds,
} from "@/game/npc-population-render-budget";
import { useNpcPopulation } from "@/components/game/NpcPopulationProvider";
import {
  populationNeighborhoodOwnsActor,
  populationNeighborhoodPresence,
  populationNeighborhoodReturnRoute,
  confirmPopulationNeighborhoodReturn,
  confirmPopulationResidentialDoorArrival,
} from "@/game/npc-population-neighborhood";
import { applyNpcResidentialVisitCommand } from "@/game/npc-population-residential-visit";
import { HouseRoom3D } from "@/components/game/housing/HouseRoom3D";
import type { HouseSlot } from "@/components/game/housing/HouseRoomScene";
import {
  HOUSE_ROOM_SIZE,
  houseDoorThreshold,
} from "@/components/game/housing/house-room-contract";
import { findRoomPath, roomObstacles } from "@/game/house-navigation";
import { planResidentialRest } from "@/game/npc-population-residential-rest";
import type { NpcResidentialSceneAdapter } from "@/game/npc-population-residential-adapter";
import type { PopulationAgent } from "@/game/npc-population-runtime";
import { PopulationNpcBody } from "@/components/3d/PopulationNpcBody";
import { findPopulationNpc, populationForNeighborhood } from "@/game/npc-population";
import {
  planResidentialHomeAssignments,
  residentialCompoundsForArea,
} from "@/game/npc-population-residences";
import { resolveNpcResidentialSceneAdapters } from "@/game/npc-population-residential-adapter";
import { assignPopulationResidentialHomes } from "@/game/npc-population-commands";
import { NpcBody } from "@/components/3d/NpcBody";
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
import {
  neighborhoodBuildingFootprint,
  neighborhoodObstacleFootprint,
  neighborhoodDressingFootprint,
  neighborhoodWorldHouseFootprintSize,
  NEIGHBORHOOD_TILE_SIZE,
  residentialCompoundCollisionFootprints,
} from "@/game/neighborhood-geometry";
import {
  NEIGHBORHOOD_NPC_ACTOR_SEPARATION,
  NEIGHBORHOOD_NPC_STRUCTURE_CLEARANCE,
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
  WorldCars,
  WorldHouse,
  WorldLighting,
  WorldMaterial,
  WorldPedestrianCrossings,
  WorldPeople,
  WorldRoadMarkings,
  WorldRoads,
  WorldSidewalks,
  WorldStreetLights,
  WorldStreetVendors,
  WorldTrees,
  type WorldTree,
  WorldInstances,
  type WorldInstance,
} from "../3d/WorldScene";
import { ZoneNpcs } from "@/components/3d/ZoneNpcs";
import {
  AMBIENT_RESIDENT_COUNT,
  ambientPauseMs,
  ambientResidentRoster,
  buildAmbientPlan,
  nextAmbientTarget,
  type AmbientPlan,
  type AmbientResident,
} from "@/game/neighborhood-residents";
import { StreetLife } from "@/components/3d/StreetLife";
import type { ZoneNpcSpec } from "@/game/neighborhood-interactions";
import { CHARACTER_MOTION } from "@/components/3d/character-config";
import { ProceduralProp } from "@/components/3d/props/ProceduralProp";
import {
  busParts,
  compoundParts,
  palmTreeParts,
  tukTukParts,
} from "@/components/3d/props/procedural-props";
import type { NeighborhoodArea, WorldPoint } from "@/game/neighborhood-model";
import { dressingCollisionSize, dressingPartsFor } from "@/components/3d/props/dressing";
import { NEIGHBORHOOD_CAMERA, WORLD_PALETTE, WORLD_SCALE } from "../3d/world-theme";
import {
  trafficCarPoint,
  trafficCarRotation,
  trafficCars,
  pedestrianCrossings,
  pedestrianCrossingStripes,
  pedestrianSpots,
  roadMarkings,
  sidewalksAndCurbs,
  environmentBounds,
  streetLightSpots,
  treeVisualProfile,
  vendorSpots,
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

function ResidentNpcAnimationScheduler({ active, hz }: { active: boolean; hz: number }) {
  const { invalidate } = useThree();

  useEffect(() => {
    if (!active) return;

    const timer = window.setInterval(invalidate, 1000 / hz);

    return () => window.clearInterval(timer);
  }, [active, invalidate, hz]);

  return null;
}

function NpcResidentialInteriorActor({
  agent,
  start,
  route,
}: {
  agent: PopulationAgent;
  start: readonly [number, number, number];
  route: readonly (readonly [number, number])[] | null;
}) {
  const group = useRef<Group>(null);
  const [moving, setMoving] = useState(Boolean(route?.length));
  const waypointIndex = useRef(0);
  const routeRef = useRef(route ?? []);
  const signature = route?.map((point) => point.map((value) => value.toFixed(3)).join(",")).join("|") ?? "";
  const signatureRef = useRef(signature);

  useEffect(() => {
    if (signatureRef.current === signature) return;
    signatureRef.current = signature;
    routeRef.current = route ?? [];
    waypointIndex.current = route?.length && Math.hypot(
      route[0]![0] - start[0],
      route[0]![1] - start[2],
    ) <= 0.2 ? 1 : 0;
    setMoving(Boolean(route?.length && waypointIndex.current < route.length));
  }, [route, signature, start]);

  useFrame((_, delta) => {
    const actor = group.current;
    if (!actor || !moving) return;
    const path = routeRef.current;
    const waypoint = path[waypointIndex.current];
    if (!waypoint) {
      setMoving(false);
      return;
    }
    const dx = waypoint[0] - actor.position.x;
    const dz = waypoint[1] - actor.position.z;
    const distance = Math.hypot(dx, dz);
    if (distance <= 0.045) {
      waypointIndex.current += 1;
      if (waypointIndex.current >= path.length) setMoving(false);
      return;
    }
    const step = Math.min(distance, 1.35 * Math.min(Math.max(delta, 0), 0.1));
    actor.position.x += (dx / distance) * step;
    actor.position.z += (dz / distance) * step;
    actor.rotation.y = Math.atan2(dx, dz);
  });

  return (
    <group ref={group} position={[start[0], start[1], start[2]]}>
      <PopulationNpcBody
        npc={agent.identity}
        moving={moving}
        activity="idle"
      />
    </group>
  );
}

type NpcResidentialInteriorMountProps = {
  agents: readonly PopulationAgent[];
  adapter: NpcResidentialSceneAdapter;
  overlayHost: MutableRefObject<HTMLDivElement>;
  reservedStationIds: ReadonlySet<string>;
  onMounted: (agent: PopulationAgent) => void;
};

/**
 * Mount the authored residence inside the neighbourhood Canvas. The NPC is not
 * moved to the interior until HouseRoom3D reports its first rendered frame.
 */
function NpcResidentialInteriorMount({
  agents,
  adapter,
  overlayHost,
  reservedStationIds,
  onMounted,
}: NpcResidentialInteriorMountProps) {
  const [mounted, setMounted] = useState(false);
  const notified = useRef(new Set<string>());
  const slots = useMemo<HouseSlot[]>(
    () => (adapter.record.houseType.home_slots ?? []).map((slot) => ({ ...slot })),
    [adapter.record.houseType.home_slots],
  );
  const placements = useMemo(
    () => [...adapter.record.placements],
    [adapter.record.placements],
  );
  const [roomWidth, roomDepth] = HOUSE_ROOM_SIZE[adapter.record.houseTypeId]!;
  const doorThreshold = useMemo(
    () => houseDoorThreshold(adapter.record.houseTypeId, roomWidth, roomDepth),
    [adapter.record.houseTypeId, roomWidth, roomDepth],
  );
  const obstacles = useMemo(
    () => roomObstacles(
      adapter.record.houseTypeId,
      roomWidth,
      roomDepth,
      placements,
      slots,
      0,
    ),
    [adapter.record.houseTypeId, roomWidth, roomDepth, placements, slots],
  );
  const restRoutes = useMemo(() => {
    const reservations = new Set(reservedStationIds);
    const plans = new Map<string, {
      stationId: string;
      route: readonly (readonly [number, number])[];
    }>();
    const orderedAgents = [...agents].sort((a, b) =>
      a.identity.id.localeCompare(b.identity.id),
    );
    for (const agent of orderedAgents) {
      if (agent.residentialVisit?.phase !== "inside" || !agent.destination) continue;
      const assignment = planResidentialRest({
        agent,
        scene: agent.destination,
        stations: adapter.restStations,
        position: [doorThreshold[0], doorThreshold[2]],
        reservedStationIds: reservations,
        canWalk: ([x, z]) =>
          Number.isFinite(x) && Number.isFinite(z) &&
          Math.abs(x) <= roomWidth / 2 - 0.3 &&
          Math.abs(z) <= roomDepth / 2 - 0.3,
        route: (from, to) => {
          const path = findRoomPath(
            [from[0], 0.06, from[1]],
            [to[0], 0.06, to[1]],
            roomWidth,
            roomDepth,
            obstacles,
            true,
          );
          return path?.map((point) => [point[0], point[2]] as const) ?? null;
        },
      });
      if (!assignment) continue;
      reservations.add(assignment.station.id);
      plans.set(agent.identity.id, {
        stationId: assignment.station.id,
        route: assignment.route,
      });
    }
    return plans;
  }, [
    agents,
    adapter.restStations,
    doorThreshold,
    obstacles,
    roomWidth,
    roomDepth,
    reservedStationIds,
  ]);
  const handleSceneAvailability = useCallback((available: boolean) => {
    if (available) setMounted(true);
  }, []);
  useEffect(() => {
    if (!mounted) return;
    for (const agent of agents) {
      if (agent.residentialVisit?.phase !== "entering" ||
          notified.current.has(agent.identity.id)) continue;
      notified.current.add(agent.identity.id);
      onMounted(agent);
    }
  }, [agents, mounted, onMounted]);

  return (
    <>
      <group
        position={[...adapter.interiorTransform.position] as [number, number, number]}
        rotation={[0, adapter.interiorTransform.rotationY, 0]}
      >
        <HouseRoom3D
          canvasContentOnly
          externalSceneEnvironment
          overlayHostRef={overlayHost}
          onSceneAvailability={handleSceneAvailability}
          houseTypeId={adapter.record.houseTypeId}
          accessoryBand="basic"
          slots={slots}
          placements={placements}
          editMode={false}
          moveEnabled={false}
          inputBlocked
          showCharacter={false}
          wallsClosed={false}
          doorOpen
          onSelectPlacement={() => undefined}
          onSelectSlot={() => undefined}
          onMove={() => undefined}
          onMovePosition={() => undefined}
        />
      </group>
      {mounted && (
        <group
          position={[...adapter.interiorTransform.position] as [number, number, number]}
          rotation={[0, adapter.interiorTransform.rotationY, 0]}
        >
          {agents.map((agent) => {
            const localRoute = restRoutes.get(agent.identity.id);
            return (
              <NpcResidentialInteriorActor
                key={agent.identity.id}
                agent={agent}
                start={[doorThreshold[0], doorThreshold[1], doorThreshold[2]]}
                route={localRoute?.route ?? null}
              />
            );
          })}
        </group>
      )}
    </>
  );
}

function NeighborhoodNpcActor({
  npc,
  start,
  target,
  actorPositions,
  actorRoutes,
  playerPositions,
  occupiedFootprints,
  sceneBounds,
  onSelect,
  onArrive,
  showLabel = true,
  visible = true,
  retainPosition = false,
  pathGridSize = (NEIGHBORHOOD_TILE_SIZE * WORLD_SCALE.neighborhoodUnit) / 2,
  pathObstacleClearance = NEIGHBORHOOD_NPC_STRUCTURE_CLEARANCE * WORLD_SCALE.neighborhoodUnit,
}: {
  retainPosition?: boolean;
  pathGridSize?: number;
  pathObstacleClearance?: number;
  visible?: boolean;
  showLabel?: boolean;
  npc: NeighborhoodNpcView;
  start: [number, number, number];
  target: [number, number, number];
  actorPositions: MutableRefObject<Map<string, NpcPoint>>;
  actorRoutes: React.MutableRefObject<Map<string, readonly NpcPoint[]>>;
  playerPositions: readonly (readonly [number, number, number])[];
  occupiedFootprints: readonly { left: number; top: number; width: number; height: number }[];
  sceneBounds: { left: number; top: number; width: number; height: number };
  onSelect: () => void;
  onArrive: () => void;
}) {
  const group = useRef<Group>(null);
  const registeredIdentity = findPopulationNpc(npc.id);
  // Preserve the lightweight crowd budget until full population LOD is profiled.
  const identity = registeredIdentity?.source === "generated" ? undefined : registeredIdentity;
  const [moving, setMoving] = useState(false);
  const movingRef = useRef(false);
  const updateMoving = (next: boolean) => {
    if (identity && movingRef.current !== next) {
      movingRef.current = next;
      setMoving(next);
    }
  };
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);
  const leftLeg = useRef<Group>(null);
  const rightLeg = useRef<Group>(null);
  const { invalidate } = useThree();
  const targetKey = `${target[0].toFixed(2)}:${target[2].toFixed(2)}`;
  const route = useRef<readonly NpcPoint[]>([]);
  const waypointIndex = useRef(0);
  const targetKeyRef = useRef("");
  const confirmedStart = useRef<NpcPoint | null>(null);
  const blockedFor = useRef(0);
  const retryAfter = useRef(neighborhoodNpcReplanDelay(npc.id));
  const arrivedTarget = useRef<string | null>(null);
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

      const next = neighborhoodNpcPathWithFallback(
        origin,
        { x: targetX, y: targetZ },
        occupiedFootprints,
        sceneBounds,
        reservations,
        pathGridSize,
        pathObstacleClearance,
      );

      route.current = next ?? [];
      waypointIndex.current = 0;
      blockedFor.current = 0;
      if (targetKeyRef.current !== targetKey) arrivedTarget.current = null;
      targetKeyRef.current = targetKey;

      if (route.current.length > 1) {
        actorRoutes.current.set(npc.id, neighborhoodNpcReservationPath(origin, route.current));
      } else {
        actorRoutes.current.delete(npc.id);
      }
    },
    [
      actorRoutes,
      npc.id,
      occupiedFootprints,
      sceneBounds,
      targetX,
      targetZ,
      targetKey,
      pathGridSize,
      pathObstacleClearance,
    ],
  );

  useEffect(() => {
    const actor = group.current;
    if (!actor) return;

    const current = {
      x: actor.position.x,
      y: actor.position.z,
    };

    if (targetKeyRef.current !== targetKey) {
      rebuildRoute(current);
    }
  }, [rebuildRoute, targetKey, startX, startZ]);

  useEffect(() => {
    const actor = group.current;
    if (!actor) return;

    // Apply authoritative spawn/confirmed-position updates only when they differ
    // materially; ordinary parent renders must not snap a walking actor backwards.
    const known = confirmedStart.current;

    if (!known || (!retainPosition && Math.hypot(known.x - startX, known.y - startZ) > 1.5)) {
      confirmedStart.current = { x: startX, y: startZ };
      actor.position.set(startX, startY, startZ);
      actorPositions.current.set(npc.id, {
        x: startX,
        y: startZ,
      });

      rebuildRoute({ x: startX, y: startZ });
      invalidate();
    }
  }, [actorPositions, invalidate, npc.id, rebuildRoute, retainPosition, startX, startY, startZ]);

  useEffect(
    () => () => {
      actorPositions.current.delete(npc.id);
      actorRoutes.current.delete(npc.id);
    },
    [actorPositions, actorRoutes, npc.id],
  );

  useFrame((state, delta) => {
    const actor = group.current;
    if (!actor || npc.isPaused || !Number.isFinite(delta) || delta <= 0) {
      arrivedTarget.current = null;
      updateMoving(false);
      return;
    }
    const current = { x: actor.position.x, y: actor.position.z };
    if (targetKeyRef.current !== targetKey) rebuildRoute(current);
    const waypoint = route.current[waypointIndex.current];
    const destination = { x: targetX, y: targetZ };
    const status = neighborhoodNpcRouteStatus(
      current,
      destination,
      route.current,
      waypointIndex.current,
    );
    let walking = false;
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
          rebuildRoute(current);
          retryAfter.current = Math.min(retryAfter.current * 1.6, 8);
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
        pathObstacleClearance,
      );
      const moved = Math.hypot(next.x - current.x, next.y - current.y);
      if (moved > 0.0001) {
        movedThisFrame = true;
        actor.position.x = next.x;
        actor.position.z = next.y;
        actor.rotation.y = Math.atan2(next.x - current.x, next.y - current.y);
        actorPositions.current.set(npc.id, next);
        walking = true;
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
          rebuildRoute(next);
          retryAfter.current = Math.min(retryAfter.current * 1.6, 8);
        }
      }
    }
    updateMoving(movedThisFrame);
    const phase = state.clock.elapsedTime * (walking ? 7 : 2.2);
    const swing = walking ? Math.sin(phase) * 0.42 : 0;
    const workMotion = npc.activityKind === "working" ? Math.sin(phase) * 0.16 : 0;
    const socialMotion = npc.activityKind === "socializing" ? Math.sin(phase) * 0.1 : 0;
    if (leftArm.current) leftArm.current.rotation.x = swing + workMotion + socialMotion;
    if (rightArm.current) rightArm.current.rotation.x = -swing + workMotion;
    if (leftLeg.current) leftLeg.current.rotation.x = -swing * 0.8;
    if (rightLeg.current) rightLeg.current.rotation.x = swing * 0.8;
  });

  return (
    <group ref={group} visible={visible}>
      {identity ? (
        <PopulationNpcBody
          npc={identity}
          moving={moving && !npc.isPaused}
          activity={npc.isPaused ? "talk" : npc.activityKind}
        />
      ) : (
        <NpcBody
          detail="resident"
          leftArm={leftArm}
          rightArm={rightArm}
          leftLeg={leftLeg}
          rightLeg={rightLeg}
        />
      )}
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
  visible,
  walkingEnabled,
  resident,
  plan,
  point,
  actorPositions,
  actorRoutes,
  playerPositions,
  occupiedFootprints,
  sceneBounds,
}: {
  visible: boolean;
  walkingEnabled: boolean;
  resident: AmbientResident;
  plan: AmbientPlan;
  point: (x: number, z: number) => [number, number, number];
  actorPositions: MutableRefObject<Map<string, NpcPoint>>;
  actorRoutes: MutableRefObject<Map<string, readonly NpcPoint[]>>;
  playerPositions: readonly (readonly [number, number, number])[];
  occupiedFootprints: readonly { left: number; top: number; width: number; height: number }[];
  sceneBounds: { left: number; top: number; width: number; height: number };
}) {
  const [target, setTarget] = useState<NpcPoint>(resident.start);
  const step = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  useEffect(() => {
    if (!walkingEnabled && timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, [walkingEnabled]);

  const onArrive = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    if (!walkingEnabled) return;
    timer.current = setTimeout(
      () => {
        step.current += 1;
        setTarget((current) => nextAmbientTarget(plan, resident.index, step.current, current));
      },
      ambientPauseMs(resident.index, step.current),
    );
  }, [plan, resident.index, walkingEnabled]);

  const npc = useMemo<NeighborhoodNpcView>(
    () => ({
      id: resident.id,
      name: resident.name,
      role: "Resident",
      activity: "Out and about",
      available: true,
      isPaused: !walkingEnabled,
      activityKind: walkingEnabled ? "walking" : "resting",
      x: resident.start.x,
      y: resident.start.y,
      targetX: target.x,
      targetY: target.y,
      isMoving: true,
    }),
    [resident, target, walkingEnabled],
  );

  return (
    <NeighborhoodNpcActor
      npc={npc}
      visible={visible}
      retainPosition
      showLabel={false}
      start={point(resident.start.x, resident.start.y)}
      target={point(target.x, target.y)}
      actorPositions={actorPositions}
      actorRoutes={actorRoutes}
      playerPositions={playerPositions}
      occupiedFootprints={occupiedFootprints}
      sceneBounds={sceneBounds}
      onSelect={() => {}}
      onArrive={onArrive}
    />
  );
}

/** Subtle distance fog matching the sky color so the outer perimeter blends smoothly into the horizon. */
const SKY_FOG_NEAR_SCALE = 0.42;
const SKY_FOG_FAR_SCALE = 1.05;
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
  district,
  npcs,
  interactionTargets,
  onSelectTarget,
  onNpcArrive,
  onScene,
  zoom,
  onZoomChange,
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
}: {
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
  district: NonNullable<ReturnType<typeof playableDistrictForLocation>>;
  zoom: number;
  onZoomChange: (zoom: number) => void;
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
  const population = useNpcPopulation();
  const renderQuality = useRenderQuality();
  const quality = WORLD_RENDER_QUALITY[renderQuality];
  const overlayHost = useRef<HTMLDivElement>(null!);
  const [follow, setFollow] = useState(true);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const area = district.area;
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
      setFollow,
    });
    return () => onScene(null);
  }, [onScene, onZoomChange]);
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
  // Street dressing comes from the area's own roads, objects and stalls.
  const dressing = useMemo(() => {
    const kerbs = sidewalksAndCurbs(area, bounds);
    const crossings = pedestrianCrossings(area);
    return {
      markings: roadMarkings(area, bounds),
      sidewalks: kerbs.sidewalks,
      curbs: kerbs.curbs,
      crossings,
      crossingStripes: pedestrianCrossingStripes(crossings),
      // Lamps stay inside the district's own streets, so the view is not lined with poles.
      lights: streetLightSpots(area, area.environment ? environmentBounds(area) : bounds),
      cars: trafficCars(area, bounds),
      people: pedestrianSpots(area, bounds),
      vendors: vendorSpots(area),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [area, bounds.left, bounds.top, bounds.width, bounds.height]);
  // Cars after the parked bus and tuk-tuk. Memoised so re-renders do not restart their journeys.
  const movingCars = useMemo(() => dressing.cars.slice(2), [dressing]);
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
      crossings: flat(dressing.crossingStripes, 0.07, 0.03),
      sidewalks: flat(dressing.sidewalks, 0.05, 0.1),
      curbs: flat(dressing.curbs, 0.09, 0.14),
      lights: onGround(dressing.lights),
      people: onGround(dressing.people),
      vendors: onGround(dressing.vendors),
    };
  }, [dressing, point, unit]);
  const streetSize = WORLD_SCALE.neighborhoodStreetCell;
  const lookRange = CHARACTER_MOTION.lookRange * WORLD_SCALE.character;
  // The first two car spots of each area carry a bus and a tuk-tuk; the rest stay simple cars.
  const busModel = useMemo(() => busParts({ length: 9, width: 2.5, height: 3 }), []);
  const tukTukModel = useMemo(() => tukTukParts({ length: 2.4, width: 1.2 }), []);
  const vehicles = useMemo(
    () =>
      dressing.cars.slice(0, 2).map((car, index) => {
        const spot = trafficCarPoint(car);
        return {
          id: `vehicle-${index}`,
          parts: index === 0 ? busModel : tukTukModel,
          position: point(spot.x, spot.y),
          rotation: trafficCarRotation(car),
        };
      }),
    [dressing, point, busModel, tukTukModel],
  );
  const scenePoints = useMemo(
    () =>
      players.map((player) => {
        const p = toScene(player, district.origin);
        return point(p.x, p.y);
      }),
    [district.origin, players, point],
  );
  const npcPoints = useMemo(() => npcs.map((npc) => point(npc.x, npc.y)), [npcs, point]);
  const ambientPlan = useMemo(() => buildAmbientPlan(area), [area]);
  const ambientRoster = useMemo(
    () =>
      ambientResidentRoster(
        area,
        ambientPlan,
        AMBIENT_RESIDENT_COUNT,
        populationForNeighborhood(area.slug),
      ),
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
  const residentialCompounds = useMemo(
    () => residentialCompoundsForArea(area),
    [area],
  );
  const movementObstacles = useMemo(() => {
    const footprints = [
      ...area.objects
        .filter((object) => object.kind !== "npc" && !object.walkIn)
        .map(neighborhoodBuildingFootprint),
      ...(area.obstacles ?? []).flatMap((obstacle) => {
        const compound = residentialCompounds.find((item) => item.obstacleId === obstacle.id);
        if (compound?.frontage) {
          return residentialCompoundCollisionFootprints({
            x: obstacle.x,
            y: obstacle.y,
            width: obstacle.width * unit,
            depth: obstacle.height * unit,
            sceneUnit: unit,
            frontageSide: compound.frontage.side,
          });
        }
        return [neighborhoodObstacleFootprint(obstacle)];
      }),
      ...(area.dressing ?? []).flatMap((item) => {
        const footprint = neighborhoodDressingFootprint(item, unit, dressingCollisionSize(item.kind));
        return footprint ? [footprint] : [];
      }),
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
  }, [area, point, residentialCompounds, unit]);
  // Resolve database-authored residences against this scene's real movement geometry.
  // The adapter returns no portals unless both exterior route segments are verified.
  const residentialSceneAdapters = useMemo(
    () => resolveNpcResidentialSceneAdapters({
      records: population?.residentialSceneRecords ?? [],
      area,
      sceneUnit: unit,
      route: (from, to) => {
        const start = point(from.x, from.y);
        const destination = point(to.x, to.y);
        const path = neighborhoodNpcPathWithFallback(
          { x: start[0], y: start[2] },
          { x: destination[0], y: destination[2] },
          movementObstacles,
          movementBounds,
          [],
          (NEIGHBORHOOD_TILE_SIZE * unit) / 2,
          NEIGHBORHOOD_NPC_STRUCTURE_CLEARANCE * unit,
        );
        return path?.map((waypoint) => ({
          x: centerX + waypoint.x / unit,
          y: centerZ + waypoint.y / unit,
        })) ?? null;
      },
      toWorldPoint: (x, y) => point(x, y),
    }),
    [
      population?.residentialSceneRecords,
      area,
      unit,
      point,
      movementObstacles,
      movementBounds,
      centerX,
      centerZ,
    ],
  );
  const returnRoute = useMemo(
    () =>
      populationNeighborhoodReturnRoute(area, (from, to) => {
        const a = point(from.x, from.y),
          b = point(to.x, to.y);
        return !!neighborhoodNpcPathWithFallback(
          { x: a[0], y: a[2] },
          { x: b[0], y: b[2] },
          movementObstacles,
          movementBounds,
          [],
          (NEIGHBORHOOD_TILE_SIZE * unit) / 2,
          NEIGHBORHOOD_NPC_STRUCTURE_CLEARANCE * unit,
        );
      }),
    [area, point, movementObstacles, movementBounds, unit],
  );
  const populationAgents = population?.runtime?.agents ?? [];
  const populationIdentities = useMemo(
    () => populationAgents.map((agent) => agent.identity),
    [populationAgents],
  );
  const preferredResidentialCompoundIds = useMemo(() => {
    const recordedByNpc = new Map<string, (typeof residentialSceneAdapters)[number]["record"]>();
    for (const adapter of residentialSceneAdapters) {
      for (const npcId of adapter.record.authorizedNpcIds) {
        recordedByNpc.set(npcId, adapter.record);
      }
    }

    return new Map(
      populationAgents.flatMap((agent) => {
        const npcId = agent.identity.id;
        const mapping = agent.ownedHome?.residenceMapping;
        const record = recordedByNpc.get(npcId);
        if (mapping && mapping.districtId !== agent.identity.homeDistrictId) return [];
        if (mapping && record && mapping.compoundId !== record.compoundId) return [];
        if (record && record.propertyId !== null && !mapping) return [];
        const compoundId = record?.compoundId ?? mapping?.compoundId;
        return compoundId ? [[npcId, compoundId] as const] : [];
      }),
    );
  }, [populationAgents, residentialSceneAdapters]);
  const residentialAssignments = useMemo(
    () => planResidentialHomeAssignments(populationIdentities, area, (from, to) => {
      const start = point(from.x, from.y);
      const destination = point(to.x, to.y);
      const path = neighborhoodNpcPathWithFallback(
        { x: start[0], y: start[2] },
        { x: destination[0], y: destination[2] },
        movementObstacles,
        movementBounds,
        [],
        (NEIGHBORHOOD_TILE_SIZE * unit) / 2,
        NEIGHBORHOOD_NPC_STRUCTURE_CLEARANCE * unit,
      );
      return path?.map((waypoint) => ({
        x: centerX + waypoint.x / unit,
        y: centerZ + waypoint.y / unit,
      })) ?? null;
    }, unit, preferredResidentialCompoundIds),
    [populationIdentities, preferredResidentialCompoundIds, area, point, movementObstacles, movementBounds, unit, centerX, centerZ],
  );
  useEffect(() => {
    if (overview || !population?.runtime || !residentialAssignments.length) return;
    population.dispatch((current) =>
      assignPopulationResidentialHomes(current, residentialAssignments),
    );
  }, [overview, population?.runtime, population?.dispatch, residentialAssignments]);
  const returningAgents = useMemo(
    () => (population?.runtime?.agents ?? []).filter(
      (agent) =>
        agent.neighborhoodReturn?.sceneSlug === area.slug &&
        populationNeighborhoodOwnsActor(population?.runtime ?? null, agent.identity.id, area.slug),
    ),
    [population?.runtime, area.slug],
  );
  const returnIds = new Set(returningAgents.map((agent) => agent.identity.id));
  const returnRoutes = useMemo(() => {
    const routes = new Map<string, { start: NpcPoint; target: NpcPoint }>();
    for (const agent of returningAgents) {
      const home = agent.residentialHome;
      const route = home?.sceneSlug === area.slug
        ? populationNeighborhoodReturnRoute(
            area,
            (from, to) => {
              const start = point(from.x, from.y);
              const destination = point(to.x, to.y);
              return !!neighborhoodNpcPathWithFallback(
                { x: start[0], y: start[2] },
                { x: destination[0], y: destination[2] },
                movementObstacles,
                movementBounds,
                [],
                (NEIGHBORHOOD_TILE_SIZE * unit) / 2,
                NEIGHBORHOOD_NPC_STRUCTURE_CLEARANCE * unit,
              );
            },
            home.approach,
          )
        : returnRoute;
      if (route) routes.set(agent.identity.id, route);
    }
    return routes;
  }, [returningAgents, area, point, movementObstacles, movementBounds, unit, returnRoute]);
  const residentialVisitAgents = populationAgents.filter((agent) =>
    agent.residentialVisit?.sceneSlug === area.slug &&
    ["entering", "inside", "exiting"].includes(agent.residentialVisit.phase),
  );
  const residentialInteriorGroups = useMemo(() => {
    const groups = new Map<string, {
      adapter: NpcResidentialSceneAdapter;
      agents: PopulationAgent[];
    }>();
    for (const agent of residentialVisitAgents) {
      const adapter = residentialSceneAdapters.find(
        (candidate) => candidate.compoundId === agent.residentialHome?.compoundId,
      );
      if (!adapter) continue;
      const group = groups.get(adapter.record.residenceId) ?? { adapter, agents: [] };
      group.agents.push(agent);
      groups.set(adapter.record.residenceId, group);
    }
    return [...groups.values()];
  }, [residentialVisitAgents, residentialSceneAdapters]);
  const activeResidentialObstacleIds = new Set(
    residentialInteriorGroups
      .filter(({ agents }) => agents.some((agent) =>
        agent.residentialVisit?.phase === "inside" ||
        agent.residentialVisit?.phase === "exiting",
      ))
      .map(({ adapter }) => adapter.record.obstacleId),
  );
  const activeReturnIds = new Set(returnRoutes.keys());
  const self = players.find((player) => player.sessionId === selfSessionId);
  const selfPoint = self && toScene(self, district.origin);
  const [visibleAmbientIds, setVisibleAmbientIds] = useState<ReadonlySet<string>>(() => new Set());
  const ambientFocus = selfPoint ? point(selfPoint.x, selfPoint.y) : null;
  const focusX = ambientFocus?.[0];
  const focusZ = ambientFocus?.[2];
  const focusRef = useRef<NpcPoint | null>(null);
  focusRef.current = focusX === undefined || focusZ === undefined ? null : { x: focusX, y: focusZ };
  useEffect(() => {
    if (overview) return;
    const refresh = () => {
      const candidates = ambientRoster
        .filter((resident) =>
          populationNeighborhoodOwnsActor(population?.runtime ?? null, resident.id, area.slug),
        )
        .map((resident) => {
          const spawn = point(resident.start.x, resident.start.y);
          return {
            id: resident.id,
            position: actorPositions.current.get(resident.id) ?? { x: spawn[0], y: spawn[2] },
          };
        });
      setVisibleAmbientIds((previous) => {
        const ids = selectPopulationRenderIds(
          candidates,
          focusRef.current,
          renderQuality,
          previous,
          2,
        );
        return ids.length === previous.size && ids.every((id) => previous.has(id))
          ? previous
          : new Set(ids);
      });
    };
    refresh();
    const timer = window.setInterval(refresh, 1000);
    return () => window.clearInterval(timer);
  }, [ambientRoster, overview, point, renderQuality, population?.runtime, area.slug]);
  const target: [number, number, number] =
    follow && selfPoint ? point(selfPoint.x, selfPoint.y) : [0, 0, 0];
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
          parts: compoundParts({ width: o.width * unit, depth: o.height * unit, archetype: o.residentialArchetype }),
          // The existing compound gate/door is on the south facade. Face it toward the
          // verified roadside approach without changing the authored footprint.
          rotation: residentialCompounds.find((compound) => compound.obstacleId === o.id)
            ?.frontage?.side === -1 ? Math.PI : 0,
        })),
    [area, point, unit, residentialCompounds],
  );
  // Procedural street props share their authored ground dimensions with NPC movement collision.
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
              width={bounds.width * unit}
              depth={bounds.height * unit}
              target={target}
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
            shadowMapSize={quality.shadowMapSize}
            contactShadows={quality.contactShadows}
          />
          {!overview && quality.postProcessing && (
            <EffectComposer multisampling={0}>
              <Vignette eskil={false} offset={0.28} darkness={0.42} />
            </EffectComposer>
          )}
          <color attach="background" args={[WORLD_PALETTE.sky]} />
          {!overview && (
            <fog
              attach="fog"
              args={[
                WORLD_PALETTE.sky,
                Math.max(bounds.width, bounds.height) * unit * SKY_FOG_NEAR_SCALE,
                Math.max(bounds.width, bounds.height) * unit * SKY_FOG_FAR_SCALE,
              ]}
            />
          )}
          <mesh position={[0, -0.24, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
            <planeGeometry args={[bounds.width * unit * 2.6, bounds.height * unit * 2.6]} />
            <meshBasicMaterial color={WORLD_PALETTE.sky} />
          </mesh>
          <mesh position={[0, -0.12, 0]} receiveShadow raycast={() => null}>
            <boxGeometry args={[bounds.width * unit, 0.2, bounds.height * unit]} />
            <WorldMaterial
              tone="ground"
              color={`#${area.style.ground.toString(16).padStart(6, "0")}`}
            />
          </mesh>
          <WorldRoads items={roads} />
          <WorldRoadMarkings items={street.markings} />
          <WorldPedestrianCrossings items={street.crossings} />
          <WorldSidewalks sidewalks={street.sidewalks} curbs={street.curbs} />
          <WorldStreetLights positions={street.lights} size={streetSize} />
          <StreetLife
            cars={movingCars}
            people={dressing.people}
            toWorld={(x, z) => point(x, z)}
            carSize={streetSize}
          />
          {vehicles.map((vehicle) => (
            <ProceduralProp
              key={vehicle.id}
              parts={vehicle.parts}
              position={[vehicle.position[0], 0, vehicle.position[2]]}
              rotation={vehicle.rotation}
            />
          ))}
          <WorldStreetVendors positions={street.vendors} size={streetSize} />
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
            .map((o) => {
              const variant =
                o.architectureVariant ??
                (o.kind === "compound" ? "residential" : o.kind === "kiosk" ? "market" : "services");
              const footprintSize =
                area.slug === "city-centre" && o.kind === "shop"
                  ? neighborhoodWorldHouseFootprintSize(o.width * unit, o.height * unit, variant)
                  : { width: o.width * unit, depth: o.height * unit };
              if (!footprintSize) return null;
              return (
                <WorldHouse
                  detailed
                  key={o.id}
                  position={point(o.x, o.y)}
                  width={footprintSize.width}
                  depth={footprintSize.depth}
                  height={WORLD_SCALE.neighborhoodBuildingHeight}
                  shop={o.kind !== "compound"}
                  variant={variant}
                />
              );
            })}
          {compoundSpots.filter((item) => !activeResidentialObstacleIds.has(item.id)).map((item) => (
            <ProceduralProp
              key={item.id}
              parts={item.parts}
              position={[item.position[0], 0, item.position[2]]}
              rotation={item.rotation}
            />
          ))}
          {!overview &&
            residentialInteriorGroups.map(({ adapter, agents }) => {
              const now = population?.runtime?.time;
              const minute = now
                ? (now.day - 1) * 1440 + now.hour * 60 + now.minute
                : -1;
              const reservedStationIds = new Set(
                populationAgents.flatMap((agent) => {
                  const progress = agent.residentialRestProgress;
                  return progress &&
                    progress.residenceId === adapter.record.residenceId &&
                    progress.lastMinute >= minute - 1
                    ? [progress.stationId]
                    : [];
                }),
              );
              return (
                <NpcResidentialInteriorMount
                  key={adapter.record.residenceId}
                  agents={agents}
                  adapter={adapter}
                  overlayHost={overlayHost}
                  reservedStationIds={reservedStationIds}
                  onMounted={(agent) => population?.dispatch((current) => {
                    const active = current.agents.find(
                      (candidate) => candidate.identity.id === agent.identity.id,
                    );
                    if (active?.residentialVisit?.phase !== "entering") return current;
                    const currentMinute =
                      (current.time.day - 1) * 1440 +
                      current.time.hour * 60 +
                      current.time.minute;
                    return applyNpcResidentialVisitCommand(current, {
                      kind: "confirm-entry",
                      npcId: agent.identity.id,
                      portal: adapter.portal,
                      minute: currentMinute,
                      mountedResidenceId: adapter.record.residenceId,
                    });
                  })}
                />
              );
            })}
          {area.slug === "city-centre" &&
            (area.obstacles ?? [])
              .filter((obstacle) => obstacle.kind === "landmark")
              .map((landmark) => (
                <OlaiyaStreetArchitecture
                  key={landmark.id}
                  id={landmark.id}
                  position={point(landmark.x, landmark.y)}
                  width={landmark.width * unit}
                  depth={landmark.height * unit}
                />
              ))}
          <WorldStreetFurniture
            items={(area.obstacles ?? [])
              .filter(
                (o) =>
                  !o.visualManaged &&
                  !(area.slug === "city-centre" && o.kind === "landmark") &&
                  !["tree", "compound", "shop", "kiosk"].includes(o.kind),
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
          {!overview &&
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
                  {!overview && (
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
            const position = point(p.x, p.y);
            const others = [...scenePoints.filter((_, other) => other !== index), ...npcPoints];
            return (
              <WorldCharacter
                key={player.sessionId}
                name={player.name}
                appearance={worldAppearance(player.appearance)}
                gender={player.gender}
                equipment={worldEquipment(player.equipment)}
                position={position}
                facing={player.facing}
                animation={player.actionAnimation ?? "idle"}
                lookAt={nearestCharacter(position, others, lookRange)}
              />
            );
          })}
          <ResidentNpcAnimationScheduler
            hz={POPULATION_RENDER_BUDGET[renderQuality].poseHz}
            active={
              (!overview && (ambientRoster.length > 0 || returningAgents.length > 0)) ||
              npcs.some(
                (npc) =>
                  !npc.isPaused &&
                  (npc.isMoving ||
                    ["working", "shopping", "socializing"].includes(npc.activityKind)),
              )
            }
          />
          {npcs.filter((npc) => !activeReturnIds.has(npc.id)).map((npc) => (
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
              onSelect={() => onSelectTarget(npc.id)}
              onArrive={() => onNpcArrive(npc.id, npc.targetX, npc.targetY)}
            />
          ))}
          {/* Ambient residents live in the district and walk its streets all day. */}
          {!overview &&
            ambientRoster
              .filter(
                (resident) =>
                  !returnIds.has(resident.id) &&
                  populationNeighborhoodOwnsActor(
                    population?.runtime ?? null,
                    resident.id,
                    area.slug,
                  ),
              )
              .map((resident) => (
                <AmbientResidentActor
                  key={resident.id}
                  resident={resident}
                  visible={visibleAmbientIds.has(resident.id)}
                  walkingEnabled={populationNeighborhoodPresence(
                    population?.runtime ?? null,
                    resident.id,
                    area.slug,
                  )}
                  plan={ambientPlan}
                  point={point}
                  actorPositions={actorPositions}
                  actorRoutes={actorRoutes}
                  playerPositions={scenePoints}
                  occupiedFootprints={movementObstacles}
                  sceneBounds={movementBounds}
                />
              ))}
          {/* Returning residents keep one actor identity across the roadside and compound-door legs. */}
          {!overview &&
            returningAgents.map((agent) => {
              const agentReturnRoute = returnRoutes.get(agent.identity.id);
              if (!agentReturnRoute) return null;
              const activeInteriorAdapter = residentialSceneAdapters.find(
                (candidate) => candidate.compoundId === agent.residentialHome?.compoundId,
              );
              if (
                activeInteriorAdapter &&
                (agent.residentialVisit?.phase === "inside" ||
                  agent.residentialVisit?.phase === "exiting")
              ) return null;
              const arrived = agent.neighborhoodReturn?.status === "arrived";
              const start = agent.neighborhoodReturn?.position ?? agentReturnRoute.start;
              const doorTarget = agent.residentialHome?.sceneSlug === area.slug
                ? agent.residentialHome.entrance
                : null;
              const doorArrived = Boolean(
                arrived &&
                doorTarget &&
                Math.hypot(start.x - doorTarget.x, start.y - doorTarget.y) <= 0.12 / unit,
              );
              const target = !arrived
                ? agentReturnRoute.target
                : doorTarget && !doorArrived
                  ? doorTarget
                  : start;
              const walkingToDoor = arrived && Boolean(doorTarget) && !doorArrived;
              const npc: NeighborhoodNpcView = {
                id: agent.identity.id,
                name: agent.identity.name,
                role: agent.identity.role,
                activity: doorArrived
                  ? "At residential doorway"
                  : walkingToDoor
                    ? "Entering compound"
                    : arrived
                      ? "At residential approach"
                      : "Returning home",
                activityKind: arrived && !walkingToDoor ? "resting" : "walking",
                available: false,
                isPaused: false,
                x: start.x,
                y: start.y,
                targetX: target.x,
                targetY: target.y,
                isMoving: !arrived || walkingToDoor,
              };
              return (
                <NeighborhoodNpcActor
                  key={agent.identity.id + ":return"}
                  npc={npc}
                  retainPosition
                  pathGridSize={walkingToDoor ? 0.25 : undefined}
                  pathObstacleClearance={walkingToDoor ? 0.1 : undefined}
                  showLabel={false}
                  start={point(start.x, start.y)}
                  target={point(target.x, target.y)}
                  actorPositions={actorPositions}
                  actorRoutes={actorRoutes}
                  playerPositions={scenePoints}
                  occupiedFootprints={movementObstacles}
                  sceneBounds={movementBounds}
                  onSelect={() => {}}
                  onArrive={() => {
                    const actual = actorPositions.current.get(agent.identity.id);
                    if (!actual) return;
                    const confirmed = {
                      x: centerX + actual.x / unit,
                      y: centerZ + actual.y / unit,
                    };
                    if (!arrived) {
                      const adapter = residentialSceneAdapters.find(
                        (candidate) => candidate.compoundId === agent.residentialHome?.compoundId,
                      );
                      if (!adapter || !population?.runtime) return;
                      const atVerifiedCourtyard = Math.hypot(
                        confirmed.x - adapter.access.courtyardApproach.x,
                        confirmed.y - adapter.access.courtyardApproach.y,
                      ) <= 0.12 / unit;
                      population.dispatch((current) => {
                        const minute =
                          (current.time.day - 1) * 1440 +
                          current.time.hour * 60 +
                          current.time.minute;
                        const returned = confirmPopulationNeighborhoodReturn(
                          current,
                          agent.identity.id,
                          area.slug,
                          confirmed,
                          target,
                          0.12 / unit,
                        );
                        return atVerifiedCourtyard
                          ? applyNpcResidentialVisitCommand(returned, {
                              kind: "begin-entry",
                              npcId: agent.identity.id,
                              portal: adapter.portal,
                              minute,
                              atCourtyardApproach: true,
                            })
                          : returned;
                      });
                    } else if (walkingToDoor) {
                      population?.dispatch((current) =>
                        confirmPopulationResidentialDoorArrival(
                          current,
                          agent.identity.id,
                          area.slug,
                          confirmed,
                          0.12 / unit,
                        ),
                      );
                    }
                  }}
                />
              );
            })}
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
