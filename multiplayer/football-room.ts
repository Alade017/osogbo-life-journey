import { Room, type AuthContext, type Client } from "colyseus";
import {
  FootballMatch,
  FOOTBALL_LANES,
  type FootballLane,
} from "../src/lib/mini-games/football-match.ts";

type FootballAuth = { characterId: string; name: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TOKEN_MIN_LENGTH = 32;
const TOKEN_MAX_LENGTH = 4_096;
const RECONNECT_SECONDS = 60;

function publicSettings() {
  const url = process.env["SUPABASE_URL"] ?? process.env["VITE_SUPABASE_URL"];
  const key =
    process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key)
    throw new Error("The football server needs Supabase URL and publishable key configuration.");
  return { url: url.replace(/\/$/, ""), key };
}

function allowedOrigins() {
  const configured = process.env["MULTIPLAYER_ALLOWED_ORIGINS"]
    ?.split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  if (configured?.length) return configured;
  return process.env["NODE_ENV"] === "production" || process.env["RAILWAY_ENVIRONMENT_NAME"]
    ? []
    : [
        "http://127.0.0.1:3000",
        "http://localhost:3000",
        "http://127.0.0.1:3010",
        "http://localhost:3010",
      ];
}

/** The room admits only a registered account whose saved character is at this sports ground. */
async function readFootballPlayer(accessToken: string, locationId: string): Promise<FootballAuth> {
  const { url, key } = publicSettings();
  const headers = {
    apikey: key,
    Authorization: `Bearer ${accessToken}`,
    Accept: "application/json",
  };
  const authResponse = await fetch(`${url}/auth/v1/user`, {
    headers,
    signal: AbortSignal.timeout(5_000),
  });
  if (!authResponse.ok) throw new Error("The game session could not be verified.");
  const user = (await authResponse.json()) as {
    id?: unknown;
    is_anonymous?: unknown;
    user_metadata?: { name?: unknown; full_name?: unknown };
  };
  if (typeof user.id !== "string" || user.is_anonymous === true)
    throw new Error("Sign in with a registered account to play a football match.");

  const locationQuery = new URLSearchParams({
    select: "id,slug,is_active",
    id: `eq.${locationId}`,
    is_active: "eq.true",
    limit: "1",
  });
  const locationResponse = await fetch(`${url}/rest/v1/locations?${locationQuery}`, {
    headers,
    signal: AbortSignal.timeout(5_000),
  });
  if (!locationResponse.ok) throw new Error("The sports ground could not be verified.");
  const locations = (await locationResponse.json()) as Array<{
    id: string;
    slug: string;
    is_active: boolean;
  }>;
  if (locations[0]?.id !== locationId || locations[0]?.slug !== "sports-ground")
    throw new Error("Football matches are available only at the Community Sports Ground.");

  const characterQuery = new URLSearchParams({
    select: "id,name,current_location_id",
    user_id: `eq.${user.id}`,
    current_location_id: `eq.${locationId}`,
    limit: "1",
  });
  const characterResponse = await fetch(`${url}/rest/v1/characters?${characterQuery}`, {
    headers,
    signal: AbortSignal.timeout(5_000),
  });
  if (!characterResponse.ok) throw new Error("Your saved character could not be loaded.");
  const characters = (await characterResponse.json()) as Array<{
    id: string;
    name: string;
    current_location_id: string;
  }>;
  const character = characters[0];
  if (!character || character.current_location_id !== locationId)
    throw new Error("Travel to the Community Sports Ground before joining a match.");

  const metadataName = user.user_metadata?.full_name ?? user.user_metadata?.name;
  const name =
    typeof metadataName === "string" && metadataName.trim()
      ? metadataName.trim()
      : character.name;
  return { characterId: character.id, name: name.slice(0, 24) };
}

export class FootballRoom extends Room {
  override maxClients = 2;
  override maxMessagesPerSecond = 4;

  private match = new FootballMatch();
  private readonly playerIds = new Map<string, string>();

  override onCreate(options: { locationId?: unknown }) {
    if (typeof options.locationId !== "string" || !UUID.test(options.locationId))
      throw new Error("A valid sports ground is required.");
    this.setMetadata({ kind: "football", locationId: options.locationId });
    this.onMessage("REQUEST_STATE", (client) => client.send("STATE", this.match.view()));
    this.onMessage("CHOOSE_LANE", (client, payload: unknown) => {
      const lane =
        typeof payload === "object" && payload !== null
          ? (payload as { lane?: unknown }).lane
          : null;
      if (!FOOTBALL_LANES.includes(lane as FootballLane)) {
        client.send("ERROR", { code: "INVALID_LANE" });
        return;
      }
      const playerId = this.playerIds.get(client.sessionId);
      if (!playerId) {
        client.send("ERROR", { code: "NOT_A_PLAYER" });
        return;
      }
      const result = this.match.choose(playerId, lane);
      if (!result.ok) {
        client.send("ERROR", { code: result.error });
        return;
      }
      this.publishState();
    });
  }

  override async onAuth(
    client: Client,
    options: { locationId?: unknown; accessToken?: unknown },
    context: AuthContext,
  ) {
    const origin = context.headers.get("origin");
    if (typeof origin !== "string" || !allowedOrigins().includes(origin))
      throw new Error("This website is not allowed to join the game server.");
    if (
      typeof options.locationId !== "string" ||
      !UUID.test(options.locationId) ||
      typeof options.accessToken !== "string" ||
      options.accessToken.length < TOKEN_MIN_LENGTH ||
      options.accessToken.length > TOKEN_MAX_LENGTH
    )
      throw new Error("Sign in and travel to the sports ground before joining a match.");
    const player = await readFootballPlayer(options.accessToken, options.locationId);
    const alreadyConnected = this.clients.some(
      (existing) =>
        existing.sessionId !== client.sessionId &&
        (existing.auth as FootballAuth | undefined)?.characterId === player.characterId,
    );
    if (alreadyConnected) {
      throw new Error("Your character is already connected to a football match.");
    }
    return player;
  }

  override onJoin(client: Client, _options: unknown, auth: FootballAuth) {
    const result = this.match.join(auth.characterId, auth.name);
    if (!result.ok) {
      client.send("ERROR", { code: result.error });
      client.leave();
      return;
    }
    this.playerIds.set(client.sessionId, auth.characterId);
    client.send("STATE", result.view);
    this.publishState();
  }

  override async onDrop(client: Client) {
    const playerId = this.playerIds.get(client.sessionId);
    if (!playerId) return;
    this.match.disconnect(playerId);
    this.publishState();
    try {
      await this.allowReconnection(client, RECONNECT_SECONDS);
      const result = this.match.reconnect(playerId);
      if (result.ok) this.publishState();
    } catch {
      // The match remains visible; an opponent can finish the current game without that player.
    }
  }

  override onLeave(client: Client) {
    const playerId = this.playerIds.get(client.sessionId);
    if (!playerId) return;
    this.playerIds.delete(client.sessionId);
    this.match.leave(playerId);
    this.publishState();
  }

  private publishState() {
    const view = this.match.view();
    if (view.status === "FINISHED") this.lock();
    this.broadcast("STATE", view);
  }
}
