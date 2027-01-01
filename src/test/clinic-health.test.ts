import { describe, expect, it } from "vitest";
import { clinicNeedStatus } from "@/lib/clinic-health";

describe("clinic needs status", () => {
  it("treats high health as good and low health as critical", () => {
    expect(clinicNeedStatus("health", 80)).toBe("healthy");
    expect(clinicNeedStatus("health", 50)).toBe("warning");
    expect(clinicNeedStatus("health", 20)).toBe("critical");
  });

  it("treats low stress as good and high stress as critical", () => {
    expect(clinicNeedStatus("stress", 20)).toBe("healthy");
    expect(clinicNeedStatus("stress", 50)).toBe("warning");
    expect(clinicNeedStatus("stress", 85)).toBe("critical");
  });
});
