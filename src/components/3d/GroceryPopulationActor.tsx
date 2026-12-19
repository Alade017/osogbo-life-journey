import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Group } from "three";
import { useNpcPopulation } from "@/components/game/NpcPopulationProvider";
import { useOptionalGameTime } from "@/components/game/GameTimeProvider";
import { PopulationNpcBody } from "./PopulationNpcBody";
import {
  groceryVisitLegs,
  compareGroceryQueueOrder,
  groceryCheckoutOwner,
  groceryQueuePositionClear,
  groceryQueueBlockers,
  initializeGroceryVisit,
  recordGroceryVisitCheckpoint,
  type GroceryVenueKind,
} from "@/game/npc-population-grocery-visit";
import { populationFoodFacilities } from "@/game/npc-population-food";
import { mallGroceryAccess, fishMarketGroceryAccess } from "@/game/npc-population-grocery-venues";
import type { WalkPoint } from "@/game/grid-walk-path";

/** One resident actor; the venue wrapper mounts one for each active grocery visit. */
function GroceryPopulationResidentActor({
  kind,
  npcId,
  locationId,
  player,
  blockers,
  livePositions,
  inside = true,
  doorAvailable = true,
}: {
  kind: GroceryVenueKind;
  npcId: string;
  locationId: string;
  player: () => WalkPoint;
  blockers?: () => readonly WalkPoint[];
  livePositions: MutableRefObject<Map<string, WalkPoint>>;
  inside?: boolean;
  doorAvailable?: boolean;
}) {
  const population = useNpcPopulation(),
    clock = useOptionalGameTime();
  const ready = clock?.ready === true && !clock.simulation.paused;
  const active = population?.isActive,
    rows = population?.foodCatalogue,
    dispatch = population?.dispatch;
  const slug = kind === "mall" ? "osun-mall" : "fish-market";
  const access = useMemo(() => {
    if (!active || !rows) return null;
    const facility = populationFoodFacilities(active).find(
      (f) => f.destination.locationSlug === slug,
    );
    return facility
      ? (kind === "mall" ? mallGroceryAccess : fishMarketGroceryAccess)(facility, locationId, rows)
      : null;
  }, [active, rows, slug, kind, locationId]);
  const agent = population?.runtime?.agents.find((a) => a.identity.id === npcId);

  const group = useRef<Group>(null),
    pending = useRef(""),
    lastIdentity = useRef("");
  const [moving, setMoving] = useState(false),
    motion = useRef(false);
  const invalidate = useThree((s) => s.invalidate);
  const legs = useMemo(() => groceryVisitLegs(kind), [kind]);
  const visit = agent?.groceryVisit;
  useEffect(() => {
    invalidate();
  }, [invalidate, visit, ready, doorAvailable, inside]);
  useFrame((frame, delta) => {
    const node = group.current,
      leg = visit && legs?.[visit.leg],
      target = visit && leg?.route[visit.waypoint];
    if (!node || !agent || !visit || !leg || !target || !ready) return;
    const identity = agent.identity.id + ":" + visit.decisionMinute;
    if (lastIdentity.current !== identity) {
      lastIdentity.current = identity;
      pending.current = "";
      node.position.set(visit.position[0], 0.06, visit.position[1]);
    }
    livePositions.current.set(npcId, [node.position.x, node.position.z]);
    const owner = population?.runtime ? groceryCheckoutOwner(population.runtime, kind) : null;
    const key = visit.leg + ":" + visit.waypoint + ":" + owner;
    if (pending.current === key) return;
    if (leg.kind === "door" && !doorAvailable) {
      frame.invalidate();
      return;
    }
    const dx = target[0] - node.position.x,
      dz = target[1] - node.position.z,
      d = Math.hypot(dx, dz),
      step = Math.min(d, Math.min(delta, 0.05) * 1.6);
    const x = d ? node.position.x + (dx / d) * step : node.position.x,
      z = d ? node.position.z + (dz / d) * step : node.position.z;
    const otherResidents = groceryQueueBlockers(
      { npcId, visit },
      population?.runtime?.agents
        .filter((other) => other.identity.id !== npcId && other.groceryVisit?.kind === kind)
        .map((other) => ({
          npcId: other.identity.id,
          visit: other.groceryVisit!,
          position: livePositions.current.get(other.identity.id) ?? other.groceryVisit!.position,
        })) ?? [],
    );
    const playerClear = [player(), ...(blockers?.() ?? [])].every(
      (p) =>
        Math.hypot(x - p[0], z - p[1]) >= 0.8 ||
        Math.hypot(x - p[0], z - p[1]) > Math.hypot(node.position.x - p[0], node.position.z - p[1]),
    );
    const queueClear = groceryQueuePositionClear(
      [x, z],
      [node.position.x, node.position.z],
      otherResidents,
    );
    const clear = playerClear && queueClear;
    if (motion.current !== (clear && d > 0.001)) {
      motion.current = clear && d > 0.001;
      setMoving(motion.current);
    }
    if (clear) {
      node.position.x = x;
      node.position.z = z;
      if (d > 0.001) node.rotation.y = Math.atan2(dx, dz);
      node.visible = kind === "mall" || (inside ? z < 6 : z >= 6);
      if (d <= step + 0.001) {
        pending.current = key;
        dispatch?.((s) =>
          recordGroceryVisitCheckpoint(
            s,
            agent.identity.id,
            visit,
            [x, z],
            doorAvailable,
            access,
            rows ?? [],
          ),
        );
      }
    }
    frame.invalidate();
  });
  useEffect(() => () => { livePositions.current.delete(npcId); }, [livePositions, npcId]);
  if (!agent || !visit) return null;
  return (
    <group ref={group} position={[visit.position[0], 0.06, visit.position[1]]}>
      <PopulationNpcBody npc={agent.identity} moving={ready && moving} activity="idle" />
    </group>
  );
}


/** Coordinates visit creation once and renders every active shopper independently. */
export function GroceryPopulationActor(props: {
  kind: GroceryVenueKind;
  locationId: string;
  player: () => WalkPoint;
  blockers?: () => readonly WalkPoint[];
  inside?: boolean;
  doorAvailable?: boolean;
}) {
  const population = useNpcPopulation();
  const clock = useOptionalGameTime();
  const ready = clock?.ready === true && !clock.simulation.paused;
  const active = population?.isActive;
  const rows = population?.foodCatalogue;
  const roads = population?.roadAccess;
  const dispatch = population?.dispatch;
  const slug = props.kind === "mall" ? "osun-mall" : "fish-market";
  const access = useMemo(() => {
    if (!active || !rows) return null;
    const facility = populationFoodFacilities(active).find((f) => f.destination.locationSlug === slug);
    return facility
      ? (props.kind === "mall" ? mallGroceryAccess : fishMarketGroceryAccess)(facility, props.locationId, rows)
      : null;
  }, [active, rows, slug, props.kind, props.locationId]);
  const livePositions = useRef(new Map<string, WalkPoint>());
  const visitAgents = (population?.runtime?.agents.filter(
    (agent) =>
      agent.groceryVisit?.kind === props.kind &&
      agent.location?.endpoint.destination.locationSlug === slug,
  ) ?? []).sort((a, b) =>
    compareGroceryQueueOrder(
      { ...a.groceryVisit!, npcId: a.identity.id },
      { ...b.groceryVisit!, npcId: b.identity.id },
    ),
  );
  const visitIds = visitAgents.map((agent) => agent.identity.id);
  // Seed every active shopper before frame callbacks begin; otherwise the first
  // actor mounted could move before its neighbours have published live positions.
  useEffect(() => {
    for (const agent of visitAgents) {
      const visit = agent.groceryVisit;
      if (visit && !livePositions.current.has(agent.identity.id))
        livePositions.current.set(agent.identity.id, visit.position);
    }
  }, [visitAgents, livePositions]);
  const playerPosition = useRef(props.player);
  useEffect(() => {
    playerPosition.current = props.player;
  }, [props.player]);
  useEffect(() => {
    if (!ready || !access || !rows || !roads || !active || !dispatch || props.doorAvailable === false)
      return;
    const attempt = () => dispatch((state) =>
      initializeGroceryVisit(state, props.kind, access, rows, roads, active, playerPosition.current()),
    );
    attempt();
    const timer = window.setInterval(attempt, 1000);
    return () => window.clearInterval(timer);
  }, [ready, access, rows, roads, active, dispatch, props.kind, props.doorAvailable]);
  return <>{visitIds.map((npcId) => (
    <GroceryPopulationResidentActor key={npcId} {...props} livePositions={livePositions} npcId={npcId} />
  ))}</>;
}
