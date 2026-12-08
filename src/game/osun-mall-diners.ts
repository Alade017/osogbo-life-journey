import type { WalkPoint } from "./grid-walk-path";
import {
  mallDiningSeats,
  mallFoodCounters,
  mallStopById,
  type MallSeat,
} from "./osun-mall-complex";

/** Seats currently taken by a diner, so two diners never sit on the same chair. */
const claimed = new Set<string>();

/** Pick a free food court seat at random and claim it; null when every seat is taken. */
export function claimDiningSeat(random: () => number): MallSeat | null {
  const free = mallDiningSeats.filter((seat) => !claimed.has(seat.id));
  if (free.length === 0) return null;
  const seat = free[Math.floor(random() * free.length)]!;
  claimed.add(seat.id);
  return seat;
}

export function releaseDiningSeat(seat: MallSeat) {
  claimed.delete(seat.id);
}

export function isDiningSeatClaimed(seat: MallSeat) {
  return claimed.has(seat.id);
}

/** The walkable spot in front of a food counter, where diners queue and pay. */
export function foodCounterApproach(index: number): WalkPoint {
  const counter = mallFoodCounters[index % mallFoodCounters.length]!;
  return [...mallStopById[counter.stop].point] as WalkPoint;
}

export const FOOD_COUNTER_COUNT = mallFoodCounters.length;
