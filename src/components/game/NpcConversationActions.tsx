import { MessageCircle } from "lucide-react";
import type { SocialAction } from "@/lib/npc-simulation";

const ACTIONS = [
  { action: "greet", label: "Say hello" },
  { action: "work", label: "Ask about work" },
  { action: "interests", label: "Talk about interests" },
] as const satisfies readonly { action: SocialAction; label: string }[];

export function NpcConversationActions({
  eligible,
  available,
  pending,
  unavailableReason,
  dialogue,
  error,
  onAction,
}: {
  eligible: readonly SocialAction[];
  available: boolean;
  pending: boolean;
  unavailableReason: string;
  dialogue: string | null;
  error: string | null;
  onAction: (action: SocialAction) => void;
}) {
  const actions = ACTIONS.filter(({ action }) => eligible.includes(action));
  return (
    <div className="neighborhood-npc-conversation" aria-busy={pending}>
      <div role="status" className="neighborhood-npc-status">
        {pending
          ? "Speaking…"
          : !available
            ? unavailableReason
            : !actions.length
              ? "No conversation options available."
              : "Choose a conversation."}
      </div>
      <div className="neighborhood-npc-actions" role="group" aria-label="Conversation actions">
        {actions.map(({ action, label }) => (
          <button
            key={action}
            type="button"
            disabled={!available || pending}
            onClick={() => {
              if (available && !pending) onAction(action);
            }}
          >
            <MessageCircle size={16} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
      {dialogue && (
        <p className="neighborhood-npc-reply" aria-live="polite">
          {dialogue}
        </p>
      )}
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
