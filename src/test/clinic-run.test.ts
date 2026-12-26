import { describe, expect, it } from "vitest";
import { isClinicOutside } from "@/game/clinic-navigation";

describe("clinic running", () => {
  it("counts the grounds beyond the clinic walls as outside", () => {
    expect(isClinicOutside([0, 30])).toBe(true);
    expect(isClinicOutside([-40, 0])).toBe(true);
  });

  it("keeps points under the clinic roof inside, including the entrance", () => {
    expect(isClinicOutside([0, 0])).toBe(false);
    expect(isClinicOutside([4, 17])).toBe(false);
    expect(isClinicOutside([-22, -18])).toBe(false);
  });

  it("never treats a non-finite position as outside", () => {
    expect(isClinicOutside([Number.NaN, 0])).toBe(false);
  });
});
