import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { ScreenCaptureBridge } from "@/components/3d/ScreenCaptureBridge";
import { InteractionMarker } from "@/components/3d/InteractionMarker";
import {
  POPULATION_RENDER_BUDGET,
  selectPopulationRenderIds,
} from "@/game/npc-population-render-budget";
import { useNpcPopulation } from "@/components/game/NpcPopulationProvider";
import {
  npcResidentialInteriorFurnitureObstacles,
  npcResidentialRoomPointToArea,
} from "@/game/npc-population-residential-interior";
import { populationAppearance } from "@/game/npc-population-appearance";
import { planResidentialRest, type ResidentialRestAssignment, type ResidentialRestStation } from "@/game/npc-population-residential-rest";
import { eligibleDiningMeal } from "@/game/npc-population-dining-observer";
import {
  clearResidentialMealProgress,
  observeResidentialMeal,
  type ResidentialMealAssignment,
  type ResidentialMealObservation,
} from "@/game/npc-population-meal-observer";
import { preparePopulationRecipe } from "@/game/npc-population-cooking";
import {
  clearResidentialCookingProgress,
  observeResidentialCooking,
  type ResidentialCookingAssignment,
  type ResidentialCookingObservation,
} from "@/game/npc-population-cooking-observer";
import { planPopulationSanitation, observePopulationSanitation, clearSanitationProgress, type SanitationAssignment, type SanitationStation } from "@/game/npc-population-sanitation";
import type { PopulationAgent } from "@/game/npc-population-runtime";
import {
  clearResidentialRestProgress,
  observeResidentialRest,
  type ResidentialRestObservation,
} from "@/game/npc-population-rest-observer";
import { HouseRoom3D } from "@/components/game/housing/HouseRoom3D";
import type { HousePlacement, HouseSlot } from "@/components/game/housing/HouseRoomScene";
import { HOUSE_ROOM_SIZE } from "@/components/game/housing/house-room-contract";
import {
  populationNeighborhoodOwnsActor,
  populationNeighborhoodPresence,
  populationNeighborhoodHomeIntent,
  populationNeighborhoodReturnRoute,
  confirmPopulationNeighborhoodReturn,
  confirmPopulationNeighborhoodPosition,
  populationNeighborhoodVenueApproaches,
  populationNeighborhoodConversationApproaches,
  confirmPopulationVenueApproach,
  populationNeighborhoodBukaApproaches,
  confirmPopulationBukaApproach,
  populationNeighborhoodFuelMartApproaches,
  confirmPopulationFuelMartApproach,
} from "@/game/npc-population-neighborhood";
import { PopulationNpcBody } from "@/components/3d/PopulationNpcBody";
import { clearSocialRecovery, observeNpcConversation } from "@/game/npc-population-social-recovery";
import {
  populationNeighborhoodOjaObaApproaches,
  confirmPopulationOjaObaApproach,
} from "@/game/npc-population-oja-oba";
import { findPopulationNpc, populationForNeighborhood } from "@/game/npc-population";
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
  neighborhoodAssignableCompoundFootprints,
  neighborhoodAssignableCompoundGateApproach,
  neighborhoodBuildingFootprint,
  neighborhoodObstacleFootprint,
} from "@/game/neighborhood-geometry";
import { NEIGHBORHOOD_TILE_SIZE } from "@/game/neighborhood-geometry";
import {
  NEIGHBORHOOD_NPC_ACTOR_SEPARATION,
  neighborhoodNpcAvoidanceBias,
  neighborhoodNpcAvoidanceStep,
  neighborhoodNpcRouteStatus,
  neighborhoodNpcPathWithFallback,
  neighborhoodNpcReplanDelay,
  neighborhoodNpcReservationPath,
  NEIGHBORHOOD_NPC_OBSTACLE_CLEARANCE,
  NEIGHBORHOOD_NPC_RESIDENTIAL_PATH_GRID,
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
import { dressingPartsFor } from "@/components/3d/props/dressing";
import { NEIGHBORHOOD_CAMERA, WORLD_PALETTE, WORLD_SCALE } from "../3d/world-theme";

const noopHousePlacement = (_placement: HousePlacement) => undefined;
const noopHouseSlot = (_slot: HouseSlot) => undefined;
const noopHouseMove = (_placement: HousePlacement, _slot: HouseSlot) => undefined;
const noopHouseMovePosition = (_placement: HousePlacement, _x: number, _y: number) => undefined;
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

function NeighborhoodNpcActor({
  npc,
  start,
  target,
  lookAtTarget = null,
  actorFacing,
  actorPositions,
  actorRoutes,
  playerPositions,
  occupiedFootprints,
  sceneBounds,
  onSelect,
  onArrive,
  onUnmount,
  pathGridSize,
  showLabel = true,
  visible = true,
  retainPosition = false,
}: {
  retainPosition?: boolean;
  visible?: boolean;
  showLabel?: boolean;
  npc: NeighborhoodNpcView;
  start: [number, number, number];
  target: [number, number, number];
  lookAtTarget?: [number, number, number] | null;
  actorFacing?: MutableRefObject<Map<string, number>>;
  actorPositions: MutableRefObject<Map<string, NpcPoint>>;
  actorRoutes: React.MutableRefObject<Map<string, readonly NpcPoint[]>>;
  playerPositions: readonly (readonly [number, number, number])[];
  occupiedFootprints: readonly { left: number; top: number; width: number; height: number }[];
  sceneBounds: { left: number; top: number; width: number; height: number };
  onSelect: () => void;
  onArrive: () => void;
  onUnmount?: (position: NpcPoint) => void;
  pathGridSize?: number;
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
        pathGridSize ?? (NEIGHBORHOOD_TILE_SIZE * WORLD_SCALE.neighborhoodUnit) / 2,
        NEIGHBORHOOD_NPC_OBSTACLE_CLEARANCE * WORLD_SCALE.neighborhoodUnit,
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
    [actorRoutes, npc.id, occupiedFootprints, sceneBounds, targetX, targetZ, targetKey, pathGridSize],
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
      const actual = actorPositions.current.get(npc.id);
      if (actual && onUnmount) onUnmount(actual);
      actorPositions.current.delete(npc.id);
      actorRoutes.current.delete(npc.id);
      actorFacing?.current.delete(npc.id);
    },
    [actorFacing, actorPositions, actorRoutes, npc.id, onUnmount],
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
        NEIGHBORHOOD_NPC_OBSTACLE_CLEARANCE * WORLD_SCALE.neighborhoodUnit,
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
    if (!walking && lookAtTarget && group.current) {
      group.current.rotation.y = Math.atan2(
        lookAtTarget[0] - group.current.position.x,
        lookAtTarget[2] - group.current.position.z,
      );
    }
    if (group.current) actorFacing?.current.set(npc.id, group.current.rotation.y);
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

/** Mounted residential bathroom actor; the observer credits needs only after continuous verified use. */
function ResidentialSanitationActor({
  agent, assignment, minute, onObserve, onClear,
}: {
  agent: PopulationAgent;
  assignment: SanitationAssignment;
  minute: number;
  onObserve: (assignment: SanitationAssignment, observation: Parameters<typeof observePopulationSanitation>[2]) => void;
  onClear: (npcId: string, session: string) => void;
}) {
  const group = useRef<Group>(null!);
  const reportedMinute = useRef<number | null>(null);
  const { station, action } = assignment;
  const session = `${station.residenceId ?? station.facilityId}:${assignment.npcId}:${assignment.decisionMinute}:${station.id}`;
  const look = useMemo(() => populationAppearance(agent.identity), [agent.identity]);
  useEffect(() => () => onClear(assignment.npcId, session), [assignment.npcId, onClear, session]);
  useFrame(() => {
    if (reportedMinute.current === minute || !group.current) return;
    const p = group.current.position;
    const anchor: [number, number, number] = [p.x, p.y, p.z];
    if (Math.hypot(anchor[0]-station.anchor[0], anchor[1]-station.anchor[1], anchor[2]-station.anchor[2]) > 0.1) return;
    reportedMinute.current = minute;
    onObserve(assignment, {
      session, minute, station, anchor, action, active: true, available: true,
      reservedForNpcId: assignment.npcId, privacyConfirmed: true,
    });
  });
  return (
    <group ref={group} position={[...station.anchor]}>
      <WorldCharacter
        name={agent.identity.name}
        appearance={look.appearance}
        gender={look.gender}
        position={[0, 0, 0]}
        facing="south"
        animation="idle"
        taskPose={action === "shower" ? "wash" : "sit"}
      />
    </group>
  );
}

/** Residential eating actor; only an authored household seat can host a meal session. */
function ResidentialMealActor({
  agent,
  assignment,
  minute,
  onObserve,
  onClear,
}: {
  agent: PopulationAgent;
  assignment: ResidentialMealAssignment;
  minute: number;
  onObserve: (assignment: ResidentialMealAssignment, observation: ResidentialMealObservation) => void;
  onClear: (npcId: string, session: string) => void;
}) {
  const group = useRef<Group>(null!);
  const reportedMinute = useRef<number | null>(null);
  const { station } = assignment;
  const session = `${station.residenceId}:${assignment.npcId}:${assignment.decisionMinute}:${station.id}:${assignment.itemId}`;
  const look = useMemo(() => populationAppearance(agent.identity), [agent.identity]);
  useEffect(
    () => () => onClear(assignment.npcId, session),
    [assignment.npcId, onClear, session],
  );
  useFrame(() => {
    if (reportedMinute.current === minute || !group.current) return;
    const actorPosition = group.current.position;
    const actorFacing = group.current.rotation.y;
    const anchor: [number, number, number] = [
      actorPosition.x,
      actorPosition.y,
      actorPosition.z,
    ];
    if (
      Math.hypot(
        anchor[0] - station.anchor[0],
        anchor[1] - station.anchor[1],
        anchor[2] - station.anchor[2],
      ) > 0.1 ||
      !Number.isFinite(actorFacing)
    ) return;
    reportedMinute.current = minute;
    onObserve(assignment, {
      session,
      minute,
      station,
      anchor,
      facing: actorFacing,
      pose: "eat",
      stationAvailable: true,
      reservedForNpcId: assignment.npcId,
      active: true,
    });
  });
  return (
    <group
      ref={group}
      position={[...station.anchor]}
      rotation={[0, station.facing, 0]}
    >
      <WorldCharacter
        name={agent.identity.name}
        appearance={look.appearance}
        gender={look.gender}
        position={[0, 0, 0]}
        facing="south"
        animation="idle"
        taskPose="eat"
      />
    </group>
  );
}

/** Residential stove actor; meals are added only after consecutive verified cooking minutes. */
function ResidentialCookingActor({
  agent,
  assignment,
  minute,
  onObserve,
  onClear,
}: {
  agent: PopulationAgent;
  assignment: ResidentialCookingAssignment;
  minute: number;
  onObserve: (assignment: ResidentialCookingAssignment, observation: ResidentialCookingObservation) => void;
  onClear: (npcId: string, session: string) => void;
}) {
  const group = useRef<Group>(null!);
  const reportedMinute = useRef<number | null>(null);
  const { station } = assignment;
  const session = `${station.residenceId}:${assignment.npcId}:${assignment.decisionMinute}:${station.id}:${assignment.recipe.mealId}`;
  const look = useMemo(() => populationAppearance(agent.identity), [agent.identity]);
  useEffect(
    () => () => onClear(assignment.npcId, session),
    [assignment.npcId, onClear, session],
  );
  useFrame(() => {
    if (reportedMinute.current === minute || !group.current) return;
    const actorPosition = group.current.position;
    const actorFacing = group.current.rotation.y;
    const anchor: [number, number, number] = [
      actorPosition.x,
      actorPosition.y,
      actorPosition.z,
    ];
    if (
      Math.hypot(
        anchor[0] - station.anchor[0],
        anchor[1] - station.anchor[1],
        anchor[2] - station.anchor[2],
      ) > 0.1 ||
      !Number.isFinite(actorFacing)
    ) return;
    reportedMinute.current = minute;
    onObserve(assignment, {
      session,
      minute,
      station,
      anchor,
      facing: actorFacing,
      pose: "cook",
      stationAvailable: true,
      reservedForNpcId: assignment.npcId,
      active: true,
    });
  });
  return (
    <group
      ref={group}
      position={[...station.anchor]}
      rotation={[0, station.facing, 0]}
    >
      <WorldCharacter
        name={agent.identity.name}
        appearance={look.appearance}
        gender={look.gender}
        position={[0, 0, 0]}
        facing="south"
        animation="idle"
        taskPose="cook"
      />
    </group>
  );
}

/** A mounted NPC actor whose actual room-local transform is sampled before rest is credited. */
function ResidentialRestActor({
  agent,
  assignment,
  minute,
  onObserve,
  onClear,
}: {
  agent: PopulationAgent;
  assignment: ResidentialRestAssignment;
  minute: number;
  onObserve: (assignment: ResidentialRestAssignment, observation: ResidentialRestObservation) => void;
  onClear: (npcId: string, session: string) => void;
}) {
  const group = useRef<Group>(null!);
  const reportedMinute = useRef<number | null>(null);
  const { station } = assignment;
  const session = `${station.residenceId}:${assignment.npcId}:${assignment.decisionMinute}:${station.id}`;
  const look = useMemo(() => populationAppearance(agent.identity), [agent.identity]);
  useEffect(
    () => () => onClear(assignment.npcId, session),
    [assignment.npcId, onClear, session],
  );
  useFrame(() => {
    if (reportedMinute.current === minute || !group.current) return;
    const actorPosition = group.current.position;
    const actorFacing = group.current.rotation.y;
    const anchor: [number, number, number] = [
      actorPosition.x,
      actorPosition.y,
      actorPosition.z,
    ];
    if (
      Math.hypot(
        anchor[0] - station.anchor[0],
        anchor[1] - station.anchor[1],
        anchor[2] - station.anchor[2],
      ) > 0.1 ||
      !Number.isFinite(actorFacing)
    ) return;
    reportedMinute.current = minute;
    onObserve(assignment, {
      session,
      minute,
      station,
      anchor,
      facing: actorFacing,
      pose: assignment.activity,
      stationAvailable: true,
      reservedForNpcId: assignment.npcId,
      active: true,
    });
  });
  return (
    <group
      ref={group}
      position={[...station.anchor]}
      rotation={[0, station.facing, 0]}
    >
      <WorldCharacter
        name={agent.identity.name}
        appearance={look.appearance}
        gender={look.gender}
        position={[0, 0, 0]}
        facing="south"
        animation={assignment.activity === "sleep" ? "sleep" : "idle"}
        taskPose={assignment.activity}
      />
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
  socializing,
  socialPartnerTarget,
  actorFacing,
  homeTarget,
  onHomeArrive,
  pathGridSize,
  resident,
  start,
  plan,
  point,
  actorPositions,
  actorRoutes,
  playerPositions,
  occupiedFootprints,
  sceneBounds,
  onPositionConfirmed,
}: {
  visible: boolean;
  walkingEnabled: boolean;
  socializing: boolean;
  socialPartnerTarget: NpcPoint | null;
  actorFacing: MutableRefObject<Map<string, number>>;
  homeTarget: NpcPoint | null;
  onHomeArrive?: () => void;
  pathGridSize?: number;
  resident: AmbientResident;
  start: NpcPoint;
  onPositionConfirmed: (residentId: string, position: NpcPoint) => void;
  plan: AmbientPlan;
  point: (x: number, z: number) => [number, number, number];
  actorPositions: MutableRefObject<Map<string, NpcPoint>>;
  actorRoutes: MutableRefObject<Map<string, readonly NpcPoint[]>>;
  playerPositions: readonly (readonly [number, number, number])[];
  occupiedFootprints: readonly { left: number; top: number; width: number; height: number }[];
  sceneBounds: { left: number; top: number; width: number; height: number };
}) {
  const [target, setTarget] = useState<NpcPoint>(start);
  const homeTargetKey = homeTarget ? `${homeTarget.x.toFixed(2)}:${homeTarget.y.toFixed(2)}` : null;
  const previousHomeTargetKey = useRef<string | null>(null);
  const handleUnmount = useCallback(
    (position: NpcPoint) => onPositionConfirmed(resident.id, position),
    [onPositionConfirmed, resident.id],
  );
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

  useEffect(() => {
    const previous = previousHomeTargetKey.current;
    if (homeTargetKey) {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
      if (previous !== homeTargetKey && homeTarget) setTarget(homeTarget);
    } else if (previous !== null) {
      const current = actorPositions.current.get(resident.id) ?? start;
      step.current += 1;
      setTarget(nextAmbientTarget(plan, resident.index, step.current, current));
    }
    previousHomeTargetKey.current = homeTargetKey;
  }, [actorPositions, homeTarget, homeTargetKey, plan, resident.id, resident.index, start]);

  const onArrive = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    if (!walkingEnabled) return;
    if (homeTargetKey) {
      onHomeArrive?.();
      return;
    }
    timer.current = setTimeout(
      () => {
        step.current += 1;
        setTarget((current) => nextAmbientTarget(plan, resident.index, step.current, current));
      },
      ambientPauseMs(resident.index, step.current),
    );
  }, [homeTargetKey, onHomeArrive, plan, resident.index, walkingEnabled]);

  const npc = useMemo<NeighborhoodNpcView>(
    () => ({
      id: resident.id,
      name: resident.name,
      role: "Resident",
      activity: "Out and about",
      available: true,
      isPaused: !walkingEnabled,
      activityKind: socializing ? "socializing" : walkingEnabled ? "walking" : "resting",
      x: start.x,
      y: start.y,
      targetX: target.x,
      targetY: target.y,
      isMoving: true,
    }),
    [resident, start, target, walkingEnabled, socializing],
  );

  return (
    <NeighborhoodNpcActor
      npc={npc}
      visible={visible}
      retainPosition
      showLabel={false}
      start={point(start.x, start.y)}
      target={point(target.x, target.y)}
      lookAtTarget={socialPartnerTarget ? point(socialPartnerTarget.x, socialPartnerTarget.y) : null}
      actorFacing={actorFacing}
      actorPositions={actorPositions}
      actorRoutes={actorRoutes}
      playerPositions={playerPositions}
      occupiedFootprints={occupiedFootprints}
      sceneBounds={sceneBounds}
      onSelect={() => {}}
      onArrive={onArrive}
      onUnmount={handleUnmount}
      pathGridSize={pathGridSize}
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
  const actorFacing = useRef(new Map<string, number>());
  const actorRoutes = useRef(new Map<string, readonly NpcPoint[]>());
  const [residentialRestArrivals, setResidentialRestArrivals] = useState<Record<string, string>>({});
  const [visibleAmbientIds, setVisibleAmbientIds] = useState<ReadonlySet<string>>(() => new Set());
  const movementBounds = useMemo(
    () => ({
      left: (-bounds.width * unit) / 2,
      top: (-bounds.height * unit) / 2,
      width: bounds.width * unit,
      height: bounds.height * unit,
    }),
    [bounds.width, bounds.height, unit],
  );
  // Household ownership decorates only compounds that already exist in this active scene.
  const npcResidenceObstacleIds = useMemo(
    () => new Set(
      (population?.residentialNeighborhoodAllocation.assignments ?? [])
        .filter((assignment) => assignment.sceneSlug === area.slug)
        .map((assignment) => assignment.obstacleId),
    ),
    [area.slug, population?.residentialNeighborhoodAllocation],
  );
  // Mount only interiors for residents with an active, authorized doorway visit.
  // Rooms share this neighborhood Canvas; no nested Canvas or duplicate player character is created.
  const residentialRoomViews = useMemo(() => {
    const activeResidenceIds = new Set(
      (population?.runtime?.agents ?? [])
        .filter((agent) =>
          agent.residentialVisit &&
          agent.residentialVisit.sceneSlug === area.slug &&
          ["entering", "inside", "exiting"].includes(agent.residentialVisit.phase),
        )
        .map((agent) => agent.residentialVisit!.residenceId),
    );
    return (population?.residentialInteriorLayouts ?? []).flatMap((entry) => {
      if (!activeResidenceIds.has(entry.assignment.residenceId)) return [];
      const portal = population?.residentialPortals.find(
        (candidate) => candidate.residenceId === entry.assignment.residenceId,
      );
      const obstacle = area.obstacles?.find((item) => item.id === entry.assignment.obstacleId);
      if (!portal || !obstacle || portal.sceneSlug !== area.slug) return [];
      const center = point(obstacle.x, obstacle.y);
      return [{
        ...entry,
        portal,
        position: [
          center[0] + portal.roomTransform.position[0],
          portal.roomTransform.position[1],
          center[2] + portal.roomTransform.position[2],
        ] as [number, number, number],
      }];
    });
  }, [
    area.obstacles,
    area.slug,
    point,
    population?.residentialInteriorLayouts,
    population?.residentialPortals,
    population?.runtime,
  ]);
  const activeResidentialObstacleIds = useMemo(
    () => new Set(residentialRoomViews.map((view) => view.assignment.obstacleId)),
    [residentialRoomViews],
  );
  // Resolve each resident's next physical step from its verified home portal.
  // Area coordinates, neighborhood world metres and room-local coordinates stay separate.
  const npcResidentialNavigation = useMemo(() => {
    const targets = new Map<string, {
      portal: NonNullable<typeof population>["residentialPortals"][number];
      stage: "courtyard" | "entry-threshold" | "rest" | "sanitation" | "cooking" | "eating" | "waiting" | "exit-threshold" | "outside-gate";
      target: NpcPoint;
      station: ResidentialRestAssignment["station"] | null;
      sanitationStation: SanitationStation | null;
      cookingStation: NonNullable<typeof population>["residentialPortals"][number]["cookingStations"][number] | null;
      recipe: NonNullable<NonNullable<typeof population>["foodRecipes"]>[number] | null;
      diningStation: ResidentialRestStation | null;
      mealItemId: string | null;
    }>();
    const runtime = population?.runtime;
    if (!runtime) return targets;
    const localToArea = (
      portal: NonNullable<typeof population>["residentialPortals"][number],
      obstacle: NonNullable<typeof area.obstacles>[number],
      localX: number,
      localZ: number,
    ): NpcPoint | null =>
      npcResidentialRoomPointToArea({
        portal,
        obstacle,
        neighborhoodUnit: unit,
        localX,
        localZ,
      });
    const now = (runtime.time.day - 1) * 1440 + runtime.time.hour * 60 + runtime.time.minute;
    const stationOwners = new Map<string, string>();
    const sanitationStationOwners = new Map<string, string>();
    const cookingStationOwners = new Map<string, string>();
    const diningStationOwners = new Map<string, string>();
    for (const agent of runtime.agents) {
      const progress = agent.residentialRestProgress;
      if (progress && progress.lastMinute >= now - 1) {
        stationOwners.set(`${progress.residenceId}:${progress.stationId}`, agent.identity.id);
      }
      const cooking = agent.residentialCookingProgress;
      if (cooking && cooking.lastMinute >= now - 1) {
        cookingStationOwners.set(`${cooking.residenceId}:${cooking.stationId}`, agent.identity.id);
      }
      const mealProgress = agent.residentialMealProgress;
      if (mealProgress && mealProgress.lastMinute >= now - 1) {
        diningStationOwners.set(`${mealProgress.residenceId}:${mealProgress.stationId}`, agent.identity.id);
      }
    }
    for (const portal of population.residentialPortals) {
      if (portal.sceneSlug !== area.slug) continue;
      const obstacle = area.obstacles?.find((item) => item.id === portal.obstacleId);
      if (!obstacle) continue;
      for (const npcId of [...portal.restStation.authorizedNpcIds].sort()) {
        const agent = runtime.agents.find((item) => item.identity.id === npcId);
        if (!agent) continue;
        const visit = agent.residentialVisit;
        let stage: "courtyard" | "entry-threshold" | "rest" | "sanitation" | "cooking" | "eating" | "waiting" | "exit-threshold" | "outside-gate";
        let target: NpcPoint;
        let station: ResidentialRestAssignment["station"] | null = null;
        let sanitationStation: SanitationStation | null = null;
        let cookingStation: typeof portal.cookingStations[number] | null = null;
        let recipe: NonNullable<typeof population.foodRecipes>[number] | null = null;
        let diningStation: ResidentialRestStation | null = null;
        let mealItemId: string | null = null;
        if (!visit) {
          if (!populationNeighborhoodHomeIntent(runtime, npcId, area.slug)) continue;
          stage = "courtyard";
          target = portal.courtyardApproach;
        } else {
          if (visit.residenceId !== portal.residenceId || visit.sceneSlug !== area.slug) continue;
          if (visit.phase === "entering") {
            stage = "entry-threshold";
            const thresholdTarget = localToArea(
              portal, obstacle, portal.interiorThreshold[0], portal.interiorThreshold[2],
            );
            if (!thresholdTarget) continue;
            target = thresholdTarget;
          } else if (visit.phase === "inside") {
            const activity = agent.effectiveDecision?.activity;
            if (
              populationNeighborhoodHomeIntent(runtime, npcId, area.slug) &&
              (activity === "sleep" || activity === "rest")
            ) {
              const residence = population.residentialInteriorLayouts.find(
                (entry) => entry.assignment.residenceId === portal.residenceId,
              );
              const eligibleStations = (residence?.stations ?? []).filter((candidate) =>
                candidate.authorizedNpcIds.includes(npcId) &&
                (activity === "sleep"
                  ? candidate.kind === "bed" && candidate.access === "private"
                  : candidate.kind === "seat"),
              );
              station = eligibleStations.find((candidate) => {
                const owner = stationOwners.get(`${candidate.residenceId}:${candidate.id}`);
                return !owner || owner === npcId;
              }) ?? null;
              stage = "rest";
              if (station) {
                stationOwners.set(`${station.residenceId}:${station.id}`, npcId);
                const restTarget = localToArea(
                  portal, obstacle, station.approach[0], station.approach[1],
                );
                if (!restTarget) continue;
                target = restTarget;
              } else {
                // No free compatible fixture: wait inside by the doorway rather than
                // reusing another resident's bed/seat or wandering outside the house.
                const thresholdTarget = localToArea(
                  portal, obstacle, portal.interiorThreshold[0], portal.interiorThreshold[2],
                );
                if (!thresholdTarget) continue;
                target = thresholdTarget;
              }
            } else if (
              populationNeighborhoodHomeIntent(runtime, npcId, area.slug) &&
              (activity === "prepare" || activity === "eat")
            ) {
              const mealDecisionId = JSON.stringify([npcId, "meal", agent.effectiveDecision?.startedAt]);
              const mealAlreadyConsumed = agent.completedMealIds?.includes(mealDecisionId) ?? false;
              const readyMeal = activity === "eat" && !mealAlreadyConsumed
                ? eligibleDiningMeal(agent)
                : undefined;
              if (readyMeal) {
                mealItemId = readyMeal.itemId;
                diningStation = portal.diningStations.find((candidate) => {
                  if (candidate.kind !== "seat" || !candidate.authorizedNpcIds.includes(npcId)) return false;
                  const key = `${candidate.residenceId}:${candidate.id}`;
                  const owner = diningStationOwners.get(key);
                  const inUse = runtime.agents.some((other) =>
                    other.identity.id !== npcId &&
                    other.residentialMealProgress?.residenceId === candidate.residenceId &&
                    other.residentialMealProgress.stationId === candidate.id &&
                    other.residentialMealProgress.lastMinute >= now - 1,
                  );
                  if ((owner && owner !== npcId) || inUse) return false;
                  diningStationOwners.set(key, npcId);
                  return true;
                }) ?? null;
              }
              if (diningStation && mealItemId) {
                stage = "eating";
                const diningTarget = localToArea(
                  portal, obstacle, diningStation.approach[0], diningStation.approach[1],
                );
                if (!diningTarget) continue;
                target = diningTarget;
              } else if (
                readyMeal &&
                portal.diningStations.some((candidate) =>
                  candidate.kind === "seat" && candidate.authorizedNpcIds.includes(npcId),
                )
              ) {
                // Keep the resident inside while an authorized dining seat is occupied.
                stage = "waiting";
                const thresholdTarget = localToArea(
                  portal, obstacle, portal.interiorThreshold[0], portal.interiorThreshold[2],
                );
                if (!thresholdTarget) continue;
                target = thresholdTarget;
              } else {
                const canPrepare = activity === "prepare" ||
                  (activity === "eat" && !mealAlreadyConsumed && !readyMeal &&
                    portal.diningStations.some((candidate) =>
                      candidate.kind === "seat" && candidate.authorizedNpcIds.includes(npcId),
                    ));
                const alreadyCooked = agent.completedCookingIds?.includes(
                  JSON.stringify([npcId, "cook", agent.effectiveDecision?.startedAt]),
                ) ?? false;
                const recipes = canPrepare && !alreadyCooked
                  ? [...(population.foodRecipes ?? [])].sort((a, b) => a.mealId.localeCompare(b.mealId))
                  : [];
                recipe = recipes.find((candidate) =>
                  preparePopulationRecipe(agent.foodInventory ?? [], candidate) !== null,
                ) ?? null;
                cookingStation = recipe ? portal.cookingStations.find((candidate) => {
                  if (!candidate.authorizedNpcIds.includes(npcId)) return false;
                  const key = `${candidate.residenceId}:${candidate.id}`;
                  const owner = cookingStationOwners.get(key);
                  const inUse = runtime.agents.some((other) =>
                    other.identity.id !== npcId &&
                    other.residentialCookingProgress?.residenceId === candidate.residenceId &&
                    other.residentialCookingProgress.stationId === candidate.id &&
                    other.residentialCookingProgress.lastMinute >= now - 1,
                  );
                  if ((owner && owner !== npcId) || inUse) return false;
                  cookingStationOwners.set(key, npcId);
                  return true;
                }) ?? null : null;
                if (cookingStation && recipe) {
                  stage = "cooking";
                  const cookingTarget = localToArea(
                    portal, obstacle, cookingStation.approach[0], cookingStation.approach[1],
                  );
                  if (!cookingTarget) continue;
                  target = cookingTarget;
                } else if (
                  recipe &&
                  portal.cookingStations.some((candidate) => candidate.authorizedNpcIds.includes(npcId))
                ) {
                  // Do not claim a stove that another household member is using.
                  stage = "waiting";
                  const thresholdTarget = localToArea(
                    portal, obstacle, portal.interiorThreshold[0], portal.interiorThreshold[2],
                  );
                  if (!thresholdTarget) continue;
                  target = thresholdTarget;
                } else {
                  // No meal, seat or valid cooking route: do not simulate eating.
                  stage = "exit-threshold";
                  const thresholdTarget = localToArea(
                    portal, obstacle, portal.interiorThreshold[0], portal.interiorThreshold[2],
                  );
                  if (!thresholdTarget) continue;
                  target = thresholdTarget;
                }
              }
            } else if (activity === "wash" || activity === "toilet") {
              const eligible = portal.sanitationStations.filter((candidate) =>
                candidate.authorizedNpcIds.includes(npcId) &&
                (activity === "toilet" ? candidate.kind === "toilet" : candidate.kind === "shower"),
              );
              sanitationStation = eligible.find((candidate) => {
                const key = candidate.facilityId + ':' + candidate.id;
                const owner = sanitationStationOwners.get(key);
                const inUse = runtime.agents.some((other) =>
                  other.identity.id !== npcId && other.sanitationProgress?.facilityId === candidate.facilityId &&
                  other.sanitationProgress.stationId === candidate.id && other.sanitationProgress.lastMinute >= now - 1,
                );
                if ((owner && owner !== npcId) || inUse) return false;
                sanitationStationOwners.set(key, npcId);
                return true;
              }) ?? null;
              if (sanitationStation) {
                stage = "sanitation";
                const bathroomTarget = localToArea(
                  portal, obstacle, sanitationStation.approach[0], sanitationStation.approach[1],
                );
                if (!bathroomTarget) continue;
                target = bathroomTarget;
              } else {
                // Missing or occupied fixtures are not simulated as successful use.
                // Leave through the verified doorway rather than strand the resident.
                stage = "exit-threshold";
                const thresholdTarget = localToArea(
                  portal, obstacle, portal.interiorThreshold[0], portal.interiorThreshold[2],
                );
                if (!thresholdTarget) continue;
                target = thresholdTarget;
              }
            } else {
              stage = "exit-threshold";
              const thresholdTarget = localToArea(
                portal, obstacle, portal.interiorThreshold[0], portal.interiorThreshold[2],
              );
              if (!thresholdTarget) continue;
              target = thresholdTarget;
            }
          } else {
            stage = "outside-gate";
            target = { x: portal.gate.x, y: portal.gate.y + 0.3 / unit };
          }
        }
        targets.set(npcId, { portal, stage, target, station, sanitationStation, cookingStation, recipe, diningStation, mealItemId });
      }
    }
    return targets;
  }, [
    area.obstacles,
    area.slug,
    population?.foodRecipes,
    population?.residentialInteriorLayouts,
    population?.residentialPortals,
    population?.runtime,
    unit,
  ]);
  const residentialRestActors = useMemo(() => {
    const runtime = population?.runtime;
    if (!runtime) return [];
    const now = (runtime.time.day - 1) * 1440 + runtime.time.hour * 60 + runtime.time.minute;
    const actors: Array<{
      agent: PopulationAgent;
      assignment: ResidentialRestAssignment;
    }> = [];
    for (const [npcId, navigation] of npcResidentialNavigation) {
      if (navigation.stage !== "rest" || !navigation.station) continue;
      const agent = runtime.agents.find((item) => item.identity.id === npcId);
      const decision = agent?.effectiveDecision;
      if (!agent || !decision || (decision.activity !== "sleep" && decision.activity !== "rest")) continue;
      const station = navigation.station;
      const arrivalKey = `${station.residenceId}:${station.id}:${decision.activity}:${decision.startedAt}`;
      if (residentialRestArrivals[npcId] !== arrivalKey) continue;
      const reservedStationIds = new Set(
        [
          ...runtime.agents
            .filter((other) =>
              other.identity.id !== npcId &&
              other.residentialRestProgress?.residenceId === station.residenceId &&
              other.residentialRestProgress.lastMinute !== undefined &&
              other.residentialRestProgress.lastMinute >= now - 1,
            )
            .map((other) => other.residentialRestProgress?.stationId),
          ...[...npcResidentialNavigation.entries()]
            .filter(([otherId, other]) =>
              otherId !== npcId &&
              other.station?.residenceId === station.residenceId,
            )
            .map(([, other]) => other.station?.id),
        ].filter((id): id is string => Boolean(id)),
      );
      const assignment = planResidentialRest({
        agent,
        scene: station.scene,
        stations: [station],
        position: station.approach,
        reservedStationIds,
        canWalk: (candidate) => candidate.every(Number.isFinite),
        route: (from, to) =>
          Math.hypot(from[0] - to[0], from[1] - to[1]) <= 0.15 ? [to] : null,
      });
      if (!assignment) continue;
      actors.push({ agent, assignment });
    }
    return actors;
  }, [npcResidentialNavigation, population?.runtime, residentialRestArrivals]);
  const residentialMealActors = useMemo(() => {
    const runtime = population?.runtime;
    if (!runtime) return [];
    const actors: Array<{ agent: PopulationAgent; assignment: ResidentialMealAssignment }> = [];
    for (const [npcId, navigation] of npcResidentialNavigation) {
      const station = navigation.diningStation;
      const itemId = navigation.mealItemId;
      if (navigation.stage !== "eating" || !station || !itemId) continue;
      const agent = runtime.agents.find((item) => item.identity.id === npcId);
      const decision = agent?.effectiveDecision;
      const meal = agent ? eligibleDiningMeal(agent) : undefined;
      if (!agent || decision?.activity !== "eat" || meal?.itemId !== itemId) continue;
      const key = `${station.residenceId}:${station.id}:${itemId}:${decision.startedAt}`;
      if (residentialRestArrivals[npcId] !== key) continue;
      actors.push({
        agent,
        assignment: { npcId, station, itemId, decisionMinute: decision.startedAt },
      });
    }
    return actors;
  }, [npcResidentialNavigation, population?.runtime, residentialRestArrivals]);
  const renderedResidentialMealActors = useMemo(
    () => residentialMealActors.filter((actor) => visibleAmbientIds.has(actor.agent.identity.id)),
    [residentialMealActors, visibleAmbientIds],
  );
  const residentialCookingActors = useMemo(() => {
    const runtime = population?.runtime;
    if (!runtime || !population?.foodRecipes?.length) return [];
    const actors: Array<{ agent: PopulationAgent; assignment: ResidentialCookingAssignment }> = [];
    for (const [npcId, navigation] of npcResidentialNavigation) {
      const station = navigation.cookingStation;
      const recipe = navigation.recipe;
      if (navigation.stage !== "cooking" || !station || !recipe) continue;
      const agent = runtime.agents.find((item) => item.identity.id === npcId);
      const decision = agent?.effectiveDecision;
      if (!agent || !decision ||
          !(decision.activity === "prepare" ||
            (decision.activity === "eat" && !eligibleDiningMeal(agent)))) continue;
      const key = `${station.residenceId}:${station.id}:${recipe.mealId}:${decision.startedAt}`;
      if (residentialRestArrivals[npcId] !== key) continue;
      if (!preparePopulationRecipe(agent.foodInventory ?? [], recipe)) continue;
      actors.push({
        agent,
        assignment: {
          npcId,
          station,
          recipe,
          decisionMinute: decision.startedAt,
        },
      });
    }
    return actors;
  }, [npcResidentialNavigation, population?.foodRecipes, population?.runtime, residentialRestArrivals]);
  const renderedResidentialCookingActors = useMemo(
    () => residentialCookingActors.filter((actor) => visibleAmbientIds.has(actor.agent.identity.id)),
    [residentialCookingActors, visibleAmbientIds],
  );
  const residentialSanitationActors = useMemo(() => {
    const runtime = population?.runtime;
    if (!runtime) return [];
    const actors: Array<{ agent: PopulationAgent; assignment: SanitationAssignment }> = [];
    for (const [npcId, navigation] of npcResidentialNavigation) {
      const station = navigation.sanitationStation;
      if (navigation.stage !== "sanitation" || !station) continue;
      const agent = runtime.agents.find((item) => item.identity.id === npcId);
      const decision = agent?.effectiveDecision;
      if (!agent || !decision) continue;
      const action = decision.activity === "toilet" ? "toilet" :
        decision.activity === "wash" && station.kind === "shower" ? "shower" : null;
      if (!action) continue;
      const key = `${station.residenceId}:${station.id}:${action}:${decision.startedAt}`;
      if (residentialRestArrivals[npcId] !== key) continue;
      const reservedIds = new Set(runtime.agents.flatMap((other) =>
        other.identity.id !== npcId && other.sanitationProgress &&
        other.sanitationProgress.lastMinute >=
          (runtime.time.day - 1) * 1440 + runtime.time.hour * 60 + runtime.time.minute - 1
          ? [other.sanitationProgress.stationId] : [],
      ));
      const assignment = planPopulationSanitation({
        agent, scene: station.scene, stations: [station], position: station.approach,
        reservedIds, canWalk: (point) => point.every(Number.isFinite),
        route: (from, to) => Math.hypot(from[0]-to[0], from[1]-to[1]) <= 0.15 ? [to] : null,
      });
      if (assignment) actors.push({ agent, assignment });
    }
    return actors;
  }, [npcResidentialNavigation, population?.runtime, residentialRestArrivals]);
  const renderedResidentialSanitationActors = useMemo(
    () => residentialSanitationActors.filter((actor) => visibleAmbientIds.has(actor.agent.identity.id)),
    [residentialSanitationActors, visibleAmbientIds],
  );
  const renderedResidentialRestActors = useMemo(
    () => residentialRestActors.filter((actor) => visibleAmbientIds.has(actor.agent.identity.id)),
    [residentialRestActors, visibleAmbientIds],
  );
  const restingResidentIds = useMemo(
    () => new Set([
      ...renderedResidentialRestActors.map((actor) => actor.agent.identity.id),
      ...renderedResidentialSanitationActors.map((actor) => actor.agent.identity.id),
      ...renderedResidentialCookingActors.map((actor) => actor.agent.identity.id),
      ...renderedResidentialMealActors.map((actor) => actor.agent.identity.id),
    ]),
    [renderedResidentialRestActors, renderedResidentialSanitationActors, renderedResidentialCookingActors, renderedResidentialMealActors],
  );
  const observeResidentialMealActivity = useCallback(
    (assignment: ResidentialMealAssignment, observation: ResidentialMealObservation) => {
      population?.dispatch((current) => observeResidentialMeal(current, assignment, observation));
    },
    [population?.dispatch],
  );
  const clearResidentialMealActivity = useCallback(
    (npcId: string, session: string) => {
      population?.dispatch((current) => clearResidentialMealProgress(current, npcId, session));
    },
    [population?.dispatch],
  );
  const observeResidentialCookingActivity = useCallback(
    (assignment: ResidentialCookingAssignment, observation: ResidentialCookingObservation) => {
      population?.dispatch((current) => observeResidentialCooking(current, assignment, observation));
    },
    [population?.dispatch],
  );
  const clearResidentialCookingActivity = useCallback(
    (npcId: string, session: string) => {
      population?.dispatch((current) => clearResidentialCookingProgress(current, npcId, session));
    },
    [population?.dispatch],
  );
  const observeResidentialRestActivity = useCallback(
    (assignment: ResidentialRestAssignment, observation: ResidentialRestObservation) => {
      population?.dispatch((current) => observeResidentialRest(current, assignment, observation));
    },
    [population?.dispatch],
  );
  const clearResidentialRestActivity = useCallback(
    (npcId: string, session: string) => {
      population?.dispatch((current) => clearResidentialRestProgress(current, npcId, session));
    },
    [population?.dispatch],
  );
  const observeResidentialSanitationActivity = useCallback(
    (assignment: SanitationAssignment, observation: Parameters<typeof observePopulationSanitation>[2]) => {
      population?.dispatch((current) => observePopulationSanitation(current, assignment, observation));
    },
    [population?.dispatch],
  );
  const clearResidentialSanitationActivity = useCallback(
    (npcId: string, session: string) => {
      population?.dispatch((current) => clearSanitationProgress(current, npcId, session));
    },
    [population?.dispatch],
  );
  const movementObstacles = useMemo(() => {
    const footprints = [
      ...area.objects
        .filter((object) => object.kind !== "npc" && !object.walkIn)
        .map(neighborhoodBuildingFootprint),
      ...residentialRoomViews.flatMap((view) => {
        const obstacle = area.obstacles?.find(
          (item) => item.id === view.assignment.obstacleId,
        );
        if (!obstacle) return [];
        const rotation = view.portal.roomTransform.rotationY;
        const cosine = Math.abs(Math.cos(rotation));
        const sine = Math.abs(Math.sin(rotation));
        return npcResidentialInteriorFurnitureObstacles(view.layout).map((furniture) => {
          const center = npcResidentialRoomPointToArea({
            portal: view.portal,
            obstacle,
            neighborhoodUnit: unit,
            localX: furniture.x,
            localZ: furniture.z,
          });
          if (!center) return null;
          const width = (furniture.width * cosine + furniture.depth * sine) / unit;
          const height = (furniture.width * sine + furniture.depth * cosine) / unit;
          return {
            left: center.x - width / 2,
            top: center.y - height / 2,
            width,
            height,
            clearance: 0.2 / unit,
          };
        }).filter((footprint): footprint is NonNullable<typeof footprint> => footprint !== null);
      }),
      ...(area.obstacles ?? []).flatMap((obstacle) =>
        obstacle.kind === "compound" &&
        obstacle.residentialOwnership === "assignable" &&
        npcResidenceObstacleIds.has(obstacle.id)
          ? neighborhoodAssignableCompoundFootprints(
              obstacle,
              unit,
              HOUSE_ROOM_SIZE["npc-standard"],
              activeResidentialObstacleIds.has(obstacle.id),
            )
          : [neighborhoodObstacleFootprint(obstacle)],
      ),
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
        ...(footprint.clearance === undefined ? {} : { clearance: footprint.clearance * unit }),
      };
    });
  }, [area, point, unit, npcResidenceObstacleIds, residentialRoomViews, activeResidentialObstacleIds]);
  const venueApproaches = useMemo(
    () =>
      populationNeighborhoodVenueApproaches(
        population?.runtime ?? null,
        area.slug,
        population?.roadAccess ?? [],
      ),
    [area.slug, population?.runtime, population?.roadAccess],
  );
  const venueApproachByNpc = useMemo(
    () => new Map(venueApproaches.map((approach) => [approach.npcId, approach])),
    [venueApproaches],
  );
  const conversationApproaches = useMemo(() => {
    const residents = ambientRoster
      .filter((resident) => visibleAmbientIds.has(resident.id) && !restingResidentIds.has(resident.id))
      .map((resident) => {
        const saved = population?.runtime?.agents.find((agent) => agent.identity.id === resident.id)?.neighborhoodPosition;
        return {
          id: resident.id,
          position: saved?.sceneSlug === area.slug
            ? { x: saved.x, y: saved.y }
            : resident.start,
        };
      });
    return populationNeighborhoodConversationApproaches(
      population?.runtime ?? null,
      area.slug,
      residents,
      (from, to) => {
        const a = point(from.x, from.y), b = point(to.x, to.y);
        return !!neighborhoodNpcPathWithFallback(
          { x: a[0], y: a[2] },
          { x: b[0], y: b[2] },
          movementObstacles,
          movementBounds,
          [],
          (NEIGHBORHOOD_TILE_SIZE * unit) / 2,
          NEIGHBORHOOD_NPC_OBSTACLE_CLEARANCE * unit,
        );
      },
      (NEIGHBORHOOD_NPC_ACTOR_SEPARATION + 0.1) / unit,
    );
  }, [ambientRoster, area.slug, movementObstacles, movementBounds, point, population?.runtime, restingResidentIds, unit, visibleAmbientIds]);
  const conversationApproachByNpc = useMemo(
    () => new Map(conversationApproaches.map((approach) => [approach.npcId, approach])),
    [conversationApproaches],
  );

  // Sample social interactions once per game minute from the mounted actors'
  // measured positions, movement reservations and actual facing directions.
  useEffect(() => {
    const runtime = population?.runtime;
    const dispatch = population?.dispatch;
    if (!runtime || !dispatch) return;
    const now = (runtime.time.day - 1) * 1440 + runtime.time.hour * 60 + runtime.time.minute;
    dispatch((current) => {
      let next = current;
      const activeSessions = new Set(conversationApproaches.map((approach) => approach.session));
      for (const approach of conversationApproaches) {
        if (approach.npcId.localeCompare(approach.partnerId) > 0) continue;
        const partner = conversationApproachByNpc.get(approach.partnerId);
        if (!partner || partner.partnerId !== approach.npcId || partner.session !== approach.session) continue;
        const firstPosition = actorPositions.current.get(approach.npcId);
        const secondPosition = actorPositions.current.get(partner.npcId);
        const firstAgent = current.agents.find((agent) => agent.identity.id === approach.npcId);
        const scene = firstAgent?.location?.endpoint.destination;
        if (!firstPosition || !secondPosition || !scene) {
          next = clearSocialRecovery(clearSocialRecovery(next, approach.npcId, approach.session), partner.npcId, partner.session);
          continue;
        }
        const firstTarget = point(approach.target.x, approach.target.y);
        const secondTarget = point(partner.target.x, partner.target.y);
        const firstMoving = actorRoutes.current.has(approach.npcId);
        const secondMoving = actorRoutes.current.has(partner.npcId);
        const firstAngle = actorFacing.current.get(approach.npcId);
        const secondAngle = actorFacing.current.get(partner.npcId);
        const faces = (
          angle: number | undefined,
          own: NpcPoint,
          other: NpcPoint,
        ) => {
          if (angle === undefined || !Number.isFinite(angle)) return false;
          const desired = Math.atan2(other.x - own.x, other.y - own.y);
          const difference = Math.atan2(Math.sin(angle - desired), Math.cos(angle - desired));
          return Math.abs(difference) <= 0.35;
        };
        const firstAtTarget = Math.hypot(firstPosition.x - firstTarget[0], firstPosition.y - firstTarget[2]) <= 0.18;
        const secondAtTarget = Math.hypot(secondPosition.x - secondTarget[0], secondPosition.y - secondTarget[2]) <= 0.18;
        const firstAvailable = !overview && visibleAmbientIds.has(approach.npcId) && !restingResidentIds.has(approach.npcId);
        const secondAvailable = !overview && visibleAmbientIds.has(partner.npcId) && !restingResidentIds.has(partner.npcId);
        next = observeNpcConversation(next, {
          session: approach.session,
          minute: now,
          scene,
          active: firstAvailable && secondAvailable,
          maxDistance: 1.5,
          action: "greet",
          first: {
            npcId: approach.npcId,
            position: [firstPosition.x, firstPosition.y],
            available: firstAvailable,
            moving: firstMoving,
            talking: firstAtTarget && !firstMoving,
            facingPartner: faces(firstAngle, firstPosition, secondPosition),
          },
          second: {
            npcId: partner.npcId,
            position: [secondPosition.x, secondPosition.y],
            available: secondAvailable,
            moving: secondMoving,
            talking: secondAtTarget && !secondMoving,
            facingPartner: faces(secondAngle, secondPosition, firstPosition),
          },
        });
      }
      for (const agent of next.agents) {
        const progress = agent.socialRecoveryProgress;
        if (
          progress?.session.startsWith(`conversation:${area.slug}:`) &&
          !activeSessions.has(progress.session)
        ) next = clearSocialRecovery(next, agent.identity.id, progress.session);
      }
      return next;
    });
  }, [
    area.slug,
    conversationApproachByNpc,
    conversationApproaches,
    overview,
    point,
    population?.dispatch,
    population?.runtime,
    restingResidentIds,
    visibleAmbientIds,
  ]);

  useEffect(() => {
    const dispatch = population?.dispatch;
    const sceneSlug = area.slug;
    return () => {
      if (!dispatch) return;
      dispatch((current) => current.agents.reduce(
        (next, agent) => {
          const session = agent.socialRecoveryProgress?.session;
          return session?.startsWith(`conversation:${sceneSlug}:`)
            ? clearSocialRecovery(next, agent.identity.id, session)
            : next;
        },
        current,
      ));
    };
  }, [area.slug, population?.dispatch]);

  const bukaApproaches = useMemo(
    () => populationNeighborhoodBukaApproaches(population?.runtime ?? null, area.slug),
    [area.slug, population?.runtime],
  );
  const bukaApproachByNpc = useMemo(
    () => new Map(bukaApproaches.map((approach) => [approach.npcId, approach])),
    [bukaApproaches],
  );
  const fuelMartApproaches = useMemo(
    () => populationNeighborhoodFuelMartApproaches(population?.runtime ?? null, area.slug),
    [area.slug, population?.runtime],
  );
  const fuelMartApproachByNpc = useMemo(
    () => new Map(fuelMartApproaches.map((approach) => [approach.npcId, approach])),
    [fuelMartApproaches],
  );
  const ojaObaApproaches = useMemo(
    () => populationNeighborhoodOjaObaApproaches(population?.runtime ?? null, area.slug),
    [area.slug, population?.runtime],
  );
  const ojaObaApproachByNpc = useMemo(
    () => new Map(ojaObaApproaches.map((approach) => [approach.npcId, approach])),
    [ojaObaApproaches],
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
          NEIGHBORHOOD_NPC_OBSTACLE_CLEARANCE * unit,
        );
      }),
    [area, point, movementObstacles, movementBounds, unit],
  );
  const confirmedAmbientPosition = useCallback(
    (residentId: string, position: NpcPoint) => {
      const scenePosition = { x: centerX + position.x / unit, y: centerZ + position.y / unit };
      population?.dispatch((current) =>
        confirmPopulationNeighborhoodPosition(current, residentId, area.slug, scenePosition, {
          left: bounds.left,
          top: bounds.top,
          width: bounds.width,
          height: bounds.height,
        }),
      );
    },
    [
      area.slug,
      bounds.left,
      bounds.top,
      bounds.width,
      bounds.height,
      centerX,
      centerZ,
      population?.dispatch,
      unit,
    ],
  );
  const returningAgents = (population?.runtime?.agents ?? []).filter((agent) => {
    const returning = agent.neighborhoodReturn;
    if (
      returning?.sceneSlug !== area.slug ||
      !populationNeighborhoodOwnsActor(population?.runtime ?? null, agent.identity.id, area.slug) ||
      !returnRoute
    ) return false;
    if (returning.status === "arrived") return agent.effectiveDecision?.activity === "home";
    const start = returning.position ?? returnRoute.start;
    const from = point(start.x, start.y);
    const to = point(returnRoute.target.x, returnRoute.target.y);
    return !!neighborhoodNpcPathWithFallback(
      { x: from[0], y: from[2] },
      { x: to[0], y: to[2] },
      movementObstacles,
      movementBounds,
      [],
      (NEIGHBORHOOD_TILE_SIZE * unit) / 2,
      NEIGHBORHOOD_NPC_OBSTACLE_CLEARANCE * unit,
    );
  });
  const returnIds = new Set(returningAgents.map((agent) => agent.identity.id));
  const self = players.find((player) => player.sessionId === selfSessionId);
  const selfPoint = self && toScene(self, district.origin);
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
          const saved = population?.runtime?.agents.find(
            (agent) => agent.identity.id === resident.id,
          )?.neighborhoodPosition;
          const start =
            saved?.sceneSlug === area.slug
              ? point(saved.x, saved.y)
              : point(resident.start.x, resident.start.y);
          return {
            id: resident.id,
            position: actorPositions.current.get(resident.id) ?? { x: start[0], y: start[2] },
          };
        });
      setVisibleAmbientIds((previous) => {
        const priorityIds = [
          ...residentialCookingActors.map((actor) => actor.agent.identity.id),
          ...residentialMealActors.map((actor) => actor.agent.identity.id),
          ...residentialSanitationActors.map((actor) => actor.agent.identity.id),
          ...residentialRestActors.map((actor) => actor.agent.identity.id),
          ...ojaObaApproaches.map((approach) => approach.npcId),
        ];
        const ids = selectPopulationRenderIds(
          candidates,
          focusRef.current,
          renderQuality,
          previous,
          2,
          priorityIds,
        );
        return ids.length === previous.size && ids.every((id) => previous.has(id))
          ? previous
          : new Set(ids);
      });
    };
    refresh();
    const timer = window.setInterval(refresh, 1000);
    return () => window.clearInterval(timer);
  }, [
    ambientRoster,
    overview,
    point,
    renderQuality,
    population?.runtime,
    area.slug,
    residentialCookingActors,
    residentialMealActors,
    residentialSanitationActors,
    residentialRestActors,
    ojaObaApproaches,
  ]);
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
          parts: compoundParts(
            { width: o.width * unit, depth: o.height * unit },
            npcResidenceObstacleIds.has(o.id),
            activeResidentialObstacleIds.has(o.id),
            HOUSE_ROOM_SIZE["npc-standard"],
          ),
        })),
    [area, point, unit, npcResidenceObstacleIds, activeResidentialObstacleIds],
  );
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
            .map((o) => (
              <WorldHouse
                detailed
                key={o.id}
                position={point(o.x, o.y)}
                width={o.width * unit}
                depth={o.height * unit}
                height={WORLD_SCALE.neighborhoodBuildingHeight}
                shop={o.kind !== "compound"}
                variant={
                  o.kind === "compound" ? "residential" : o.kind === "kiosk" ? "market" : "services"
                }
              />
            ))}
          {compoundSpots.map((item) => (
            <ProceduralProp
              key={item.id}
              parts={item.parts}
              position={[item.position[0], 0, item.position[2]]}
            />
          ))}
          {residentialRoomViews.map((view) => (
            <group
              key={view.assignment.residenceId}
              position={view.position}
              rotation={[0, view.portal.roomTransform.rotationY, 0]}
            >
              <HouseRoom3D
                inputBlocked
                lightOn
                wallsClosed={false}
                doorOpen
                houseTypeId={view.layout.houseTypeId}
                accessoryBand="basic"
                slots={[...view.layout.slots]}
                placements={[...view.layout.placements]}
                showCharacter={false}
                editMode={false}
                moveEnabled={false}
                onSelectPlacement={noopHousePlacement}
                onSelectSlot={noopHouseSlot}
                onMove={noopHouseMove}
                onMovePosition={noopHouseMovePosition}
                canvasContentOnly
                overlayHostRef={overlayHost}
                externalSceneEnvironment
              />
              {!overview && renderedResidentialSanitationActors
                .filter((actor) => actor.assignment.station.residenceId === view.assignment.residenceId)
                .map(({ agent, assignment }) => (
                  <ResidentialSanitationActor
                    key={assignment.npcId}
                    agent={agent}
                    assignment={assignment}
                    minute={population?.runtime
                      ? (population.runtime.time.day - 1) * 1440 +
                        population.runtime.time.hour * 60 + population.runtime.time.minute
                      : 0}
                    onObserve={observeResidentialSanitationActivity}
                    onClear={clearResidentialSanitationActivity}
                  />
                ))}
              {!overview && renderedResidentialMealActors
                .filter((actor) => actor.assignment.station.residenceId === view.assignment.residenceId)
                .map(({ agent, assignment }) => (
                  <ResidentialMealActor
                    key={assignment.npcId}
                    agent={agent}
                    assignment={assignment}
                    minute={population?.runtime
                      ? (population.runtime.time.day - 1) * 1440 +
                        population.runtime.time.hour * 60 + population.runtime.time.minute
                      : 0}
                    onObserve={observeResidentialMealActivity}
                    onClear={clearResidentialMealActivity}
                  />
                ))}
              {!overview && renderedResidentialCookingActors
                .filter((actor) => actor.assignment.station.residenceId === view.assignment.residenceId)
                .map(({ agent, assignment }) => (
                  <ResidentialCookingActor
                    key={assignment.npcId}
                    agent={agent}
                    assignment={assignment}
                    minute={population?.runtime
                      ? (population.runtime.time.day - 1) * 1440 +
                        population.runtime.time.hour * 60 + population.runtime.time.minute
                      : 0}
                    onObserve={observeResidentialCookingActivity}
                    onClear={clearResidentialCookingActivity}
                  />
                ))}
              {!overview && renderedResidentialRestActors
                .filter((actor) => actor.assignment.station.residenceId === view.assignment.residenceId)
                .map(({ agent, assignment }) => (
                  <ResidentialRestActor
                    key={assignment.npcId}
                    agent={agent}
                    assignment={assignment}
                    minute={population?.runtime
                      ? (population.runtime.time.day - 1) * 1440 +
                        population.runtime.time.hour * 60 + population.runtime.time.minute
                      : 0}
                    onObserve={observeResidentialRestActivity}
                    onClear={clearResidentialRestActivity}
                  />
                ))}
            </group>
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
              .map((resident) => {
                const saved = population?.runtime?.agents.find((agent) => agent.identity.id === resident.id)
                  ?.neighborhoodPosition;
                const start = saved?.sceneSlug === area.slug
                  ? { x: saved.x, y: saved.y }
                  : resident.start;
                const homeNavigation = npcResidentialNavigation.get(resident.id) ?? null;
                const venueApproach = homeNavigation ? null : venueApproachByNpc.get(resident.id) ?? null;
                const bukaApproach = homeNavigation || venueApproach
                  ? null
                  : bukaApproachByNpc.get(resident.id) ?? null;
                const fuelMartApproach = homeNavigation || venueApproach || bukaApproach
                  ? null
                  : fuelMartApproachByNpc.get(resident.id) ?? null;
                const ojaObaApproach = homeNavigation || venueApproach || bukaApproach || fuelMartApproach
                  ? null
                  : ojaObaApproachByNpc.get(resident.id) ?? null;
                const conversationApproach = homeNavigation || venueApproach || bukaApproach ||
                  fuelMartApproach || ojaObaApproach
                  ? null
                  : conversationApproachByNpc.get(resident.id) ?? null;
                const homeTarget = homeNavigation?.target ?? venueApproach?.target ??
                  bukaApproach?.target ?? fuelMartApproach?.target ?? ojaObaApproach?.target ??
                  conversationApproach?.target ?? null;
                const conversationPartner = conversationApproach
                  ? conversationApproachByNpc.get(conversationApproach.partnerId) ?? null
                  : null;
                return (
                  <AmbientResidentActor
                  key={resident.id}
                  resident={resident}
                  visible={visibleAmbientIds.has(resident.id) && !restingResidentIds.has(resident.id)}
                  walkingEnabled={homeTarget !== null || populationNeighborhoodPresence(
                    population?.runtime ?? null,
                    resident.id,
                    area.slug,
                  )}
                  homeTarget={homeTarget}
                  socializing={conversationApproach !== null}
                  socialPartnerTarget={conversationPartner?.target ?? null}
                  actorFacing={actorFacing}
                  pathGridSize={homeTarget ? WORLD_SCALE.neighborhoodUnit * NEIGHBORHOOD_NPC_RESIDENTIAL_PATH_GRID : undefined}
                  onHomeArrive={() => {
                    const navigation = npcResidentialNavigation.get(resident.id);
                    const runtime = population?.runtime;
                    if (!navigation && venueApproach && runtime && population) {
                      const actual = actorPositions.current.get(resident.id);
                      if (!actual) return;
                      const confirmed = {
                        x: centerX + actual.x / unit,
                        y: centerZ + actual.y / unit,
                      };
                      population.dispatch((current) =>
                        confirmPopulationVenueApproach(
                          current,
                          venueApproach,
                          confirmed,
                          0.35,
                        ),
                      );
                      return;
                    }
                    if (!navigation && bukaApproach && runtime && population) {
                      const actual = actorPositions.current.get(resident.id);
                      if (!actual) return;
                      const confirmed = {
                        x: centerX + actual.x / unit,
                        y: centerZ + actual.y / unit,
                      };
                      population.dispatch((current) =>
                        confirmPopulationBukaApproach(
                          current,
                          bukaApproach,
                          confirmed,
                          0.35,
                        ),
                      );
                      return;
                    }
                    if (!navigation && fuelMartApproach && runtime && population) {
                      const actual = actorPositions.current.get(resident.id);
                      if (!actual) return;
                      const confirmed = {
                        x: centerX + actual.x / unit,
                        y: centerZ + actual.y / unit,
                      };
                      population.dispatch((current) =>
                        confirmPopulationFuelMartApproach(
                          current,
                          fuelMartApproach,
                          confirmed,
                          0.35,
                        ),
                      );
                      return;
                    }
                    if (!navigation && ojaObaApproach && runtime && population) {
                      const actual = actorPositions.current.get(resident.id);
                      if (!actual) return;
                      const confirmed = {
                        x: centerX + actual.x / unit,
                        y: centerZ + actual.y / unit,
                      };
                      population.dispatch((current) =>
                        confirmPopulationOjaObaApproach(
                          current,
                          ojaObaApproach,
                          confirmed,
                          0.35,
                        ),
                      );
                      return;
                    }
                    if (!navigation || !runtime || !population) return;
                    const minute = (runtime.time.day - 1) * 1440 +
                      runtime.time.hour * 60 + runtime.time.minute;
                    if (navigation.stage === "courtyard") {
                      population.transitionResidentialVisit({
                        kind: "begin-entry",
                        npcId: resident.id,
                        portal: navigation.portal,
                        minute,
                        atCourtyardApproach: true,
                      });
                    } else if (navigation.stage === "entry-threshold") {
                      const mounted = residentialRoomViews.some(
                        (view) => view.assignment.residenceId === navigation.portal.residenceId,
                      );
                      if (!mounted) return;
                      population.transitionResidentialVisit({
                        kind: "confirm-entry",
                        npcId: resident.id,
                        portal: navigation.portal,
                        minute,
                        mountedResidenceId: navigation.portal.residenceId,
                      });
                    } else if (navigation.stage === "eating" && navigation.diningStation && navigation.mealItemId) {
                      const agent = runtime.agents.find((item) => item.identity.id === resident.id);
                      const decision = agent?.effectiveDecision;
                      if (agent && decision?.activity === "eat" &&
                          eligibleDiningMeal(agent)?.itemId === navigation.mealItemId) {
                        const key = `${navigation.diningStation.residenceId}:${navigation.diningStation.id}:${navigation.mealItemId}:${decision.startedAt}`;
                        setResidentialRestArrivals((current) => ({ ...current, [resident.id]: key }));
                      }
                    } else if (navigation.stage === "cooking" && navigation.cookingStation && navigation.recipe) {
                      const agent = runtime.agents.find((item) => item.identity.id === resident.id);
                      const decision = agent?.effectiveDecision;
                      if (agent && decision &&
                          (decision.activity === "prepare" ||
                            (decision.activity === "eat" && !eligibleDiningMeal(agent))) &&
                          preparePopulationRecipe(agent.foodInventory ?? [], navigation.recipe)) {
                        const key = `${navigation.cookingStation.residenceId}:${navigation.cookingStation.id}:${navigation.recipe.mealId}:${decision.startedAt}`;
                        setResidentialRestArrivals((current) => ({ ...current, [resident.id]: key }));
                      }
                    } else if (navigation.stage === "rest" && navigation.station) {
                      const agent = runtime.agents.find((item) => item.identity.id === resident.id);
                      const decision = agent?.effectiveDecision;
                      if (decision && (decision.activity === "sleep" || decision.activity === "rest")) {
                        const key = `${navigation.station.residenceId}:${navigation.station.id}:${decision.activity}:${decision.startedAt}`;
                        setResidentialRestArrivals((current) => ({ ...current, [resident.id]: key }));
                      }
                    } else if (navigation.stage === "sanitation" && navigation.sanitationStation) {
                      const agent = runtime.agents.find((item) => item.identity.id === resident.id);
                      const decision = agent?.effectiveDecision;
                      const action = decision?.activity === "toilet" ? "toilet" :
                        decision?.activity === "wash" && navigation.sanitationStation.kind === "shower" ? "shower" : null;
                      if (decision && action) {
                        const key = `${navigation.sanitationStation.residenceId}:${navigation.sanitationStation.id}:${action}:${decision.startedAt}`;
                        setResidentialRestArrivals((current) => ({ ...current, [resident.id]: key }));
                      }
                    } else if (navigation.stage === "exit-threshold") {
                      population.transitionResidentialVisit({
                        kind: "begin-exit",
                        npcId: resident.id,
                        portal: navigation.portal,
                        minute,
                        atInteriorThreshold: true,
                      });
                    } else if (navigation.stage === "outside-gate") {
                      population.transitionResidentialVisit({
                        kind: "confirm-exit",
                        npcId: resident.id,
                        portal: navigation.portal,
                        minute,
                        outsideGate: true,
                      });
                      setResidentialRestArrivals((current) => {
                        const next = { ...current };
                        delete next[resident.id];
                        return next;
                      });
                    }
                  }}
                  onPositionConfirmed={confirmedAmbientPosition}
                  start={start}
                  plan={ambientPlan}
                  point={point}
                  actorPositions={actorPositions}
                  actorRoutes={actorRoutes}
                  playerPositions={scenePoints}
                  occupiedFootprints={movementObstacles}
                    sceneBounds={movementBounds}
                  />
                );
              })}
          {/* Returned market NPCs retain one identity and use the real residential approach. */}
          {!overview &&
            returnRoute &&
            returningAgents.slice(0, 1).map((agent) => {
              const arrived = agent.neighborhoodReturn?.status === "arrived";
              const start = agent.neighborhoodReturn?.position ?? returnRoute.start;
              const target = arrived ? start : returnRoute.target;
              const npc: NeighborhoodNpcView = {
                id: agent.identity.id,
                name: agent.identity.name,
                role: agent.identity.role,
                activity: arrived ? "At residential approach" : "Returning home",
                activityKind: arrived ? "resting" : "walking",
                available: false,
                isPaused: false,
                x: start.x,
                y: start.y,
                targetX: target.x,
                targetY: target.y,
                isMoving: !arrived,
              };
              return (
                <NeighborhoodNpcActor
                  key={agent.identity.id + ":return"}
                  npc={npc}
                  retainPosition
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
                    if (arrived) return;
                    const actual = actorPositions.current.get(agent.identity.id);
                    if (!actual) return;
                    const confirmed = {
                      x: centerX + actual.x / unit,
                      y: centerZ + actual.y / unit,
                    };
                    population?.dispatch((current) =>
                      confirmPopulationNeighborhoodReturn(
                        current,
                        agent.identity.id,
                        area.slug,
                        confirmed,
                        target,
                        0.12 / unit,
                      ),
                    );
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
