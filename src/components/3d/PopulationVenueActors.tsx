import { purchaseAtOjaObaGroceryStall } from "@/game/npc-population-grocery";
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
import {
  samePopulationScene,
  planPopulationVenueExecution,
  observePopulationVenueActivity,
  type PopulationVenueExecution,
} from "@/game/npc-population-scene";

type Props = {
  slug: string;
  groceryLocationId?: string | undefined;
  initialPortal?: PopulationScenePortal | null;
  kind: "market" | "workplace" | "ojaObaMarket" | "food";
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

/** One bounded pilot actor, only for a centrally confirmed venue owner.
 * The local renderer never claims arrival at an unverified world entrance.
 */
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
}: Props) {
  const population = useNpcPopulation();
  const runtime = population?.runtime;
  const dispatch = population?.dispatch;
  const isActive = population?.isActive;
  const characterId = runtime?.characterId;
  // Initialize on a real mounted scene only. Retry when the player clears the doorway.
  useEffect(() => {
    if (!initialPortal || !dispatch || !isActive || !characterId) return;
    const attempt = () => {
      const p = playerPosition.current;
      dispatch((current) =>
        initializePopulationVenue(current, {
          portal: initialPortal,
          kind,
          fixtures,
          navigation,
          isActive,
          occupied: p ? [[p[0], p[2]]] : [],
          reservedFixtureIds: new Set([reservedFixture]),
        }),
      );
    };
    attempt();
    const timer = window.setInterval(attempt, 1000);
    return () => window.clearInterval(timer);
  }, [
    initialPortal,
    dispatch,
    isActive,
    characterId,
    kind,
    fixtures,
    navigation,
    playerPosition,
    reservedFixture,
  ]);
  const agent = runtime?.agents.find(
    (item) =>
      item.location &&
      !item.location.journey &&
      item.location.endpoint.destination.kind === "venue" &&
      item.location.endpoint.destination.locationSlug === slug,
  );
  const leaving =
    !!agent?.location &&
    !!initialPortal &&
    samePopulationScene(agent.location.endpoint.destination, initialPortal.interior) &&
    (!agent.destination ||
      !samePopulationScene(agent.destination, initialPortal.interior) ||
      !["work", "shop", "eat"].includes(agent.effectiveDecision?.activity ?? ""));
  const [x, z] = entry;
  const execution = useMemo(() => {
    if (!agent?.location || !navigation.canWalk([x, z])) return null;
    if (leaving) return null;
    if (agent.venueExecution) return agent.venueExecution;
    return planPopulationVenueExecution({
      agent,
      scene: agent.location.endpoint.destination,
      sceneKind: kind,
      fixtures,
      position: agent.venuePosition ?? [x, z],
      reservedFixtureIds: new Set([reservedFixture]),
      occupiedTargets: [],
      approach: navigation.approach,
    });
  }, [agent, kind, fixtures, x, z, reservedFixture, navigation, leaving]);
  useEffect(() => {
    if (!execution || !agent || agent.venueExecution || !dispatch) return;
    dispatch((current) => {
      const latest = current.agents.find((item) => item.identity.id === agent.identity.id);
      if (!latest?.location || latest.venueExecution || latest.location.journey ||
          !latest.destination || !samePopulationScene(latest.destination, execution.scene) ||
          !samePopulationScene(latest.location.endpoint.destination, execution.scene) ||
          latest.effectiveDecision?.activity !== execution.activity ||
          latest.effectiveDecision.startedAt !== execution.decisionMinute) return current;
      return { ...current, agents: current.agents.map((item) => item === latest
        ? { ...item, venueExecution: execution } : item) };
    });
  }, [agent, dispatch, execution]);
  if (!agent?.location) return null;
  const scene = agent.location.endpoint.destination;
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
        onPosition={checkpoint}
        onArrive={(position) =>
          dispatch?.((current) => {
            const latest = current.agents.find((item) => item.identity.id === agent.identity.id);
            if (
              !latest ||
              (latest.destination &&
                samePopulationScene(latest.destination, initialPortal.interior) &&
                ["work", "shop", "eat"].includes(latest.effectiveDecision?.activity ?? ""))
            )
              return current;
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
  if (!execution || !agent.venueExecution) return null;
  return (
    <VenueActor
      key={JSON.stringify([agent.identity.id, execution.assignment.fixtureId, execution.activity, agent.effectiveDecision?.startedAt])}
      agent={agent}
      execution={execution}
      entry={agent.venuePosition ?? entry}
      playerPosition={playerPosition}
      navigation={navigation}
      foodAccess={foodAccess}
      groceryLocationId={groceryLocationId}
      stationAvailable={isActive?.(slug) === true && execution.assignment.fixtureId !== reservedFixture && fixtures.some((fixture) => fixture.id === execution.assignment.fixtureId)}
      onPosition={checkpoint}
      onArrive={(position) =>
        dispatch?.((current) =>
          recordPopulationVenueArrival(
            current,
            execution,
            position,
            execution.assignment.fixtureId !== reservedFixture,
          ),
        )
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
  onArrive,
  onPosition,
  stationAvailable = true,
  foodAccess,
  groceryLocationId,
}: {
  agent: PopulationAgent;
  execution: PopulationVenueExecution;
  stationAvailable?: boolean;
  groceryLocationId?: string | undefined;
  foodAccess?: PopulationFoodShopAccess | null | undefined;
  entry: WalkPoint;
  playerPosition: Props["playerPosition"];
  navigation: Props["navigation"];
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
          if (execution.activity === "shop" && groceryLocationId && population?.foodCatalogue) {
            const purchased = purchaseAtOjaObaGroceryStall(current, execution, groceryLocationId,
              population.foodCatalogue, position, available, observedMinute);
            return observePopulationVenueActivity(purchased, execution, {
              session, minute: observedMinute, position, stationAvailable: available,
            });
          }
          return observePopulationVenueActivity(current, execution, {
            session, minute: observedMinute, position, stationAvailable: available,
          });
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
          Math.hypot(actor.position.x - player[0], actor.position.z - player[2]));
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
