import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { useNpcPopulation } from "@/components/game/NpcPopulationProvider";
import { PopulationNpcBody } from "./PopulationNpcBody";
import { bukaDoors, bukaStops, routeInBuka } from "@/game/buka-compound";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  confirmBukaPopulationDoorCrossing,
  confirmBukaPopulationPosition,
  startBukaPopulationVisit,
} from "@/game/npc-population-buka";

const speed = 1.35;
const distance = (a: WalkPoint, b: WalkPoint) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** One local-zone resident pilot. It follows the authored forecourt door and hall
 * dining approach; it does not create a road journey or touch player economy.
 */
export function BukaPopulationActor() {
  const population = useNpcPopulation();
  const runtime = population?.runtime;
  const dispatch = population?.dispatch;

  useEffect(() => {
    if (!runtime || !dispatch || runtime.agents.some((agent) => agent.bukaVisit)) return;
    const candidate = runtime.agents.find(
      (agent) =>
        agent.identity.source === "generated" &&
        agent.identity.homeDistrictId === "olaiya" &&
        agent.reaction === "routine" &&
        agent.effectiveDecision?.activity === "eat",
    );
    if (candidate) dispatch((current) => startBukaPopulationVisit(current, candidate.identity.id));
  }, [runtime, dispatch]);

  const agent = runtime?.agents.find((item) => item.bukaVisit);
  const visit = agent?.bukaVisit;
  const target: WalkPoint | null = visit
    ? visit.area === "forecourt"
      ? bukaDoors.entrance.fromPoint
      : visit.area === "hall"
        ? (bukaStops.hall.find((stop) => stop.id === "shared")?.approach ?? null)
        : null
    : null;
  const route = useMemo(
    () => visit && target ? routeInBuka(visit.area, visit.position, target) : null,
    [visit?.area, visit?.position[0], visit?.position[1], target?.[0], target?.[1]],
  );
  const routeKey = visit
    ? `${agent?.identity.id}:${visit.area}:${visit.position[0]}:${visit.position[1]}`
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

  const destinationKey = visit && target
    ? `${agent?.identity.id}:${visit.area}:${target[0]}:${target[1]}`
    : "";

  useFrame((state, delta) => {
    const actor = group.current;
    if (!actor || !visit || !route?.length || !target || !agent || arrivedKey.current === destinationKey) return;
    if (distance(position.current, target) <= 0.15) {
      arrivedKey.current = destinationKey;
      if (visit.area === "forecourt") {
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
      } else {
        dispatch?.((current) =>
          confirmBukaPopulationPosition(current, agent.identity.id, visit.area, target),
        );
      }
      state.invalidate();
      return;
    }
    const next = route[index.current];
    if (!next) return;
    const current: WalkPoint = [actor.position.x, actor.position.z];
    const remaining = distance(current, next);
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
    actor.position.x += (dx / remaining) * step;
    actor.position.z += (dz / remaining) * step;
    actor.rotation.y = Math.atan2(dx, dz);
    position.current = [actor.position.x, actor.position.z];
    state.invalidate();
  });

  if (!agent || !visit) return null;
  return (
    <group ref={group} position={[visit.position[0], 0.06, visit.position[1]]}>
      <PopulationNpcBody npc={agent.identity} moving={!!route && distance(visit.position, target ?? visit.position) > 0.15} activity="idle" />
    </group>
  );
}
