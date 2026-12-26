import { clampPartyMood, partyMoodLabel } from "@/lib/party-mood";

// The player's party mood as a labelled bar. Shared by the desktop page and the phone app.
export function PartyMoodBar({ score, compact = false }: { score: number; compact?: boolean }) {
  const value = clampPartyMood(score);
  return (
    <section
      className={compact ? "phone-party-mood" : "game-panel grid gap-2 p-4"}
      aria-label="Your mood"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="font-semibold">Mood: {partyMoodLabel(value)}</p>
        <p className="text-sm tabular-nums text-muted-foreground">{value} / 100</p>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-muted"
        role="meter"
        aria-label="Party mood"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
      >
        <div
          className="h-full bg-primary transition-[width] duration-300"
          style={{ width: `${value}%` }}
        />
      </div>
    </section>
  );
}
