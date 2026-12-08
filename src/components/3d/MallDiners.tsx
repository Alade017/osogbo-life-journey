import { useMemo } from "react";
import { PopulationNpcBody } from "./PopulationNpcBody";
import { MALL_LEVELS, mallCinemaSeats, mallDiningSeats } from "@/game/osun-mall-complex";
import { mallCrowdIdentity } from "@/game/osun-mall-crowd";

/** Shoppers seated at every other food court table, eating while the mall is open. */
export function MallDiners() {
  const seats = useMemo(() => mallDiningSeats.filter((_, index) => index % 2 === 0), []);
  return (
    <>
      {seats.map((seat, index) => (
        <group
          key={seat.id}
          position={[seat.point[0], MALL_LEVELS[1].y + 0.06, seat.point[1]]}
          rotation={[0, seat.facing, 0]}
        >
          <PopulationNpcBody
            npc={mallCrowdIdentity(1, 100 + index)}
            moving={false}
            activity="sit"
          />
        </group>
      ))}
      {mallCinemaSeats.slice(0, 5).map((seat, index) => (
        <group
          key={seat.id}
          position={[seat.point[0], MALL_LEVELS[1].y + 0.06, seat.point[1]]}
          rotation={[0, seat.facing, 0]}
        >
          <PopulationNpcBody
            npc={mallCrowdIdentity(1, 200 + index)}
            moving={false}
            activity="sit"
          />
        </group>
      ))}
    </>
  );
}
