import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CLINIC_AMBULANCE } from "@/game/clinic-vehicle";

// The model is a binary glTF (GLB): a 12-byte header, then the JSON chunk with the scene's node names.
function glbNodeNames(path: string): string[] {
  const bytes = readFileSync(path);
  expect(bytes.subarray(0, 4).toString("ascii")).toBe("glTF");
  const jsonLength = bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString("utf8")) as {
    nodes?: { name?: string }[];
  };
  return (json.nodes ?? []).map((node) => node.name ?? "");
}

describe("clinic ambulance model", () => {
  const file = resolve(__dirname, "../../public", CLINIC_AMBULANCE.url.replace(/^\//, ""));
  const names = glbNodeNames(file);

  it("is served from the path the scene loads", () => {
    expect(CLINIC_AMBULANCE.url).toBe("/models/clinic-vehicles/ambulance.glb");
  });

  it("contains the parts the rescue run lights up", () => {
    for (const part of [
      CLINIC_AMBULANCE.roofRed,
      CLINIC_AMBULANCE.roofBlue,
      CLINIC_AMBULANCE.headlights,
      CLINIC_AMBULANCE.brakeLights,
    ]) {
      expect(names, part).toContain(part);
    }
  });
});
