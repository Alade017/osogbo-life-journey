/**
 * FootballMatch owns one head-to-head penalty shootout.
 * Each turn, the shooter and opposing keeper secretly choose a lane. The server resolves
 * the shot only after both choices arrive; clients never submit goals or scores.
 */
export const FOOTBALL_LANES = ["left", "centre", "right"] as const;
export type FootballLane = (typeof FOOTBALL_LANES)[number];
export type FootballMatchStatus = "WAITING" | "IN_PROGRESS" | "FINISHED";

export type FootballPlayer = {
  playerId: string;
  name: string;
  connected: boolean;
};

export type FootballPlay = {
  shooterId: string;
  keeperId: string;
  shotLane: FootballLane;
  saveLane: FootballLane;
  outcome: "GOAL" | "SAVED";
  turn: number;
};

export type FootballMatchView = {
  status: FootballMatchStatus;
  players: FootballPlayer[];
  shooterId: string | null;
  keeperId: string | null;
  turn: number;
  regulationTurns: number;
  goals: Record<string, number>;
  pendingChoices: number;
  shooterChosen: boolean;
  keeperChosen: boolean;
  lastPlay: FootballPlay | null;
  winnerId: string | null;
  suddenDeath: boolean;
};

export type FootballMatchError =
  | "ROOM_FULL"
  | "ALREADY_STARTED"
  | "ALREADY_JOINED"
  | "ROOM_NOT_ACTIVE"
  | "NOT_A_PLAYER"
  | "INVALID_LANE"
  | "ALREADY_CHOSE"
  | "PLAYER_DISCONNECTED";

export type FootballMatchResult =
  | { ok: true; view: FootballMatchView }
  | { ok: false; error: FootballMatchError };

export class FootballMatch {
  private status: FootballMatchStatus = "WAITING";
  private readonly players: FootballPlayer[] = [];
  private readonly goals: Record<string, number> = {};
  private readonly choices = new Map<string, FootballLane>();
  private turn = 0;
  private lastPlay: FootballPlay | null = null;
  private winnerId: string | null = null;
  private readonly regulationTurns = 10;

  view(): FootballMatchView {
    const shooter = this.players[this.turn % 2];
    const keeper = this.players[(this.turn + 1) % 2];
    return {
      status: this.status,
      players: this.players.map((player) => ({ ...player })),
      shooterId: this.status === "IN_PROGRESS" ? shooter?.playerId ?? null : null,
      keeperId: this.status === "IN_PROGRESS" ? keeper?.playerId ?? null : null,
      turn: this.turn,
      regulationTurns: this.regulationTurns,
      goals: { ...this.goals },
      pendingChoices: this.choices.size,
      shooterChosen: shooter ? this.choices.has(shooter.playerId) : false,
      keeperChosen: keeper ? this.choices.has(keeper.playerId) : false,
      lastPlay: this.lastPlay ? { ...this.lastPlay } : null,
      winnerId: this.winnerId,
      suddenDeath: this.turn >= this.regulationTurns,
    };
  }

  join(playerId: string, name: string): FootballMatchResult {
    const existing = this.players.find((player) => player.playerId === playerId);
    if (existing) return { ok: false, error: "ALREADY_JOINED" };
    if (this.status !== "WAITING") return { ok: false, error: "ALREADY_STARTED" };
    if (this.players.length >= 2) return { ok: false, error: "ROOM_FULL" };
    this.players.push({
      playerId,
      name: name.slice(0, 24),
      connected: true,
    });
    this.goals[playerId] = 0;
    if (this.players.length === 2) this.status = "IN_PROGRESS";
    return { ok: true, view: this.view() };
  }

  disconnect(playerId: string): void {
    const player = this.players.find((item) => item.playerId === playerId);
    if (player) player.connected = false;
  }

  /** An intentional departure frees a waiting seat or forfeits an active match. */
  leave(playerId: string): void {
    const index = this.players.findIndex((item) => item.playerId === playerId);
    if (index < 0 || this.status === "FINISHED") return;
    if (this.status === "WAITING") {
      this.players.splice(index, 1);
      delete this.goals[playerId];
      return;
    }
    const opponent = this.players.find((item) => item.playerId !== playerId);
    this.players[index]!.connected = false;
    this.status = "FINISHED";
    this.winnerId = opponent?.playerId ?? null;
    this.choices.clear();
  }

  reconnect(playerId: string): FootballMatchResult {
    const player = this.players.find((item) => item.playerId === playerId);
    if (!player) return { ok: false, error: "NOT_A_PLAYER" };
    player.connected = true;
    return { ok: true, view: this.view() };
  }

  choose(playerId: string, lane: unknown): FootballMatchResult {
    if (this.status !== "IN_PROGRESS") return { ok: false, error: "ROOM_NOT_ACTIVE" };
    if (!FOOTBALL_LANES.includes(lane as FootballLane))
      return { ok: false, error: "INVALID_LANE" };
    const shooter = this.players[this.turn % 2];
    const keeper = this.players[(this.turn + 1) % 2];
    if (playerId !== shooter?.playerId && playerId !== keeper?.playerId) {
      return { ok: false, error: "NOT_A_PLAYER" };
    }
    const player = this.players.find((item) => item.playerId === playerId);
    if (!player?.connected) {
      return { ok: false, error: "PLAYER_DISCONNECTED" };
    }
    if (this.choices.has(playerId)) {
      return { ok: false, error: "ALREADY_CHOSE" };
    }
    this.choices.set(playerId, lane as FootballLane);

    if (this.choices.size === 2 && shooter && keeper) {
      const shotLane = this.choices.get(shooter.playerId)!;
      const saveLane = this.choices.get(keeper.playerId)!;
      const outcome = shotLane === saveLane ? "SAVED" : "GOAL";
      if (outcome === "GOAL") {
        this.goals[shooter.playerId] = (this.goals[shooter.playerId] ?? 0) + 1;
      }
      this.lastPlay = {
        shooterId: shooter.playerId,
        keeperId: keeper.playerId,
        shotLane,
        saveLane,
        outcome,
        turn: this.turn + 1,
      };
      this.choices.clear();
      this.turn += 1;

      // Compare scores only after both players have taken the same number of shots.
      if (this.turn >= this.regulationTurns && this.turn % 2 === 0) {
        const [first, second] = this.players;
        const firstGoals = first ? (this.goals[first.playerId] ?? 0) : 0;
        const secondGoals = second ? (this.goals[second.playerId] ?? 0) : 0;
        if (firstGoals !== secondGoals) {
          this.status = "FINISHED";
          this.winnerId =
            firstGoals > secondGoals ? (first?.playerId ?? null) : (second?.playerId ?? null);
        }
      }
    }
    return { ok: true, view: this.view() };
  }
}
