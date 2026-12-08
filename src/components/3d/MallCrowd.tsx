import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Group } from "three";
import { PopulationNpcBody } from "./PopulationNpcBody";
import { MALL_LEVELS, routeInMallComplex, type MallLevel } from "@/game/osun-mall-complex";
import {
  MALL_CROWD_COUNT,
  mallCrowdIdentity,
  randomMallSpot,
  seededRandom,
} from "@/game/osun-mall-crowd";
import type { WalkPoint } from "@/game/grid-walk-path";
import { populationSeed } from "@/game/npc-population";

const WALK_SPEED = 1.1;

/** Shoppers who wander the floor shown: walk to a spot, pause, then walk again. */
export function MallCrowd({ level }: { level: MallLevel }) {
  return (
    <>
      {Array.from({ length: MALL_CROWD_COUNT[level] }, (_, index) => (
        <MallShopper key={`${level}-${index}`} level={level} index={index} />
      ))}
    </>
  );
}

function MallShopper({ level, index }: { level: MallLevel; index: number }) {
  const identity = useMemo(() => mallCrowdIdentity(level, index), [level, index]);
  const random = useMemo(() => seededRandom(populationSeed(identity.id)), [identity.id]);
  const start = useMemo<WalkPoint>(() => randomMallSpot(level, random) ?? [0, 0], [level, random]);
  const group = useRef<Group>(null);
  const route = useRef<WalkPoint[]>([]);
  const [moving, setMoving] = useState(false);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    let timer = 0;
    const plan = (delay: number) => {
      timer = window.setTimeout(() => {
        const node = group.current;
        const target = randomMallSpot(level, random);
        const path =
          node && target
            ? routeInMallComplex(level, [node.position.x, node.position.z], target)
            : null;
        if (path?.length) {
          route.current = [...path];
          setMoving(true);
          invalidate();
        } else plan(4000);
      }, delay);
    };
    plan(500 + random() * 3000);
    return () => window.clearTimeout(timer);
  }, [level, random, invalidate]);

  useFrame((frame, delta) => {
    const node = group.current;
    const next = route.current[0];
    if (!node || !next) return;
    const dx = next[0] - node.position.x;
    const dz = next[1] - node.position.z;
    const distance = Math.hypot(dx, dz);
    const step = Math.min(distance, WALK_SPEED * Math.min(delta, 0.1));
    if (distance > 0.0001) {
      node.position.x += (dx / distance) * step;
      node.position.z += (dz / distance) * step;
      node.rotation.y = Math.atan2(dx, dz);
    }
    if (distance <= 0.05) route.current.shift();
    if (route.current.length === 0) {
      setMoving(false);
      window.setTimeout(() => invalidate(), 0);
      scheduleAfterStop();
    }
    frame.invalidate();
  });

  function scheduleAfterStop() {
    window.setTimeout(
      () => {
        const node = group.current;
        const target = randomMallSpot(level, random);
        const path =
          node && target
            ? routeInMallComplex(level, [node.position.x, node.position.z], target)
            : null;
        if (path?.length) {
          route.current = [...path];
          setMoving(true);
        }
        invalidate();
      },
      3000 + random() * 5000,
    );
  }

  return (
    <group ref={group} position={[start[0], MALL_LEVELS[level].y + 0.06, start[1]]}>
      <PopulationNpcBody npc={identity} moving={moving} activity="idle" />
    </group>
  );
}
