import { purchaseAtOjaObaGroceryStall, purchaseAtOjaObaNonFoodStall, purchaseAtRetailVenue } from "@/game/npc-population-grocery";
import { observeDiningMeal, clearDiningMealProgress } from "@/game/npc-population-dining-observer";
import type { PopulationFoodShopAccess } from "@/game/npc-population-food-catalogue";
import { useOptionalGameTime } from "@/components/game/GameTimeProvider";
import { applyPopulationPortalCommand } from "@/game/npc-population-transition";
import { useEffect, useId, useMemo, useRef, useState, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Group } from "three";
import { useNpcPopulation } from "@/components/game/NpcPopulationProvider";
import { PopulationNpcBody } from "./PopulationNpcBody";
import type { VenueFixture } from "@/lib/location-venue-designs";
import type { WalkPoint } from "@/game/grid-walk-path";
import type { PopulationScenePortal } from "@/game/npc-population-portal";
import {
  initializePopulationVenue,
  recordPopulationVenueArrival,
  recordPopulationVenuePosition,
} from "@/game/npc-population-placement";
import type { PopulationAgent } from "@/game/npc-population-runtime";
import { runtimeCompleteNpcWork } from "@/game/npc-population-commands";
import {
  samePopulationScene,
  planPopulationVenueExecution,
  observePopulationVenueActivity,
  type PopulationVenueExecution,
} from "@/game/npc-population-scene";

type Props = {
  slug: string;
  groceryLocationId?: string | undefined;
  retailLocationId?: string | undefined;
  workplaceLocationId?: string | undefined;
  workplacePlaceSlug?: string | undefined;
  initialPortal?: PopulationScenePortal | null;
  kind: "market" | "workplace" | "ojaObaMarket" | "food" | "retail";
  foodAccess?: PopulationFoodShopAccess | null | undefined;
  fixtures: readonly VenueFixture[];
  entry: WalkPoint;
  playerPosition: RefObject<readonly [number, number, number]>;
  reservedFixture: string;
  navigation: {
    canWalk: (point: WalkPoint) => boolean;
    approach: (from: WalkPoint, fixture: VenueFixture) => readonly WalkPoint[] | null;
    route?: (from: WalkPoint, to: WalkPoint) => readonly WalkPoint[] | null;
  };
};

/** Mounts one actor per confirmed venue owner, bounded by the venue's authored fixtures. */
export function PopulationVenueActors({
  slug,
  kind,
  fixtures,
  entry,
  playerPosition,
  reservedFixture,
  navigation,
  initialPortal,
  foodAccess,
  groceryLocationId,
  retailLocationId,
  workplaceLocationId,
  workplacePlaceSlug,
}: Props) {
  const population = useNpcPopulation();
  const runtime = population?.runtime;
  const dispatch = population?.dispatch;
  const isActive = population?.isActive;
  const environmentAt = population?.environmentAt;
  const characterId = runtime?.characterId;

  // Initialize repeatedly while the scene is mounted. Each pass reserves fixtures
  // already claimed by NPCs and leaves player entry clearance as a separate check.
  useEffect(() => {
    if (!initialPortal || !dispatch || !isActive || !environmentAt || !characterId) return;
    const attempt = () => {
      const player = playerPosition.current;
      dispatch((current) => {
        const currentVenueAgents = current.agents.filter((agent) =>
          agent.location &&
          !agent.location.journey &&
          samePopulationScene(agent.location.endpoint.destination, initialPortal.interior),
        );
        const occupied: WalkPoint[] = currentVenueAgents.flatMap((agent) => [
          ...(agent.venuePosition ? [agent.venuePosition] : []),
          ...(agent.venueExecution ? [agent.venueExecution.assignment.target] : []),
        ]);
        if (player) occupied.push([player[0], player[2]]);
        const reservedFixtureIds = new Set([
          reservedFixture,
          ...currentVenueAgents.flatMap((agent) =>
            agent.venueExecution ? [agent.venueExecution.assignment.fixtureId] : [],
          ),
        ]);
        return initializePopulationVenue(current, {
          portal: initialPortal,
          kind,
          fixtures,
          navigation,
          isActive,
          environment: environmentAt(current.time),
          occupied,
          entryOccupied: player ? [[player[0], player[2]]] : [],
          reservedFixtureIds,
        });
      });
    };
    attempt();
    const timer = window.setInterval(attempt, 1000);
    return () => window.clearInterval(timer);
  }, [
    initialPortal,
    dispatch,
    isActive,
    environmentAt,
    characterId,
    kind,
    fixtures,
    navigation,
    playerPosition,
    reservedFixture,
  ]);

  const venueAgents = runtime?.agents
    .filter((agent) =>
      agent.identity.source === "generated" &&
      agent.location &&
      !agent.location.journey &&
      agent.location.endpoint.destination.kind === "venue" &&
      agent.location.endpoint.destination.locationSlug === slug &&
      (!initialPortal || samePopulationScene(agent.location.endpoint.destination, initialPortal.interior)),
    )
    .sort((a, b) => a.identity.id.localeCompare(b.identity.id)) ?? [];

  const actorPlans = useMemo(() => {
    const player = playerPosition.current;
    const existing = venueAgents.flatMap((agent) => {
      const scene = agent.location!.endpoint.destination;
      const leaving = !!initialPortal &&
        samePopulationScene(scene, initialPortal.interior) &&
        (!agent.destination ||
          !samePopulationScene(agent.destination, initialPortal.interior) ||
          !["work", "shop", "eat"].includes(agent.effectiveDecision?.activity ?? ""));
      const execution = agent.venueExecution;
      const matchesDecision = !!execution &&
        samePopulationScene(execution.scene, scene) &&
        execution.activity === agent.effectiveDecision?.activity &&
        execution.decisionMinute === agent.effectiveDecision?.startedAt;
      return !leaving && matchesDecision && execution
        ? [{ npcId: agent.identity.id, fixtureId: execution.assignment.fixtureId, target: execution.assignment.target }]
        : [];
    });
    const positions = venueAgents.flatMap((agent) =>
      agent.venuePosition ? [{ npcId: agent.identity.id, point: agent.venuePosition }] : [],
    );
    const plannedFixtureIds = new Set<string>();
    const plannedTargets: Array<{ npcId: string; point: WalkPoint }> = [];

    return venueAgents.map((agent) => {
      const scene = agent.location!.endpoint.destination;
      const leaving = !!initialPortal &&
        samePopulationScene(scene, initialPortal.interior) &&
        (!agent.destination ||
          !samePopulationScene(agent.destination, initialPortal.interior) ||
          !["work", "shop", "eat"].includes(agent.effectiveDecision?.activity ?? ""));

      const current = agent.venueExecution;
      const currentMatchesDecision = !!current &&
        samePopulationScene(current.scene, scene) &&
        current.activity === agent.effectiveDecision?.activity &&
        current.decisionMinute === agent.effectiveDecision?.startedAt;

      let execution: PopulationVenueExecution | null = null;
      if (!leaving && navigation.canWalk(entry)) {
        if (currentMatchesDecision) {
          execution = current;
        } else if (!current && agent.destination && agent.effectiveDecision) {
          const reservedFixtureIds = new Set([
            reservedFixture,
            ...existing.filter((item) => item.npcId !== agent.identity.id).map((item) => item.fixtureId),
            ...plannedFixtureIds,
          ]);
          const occupiedTargets: WalkPoint[] = [
            ...(player ? [[player[0], player[2]] as const] : []),
            ...existing.filter((item) => item.npcId !== agent.identity.id).map((item) => item.target),
            ...positions.filter((item) => item.npcId !== agent.identity.id).map((item) => item.point),
            ...plannedTargets.filter((item) => item.npcId !== agent.identity.id).map((item) => item.point),
          ];
          execution = planPopulationVenueExecution({
            agent,
            scene,
            sceneKind: kind,
            fixtures,
            position: agent.venuePosition ?? entry,
            reservedFixtureIds,
            occupiedTargets,
            approach: navigation.approach,
          });
          if (execution) {
            plannedFixtureIds.add(execution.assignment.fixtureId);
            plannedTargets.push({ npcId: agent.identity.id, point: execution.assignment.target });
          }
        }
      }
      return { agent, execution, leaving };
    });
  }, [
    venueAgents,
    initialPortal,
    kind,
    fixtures,
    entry,
    reservedFixture,
    navigation,
    playerPosition,
  ]);

  return (
    <>
      {actorPlans.map(({ agent, execution, leaving }) => (
        <PopulationVenueAgentActor
          key={agent.identity.id}
          agent={agent}
          execution={execution}
          leaving={leaving}
          slug={slug}
          entry={entry}
          playerPosition={playerPosition}
          navigation={navigation}
          initialPortal={initialPortal}
          foodAccess={foodAccess}
          groceryLocationId={groceryLocationId}
          retailLocationId={retailLocationId}
          workplaceLocationId={workplaceLocationId}
          workplacePlaceSlug={workplacePlaceSlug}
          reservedFixture={reservedFixture}
          fixtures={fixtures}
          isActive={isActive}
          dispatch={dispatch}
          venueAgents={venueAgents}
        />
      ))}
    </>
  );
}

function PopulationVenueAgentActor({
  agent,
  execution,
  leaving,
  slug,
  entry,
  playerPosition,
  navigation,
  initialPortal,
  foodAccess,
  groceryLocationId,
  retailLocationId,
  workplaceLocationId,
  workplacePlaceSlug,
  reservedFixture,
  fixtures,
  isActive,
  dispatch,
  venueAgents,
}: {
  agent: PopulationAgent;
  execution: PopulationVenueExecution | null;
  leaving: boolean;
  slug: string;
  entry: WalkPoint;
  playerPosition: Props["playerPosition"];
  navigation: Props["navigation"];
  initialPortal: PopulationScenePortal | null | undefined;
  foodAccess: PopulationFoodShopAccess | null | undefined;
  groceryLocationId: string | undefined;
  retailLocationId: string | undefined;
  workplaceLocationId: string | undefined;
  workplacePlaceSlug: string | undefined;
  reservedFixture: string;
  fixtures: readonly VenueFixture[];
  isActive: ((slug: string) => boolean) | undefined;
  dispatch: NonNullable<ReturnType<typeof useNpcPopulation>>["dispatch"] | undefined;
  venueAgents: readonly PopulationAgent[];
}) {
  const scene = agent.location!.endpoint.destination;
  const checkpoint = (position: WalkPoint) =>
    dispatch?.((current) =>
      recordPopulationVenuePosition(
        current,
        agent.identity.id,
        scene,
        position,
        navigation.canWalk,
      ),
    );
  const blockers = venueAgents
    .filter((other) => other.identity.id !== agent.identity.id)
    .flatMap((other) =>
      other.venuePosition
        ? [other.venuePosition]
        : other.venueExecution
          ? [other.venueExecution.assignment.target]
          : [],
    );

  useEffect(() => {
    if (!execution || agent.venueExecution || !dispatch) return;
    dispatch((current) => {
      const latest = current.agents.find((item) => item.identity.id === agent.identity.id);
      if (!latest?.location || latest.venueExecution || latest.location.journey ||
          !latest.destination || !samePopulationScene(latest.destination, execution.scene) ||
          !samePopulationScene(latest.location.endpoint.destination, execution.scene) ||
          latest.effectiveDecision?.activity !== execution.activity ||
          latest.effectiveDecision.startedAt !== execution.decisionMinute ||
          current.agents.some((other) =>
            other.identity.id !== agent.identity.id &&
            other.venueExecution &&
            samePopulationScene(other.venueExecution.scene, execution.scene) &&
            other.venueExecution.assignment.fixtureId === execution.assignment.fixtureId,
          )) return current;
      return {
        ...current,
        agents: current.agents.map((item) => item === latest
          ? { ...item, venueExecution: execution }
          : item),
      };
    });
  }, [agent, dispatch, execution]);

  if (leaving && initialPortal && navigation.route) {
    return (
      <VenueRouteActor
        key={agent.identity.id + ":exit"}
        agent={agent}
        entry={agent.venuePosition ?? entry}
        target={initialPortal.exit}
        routeFor={navigation.route}
        playerPosition={playerPosition}
        navigation={navigation}
        blockers={blockers}
        onPosition={checkpoint}
        onArrive={(position) =>
          dispatch?.((current) => {
            const latest = current.agents.find((item) => item.identity.id === agent.identity.id);
            if (
              !latest ||
              (latest.destination &&
                samePopulationScene(latest.destination, initialPortal.interior) &&
                ["work", "shop", "eat"].includes(latest.effectiveDecision?.activity ?? ""))
            ) return current;
            return applyPopulationPortalCommand(current, {
              kind: "exit",
              npcId: agent.identity.id,
              portal: initialPortal,
              position,
            });
          })
        }
      />
    );
  }

  if (!execution) return null;
  const stationReserved = venueAgents.some((other) =>
    other.identity.id !== agent.identity.id &&
    other.venueExecution &&
    samePopulationScene(other.venueExecution.scene, execution.scene) &&
    other.venueExecution.assignment.fixtureId === execution.assignment.fixtureId,
  );
  const stationAvailable =
    isActive?.(slug) === true &&
    execution.assignment.fixtureId !== reservedFixture &&
    fixtures.some((fixture) => fixture.id === execution.assignment.fixtureId) &&
    !stationReserved;

  return (
    <VenueActor
      key={JSON.stringify([agent.identity.id, execution.assignment.fixtureId, execution.activity, agent.effectiveDecision?.startedAt])}
      agent={agent}
      execution={execution}
      entry={agent.venuePosition ?? entry}
      playerPosition={playerPosition}
      navigation={navigation}
      blockers={blockers}
      foodAccess={foodAccess}
      groceryLocationId={groceryLocationId}
      retailLocationId={retailLocationId}
      workplaceLocationId={workplaceLocationId}
      workplacePlaceSlug={workplacePlaceSlug}
      retailFixtureKind={fixtures.find((fixture) => fixture.id === execution.assignment.fixtureId)?.kind}
      stationAvailable={stationAvailable}
      onPosition={checkpoint}
      onArrive={(position) =>
        dispatch?.((current) => {
          const occupied = current.agents.some((other) =>
            other.identity.id !== agent.identity.id &&
            other.venueExecution &&
            samePopulationScene(other.venueExecution.scene, execution.scene) &&
            other.venueExecution.assignment.fixtureId === execution.assignment.fixtureId,
          );
          return recordPopulationVenueArrival(
            current,
            execution,
            position,
            stationAvailable && !occupied,
          );
        })
      }
    />
  );
}

export function VenueActor({
  agent,
  execution,
  entry,
  playerPosition,
  navigation,
  blockers = [],
  onArrive,
  onPosition,
  stationAvailable = true,
  foodAccess,
  groceryLocationId,
  retailLocationId,
  workplaceLocationId,
  workplacePlaceSlug,
  retailFixtureKind,
}: {
  agent: PopulationAgent;
  execution: PopulationVenueExecution;
  stationAvailable?: boolean;
  groceryLocationId?: string | undefined;
  retailLocationId?: string | undefined;
  workplaceLocationId?: string | undefined;
  workplacePlaceSlug?: string | undefined;
  retailFixtureKind?: VenueFixture["kind"] | undefined;
  foodAccess?: PopulationFoodShopAccess | null | undefined;
  entry: WalkPoint;
  playerPosition: Props["playerPosition"];
  navigation: Props["navigation"];
  blockers?: readonly WalkPoint[];
  onArrive?: ((position: WalkPoint) => void) | undefined;
  onPosition?: ((position: WalkPoint) => void) | undefined;
}) {
  const population = useNpcPopulation();
  const clock = useOptionalGameTime();
  const mountId = useId();
  const sessionEpoch = useRef(0);
  const previouslyActive = useRef(false);
  const time = population?.runtime?.time;
  const observedMinute = time ? (time.day - 1) * 1440 + time.hour * 60 + time.minute : undefined;
  const ready = clock?.ready === true && !clock.simulation.paused;
  // A pause or station closure invalidates the observation session even if
  // the provider refuses cleanup dispatches while paused.
  const observing = ready && stationAvailable;
  if (observing && !previouslyActive.current) sessionEpoch.current++;
  previouslyActive.current = observing;
  const session = mountId + ":" + sessionEpoch.current;
  const dispatch = population?.dispatch;
  const dining = execution.activity === "eat";
  const npcId = agent.identity.id;
  const eating = dining && agent.diningMealProgress?.session === session &&
    agent.diningMealProgress.decisionMinute === agent.effectiveDecision?.startedAt;
  useEffect(() => {
    if (dining && (!ready || !stationAvailable)) dispatch?.(current => clearDiningMealProgress(current, npcId, session));
    return () => { if (dining) dispatch?.(current => clearDiningMealProgress(current, npcId, session)); };
  }, [dining, ready, stationAvailable, dispatch, npcId, session]);
  return (
    <VenueRouteActor
      agent={agent}
      entry={entry}
      target={execution.assignment.target}
      routeFor={navigation.route ?? (() => execution.assignment.route)}
      playerPosition={playerPosition}
      navigation={navigation}
      blockers={blockers}
      alreadyArrived={execution.startedAt !== null}
      activity={stationAvailable && ready ? (dining ? (eating ? "eat" : "idle") : execution.assignment.task.motion.toLowerCase()) : "idle"}
      observedMinute={execution.startedAt === null ? undefined : observedMinute}
      active={ready}
      observationKey={session + ":" + stationAvailable}
      onObservation={(position) => {
        if (observedMinute === undefined || !ready || execution.startedAt === null) return;
        const player = playerPosition.current;
        const clear = stationAvailable && (!player || Math.hypot(position[0] - player[0], position[1] - player[2]) >= 0.8);
        dispatch?.((current) => {
          const available = clear && navigation.canWalk(position);
          if (dining) return observeDiningMeal(current, execution, {
            session, minute: observedMinute, position, stationAvailable: available,
          }, foodAccess, population?.foodCatalogue);
          if (execution.activity === "shop" && retailLocationId && retailFixtureKind &&
              population?.foodCatalogue) {
            const purchased = purchaseAtRetailVenue(current, execution, retailLocationId, execution.scene.locationSlug ?? "",
              population.foodCatalogue, retailFixtureKind, position, available, observedMinute);
            return observePopulationVenueActivity(purchased, execution, {
              session, minute: observedMinute, position, stationAvailable: available,
            });
          }
          if (execution.activity === "shop" && groceryLocationId && population?.foodCatalogue) {
            const groceryPurchased = purchaseAtOjaObaGroceryStall(current, execution, groceryLocationId,
              population.foodCatalogue, position, available, observedMinute);
            const purchased = purchaseAtOjaObaNonFoodStall(groceryPurchased, execution, groceryLocationId,
              population.foodCatalogue, position, available, observedMinute);
            return observePopulationVenueActivity(purchased, execution, {
              session, minute: observedMinute, position, stationAvailable: available,
            });
          }
          const observed = observePopulationVenueActivity(current, execution, {
            session, minute: observedMinute, position, stationAvailable: available,
          });
          const completed = observed.agents.find((item) => item.identity.id === npcId)?.lastVenueCompletion;
          if (execution.activity !== "work" || !completed || completed.id !== JSON.stringify([
            npcId, execution.scene.landmarkId, execution.assignment.fixtureId, "work", execution.startedAt,
          ])) return observed;
          const requiredMinutes = execution.progress?.requiredMinutes;
          const salary = agent.identity.employment?.salary;
          if (!workplaceLocationId || !workplacePlaceSlug ||
              !Number.isSafeInteger(requiredMinutes) || !Number.isSafeInteger(salary)) return observed;
          const paid = runtimeCompleteNpcWork(observed, npcId, execution, {
            completed: true,
            completedMinute: completed.completedMinute,
            requiredMinutes: requiredMinutes!,
            pay: salary!,
            workplaceLocationId,
            workplacePlaceSlug,
          });
          return paid.accepted ? paid.state : observed;
        });
      }}
      onPosition={onPosition}
      onArrive={onArrive}
    />
  );
}

function VenueRouteActor({
  agent,
  entry,
  target,
  routeFor,
  playerPosition,
  navigation,
  blockers = [],
  alreadyArrived = false,
  activity = "idle",
  observedMinute,
  observationKey,
  active = true,
  onObservation,
  onPosition,
  onArrive,
}: {
  agent: PopulationAgent;
  entry: WalkPoint;
  target: WalkPoint;
  routeFor: (from: WalkPoint, to: WalkPoint) => readonly WalkPoint[] | null;
  playerPosition: Props["playerPosition"];
  navigation: Props["navigation"];
  blockers?: readonly WalkPoint[];
  alreadyArrived?: boolean;
  activity?: string;
  observedMinute?: number | undefined;
  observationKey?: string | undefined;
  active?: boolean;
  onObservation?: ((position: WalkPoint) => void) | undefined;
  onPosition?: ((position: WalkPoint) => void) | undefined;
  onArrive?: ((position: WalkPoint) => void) | undefined;
}) {
  const group = useRef<Group>(null);
  const index = useRef(0);
  const [arrived, setArrived] = useState(alreadyArrived && Math.hypot(entry[0]-target[0],entry[1]-target[1]) <= 0.15);
  const [start] = useState<WalkPoint>(entry);
  const [route] = useState(() => routeFor(start, target));
  const lastCheckpoint = useRef(start);
  const positionCallback = useRef(onPosition);
  positionCallback.current = onPosition;
  useEffect(
    () => () => {
      positionCallback.current?.(lastCheckpoint.current);
    },
    [],
  );
  const [moving, setMoving] = useState(false);
  const motion = useRef(false);
  const invalidate = useThree((state) => state.invalidate);
  const arrivalCallback = useRef(onArrive);
  arrivalCallback.current = onArrive;
  useEffect(() => {
    if (active && arrived && !alreadyArrived && group.current) {
      arrivalCallback.current?.([group.current.position.x,group.current.position.z]);
    }
  }, [active, arrived, alreadyArrived, observationKey]);
  const observationCallback = useRef(onObservation);
  observationCallback.current = onObservation;
  useEffect(() => {
    const actor = group.current;
    if (active && arrived && actor && observedMinute !== undefined)
      observationCallback.current?.([actor.position.x, actor.position.z]);
  }, [active, arrived, observedMinute, observationKey]);
  useEffect(() => {
    invalidate();
  }, [invalidate, arrived, active]);
  useFrame((state, delta) => {
    const actor = group.current;
    if (!active || !actor || arrived || !route) return;
    const next = route[index.current];
    if (!next) {
      if (Math.hypot(actor.position.x - target[0], actor.position.z - target[1]) <= 0.15) {
        setMoving(false);
        setArrived(true);
        arrivalCallback.current?.([actor.position.x, actor.position.z]);
      }
      return;
    }
    const dx = next[0] - actor.position.x,
      dz = next[1] - actor.position.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 0.001) {
      index.current++;
      onPosition?.([actor.position.x, actor.position.z]);
      state.invalidate();
      return;
    }
    const step = Math.min(distance, Math.min(delta, 0.05) * 1.6);
    const candidate: WalkPoint = [
      actor.position.x + (dx / distance) * step,
      actor.position.z + (dz / distance) * step,
    ];
    const player = playerPosition.current;
    const clear =
      navigation.canWalk(candidate) &&
      (!player ||
        Math.hypot(candidate[0] - player[0], candidate[1] - player[2]) >= 0.8 ||
        Math.hypot(candidate[0] - player[0], candidate[1] - player[2]) >
          Math.hypot(actor.position.x - player[0], actor.position.z - player[2])) &&
      blockers.every(
        (point) =>
          Math.hypot(candidate[0] - point[0], candidate[1] - point[1]) >= 0.8 ||
          Math.hypot(candidate[0] - point[0], candidate[1] - point[1]) >
            Math.hypot(actor.position.x - point[0], actor.position.z - point[1]),
      );
    if (motion.current !== clear) {
      motion.current = clear;
      setMoving(clear);
    }
    if (clear) {
      actor.position.x = candidate[0];
      actor.position.z = candidate[1];
      actor.rotation.y = Math.atan2(dx, dz);
      lastCheckpoint.current = candidate;
      // Only publish waypoint checkpoints; never rerender the provider each frame.
    }
    state.invalidate();
  });
  return (
    <group ref={group} position={[start[0], 0.06, start[1]]}>
      <PopulationNpcBody
        npc={agent.identity}
        moving={active && moving && !arrived}
        activity={arrived ? activity : "idle"}
      />
    </group>
  );
}
