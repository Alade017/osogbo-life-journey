import { describe, expect, it } from "vitest";
import { canWalkInMallComplex, mallDiningSeats } from "@/game/osun-mall-complex";
import {
  FOOD_COUNTER_COUNT,
  claimDiningSeat,
  foodCounterApproach,
  isDiningSeatClaimed,
  releaseDiningSeat,
} from "@/game/osun-mall-diners";

describe("food court diners", () => {
  it("never seats two diners on the same chair", () => {
    const random = () => 0;
    const taken = [];
    for (let i = 0; i < mallDiningSeats.length; i++) {
      const seat = claimDiningSeat(random);
      expect(seat).not.toBeNull();
      expect(taken).not.toContain(seat!.id);
      taken.push(seat!.id);
    }
    expect(claimDiningSeat(random)).toBeNull();
    for (const id of taken) {
      const seat = mallDiningSeats.find((item) => item.id === id)!;
      releaseDiningSeat(seat);
      expect(isDiningSeatClaimed(seat)).toBe(false);
    }
  });

  it("queues every counter from a walkable spot", () => {
    for (let index = 0; index < FOOD_COUNTER_COUNT; index++) {
      expect(canWalkInMallComplex(1, foodCounterApproach(index))).toBe(true);
    }
  });
});
