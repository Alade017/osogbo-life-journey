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
    const candidates = [{ id: "mosque-square" }, { id: "oja-oba-market" }];
    expect(
      resolveWorkplaceLandmark(
        "oja-oba",
        candidates,
        candidates.map((item) => item.id),
      ),
    ).toBeNull();
  });
});
