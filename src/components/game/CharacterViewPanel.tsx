import { useQuery } from "@tanstack/react-query";
import { CharacterPreview } from "@/components/3d/CharacterPreview";
import type { Appearance } from "@/game/avatar-appearance";
import { q } from "@/lib/game";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import "@/components/game/profile-inventory.css";

/**
 * Profile view of the character. It shows the character as it is worn and can be rotated.
 * Clothes and accessories are changed in the wardrobe inside the home.
 */
export function CharacterViewPanel({ variant = "page" }: { variant?: "page" | "hub" }) {
  const characterQuery = useQuery(q.character());
  const equipmentQuery = useQuery(q.equipment());

  const note = variant === "hub" ? "player-hub-muted" : "pi-note";
  if (characterQuery.isLoading || equipmentQuery.isLoading)
    return <p className={note}>Loading your character…</p>;
  if (!characterQuery.data || !equipmentQuery.data)
    return (
      <p className={note} role="alert">
        Your character could not be loaded. Try reopening Profile.
      </p>
    );

  const worn = normalizeEquippedItems(equipmentQuery.data).filter((entry) => entry.item);
  const wornNames = worn.length
    ? worn.map((entry) => entry.item?.name).join(", ")
    : "Nothing equipped";
  const appearance = (characterQuery.data.appearance ?? {}) as unknown as Appearance;
  const gender = characterQuery.data.gender ?? "nonbinary";

  if (variant === "hub")
    return (
      <section className="player-hub-hero" aria-label="Your character">
        <div className="player-hub-hero-stage">
          <CharacterPreview
            appearance={appearance}
            gender={gender}
            equipment={worn}
            interactive
            label="Your character"
          />
        </div>
        <div className="player-hub-hero-copy">
          <p className="player-hub-eyebrow">Character</p>
          <h3>{characterQuery.data.name ?? "Your character"}</h3>
          <p className="player-hub-hero-hint">
            Drag to rotate. Change clothes in your home wardrobe.
          </p>
          <p className="player-hub-hero-worn">
            <span>Wearing</span> {wornNames}
          </p>
        </div>
      </section>
    );

  return (
    <section className="pi-wardrobe-editor pi-look-view" aria-label="Your character">
      <header>
        <div>
          <p className="pi-eyebrow">Character</p>
          <h2>{characterQuery.data.name ?? "Your character"}</h2>
        </div>
      </header>
      <div className="pi-wardrobe-preview">
        <CharacterPreview
          appearance={(characterQuery.data.appearance ?? {}) as unknown as Appearance}
          gender={characterQuery.data.gender ?? "nonbinary"}
          equipment={worn}
          interactive
          label="Your character"
        />
        <span>Drag to rotate</span>
      </div>
      <p className="pi-look-note">
        To change your clothes and accessories, open the wardrobe in your home.
      </p>
      <div className="pi-wardrobe-current">
        <span>Wearing</span>
        <strong>
          {worn.length ? worn.map((entry) => entry.item?.name).join(", ") : "Nothing equipped"}
        </strong>
      </div>
    </section>
  );
}
