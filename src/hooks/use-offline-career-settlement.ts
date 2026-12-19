import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { q, formatNaira } from "@/lib/game";

// The generated Supabase types predate these RPCs, so the call is typed locally.
type RpcClient = {
  rpc: (name: string) => Promise<{ data: unknown; error: { message: string } | null }>;
};
const rpcClient = supabase as unknown as RpcClient;

type SettlementResult = {
  shifts?: number;
  earned?: number;
  xp?: number;
};

const HEARTBEAT_MS = 60_000;
let settledCharacterId: string | null = null;

/**
 * Settles work the character missed while offline (once per character per app
 * session), shows a summary, and keeps `last_seen_at` fresh with a heartbeat.
 */
export function useOfflineCareerSettlement(characterId: string | undefined) {
  const qc = useQueryClient();

  useEffect(() => {
    if (!characterId) return;

    // Not tied to effect cleanup: a re-run (e.g. StrictMode) must not drop the summary.
    if (settledCharacterId !== characterId) {
      settledCharacterId = characterId;
      void rpcClient
        .rpc("settle_offline_career")
        .then(({ data, error }) => {
          if (error) {
            console.warn("Offline work settlement failed", error.message);
            return;
          }
          const result = (data ?? {}) as SettlementResult;
          if (!result.shifts) return;
          toast.success(
            `While you were away: ${result.shifts} ${result.shifts === 1 ? "shift" : "shifts"}, ${formatNaira(result.earned ?? 0)} earned, +${result.xp ?? 0} XP`,
          );
          void qc.invalidateQueries({ queryKey: q.character().queryKey });
          void qc.invalidateQueries({ queryKey: q.wallet().queryKey });
          void qc.invalidateQueries({ queryKey: q.myJobs().queryKey });
          void qc.invalidateQueries({ queryKey: q.notifications().queryKey });
        })
        .catch((error: unknown) => {
          console.warn("Offline work settlement failed", error);
        });
    }

    const beat = () => {
      void rpcClient.rpc("touch_last_seen").catch(() => undefined);
    };
    const interval = window.setInterval(beat, HEARTBEAT_MS);
    window.addEventListener("pagehide", beat);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("pagehide", beat);
    };
  }, [characterId, qc]);
}
