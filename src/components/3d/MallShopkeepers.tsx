import { useMemo } from "react";
import { PopulationNpcBody } from "./PopulationNpcBody";
import { MALL_LEVELS, type MallLevel } from "@/game/osun-mall-complex";
import { mallShopkeepersOnLevel, mallStaffIdentity } from "@/game/osun-mall-shopkeepers";

/** Shop staff standing at their counters on the floor currently shown. */
export function MallShopkeepers({ level }: { level: MallLevel }) {
  return (
    <>
      {mallShopkeepersOnLevel(level).map((keeper) => (
        <MallShopkeeper
          key={keeper.id}
          keeperId={keeper.id}
          shop={keeper.shop}
          at={keeper.at}
          y={MALL_LEVELS[level].y}
          facing={keeper.facing}
        />
      ))}
    </>
  );
}

function MallShopkeeper({
  keeperId,
  shop,
  at,
  y,
  facing,
}: {
  keeperId: string;
  shop: string;
  at: readonly [number, number];
  y: number;
  facing: number;
}) {
  const identity = useMemo(() => mallStaffIdentity({ id: keeperId, shop }), [keeperId, shop]);
  return (
    <group position={[at[0], y + 0.06, at[1]]} rotation={[0, facing, 0]}>
      <PopulationNpcBody npc={identity} moving={false} activity="idle" />
    </group>
  );
}
