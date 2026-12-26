import { describe, expect, it } from "vitest";
import { resolveWorkplaceLandmark, workplaceMapHref } from "@/components/map/map-location-links";

describe("workplace map routing", () => {
  it("encodes the workplace slug without adding a travel command", () => {
    expect(workplaceMapHref("cedar-bank")).toBe("/map?workplace=cedar-bank");
  });
  it("selects only an available, exact registry match", () => {
    const bank = { id: "cedar-bank" };
    expect(resolveWorkplaceLandmark("cedar-bank", [bank], ["cedar-bank"])).toBe(bank);
    expect(resolveWorkplaceLandmark("cedar-bank", [bank], [])).toBeNull();
    expect(resolveWorkplaceLandmark("unknown", [bank], ["cedar-bank"])).toBeNull();
  });
  it("does not guess between ambiguous district markers", () => {
    // Both pins map to city-centre, and neither is the slug itself, so the resolver must return null.
    const candidates = [{ id: "olaiya-junction" }, { id: "olaiya-central" }];
    expect(
      resolveWorkplaceLandmark(
        "city-centre",
        candidates,
        candidates.map((item) => item.id),
      ),
    ).toBeNull();
  });
});
