import { describe, expect, it } from "vitest";
import { ELEGANCE_JOB_WORKSTATIONS, workstationForJob } from "@/game/elegance-workstations";
import { eleganceTechHub, hubStations } from "@/game/elegance-tech-hub";

const ELEGANCE_JOBS = [
  "graphic_designer",
  "web_developer",
  "device_repair_assistant",
  "tech_store_assistant",
  "graphic_design_assistant",
  "junior_developer",
  "tech_support_assistant",
  "computer_assistant",
  "computer_instructor",
  "junior_frontend_developer",
  "junior_software_support",
];

describe("Elegance Tech Hub workstations", () => {
  it("maps every tech job to a workstation", () => {
    expect(Object.keys(ELEGANCE_JOB_WORKSTATIONS).sort()).toEqual([...ELEGANCE_JOBS].sort());
    for (const job of ELEGANCE_JOBS) expect(workstationForJob(job)).not.toBeNull();
  });

  it("only points at stations on the hub's showroom or workplace floor", () => {
    const stationIds = new Set(
      [...hubStations.showroom, ...hubStations.workplace].map((station) => station.id),
    );
    for (const stationId of Object.values(ELEGANCE_JOB_WORKSTATIONS)) {
      expect(stationIds.has(stationId), stationId).toBe(true);
    }
  });

  it("returns null for a job without a workstation", () => {
    expect(workstationForJob("not-a-job")).toBeNull();
    expect(eleganceTechHub.slug).toBe("elegance-tech-hub");
  });
});
