import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Group } from "three";
import { useNpcPopulation } from "@/components/game/NpcPopulationProvider";
import { useOptionalGameTime } from "@/components/game/GameTimeProvider";
import { PopulationNpcBody } from "./PopulationNpcBody";
import {
  groceryVisitLegs,
  initializeGroceryVisit,
  recordGroceryVisitCheckpoint,
  type GroceryVenueKind,
} from "@/game/npc-population-grocery-visit";
import { populationFoodFacilities } from "@/game/npc-population-food";
import { mallGroceryAccess, fishMarketGroceryAccess } from "@/game/npc-population-grocery-venues";
import type { WalkPoint } from "@/game/grid-walk-path";

/** One independent actor; the mounted scene provides actual player/crowd positions. */
export function GroceryPopulationActor({
  kind,
  locationId,
  player,
  blockers,
  inside = true,
  doorAvailable = true,
  floor = 0,
}: {
  kind: GroceryVenueKind;
  locationId: string;
  player: () => WalkPoint;
  blockers?: () => readonly WalkPoint[];
  inside?: boolean;
  doorAvailable?: boolean;
  /** Floor the venue is currently showing; multi-level legs are drawn only on that floor. */
  floor?: number;
}) {
  const population = useNpcPopulation(),
    clock = useOptionalGameTime();
  const ready = clock?.ready === true && !clock.simulation.paused;
  const active = population?.isActive,
    rows = population?.foodCatalogue,
    roads = population?.roadAccess,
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
  const agent = population?.runtime?.agents.find(
    (a) => a.groceryVisit?.kind === kind && a.location?.endpoint.destination.locationSlug === slug,
  );
  useEffect(() => {
    if (!ready || !access || !rows || !roads || !active || !dispatch || agent || !doorAvailable)
      return;
    const attempt = () =>
      dispatch((s) => initializeGroceryVisit(s, kind, access, rows, roads, active, player()));
    attempt();
    const timer = window.setInterval(attempt, 1000);
    return () => window.clearInterval(timer);
  }, [ready, access, rows, roads, active, dispatch, agent, kind, player, doorAvailable]);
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
  }, [invalidate, visit, ready, doorAvailable, inside, floor]);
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
    const key = visit.leg + ":" + visit.waypoint;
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
    const clear = [player(), ...(blockers?.() ?? [])].every(
      (p) =>
        Math.hypot(x - p[0], z - p[1]) >= 0.8 ||
        Math.hypot(x - p[0], z - p[1]) > Math.hypot(node.position.x - p[0], node.position.z - p[1]),
    );
    if (motion.current !== (clear && d > 0.001)) {
      motion.current = clear && d > 0.001;
      setMoving(motion.current);
    }
    if (clear) {
      node.position.x = x;
      node.position.z = z;
      if (d > 0.001) node.rotation.y = Math.atan2(dx, dz);
      node.visible = kind === "mall" ? (leg.level ?? 0) === floor : inside ? z < 6 : z >= 6;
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
  if (!agent || !visit) return null;
  return (
    <group ref={group} position={[visit.position[0], 0.06, visit.position[1]]}>
      <PopulationNpcBody npc={agent.identity} moving={ready && moving} activity="idle" />
    </group>
  );
}
