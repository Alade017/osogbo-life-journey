import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Group } from "three";
import { useNpcPopulation } from "@/components/game/NpcPopulationProvider";
import { useOptionalGameTime } from "@/components/game/GameTimeProvider";
import { PopulationNpcBody } from "./PopulationNpcBody";
import { fuelMartVisitLegs, observeFuelMartTakeawayMeal, recordFuelMartCheckpoint } from "@/game/npc-population-fuel-mart";
import type { PopulationAgent } from "@/game/npc-population-runtime";
import type { PopulationFoodShopAccess } from "@/game/npc-population-food-catalogue";

export function FuelMartPopulationActor({ agent, access, playerPosition, playerInside, playerCrossing, onDoor }: {
  agent: PopulationAgent;
  access: PopulationFoodShopAccess | null;
  playerPosition: RefObject<readonly [number, number, number]>;
  playerInside: boolean;
  playerCrossing: boolean;
  onDoor: (open: boolean) => void;
}) {
  const population = useNpcPopulation();
  const clock = useOptionalGameTime();
  const ready = clock?.ready === true && !clock.simulation.paused;
  const legs = useMemo(fuelMartVisitLegs, []);
  const visit = agent.fuelMartVisit;
  const leg = visit && legs?.[visit.leg];
  const group = useRef<Group>(null);
  const pending = useRef("");
  const doorElapsed = useRef(0);
  const [moving, setMoving] = useState(false);
  const movingRef = useRef(false);
  const invalidate = useThree((state) => state.invalidate);
  const doorRequested = !!leg && leg.kind === "door" && ready && !playerCrossing;
  useEffect(() => {
    doorElapsed.current = 0;
    onDoor(doorRequested);
    invalidate();
    return () => onDoor(false);
  }, [doorRequested, onDoor, invalidate]);
  useEffect(() => { invalidate(); }, [invalidate, visit, ready, playerCrossing]);
  useEffect(() => {
    const runtime = population?.runtime;
    if (!ready || !runtime || !visit?.takingMeal) return;
    const minute = (runtime.time.day - 1) * 1440 + runtime.time.hour * 60 + runtime.time.minute;
    const player = playerPosition.current;
    const stationAvailable = !playerCrossing && (!player ||
      Math.hypot(visit.position[0] - player[0], visit.position[1] - player[2]) >= 0.8);
    population?.dispatch((current) =>
      observeFuelMartTakeawayMeal(current, agent.identity.id, visit.decisionMinute, minute, stationAvailable),
    );
  }, [
    agent.identity.id,
    population?.runtime?.time.day,
    population?.runtime?.time.hour,
    population?.runtime?.time.minute,
    population?.dispatch,
    playerPosition,
    playerCrossing,
    ready,
    visit?.takingMeal,
    visit?.decisionMinute,
    visit?.position[0],
    visit?.position[1],
  ]);
  useFrame((state, delta) => {
    const node = group.current;
    if (!node || !visit || !leg || !ready || visit.takingMeal) return;
    const key = visit.leg + ":" + visit.waypoint;
    if (pending.current === key) return;
    const target = leg.route[visit.waypoint];
    if (!target) return;
    if (leg.kind === "door") {
      if (!doorRequested) { doorElapsed.current = 0; return; }
      doorElapsed.current += Math.min(delta, 0.05);
      if (doorElapsed.current < 0.35) { state.invalidate(); return; }
    }
    const dx = target[0] - node.position.x, dz = target[1] - node.position.z;
    const distance = Math.hypot(dx,dz);
    const step = Math.min(distance, Math.min(delta, 0.05)*1.6);
    const x = distance > 0 ? node.position.x + dx/distance*step : node.position.x;
    const z = distance > 0 ? node.position.z + dz/distance*step : node.position.z;
    const player = playerPosition.current;
    const clear = !player || Math.hypot(x-player[0],z-player[2]) >= 0.8 ||
      Math.hypot(x-player[0],z-player[2]) > Math.hypot(node.position.x-player[0],node.position.z-player[2]);
    if (movingRef.current !== (clear && distance > 0.001)) {
      movingRef.current = clear && distance > 0.001; setMoving(movingRef.current);
    }
    if (clear) {
      node.position.x=x; node.position.z=z;
      if (distance > 0.001) node.rotation.y=Math.atan2(dx,dz);
      node.visible = playerInside ? z < -4 : z >= -4;
      if (distance <= step + 0.001) {
        pending.current=key;
        population?.dispatch((current) => recordFuelMartCheckpoint(current, agent.identity.id,
          visit.decisionMinute,visit.leg,visit.waypoint,[x,z],doorRequested,access,population.foodCatalogue ?? []));
      }
    }
    state.invalidate();
  });
  const [start] = useState(() => visit?.position ?? [0,0]);
  if (!visit || !leg) return null;
  return <group ref={group} position={[start[0],0.06,start[1]]} visible={playerInside ? start[1] < -4 : start[1] >= -4}>
    <PopulationNpcBody npc={agent.identity} moving={ready && moving && !visit.takingMeal} activity={visit.takingMeal ? "eat" : "idle"} />
  </group>;
}
