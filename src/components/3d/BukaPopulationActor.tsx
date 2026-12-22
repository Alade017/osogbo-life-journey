import { useEffect, useId, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { useNpcPopulation } from "@/components/game/NpcPopulationProvider";
import { useOptionalGameTime } from "@/components/game/GameTimeProvider";
import { PopulationNpcBody } from "./PopulationNpcBody";
import type { WalkPoint } from "@/game/grid-walk-path";
import type { PopulationAgent } from "@/game/npc-population-runtime";
import {
  bukaDoors,
  bukaLocation,
  bukaSpawn,
  canWalkInBuka,
  routeInBuka,
} from "@/game/buka-compound";
import {
  BUKA_POPULATION_DESTINATION,
  BUKA_POPULATION_ZONE,
  confirmBukaPopulationDoorCrossing,
  confirmBukaPopulationPosition,
  startBukaPopulationVisit,
  finishBukaPopulationVisit,
} from "@/game/npc-population-buka";
import { planPopulationVenueExecution } from "@/game/npc-population-scene";
import {
  clearDiningMealProgress,
  observeDiningMeal,
} from "@/game/npc-population-dining-observer";
import { recordPopulationVenueArrival } from "@/game/npc-population-placement";
import { bukaDiningFixtures, bukaPopulationAccess } from "@/game/npc-population-food-local-access";
import { populationFoodFacilities } from "@/game/npc-population-food";

const speed = 1.35;
const distance = (a: WalkPoint, b: WalkPoint) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const diningFixtures = bukaDiningFixtures("hall");

/** Mount one independently reserved actor for every active Buka visit. */
export function BukaPopulationActor({
  playerPosition,
}: {
  playerPosition?: { current: readonly [number, number, number] } | undefined;
}) {
  const population = useNpcPopulation();
  const runtime = population?.runtime;
  const dispatch = population?.dispatch;
  const clock = useOptionalGameTime();
  const ready = clock?.ready === true && !clock.simulation.paused;

  useEffect(() => {
    if (!ready || !runtime || !dispatch ||
      runtime.agents.filter((item) => item.bukaVisit).length >= diningFixtures.length) return;
    const candidate = runtime.agents
      .filter((agent) => {
        const approach = agent.venueApproach;
        const decision = agent.effectiveDecision;
        return agent.identity.source === "generated" &&
          agent.identity.homeDistrictId === BUKA_POPULATION_ZONE.districtId &&
          agent.reaction === "routine" &&
          decision?.activity === "eat" &&
          approach?.status === "arrived" &&
          approach.sceneSlug === BUKA_POPULATION_ZONE.neighborhoodSlug &&
          approach.landmarkId === BUKA_POPULATION_ZONE.landmarkId &&
          approach.decisionMinute === decision.startedAt &&
          agent.destination?.kind === "district" &&
          agent.destination.districtId === BUKA_POPULATION_DESTINATION.districtId &&
          agent.destination.locationSlug === null &&
          agent.destination.landmarkId === null &&
          !agent.location &&
          !agent.venueExecution &&
          agent.neighborhoodReturn?.status !== "walking" &&
          !agent.bukaVisit;
      })
      .sort((a, b) =>
        a.needs.hunger - b.needs.hunger || a.identity.id.localeCompare(b.identity.id),
      )[0];
    if (candidate) dispatch((current) => startBukaPopulationVisit(current, candidate.identity.id));
  }, [runtime, dispatch, ready]);

  return (
    <>
      {runtime?.agents.filter((item) => item.bukaVisit).map((agent) => (
        <BukaPopulationResidentActor
          key={agent.identity.id}
          agent={agent}
          playerPosition={playerPosition}
        />
      ))}
    </>
  );
}

/** One independently simulated resident; all positions and fixtures remain scene-authored. */
function BukaPopulationResidentActor({
  agent,
  playerPosition,
}: {
  agent: PopulationAgent;
  playerPosition?: { current: readonly [number, number, number] } | undefined;
}) {
  const population = useNpcPopulation();
  const runtime = population?.runtime;
  const dispatch = population?.dispatch;
  const clock = useOptionalGameTime();
  const mountId = useId();
  const minute = runtime
    ? (runtime.time.day - 1) * 1440 + runtime.time.hour * 60 + runtime.time.minute
    : undefined;
  const ready = clock?.ready === true && !clock.simulation.paused;
  const bukaFoodAccess = useMemo(() => {
    if (!population?.foodCatalogue) return null;
    const facility = populationFoodFacilities(population.isActive).find(
      (item) => item.zoneId === "zone-buka-stall" && item.id === "olaiya-buka",
    );
    return facility
      ? bukaPopulationAccess(facility, bukaLocation.id, population.foodCatalogue)?.shopAccess ?? null
      : null;
  }, [population?.foodCatalogue, population?.isActive]);

  const visit = agent.bukaVisit;
  const leaving = !!agent && !!visit && (
    agent.reaction === "safety" ||
    agent.reaction === "closure" ||
    agent.effectiveDecision?.activity !== "eat" ||
    agent.effectiveDecision.startedAt !== visit.decisionMinute
  );
  const execution = useMemo(() => {
    if (!agent || !visit || leaving) return null;
    if (agent.venueExecution) return agent.venueExecution;
    const position: WalkPoint =
      visit.area === "forecourt" ? bukaDoors.entrance.toPoint : visit.position;
    const otherVisits = runtime?.agents.filter((other) =>
      other.identity.id !== agent.identity.id && other.bukaVisit,
    ) ?? [];
    const reservedFixtureIds = new Set(otherVisits.flatMap((other) =>
      other.venueExecution ? [other.venueExecution.assignment.fixtureId] : [],
    ));
    const occupiedTargets = otherVisits.flatMap((other) => [
      ...(other.bukaVisit?.area === "hall" ? [other.bukaVisit.position] : []),
      ...(other.venueExecution ? [other.venueExecution.assignment.target] : []),
    ]);
    return planPopulationVenueExecution({
      agent,
      scene: BUKA_POPULATION_DESTINATION,
      sceneKind: "food",
      fixtures: diningFixtures,
      position,
      reservedFixtureIds,
      occupiedTargets,
      approach: (from, fixture) =>
        routeInBuka("hall", from, [fixture.position[0], fixture.position[1]]),
    });
  }, [agent, leaving, runtime?.agents, visit?.area, visit?.position[0], visit?.position[1]]);

  useEffect(() => {
    if (!execution || !agent || agent.venueExecution || !dispatch) return;
    dispatch((current) => {
      const latest = current.agents.find((item) => item.identity.id === agent.identity.id);
      if (
        !latest?.bukaVisit ||
        latest.venueExecution ||
        latest.effectiveDecision?.activity !== "eat" ||
        latest.effectiveDecision.startedAt !== execution.decisionMinute
      )
        return current;
      return {
        ...current,
        agents: current.agents.map((item) =>
          item === latest ? { ...item, venueExecution: execution } : item,
        ),
      };
    });
  }, [agent, dispatch, execution]);

  const target: WalkPoint | null =
    visit && (
      leaving ||
      execution
    )
      ? visit.area === "forecourt"
        ? leaving ? bukaSpawn : bukaDoors.entrance.fromPoint
        : visit.area === "hall"
          ? leaving ? bukaDoors.entrance.toPoint : execution?.assignment.target ?? null
          : null
      : null;
  const route = useMemo(
    () => visit && target ? routeInBuka(visit.area, visit.position, target) : null,
    [visit?.area, visit?.position[0], visit?.position[1], target?.[0], target?.[1]],
  );
  const routeKey = visit
    ? `${agent?.identity.id}:${visit.area}:${visit.position[0]}:${visit.position[1]}`
    : "";
  const destinationKey = visit && target
    ? `${agent?.identity.id}:${visit.area}:${target[0]}:${target[1]}`
    : "";
  const group = useRef<Group>(null);
  const index = useRef(1);
  const position = useRef<WalkPoint>(visit?.position ?? [0, 0]);
  const area = useRef(visit?.area);
  const npc = useRef(agent?.identity);
  const routeId = useRef(routeKey);
  const arrivedKey = useRef("");
  const dispatchRef = useRef(dispatch);
  dispatchRef.current = dispatch;
  position.current = visit?.position ?? position.current;
  area.current = visit?.area;
  npc.current = agent?.identity;

  useEffect(() => {
    if (routeId.current !== routeKey) {
      routeId.current = routeKey;
      index.current = 1;
    }
  }, [routeKey]);

  useEffect(() => () => {
    const currentDispatch = dispatchRef.current;
    const currentNpc = npc.current;
    const currentArea = area.current;
    if (!currentDispatch || !currentNpc || !currentArea) return;
    const saved = position.current;
    currentDispatch((current) =>
      confirmBukaPopulationPosition(current, currentNpc.id, currentArea, saved),
    );
  }, []);

  useEffect(() => {
    if (!agent || !execution || execution.startedAt === null || minute === undefined ||
      !ready || visit?.area !== "hall") return;
    const point = visit.position;
    const player = playerPosition?.current;
    const clear = canWalkInBuka("hall", point) &&
      (!player || Math.hypot(point[0] - player[0], point[1] - player[2]) >= 0.8);
    dispatch?.((current) =>
      observeDiningMeal(
        current,
        execution,
        { session: mountId, minute, position: point, stationAvailable: clear },
        bukaFoodAccess,
        population?.foodCatalogue,
      ),
    );
  }, [
    agent,
    dispatch,
    execution,
    minute,
    mountId,
    playerPosition,
    population?.foodCatalogue,
    bukaFoodAccess,
    ready,
    visit?.area,
    visit?.position[0],
    visit?.position[1],
  ]);

  useEffect(() => () => {
    if (agent?.identity.id && dispatch) {
      dispatch((current) => clearDiningMealProgress(current, agent.identity.id, mountId));
    }
  }, [agent?.identity.id, dispatch, mountId]);

  useFrame((state, delta) => {
    const actor = group.current;
    if (
      !ready || !actor || !visit || !route?.length || !target || !agent || (!leaving && !execution) ||
      arrivedKey.current === destinationKey
    )
      return;
    if (distance(position.current, target) <= 0.15) {
      arrivedKey.current = destinationKey;
      if (visit.area === "forecourt" && leaving) {
        dispatch?.((current) => {
          const checkpoint = confirmBukaPopulationPosition(
            current,
            agent.identity.id,
            "forecourt",
            target,
          );
          return finishBukaPopulationVisit(checkpoint, agent.identity.id);
        });
      } else if (visit.area === "forecourt") {
        const reached = bukaDoors.entrance.fromPoint;
        position.current = bukaDoors.entrance.toPoint;
        actor.position.set(position.current[0], 0.06, position.current[1]);
        dispatch?.((current) => {
          const checkpoint = confirmBukaPopulationPosition(
            current,
            agent.identity.id,
            "forecourt",
            reached,
          );
          return confirmBukaPopulationDoorCrossing(
            checkpoint,
            agent.identity.id,
            "entrance",
            reached,
          );
        });
      } else if (leaving) {
        const reached = bukaDoors.entrance.toPoint;
        position.current = bukaDoors.entrance.fromPoint;
        actor.position.set(position.current[0], 0.06, position.current[1]);
        dispatch?.((current) => {
          const checkpoint = confirmBukaPopulationPosition(
            current,
            agent.identity.id,
            "hall",
            reached,
          );
          return confirmBukaPopulationDoorCrossing(
            checkpoint,
            agent.identity.id,
            "entrance",
            reached,
            "reverse",
          );
        });
      } else if (execution) {
        dispatch?.((current) => {
          const checkpoint = confirmBukaPopulationPosition(
            current,
            agent.identity.id,
            "hall",
            target,
          );
          return recordPopulationVenueArrival(
            checkpoint,
            execution,
            target,
            canWalkInBuka("hall", target),
          );
        });
      }
      state.invalidate();
      return;
    }
    const next = route[index.current];
    if (!next) return;
    const currentPosition: WalkPoint = [actor.position.x, actor.position.z];
    const remaining = distance(currentPosition, next);
    if (remaining <= 0.06) {
      index.current++;
      position.current = next;
      dispatch?.((currentState) =>
        confirmBukaPopulationPosition(currentState, agent.identity.id, visit.area, next),
      );
      state.invalidate();
      return;
    }
    const step = Math.min(remaining, Math.min(delta, 0.05) * speed);
    const dx = next[0] - actor.position.x;
    const dz = next[1] - actor.position.z;
    const candidate: WalkPoint = [
      actor.position.x + (dx / remaining) * step,
      actor.position.z + (dz / remaining) * step,
    ];
    const player = playerPosition?.current;
    const npcBlocked = (runtime?.agents ?? []).some((other) => {
      const otherVisit = other.bukaVisit;
      if (!otherVisit || other.identity.id === agent.identity.id) return false;
      const separation = Math.hypot(candidate[0] - otherVisit.position[0], candidate[1] - otherVisit.position[1]);
      // Stable identity priority prevents two actors from deadlocking at a shared doorway.
      return separation < 0.8 && other.identity.id.localeCompare(agent.identity.id) < 0;
    });
    if (
      npcBlocked ||
      (player &&
        Math.hypot(candidate[0] - player[0], candidate[1] - player[2]) < 0.8 &&
        Math.hypot(actor.position.x - player[0], actor.position.z - player[2]) >=
          Math.hypot(candidate[0] - player[0], candidate[1] - player[2]))
    ) {
      state.invalidate();
      return;
    }
    actor.position.x = candidate[0];
    actor.position.z = candidate[1];
    actor.rotation.y = Math.atan2(dx, dz);
    position.current = [actor.position.x, actor.position.z];
    state.invalidate();
  });

  if (!visit) return null;
  const eating =
    agent.diningMealProgress?.session === mountId &&
    agent.diningMealProgress.decisionMinute === agent.effectiveDecision?.startedAt;
  return (
    <group ref={group} position={[visit.position[0], 0.06, visit.position[1]]}>
      <PopulationNpcBody
        npc={agent.identity}
        moving={!!route && !!target && distance(visit.position, target) > 0.15}
        activity={eating ? "eat" : "idle"}
      />
    </group>
  );
}
