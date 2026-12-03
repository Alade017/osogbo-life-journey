import { normalizeInventoryCategory } from "@/lib/inventory-service";
import type { EquippedItem, EquipmentSlot, ItemDefinition } from "@/lib/player-state";
import type { PlayerInventoryEntry } from "@/lib/player-state";

export const EQUIPMENT_SLOTS: readonly EquipmentSlot[] = [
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
];

export const EQUIPMENT_REFRESH_EVENT = "osun-life-equipment-refresh";
/** Items that live in the game's built-in systems and can never be worn or equipped. */
export const NON_EQUIPPABLE_SLUGS: ReadonlySet<string> = new Set(["phone"]);

/** Tell active renderers to ask their server for fresh equipment. No item data is trusted here. */
export function announceEquipmentRefresh() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EQUIPMENT_REFRESH_EVENT));
}

export function isEquipmentSlot(value: unknown): value is EquipmentSlot {
  return typeof value === "string" && EQUIPMENT_SLOTS.includes(value as EquipmentSlot);
}

export function normalizeEquippedItems(
  items: readonly (Omit<EquippedItem, "slot"> & { slot: string })[] | null | undefined,
): EquippedItem[] {
  return (items ?? []).flatMap((item) =>
    isEquipmentSlot(item.slot) ? [{ ...item, slot: item.slot }] : [],
  );
}

export function filterEquippableInventoryForSlot(
  inventory: readonly PlayerInventoryEntry[],
  slot: EquipmentSlot,
): PlayerInventoryEntry[] {
  return inventory.filter(
    (entry) =>
      entry.item?.equippable === true &&
      entry.item.equipment_slot === slot &&
      !NON_EQUIPPABLE_SLUGS.has(entry.item.slug ?? ""),
  );
}

export function validateEquipItem(
  item: ItemDefinition | null,
  requestedSlot: EquipmentSlot,
): string | null {
  if (!item) return "Item definition is unavailable.";
  if (NON_EQUIPPABLE_SLUGS.has(item.slug ?? "")) return "This item cannot be equipped.";
  const category = normalizeInventoryCategory(item);
  if (category === "food" || category === "drinks") return "Consumables cannot be equipped.";
  if (item.equippable !== true) return "This item cannot be equipped.";
  if (!isEquipmentSlot(item.equipment_slot)) return "This item has no valid equipment slot.";
  if (item.equipment_slot !== requestedSlot) {
    return `This item belongs in the ${item.equipment_slot} slot.`;
  }
  return null;
}

export function getEquipmentForSlot(
  equipment: readonly EquippedItem[],
  slot: EquipmentSlot,
): EquippedItem | null {
  return equipment.find((item) => item.slot === slot) ?? null;
}

export function replaceEquippedItem(
  equipment: readonly EquippedItem[],
  item: EquippedItem,
): { equipment: EquippedItem[]; displaced: EquippedItem | null } {
  const displaced = getEquipmentForSlot(equipment, item.slot);
  return {
    equipment: [...equipment.filter((equipped) => equipped.slot !== item.slot), item],
    displaced,
  };
}

export function removeEquippedItem(
  equipment: readonly EquippedItem[],
  slot: EquipmentSlot,
): { equipment: EquippedItem[]; removed: EquippedItem | null } {
  const removed = getEquipmentForSlot(equipment, slot);
  return {
    equipment: equipment.filter((equipped) => equipped.slot !== slot),
    removed,
  };
}
