import type { KeyboardEvent } from "react";

export type PartyTab = "events" | "invitations";

const TABS: Array<{ id: PartyTab; label: string }> = [
  { id: "events", label: "Events" },
  { id: "invitations", label: "Invitations" },
];

// Two party sections as a tab list, with arrow-key movement between them.
export function PartyTabs({
  value,
  onChange,
  compact = false,
}: {
  value: PartyTab;
  onChange: (tab: PartyTab) => void;
  compact?: boolean;
}) {
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const index = TABS.findIndex((tab) => tab.id === value);
    const step = event.key === "ArrowRight" ? 1 : -1;
    const next = TABS[(index + step + TABS.length) % TABS.length];
    if (next) onChange(next.id);
  };

  return (
    <div
      role="tablist"
      aria-label="Party sections"
      onKeyDown={move}
      className={compact ? "phone-party-tabs" : "flex gap-2 overflow-x-auto"}
    >
      {TABS.map((tab) => {
        const selected = value === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.id)}
            className={
              compact
                ? `phone-party-tab${selected ? " is-active" : ""}`
                : `min-h-11 rounded-full px-4 text-sm font-semibold transition-colors ${
                    selected
                      ? "bg-primary text-primary-foreground"
                      : "border border-border bg-card text-foreground hover:border-primary"
                  }`
            }
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
