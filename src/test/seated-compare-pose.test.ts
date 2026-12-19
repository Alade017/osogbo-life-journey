import { describe, expect, it } from "vitest";
import { motionFor } from "@/components/3d/CharacterBody";

describe("seated comparison pose", () => {
  it("maps the compare task pose to the seated comparison motion", () => {
    expect(motionFor("idle", false, "compare")).toBe("SitCompare");
  });

  it("keeps the existing sit pose unchanged", () => {
    expect(motionFor("idle", false, "sit")).toBe("Sit");
  });
});
