const LABEL_OVERRIDES: Record<string, string> = {
  "three-seater-sofa": "Three-seater sofa",
};

/** Display a catalogue identifier without inventing a separate item name or gameplay state. */
export function homeFurnitureLabel(itemId: string): string {
  if (itemId in LABEL_OVERRIDES) return LABEL_OVERRIDES[itemId]!;
  return itemId
    .replaceAll("-", " ")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
