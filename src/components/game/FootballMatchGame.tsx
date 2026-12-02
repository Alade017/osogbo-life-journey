import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { joinFootballRoom } from "@/lib/multiplayer-service";
import { FOOTBALL_LANES, type FootballLane } from "@/lib/mini-games/football-match";

type FootballState = {
  status: "WAITING" | "IN_PROGRESS" | "FINISHED";
  players: Array<{ playerId: string; name: string; connected: boolean }>;
  shooterId: string | null;
  keeperId: string | null;
  turn: number;
  regulationTurns: number;
  goals: Record<string, number>;
  pendingChoices: number;
  shooterChosen: boolean;
  keeperChosen: boolean;
  lastPlay: {
    shooterId: string;
    keeperId: string;
    shotLane: FootballLane;
    saveLane: FootballLane;
    outcome: "GOAL" | "SAVED";
    turn: number;
  } | null;
  winnerId: string | null;
  suddenDeath: boolean;
};

type RoomHandle = Awaited<ReturnType<typeof joinFootballRoom>>;

const LANE_LABELS: Record<FootballLane, string> = {
  left: "Left",
  centre: "Centre",
  right: "Right",
};

/** Online penalty match. The room server resolves every shot after both players choose. */
export function FootballMatchGame({
  locationId,
  characterId,
  enabled,
}: {
  locationId: string;
  characterId: string | null;
  enabled: boolean;
}) {
  const roomRef = useRef<RoomHandle | null>(null);
  const [state, setState] = useState<FootballState | null>(null);
  const [connection, setConnection] = useState<
    "idle" | "joining" | "connected" | "offline"
  >("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [requested, setRequested] = useState(false);

  useEffect(() => {
    if (!enabled || !characterId || !requested) {
      if (!enabled || !characterId) {
        setRequested(false);
        setSending(false);
      }
      setConnection("idle");
      setState(null);
      return;
    }
    let cancelled = false;
    let joined: RoomHandle | null = null;
    setConnection("joining");
    setMessage(null);
    setState(null);
    joinFootballRoom(locationId)
      .then((room) => {
        if (cancelled) {
          void room.leave();
          return;
        }
        joined = room;
        roomRef.current = room;
        room.onMessage("STATE", (next: FootballState) => {
          setState(next);
          setConnection("connected");
          setSending(false);
        });
        room.onMessage("ERROR", (error: { code?: string }) => {
          setSending(false);
          setMessage(
            error.code === "ALREADY_CHOSE"
              ? "Your choice is already locked for this shot."
              : "The match server rejected that action. Refresh the match to continue.",
          );
        });
        room.onLeave(() => {
          if (!cancelled) {
            setConnection("offline");
            roomRef.current = null;
          }
        });
        room.send("REQUEST_STATE");
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setConnection("offline");
        setMessage(error instanceof Error ? error.message : "The football server is unavailable.");
      });
    return () => {
      cancelled = true;
      if (joined) void joined.leave();
      roomRef.current = null;
    };
  }, [locationId, enabled, characterId, requested, attempt]);

  const player = state?.players.find((item) => item.playerId === characterId) ?? null;
  const isShooter = state?.shooterId === characterId;
  const hasChosen = isShooter ? state?.shooterChosen : state?.keeperChosen;
  const opponent = state?.players.find((item) => item.playerId !== characterId);
  const choose = (lane: FootballLane) => {
    if (
      !roomRef.current ||
      !state ||
      hasChosen ||
      sending ||
      state.status !== "IN_PROGRESS"
    ) {
      return;
    }
    setSending(true);
    setMessage(null);
    roomRef.current.send("CHOOSE_LANE", { lane });
  };

  return (
    <section className="rounded-2xl border bg-card p-4" aria-label="Online football match">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold">Head-to-head penalty match</h3>
          <p className="text-xs text-muted-foreground">
            Challenge another player at the Community Sports Ground.
          </p>
        </div>
        <span className="rounded-full border px-2 py-1 text-xs font-semibold">
          {connection === "joining"
            ? "Connecting"
            : connection === "offline"
              ? "Offline"
              : (state?.status ?? "Not joined")}
        </span>
      </div>

      {enabled && !requested && (
        <div className="mt-3">
          <p className="mb-2 text-sm text-muted-foreground">
            Join the public queue and get paired with another player at this ground.
          </p>
          <Button size="sm" onClick={() => setRequested(true)}>
            Find an opponent
          </Button>
        </div>
      )}

      {!enabled && (
        <p className="mt-3 text-sm text-muted-foreground">
          Travel to the Community Sports Ground to enter online matchmaking.
        </p>
      )}

      {enabled && connection === "joining" && (
        <p className="mt-3 text-sm" role="status">Finding an opponent…</p>
      )}

      {enabled && connection === "offline" && (
        <div className="mt-3 grid gap-2">
          <p className="text-sm text-muted-foreground" role="alert">
            {message ?? "The multiplayer connection ended."}
          </p>
          <Button size="sm" variant="outline" onClick={() => setAttempt((value) => value + 1)}>
            Reconnect
          </Button>
        </div>
      )}

      {enabled && state?.status === "WAITING" && (
        <div className="mt-3 grid gap-2">
          <p className="text-sm font-medium" role="status">
            Waiting for another player to join…
          </p>
          <p className="text-xs text-muted-foreground">
            You are in the public match queue. Keep this screen open.
          </p>
        </div>
      )}

      {enabled && state?.status === "IN_PROGRESS" && player && (
        <div className="mt-3 grid gap-3">
          <div className="grid grid-cols-2 gap-2">
            {state.players.map((item) => (
              <div key={item.playerId} className="rounded-xl bg-muted p-3">
                <span className="block text-xs text-muted-foreground">
                  {item.playerId === characterId ? "You" : "Opponent"}
                </span>
                <strong className="block truncate text-sm">{item.name}</strong>
                <strong className="mt-1 block text-xl tabular-nums">
                  {state.goals[item.playerId] ?? 0} goals
                </strong>
              </div>
            ))}
          </div>
          <div className="rounded-xl border p-3">
            <p className="text-sm font-semibold">
              {isShooter ? "You are taking the shot" : "You are the goalkeeper"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {hasChosen
                ? "Your lane is locked. Waiting for the other player…"
                : isShooter
                  ? "Choose where to shoot. Your opponent chooses where to dive."
                  : "Choose where to dive. Your opponent is choosing their shot."}
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {FOOTBALL_LANES.map((lane) => (
                <Button
                  key={lane}
                  size="sm"
                  variant="outline"
                  disabled={!!hasChosen || sending}
                  onClick={() => choose(lane)}
                >
                  {LANE_LABELS[lane]}
                </Button>
              ))}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            {state.suddenDeath
              ? "Sudden death"
              : `Shot ${Math.floor(state.turn / 2) + 1} of 5`}{" "}
            · {opponent?.connected ? "Opponent connected" : "Opponent reconnecting"}
          </p>
          {state.lastPlay && (
            <p className="text-sm" role="status">
              {state.lastPlay.outcome === "GOAL" ? "⚽ Goal!" : "🧤 Saved!"}
              {" "}
              {state.players.find((item) => item.playerId === state.lastPlay?.shooterId)?.name ??
                "Player"}{" "}
              shot {LANE_LABELS[state.lastPlay.shotLane].toLowerCase()}.
            </p>
          )}
          {message && (
            <p className="text-xs text-destructive" role="alert">
              {message}
            </p>
          )}
        </div>
      )}

      {enabled && state?.status === "FINISHED" && (
        <div className="mt-3 rounded-xl bg-muted p-3">
          <strong>
            {state.winnerId === characterId ? "You won the shootout!" : "Match finished"}
          </strong>
          <p className="text-sm text-muted-foreground">
            {state.players
              .map((item) => `${item.name}: ${state.goals[item.playerId] ?? 0}`)
              .join(" · ")}
          </p>
          <Button className="mt-3" size="sm" onClick={() => setAttempt((value) => value + 1)}>
            Find another match
          </Button>
        </div>
      )}
    </section>
  );
}
