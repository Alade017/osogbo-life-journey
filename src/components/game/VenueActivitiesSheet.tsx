import * as Dialog from "@radix-ui/react-dialog";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { PlaceActionMenu, type PlaceActionResult } from "@/components/map/PlaceActionMenu";
import { q } from "@/lib/game";
import {
  clearPendingMapActionKey,
  getPendingMapActionKey,
  requestMapLandmark,
  requestMapPlaceAction,
  requestMapTimedCommand,
} from "@/lib/map-api";
import { parsePlaceTimer } from "@/lib/map-place-timer";

const MESSAGES: Record<string, string> = {
  NOT_AT_PLACE: "Travel here before starting this activity.",
  PLACE_CLOSED: "This place is closed right now.",
  INSUFFICIENT_FUNDS: "You do not have enough money for this activity.",
  REQUIREMENT_NOT_MET: "Meet this activity's requirement before trying again.",
  COOLDOWN: "Wait a little before repeating that activity.",
  ACTIVE_ACTION: "Finish or cancel your running activity first.",
};

/** The activities of this venue's map place, opened by double-tapping the venue floor. */
export function VenueActivitiesSheet({
  open,
  onOpenChange,
  landmarkId,
  actionIds,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  landmarkId: string;
  /** Optional contextual subset for a room or fixture; omitted keeps the full place menu. */
  actionIds?: readonly string[];
}) {
  const queryClient = useQueryClient();
  const character = useQuery(q.character());
  const accountId = character.data?.user_id;
  const characterId = character.data?.id;
  const timer = useMemo(
    () => parsePlaceTimer(character.data?.map_timed_action),
    [character.data?.map_timed_action],
  );
  const [result, setResult] = useState<PlaceActionResult | null>(null);
  const [error, setError] = useState("");

  const details = useQuery({
    queryKey: ["mapLandmarkDetails", landmarkId, accountId, characterId],
    queryFn: ({ signal }) => {
      if (!accountId) throw new Error("Player account is not ready.");
      return requestMapLandmark(landmarkId, accountId, signal);
    },
    enabled: open && !!accountId && !!characterId,
    staleTime: 15_000,
    retry: false,
  });

  const visibleActions = actionIds
    ? (details.data?.actions ?? []).filter((action) => actionIds.includes(action.id))
    : (details.data?.actions ?? []);

  const refreshCharacter = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["character"] }),
      queryClient.invalidateQueries({ queryKey: ["wallet"] }),
      queryClient.invalidateQueries({ queryKey: ["worldClock"] }),
      queryClient.invalidateQueries({ queryKey: ["mapLandmarkDetails", landmarkId] }),
    ]);
  };

  const runAction = useMutation({
    mutationFn: ({ actionId, requestId }: { actionId: string; requestId: string }) => {
      if (!accountId) throw new Error("Player account is not ready.");
      return requestMapPlaceAction(landmarkId, actionId, requestId, accountId);
    },
    onSuccess: async (next, variables) => {
      setResult(next.status === "started" ? null : next);
      setError("");
      if (accountId && characterId)
        clearPendingMapActionKey(
          accountId,
          characterId,
          landmarkId,
          variables.actionId,
          variables.requestId,
        );
      await refreshCharacter();
      if (next.status === "complete")
        window.dispatchEvent(new Event("osogbo:server-state-changed"));
    },
    onError: (failure) =>
      setError(MESSAGES[failure.message] ?? "The activity could not be completed. Please retry."),
  });

  const timedCommand = useMutation({
    mutationFn: ({ command }: { command: "complete" | "cancel" }) => {
      if (!accountId) throw new Error("Player account is not ready.");
      return requestMapTimedCommand(command, accountId);
    },
    onSuccess: async (next) => {
      if (next.status === "complete") {
        setResult(next);
        setError("");
      }
      await refreshCharacter();
      if (next.status === "complete")
        window.dispatchEvent(new Event("osogbo:server-state-changed"));
    },
    onError: (failure) => {
      if (failure.message === "NO_ACTIVE_ACTION") return;
      setError(
        failure.message === "INSUFFICIENT_FUNDS"
          ? "You do not have enough money to finish this activity. Cancel it instead."
          : "The activity could not be finished. Please retry.",
      );
    },
  });
  const completeTimed = timedCommand.mutate;

  // When a timed activity's time is up, ask the server to apply it. Repeats until it is complete.
  const timerEndsAt = timer?.ends_at;
  useEffect(() => {
    if (!timerEndsAt || !accountId) return;
    const id = window.setInterval(() => {
      if (Date.now() >= Date.parse(timerEndsAt)) completeTimed({ command: "complete" });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerEndsAt, accountId, completeTimed]);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="destination-sheet-overlay" />
        <Dialog.Content
          className="destination-sheet venue-activities-sheet"
          data-venue={landmarkId}
          aria-describedby={undefined}
        >
          <Dialog.Title className="sr-only">Activities here</Dialog.Title>
          <div className="destination-body">
            {error && (
              <p role="alert" className="place-action-result">
                {error}
              </p>
            )}
            {details.isLoading || (open && !accountId) ? (
              <p role="status">Loading activities…</p>
            ) : details.isError ? (
              <p role="alert">Activities could not be loaded. Please try again.</p>
            ) : (
              <PlaceActionMenu
                schedule={details.data?.schedule}
                refreshingSchedule={details.isFetching}
                onRefreshSchedule={() => void details.refetch()}
                actions={visibleActions}
                offline={false}
                pending={runAction.isPending}
                isHere
                result={result}
                landmarkId={landmarkId}
                timer={timer}
                onCancelTimer={() => timedCommand.mutate({ command: "cancel" })}
                cancelTimerPending={
                  timedCommand.isPending && timedCommand.variables?.command === "cancel"
                }
                onRun={(actionId) => {
                  if (!accountId || !characterId) {
                    setError("Player details are not ready. Reopen this place and try again.");
                    return;
                  }
                  const requestId = getPendingMapActionKey(
                    accountId,
                    characterId,
                    landmarkId,
                    actionId,
                  );
                  runAction.mutate({ actionId, requestId });
                }}
              />
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
