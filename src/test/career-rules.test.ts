import { describe, expect, it } from "vitest";
import {
  canPromoteCareer,
  careerShiftReadiness,
  careerStepWait,
  isCareerJob,
  nextCareerStep,
  shiftWindowOpen,
  type CareerRank,
} from "@/lib/career-rules";

const second: CareerRank = {
  path_slug: "banking",
  level: 2,
  title: "Customer Service Officer",
  salary: 5000,
  required_shifts: 5,
  required_skill_level: 1,
  steps: ["Review", "Resolve", "Report"],
};
const third: CareerRank = {
  ...second,
  level: 3,
  title: "Branch Supervisor",
  salary: 7000,
  required_shifts: 15,
  required_skill_level: 3,
};

describe("career rules", () => {
  it("permits only the next ordered work step", () => {
    expect([0, 1, 2, 3].map(nextCareerStep)).toEqual([1, 2, 3, null]);
    expect(nextCareerStep(-1)).toBeNull();
    expect(nextCareerStep(1.5)).toBeNull();
  });
  it("requires completed shifts, skill, and one-rank progression", () => {
    expect(canPromoteCareer(1, 5, 1, second)).toBe(true);
    expect(canPromoteCareer(1, 4, 1, second)).toBe(false);
    expect(canPromoteCareer(1, 5, 0, second)).toBe(false);
    expect(canPromoteCareer(1, 15, 3, third)).toBe(false);
    expect(canPromoteCareer(2, 15, 3, third)).toBe(true);
  });
  it("recognizes only the seeded career jobs", () => {
    expect(isCareerJob("career_cedar_banking")).toBe(true);
    expect(isCareerJob("career_meridian_banking")).toBe(true);
    expect(isCareerJob("career_osun_mall_retail")).toBe(true);
    expect(isCareerJob("cedar_bank_teller")).toBe(false);
  });
});

describe("career shift readiness", () => {
  const job = {
    is_available: true,
    shift_start_hour: 8,
    shift_end_hour: 16,
    energy_cost: 10,
    cooldown_minutes: 30,
  };
  const player = { game_time_hour: 8, energy: 10 };
  it("honors the existing server schedule, energy, and cooldown rules", () => {
    expect(careerShiftReadiness(job, player, null, 0).ready).toBe(true);
    expect(careerShiftReadiness(job, { ...player, game_time_hour: 16 }, null, 0).ready).toBe(false);
    expect(careerShiftReadiness(job, { ...player, energy: 9 }, null, 0).ready).toBe(false);
    expect(careerShiftReadiness(job, player, new Date(0).toISOString(), 1000).readyAt).toBe(
      1800000,
    );
  });
  it("does not enable work for invalid server timestamps", () => {
    expect(careerStepWait("invalid", 0)).toBeNull();
    expect(careerStepWait(new Date(1500).toISOString(), 0)).toBe(2);
    expect(careerStepWait(new Date(0).toISOString(), 1000)).toBe(0);
  });
});

describe("shiftWindowOpen", () => {
  it("opens at the start hour and closes at the end hour (end exclusive)", () => {
    expect(shiftWindowOpen(9, 17, 9)).toBe(true);
    expect(shiftWindowOpen(9, 17, 16)).toBe(true);
    expect(shiftWindowOpen(9, 17, 17)).toBe(false);
    expect(shiftWindowOpen(9, 17, 8)).toBe(false);
  });

  it("rejects a non-integer or missing game hour", () => {
    expect(shiftWindowOpen(9, 17, Number.NaN)).toBe(false);
    expect(shiftWindowOpen(9, 17, 10.5)).toBe(false);
  });
});
