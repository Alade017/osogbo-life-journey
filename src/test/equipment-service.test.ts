import { describe, expect, it, vi } from "vitest";
import type { EquippedItem, ItemDefinition } from "@/lib/player-state";
import {
  announceEquipmentRefresh,
  EQUIPMENT_REFRESH_EVENT,
  EQUIPMENT_SLOTS,
  filterEquippableInventoryForSlot,
  getEquipmentForSlot,
  isEquipmentSlot,
  normalizeEquippedItems,
  removeEquippedItem,
  replaceEquippedItem,
  validateEquipItem,
} from "@/lib/equipment-service";

function item(overrides: Record<string, unknown> = {}): ItemDefinition {
  return {
    id: "shirt-1",
    slug: "basic_outfit",
    name: "Basic Outfit",
    description: "A simple outfit.",
    category: "clothing",
    icon: "shirt",
    created_at: "2026-01-01T00:00:00Z",
    ...overrides,
  } as ItemDefinition;
}

function equipped(id: string, slot: EquippedItem["slot"]): EquippedItem {
  return {
    id,
    character_id: "character-1",
    item_id: `item-${id}`,
    slot,
    durability: null,
    metadata: {},
    item: null,
  };
}

describe("equipment model", () => {
  it("announces a refresh without sending equipment data", () => {
    const listener = vi.fn();
    window.addEventListener(EQUIPMENT_REFRESH_EVENT, listener);
    announceEquipmentRefresh();
    expect(listener).toHaveBeenCalledOnce();
    expect(listener.mock.calls[0]).toEqual([
      expect.objectContaining({ type: EQUIPMENT_REFRESH_EVENT }),
    ]);
    window.removeEventListener(EQUIPMENT_REFRESH_EVENT, listener);
  });
  it("supports the twelve defined slots", () => {
    expect(EQUIPMENT_SLOTS).toEqual([
      "head",
      "hair",
      "face",
      "ear",
      "neck",
      "top",
      "bottom",
      "shoes",
      "wrist",
      "hand",
      "leg",
      "accessory",
    ]);
    expect(isEquipmentSlot("top")).toBe(true);
    expect(isEquipmentSlot("wrist")).toBe(true);
    expect(isEquipmentSlot("food")).toBe(false);
  });

  it("drops unknown equipment slots before building the player view", () => {
    expect(
      normalizeEquippedItems([
        { ...equipped("shirt", "top"), slot: "top" },
        { ...equipped("unknown", "top"), slot: "gloves" },
      ]),
    ).toHaveLength(1);
  });

  it("requires an owned item definition that is equippable in the requested slot", () => {
    expect(validateEquipItem(item({ equippable: true, equipment_slot: "top" }), "top")).toBeNull();
    expect(validateEquipItem(item({ equippable: true, equipment_slot: "head" }), "top")).toBe(
      "This item belongs in the head slot.",
    );
    expect(validateEquipItem(item({ category: "consumable", equippable: true }), "top")).toBe(
      "Consumables cannot be equipped.",
    );
    expect(validateEquipItem(item(), "top")).toBe("This item cannot be equipped.");
  });

  it("lists only owned equipment compatible with the selected slot", () => {
    const entry = (id: string, slot: string | null, equippable: boolean) =>
      ({
        id,
        item: item({ id: `item-${id}`, equipment_slot: slot, equippable }),
      }) as never;
    expect(
      filterEquippableInventoryForSlot(
        [entry("shirt", "top", true), entry("bag", "accessory", true), entry("pie", null, false)],
        "top",
      ).map((owned) => owned.id),
    ).toEqual(["shirt"]);
  });

  it("keeps worn items separate and returns the displaced item on replacement", () => {
    const previous = equipped("old-shirt", "top");
    const hat = equipped("hat", "head");
    const next = equipped("new-shirt", "top");
    expect(getEquipmentForSlot([previous, hat], "top")).toEqual(previous);
    expect(replaceEquippedItem([previous, hat], next)).toEqual({
      equipment: [hat, next],
      displaced: previous,
    });
  });

  it("returns the unequipped item for transfer back to inventory", () => {
    const shirt = equipped("shirt", "top");
    expect(removeEquippedItem([shirt], "top")).toEqual({ equipment: [], removed: shirt });
    expect(removeEquippedItem([], "top")).toEqual({ equipment: [], removed: null });
  });
});
