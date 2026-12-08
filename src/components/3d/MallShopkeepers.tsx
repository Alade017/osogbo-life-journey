import { useRef } from "react";
import type { Group } from "three";
import { NpcBody } from "./NpcBody";
import { MALL_LEVELS, type MallLevel } from "@/game/osun-mall-complex";
import { mallShopkeepersOnLevel } from "@/game/osun-mall-shopkeepers";

/** Shop staff standing at their counters on the floor currently shown. */
export function MallShopkeepers({ level }: { level: MallLevel }) {
  return (
    <>
      {mallShopkeepersOnLevel(level).map((keeper) => (
        <MallShopkeeper
          key={keeper.id}
          at={keeper.at}
          y={MALL_LEVELS[level].y}
          facing={keeper.facing}
        />
      ))}
    </>
  );
}

function MallShopkeeper({
  at,
  y,
  facing,
}: {
  at: readonly [number, number];
  y: number;
  facing: number;
}) {
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);
  const leftLeg = useRef<Group>(null);
  const rightLeg = useRef<Group>(null);
  return (
    <group position={[at[0], y + 0.06, at[1]]} rotation={[0, facing, 0]}>
      <NpcBody
        detail="resident"
        leftArm={leftArm}
        rightArm={rightArm}
        leftLeg={leftLeg}
        rightLeg={rightLeg}
      />
    </group>
  );
}
