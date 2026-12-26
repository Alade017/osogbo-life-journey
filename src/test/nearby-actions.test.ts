import { describe, expect, it } from "vitest";
import { nearbyActionsFor } from "@/game/nearby-actions";

describe("nearbyActionsFor", () => {
  it("offers only the primary action for a plain zone", () => {
    const actions = nearbyActionsFor({
      kind: "zone",
      promptLabel: "Visit the clinic",
      category: "health",
      hasShop: false,
      hasHungerAction: false,
    });
    expect(actions).toEqual([{ id: "primary", label: "Visit the clinic", disabled: false }]);
  });

  it("adds bag, haggle and eat for a market zone that sells food", () => {
    const actions = nearbyActionsFor({
      kind: "zone",
      promptLabel: "Browse the market",
      category: "market",
      hasShop: true,
      hasHungerAction: true,
    });
    expect(actions.map((action) => action.id)).toEqual(["primary", "bag", "haggle", "eat"]);
  });

  it("skips haggle and eat when the market has no shop or food", () => {
    const actions = nearbyActionsFor({
      kind: "zone",
      promptLabel: "Browse the market",
      category: "market",
      hasShop: false,
      hasHungerAction: false,
    });
    expect(actions.map((action) => action.id)).toEqual(["primary", "bag"]);
  });

  it("labels an NPC chat with the shortened name", () => {
    expect(nearbyActionsFor({ kind: "zoneNpc", npcName: "Mama Tope" })).toEqual([
      { id: "primary", label: "Chat · Mama Tope", disabled: false },
    ]);
  });

  it("disables the home action while the player is entering", () => {
    expect(
      nearbyActionsFor({
        kind: "object",
        objectKind: "home",
        name: "Your home",
        enteringHome: true,
      }),
    ).toEqual([{ id: "primary", label: "Opening your home...", disabled: true }]);
  });

  it("labels work and NPC objects the way the bottom pill did", () => {
    expect(
      nearbyActionsFor({
        kind: "object",
        objectKind: "work",
        name: "Depot",
        enteringHome: false,
      })[0]?.label,
    ).toBe("Work at Depot");
    expect(
      nearbyActionsFor({ kind: "object", objectKind: "npc", name: "Ade", enteringHome: false })[0]
        ?.label,
    ).toBe("Talk with Ade");
  });
});
