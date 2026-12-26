import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { CanvasLabel } from "./CanvasLabel";
import { PopulationNpcBody } from "./PopulationNpcBody";
import type { WalkPoint } from "@/game/grid-walk-path";
import { populationSeed } from "@/game/npc-population";
import {
  MALL_LEVELS,
  mallCinemaSeats,
  mallDiningSeats,
  routeInMallComplex,
  type MallSeat,
} from "@/game/osun-mall-complex";
import { mallCrowdIdentity, randomMallSpot, seededRandom } from "@/game/osun-mall-crowd";
import {
  FOOD_COUNTER_COUNT,
  claimDiningSeat,
  foodCounterApproach,
  releaseDiningSeat,
} from "@/game/osun-mall-diners";

const WALK_SPEED = 1.1;
const DINER_COUNT = 6;

type Phase = "rest" | "queue" | "pay" | "seek" | "sit" | "eat" | "leave";
const activityFor: Record<Phase, string> = {
  rest: "idle",
  queue: "idle",
  pay: "interact",
  seek: "idle",
  sit: "sit",
  eat: "eat",
  leave: "idle",
};

/**
 * Food court diners: queue at a counter, pay, take a free table seat, eat, then leave and come back.
 * `counterPrices` lists each counter's meal price in the order of `mallFoodCounters`.
 */
export function MallDiners({ counterPrices }: { counterPrices: readonly (number | null)[] }) {
  return (
    <>
      {Array.from({ length: DINER_COUNT }, (_, index) => (
        <MallDiner key={index} index={index} counterPrices={counterPrices} />
      ))}
      {/* Cinema viewers stay in their seats for the film. */}
      {mallCinemaSeats.slice(0, 5).map((seat, index) => (
        <SeatedViewer key={seat.id} seat={seat} index={index} />
      ))}
    </>
  );
}

function SeatedViewer({ seat, index }: { seat: MallSeat; index: number }) {
  return (
    <group
      position={[seat.point[0], MALL_LEVELS[1].y + 0.06, seat.point[1]]}
      rotation={[0, seat.facing, 0]}
    >
      <PopulationNpcBody npc={mallCrowdIdentity(1, 200 + index)} moving={false} activity="sit" />
    </group>
  );
}

function formatPrice(price: number) {
  return `Paid ₦${price.toLocaleString("en-NG")}`;
}

function MallDiner({
  index,
  counterPrices,
}: {
  index: number;
  counterPrices: readonly (number | null)[];
}) {
  const identity = useMemo(() => mallCrowdIdentity(1, 100 + index), [index]);
  const random = useMemo(() => seededRandom(populationSeed(identity.id)), [identity.id]);
  const start = useMemo<WalkPoint>(() => randomMallSpot(1, random) ?? [0, 0], [random]);
  const pricesRef = useRef(counterPrices);
  pricesRef.current = counterPrices;
  const group = useRef<Group>(null);
  const [phase, setPhase] = useState<Phase>("rest");
  const [moving, setMoving] = useState(false);
  const [paid, setPaid] = useState<string | null>(null);
  const machine = useRef({
    phase: "rest" as Phase,
    until: 0,
    clock: 0,
    route: [] as WalkPoint[],
    seat: null as MallSeat | null,
    facing: 0,
    counter: 0,
  });

  useEffect(() => {
    const m = machine.current;
    return () => {
      if (m.seat) releaseDiningSeat(m.seat);
    };
  }, []);

  function enter(next: Phase, seconds: number) {
    const m = machine.current;
    m.phase = next;
    m.until = m.clock + seconds;
    setPhase(next);
  }

  function walkTo(target: WalkPoint, next: Phase) {
    const node = group.current;
    if (!node) return false;
    const path = routeInMallComplex(1, [node.position.x, node.position.z], target);
    if (!path?.length) return false;
    const m = machine.current;
    m.route = [...path];
    m.phase = next;
    setPhase(next);
    setMoving(true);
    return true;
  }

  function startLeave() {
    const target = randomMallSpot(1, random);
    if (!(target && walkTo(target, "leave"))) enter("rest", 3);
  }

  function startSeek() {
    const m = machine.current;
    const seat = claimDiningSeat(random);
    if (!seat) return startLeave();
    m.seat = seat;
    m.facing = seat.facing;
    if (!walkTo(seat.point, "seek")) {
      releaseDiningSeat(seat);
      m.seat = null;
      startLeave();
    }
  }

  function startQueue() {
    const m = machine.current;
    m.counter = Math.floor(random() * FOOD_COUNTER_COUNT);
    const approach = foodCounterApproach(m.counter);
    const target: WalkPoint = [approach[0] + (random() - 0.5) * 0.8, approach[1]];
    if (!walkTo(target, "queue")) enter("rest", 4);
  }

  function arrive() {
    const node = group.current;
    const m = machine.current;
    setMoving(false);
    if (m.phase === "queue") {
      const price = pricesRef.current[m.counter];
      setPaid(price ? formatPrice(price) : "Paid");
      enter("pay", 3.2);
    } else if (m.phase === "seek") {
      if (node) node.rotation.y = m.facing;
      enter("sit", 1.2);
    } else if (m.phase === "leave") {
      enter("rest", 4 + random() * 5);
    }
  }

  function timeout() {
    const m = machine.current;
    switch (m.phase) {
      case "rest":
        return startQueue();
      case "pay":
        setPaid(null);
        return startSeek();
      case "sit":
        return enter("eat", 18 + random() * 12);
      case "eat":
        if (m.seat) releaseDiningSeat(m.seat);
        m.seat = null;
        return startLeave();
      default:
        return undefined;
    }
  }

  useFrame((frame, delta) => {
    const node = group.current;
    if (!node) return;
    const m = machine.current;
    const step = Math.min(delta, 0.1);
    m.clock += step;
    const next = m.route[0];
    if (next) {
      const dx = next[0] - node.position.x;
      const dz = next[1] - node.position.z;
      const distance = Math.hypot(dx, dz);
      const advance = Math.min(distance, WALK_SPEED * step);
      if (distance > 0.0001) {
        node.position.x += (dx / distance) * advance;
        node.position.z += (dz / distance) * advance;
        node.rotation.y = Math.atan2(dx, dz);
      }
      if (distance <= 0.05) m.route.shift();
      if (m.route.length === 0) arrive();
    } else if (m.clock >= m.until) {
      timeout();
    }
    frame.invalidate();
  });

  return (
    <group ref={group} position={[start[0], MALL_LEVELS[1].y + 0.06, start[1]]}>
      <PopulationNpcBody npc={identity} moving={moving} activity={activityFor[phase]} />
      {paid && <CanvasLabel text={paid} position={[0, 2.35, 0]} fontSize={0.42} color="#ffe9a8" />}
    </group>
  );
}

export const FOOD_COURT_SEAT_COUNT = mallDiningSeats.length;
