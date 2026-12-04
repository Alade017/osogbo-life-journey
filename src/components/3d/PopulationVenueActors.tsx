import { applyPopulationPortalCommand } from "@/game/npc-population-transition";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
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
  type PopulationVenueExecution,
} from "@/game/npc-population-scene";

type Props = {
  slug: string;
  initialPortal?: PopulationScenePortal | null;
  kind: "market" | "workplace" | "ojaObaMarket";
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
      !["work", "shop"].includes(agent.effectiveDecision?.activity ?? ""));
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
      position: [x, z],
      reservedFixtureIds: new Set([reservedFixture]),
      occupiedTargets: [],
      approach: navigation.approach,
    });
  }, [agent, kind, fixtures, x, z, reservedFixture, navigation, leaving]);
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
                ["work", "shop"].includes(latest.effectiveDecision?.activity ?? ""))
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
  if (!execution) return null;
  return (
    <VenueActor
      key={JSON.stringify([agent.identity.id, execution.assignment.fixtureId, execution.activity])}
      agent={agent}
      execution={execution}
      entry={agent.venuePosition ?? entry}
      playerPosition={playerPosition}
      navigation={navigation}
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
}: {
  agent: PopulationAgent;
  execution: PopulationVenueExecution;
  entry: WalkPoint;
  playerPosition: Props["playerPosition"];
  navigation: Props["navigation"];
  onArrive?: ((position: WalkPoint) => void) | undefined;
  onPosition?: ((position: WalkPoint) => void) | undefined;
}) {
  return (
    <VenueRouteActor
      agent={agent}
      entry={entry}
      target={execution.assignment.target}
      routeFor={navigation.route ?? (() => execution.assignment.route)}
      playerPosition={playerPosition}
      navigation={navigation}
      alreadyArrived={execution.startedAt !== null}
      activity={execution.activity === "work" ? "work" : "interact"}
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
  onPosition?: ((position: WalkPoint) => void) | undefined;
  onArrive?: ((position: WalkPoint) => void) | undefined;
}) {
  const group = useRef<Group>(null);
  const index = useRef(0);
  const [arrived, setArrived] = useState(alreadyArrived);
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
  useEffect(() => {
    invalidate();
  }, [invalidate, arrived]);
  useFrame((state, delta) => {
    const actor = group.current;
    if (!actor || arrived || !route) return;
    const next = route[index.current];
    if (!next) {
      if (Math.hypot(actor.position.x - target[0], actor.position.z - target[1]) <= 0.15) {
        setMoving(false);
        setArrived(true);
        onArrive?.([actor.position.x, actor.position.z]);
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
        moving={moving && !arrived}
        activity={arrived ? activity : "idle"}
      />
    </group>
  );
}
