import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Check, Crown, Gem, RotateCw, Shirt, X } from "lucide-react";
import { CharacterPreview } from "@/components/3d/CharacterPreview";
import type { Appearance } from "@/game/avatar-appearance";
import { toast } from "sonner";
import { q, rpc } from "@/lib/game";
import { Button } from "@/components/ui/button";
import { validatePlayerAction } from "@/lib/player-action-service";
import {
  announceEquipmentRefresh,
  EQUIPMENT_SLOTS,
  filterEquippableInventoryForSlot,
  normalizeEquippedItems,
} from "@/lib/equipment-service";
import type { EquipmentSlot } from "@/lib/player-state";
import "@/components/game/profile-inventory.css";
import "@/components/game/character-customize-sheet.css";

type CategoryId = "head" | "outfit" | "accessories";

/** Left rail groups. Each category lists the equipment slots it covers, in display order. */
const CATEGORIES: { id: CategoryId; label: string; icon: typeof Shirt; slots: EquipmentSlot[] }[] =
  [
    { id: "head", label: "Head & hair", icon: Crown, slots: ["head", "hair"] },
    { id: "outfit", label: "Outfit", icon: Shirt, slots: ["top", "bottom", "shoes", "leg"] },
    {
      id: "accessories",
      label: "Accessories",
      icon: Gem,
      slots: ["face", "ear", "neck", "wrist", "hand", "accessory"],
    },
  ];

const SLOT_LABELS: Partial<Record<EquipmentSlot, string>> = {
  head: "Hats",
  hair: "Hair",
  top: "Tops",
  bottom: "Bottoms",
  shoes: "Shoes",
  leg: "Leg",
  face: "Eyewear",
  ear: "Earrings",
  neck: "Necklaces",
  wrist: "Wrist",
  hand: "Rings",
  accessory: "Bags",
};

/** Unsaved wardrobe edits. `null` means "remove this slot"; a value means "wear this owned item". */
type DraftChange = { entryId: string; item: { id?: string; name?: string } | null } | null;
type Draft = Partial<Record<EquipmentSlot, DraftChange>>;

/** Customisation sheet opened from the wardrobe in the house. Changes are saved here only. */
export function CharacterCustomizeSheet({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const inventoryQuery = useQuery(q.inventory());
  const characterQuery = useQuery(q.character());
  const equipmentQuery = useQuery(q.equipment());
  const [activeSlot, setActiveSlot] = useState<EquipmentSlot>("top");
  const [category, setCategory] = useState<CategoryId>("outfit");
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>({});
  const [saving, setSaving] = useState(false);

  if (inventoryQuery.isLoading || characterQuery.isLoading || equipmentQuery.isLoading)
    return <p className="pi-note">Loading your wardrobe…</p>;
  if (!inventoryQuery.data || !characterQuery.data || !equipmentQuery.data)
    return (
      <p className="pi-note" role="alert">
        Your wardrobe could not be loaded. Try reopening Profile.
      </p>
    );

  const character = characterQuery.data;
  const saved = normalizeEquippedItems(equipmentQuery.data);
  // Saved outfit with the unsaved draft applied on top.
  const draftSlots = Object.keys(draft) as EquipmentSlot[];
  const effective = [
    ...saved.filter((entry) => !draftSlots.includes(entry.slot)),
    ...draftSlots.map((slot) => ({ slot, item: draft[slot]?.item ?? null })),
  ] as typeof saved;
  const current = effective.find((entry) => entry.slot === activeSlot);
  const savedCurrent = saved.find((entry) => entry.slot === activeSlot);
  const inventory = inventoryQuery.data;
  const options = filterEquippableInventoryForSlot(inventory, activeSlot);
  const previewItem = options.find((entry) => entry.id === previewId);
  const previewEquipment = previewItem
    ? [
        ...effective.filter((entry) => entry.slot !== activeSlot),
        { slot: activeSlot, item: previewItem.item },
      ]
    : effective;
  const changeCount = draftSlots.length;

  function stageWear(entryId: string, item: { id?: string; name?: string } | undefined) {
    setDraft((prev) => {
      const next = { ...prev };
      // Wearing what is already saved is not a change.
      if (item?.id && item.id === savedCurrent?.item?.id) delete next[activeSlot];
      else next[activeSlot] = { entryId, item: item ?? null };
      return next;
    });
  }

  function stageRemove() {
    setDraft((prev) => ({ ...prev, [activeSlot]: { entryId: "", item: null } }));
  }

  function discardDraft() {
    setDraft({});
    setPreviewId(null);
  }

  async function saveDraft() {
    if (!changeCount || saving) return;
    setSaving(true);
    const failed: Draft = {};
    let applied = 0;
    for (const slot of draftSlots) {
      const change = draft[slot];
      const savedForSlot = saved.find((entry) => entry.slot === slot);
      try {
        if (change === undefined) continue;
        if (change === null || change.item === null) {
          const error = savedForSlot
            ? validatePlayerAction({
                action: "unequip",
                characterId: character.id,
                equippedItem: savedForSlot,
                slot,
              })
            : "Nothing is equipped in this slot.";
          if (error) throw new Error(error);
          await rpc.unequipItem(slot);
        } else {
          const entry = inventory.find((row) => row.id === change.entryId);
          const error = entry
            ? validatePlayerAction({
                action: "equip",
                characterId: character.id,
                inventoryEntry: entry,
                slot,
              })
            : "That item is no longer in your inventory.";
          if (error) throw new Error(error);
          await rpc.equipInventoryItem(change.entryId, slot);
        }
        applied++;
      } catch (error) {
        if (change !== undefined) failed[slot] = change;
        toast.error(error instanceof Error ? error.message : "Could not update this slot.");
      }
    }
    setSaving(false);
    if (applied) {
      announceEquipmentRefresh();
      await queryClient.invalidateQueries();
    }
    setDraft(failed);
    if (!Object.keys(failed).length) {
      setPreviewId(null);
      toast.success(
        applied === 1 ? "Your look has been updated." : `Saved ${applied} changes to your look.`,
      );
    }
  }

  const activeCategory = CATEGORIES.find((c) => c.id === category) ?? CATEGORIES[1]!;

  function chooseCategory(next: CategoryId) {
    const first = CATEGORIES.find((c) => c.id === next)?.slots[0];
    setCategory(next);
    if (first) setActiveSlot(first);
  }

  return (
    <section className="pi-wardrobe-editor pi-look" aria-label="Character appearance editor">
      <header>
        <div>
          <p className="pi-eyebrow">Wardrobe</p>
          <h2>Your look</h2>
        </div>
        <button
          type="button"
          className="pi-look-close"
          aria-label="Close wardrobe"
          onClick={onClose}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      <div className="pi-look-body">
        <nav className="pi-look-rail" aria-label="Customisation categories">
          {CATEGORIES.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={category === id}
              onClick={() => chooseCategory(id)}
            >
              <Icon size={20} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="pi-look-stage">
          <div className="pi-wardrobe-preview">
            <CharacterPreview
              appearance={(characterQuery.data.appearance ?? {}) as unknown as Appearance}
              gender={characterQuery.data.gender ?? "nonbinary"}
              equipment={previewEquipment}
              interactive
              label={previewItem ? "Character try-on preview" : "Your character appearance"}
            />
            <span>
              {previewItem
                ? "Preview only — wear it, then save to keep this look"
                : changeCount
                  ? "Unsaved changes — save to update your character"
                  : "Your current saved look"}
            </span>
          </div>
          <p className="pi-look-rotate">
            <RotateCw size={14} aria-hidden="true" /> Drag the character to rotate
          </p>
        </div>
        <div className="pi-look-panel">
          <div className="pi-look-chips" role="group" aria-label={`${activeCategory.label} slots`}>
            {activeCategory.slots.map((slot) => (
              <button
                key={slot}
                type="button"
                aria-pressed={activeSlot === slot}
                onClick={() => setActiveSlot(slot)}
              >
                {SLOT_LABELS[slot] ?? slot}
                {slot in draft ? " •" : ""}
              </button>
            ))}
          </div>
          <div className="pi-wardrobe-current">
            <span>Currently wearing</span>
            <strong>{current?.item?.name ?? "Nothing equipped"}</strong>
            {current?.item && (
              <Button size="sm" variant="outline" disabled={saving} onClick={stageRemove}>
                Remove
              </Button>
            )}
          </div>
          <div className="pi-look-grid">
            {options.length ? (
              options.map((entry) => {
                const isCurrent = current?.item?.id === entry.item?.id;
                return (
                  <article
                    key={entry.id}
                    className={
                      "pi-look-tile" +
                      (previewId === entry.id ? " is-preview" : "") +
                      (isCurrent ? " is-worn" : "")
                    }
                  >
                    <div>
                      <strong>{entry.item?.name ?? "Owned item"}</strong>
                      <small>Owned ×{entry.quantity}</small>
                    </div>
                    {isCurrent ? (
                      <span className="pi-wardrobe-worn">
                        <Check size={14} /> Wearing
                      </span>
                    ) : (
                      <div className="pi-wardrobe-option-actions">
                        <Button size="sm" variant="outline" onClick={() => setPreviewId(entry.id)}>
                          Preview
                        </Button>
                        <Button
                          size="sm"
                          disabled={
                            saving ||
                            !!validatePlayerAction({
                              action: "equip",
                              characterId: character.id,
                              inventoryEntry: entry,
                              slot: activeSlot,
                            })
                          }
                          onClick={() => stageWear(entry.id, entry.item ?? undefined)}
                        >
                          Wear
                        </Button>
                      </div>
                    )}
                  </article>
                );
              })
            ) : (
              <p className="pi-bag-empty">
                No owned items fit this slot yet. Items you acquire will appear here.
              </p>
            )}
          </div>
        </div>
      </div>
      <footer className="pi-look-bar">
        <span>
          {changeCount
            ? `${changeCount} unsaved ${changeCount === 1 ? "change" : "changes"}`
            : "No changes"}
        </span>
        <div>
          <Button
            variant="ghost"
            size="sm"
            disabled={!changeCount || saving}
            onClick={discardDraft}
          >
            Cancel
          </Button>
          <Button size="sm" disabled={!changeCount || saving} onClick={() => void saveDraft()}>
            {saving ? "Saving…" : "Save character"}
          </Button>
        </div>
      </footer>
    </section>
  );
}
