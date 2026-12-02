import { multiplayerEndpoints } from "./multiplayer-endpoints";
import { Client } from "@colyseus/sdk";
import { supabase } from "@/integrations/supabase/client";
import { EQUIPMENT_REFRESH_EVENT } from "@/lib/equipment-service";

export type NeighborhoodRoom = Awaited<ReturnType<typeof joinNeighborhood>>;

export async function joinNeighborhood(locationId: string) {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  const accessToken = data.session?.access_token;
  if (!accessToken) throw new Error("Sign in again to join the neighborhood.");

  const endpoints = multiplayerEndpoints(
    import.meta.env["VITE_MULTIPLAYER_URL"],
    import.meta.env.DEV,
  );
  const startIndex = Math.floor(Math.random() * endpoints.length);
  let lastError: unknown;

  for (let offset = 0; offset < endpoints.length; offset += 1) {
    const endpoint = endpoints[(startIndex + offset) % endpoints.length];
    if (!endpoint) continue;

    try {
      const client = new Client(endpoint);
      const room = await client.joinOrCreate("neighborhood", { locationId, accessToken });
      const refreshEquipment = () => room.send("refresh-equipment");
      window.addEventListener(EQUIPMENT_REFRESH_EVENT, refreshEquipment);
      room.onLeave(() => window.removeEventListener(EQUIPMENT_REFRESH_EVENT, refreshEquipment));
      return room;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError ?? new Error("No multiplayer server endpoint is configured.");
}

export type PartyPresence = { characterId: string; name: string };
export type PartyDanceEvent =
  | { from: string; partner: "npc"; npcSlug: string }
  | { from: string; partner: "player"; to: string };

// Joins the party room for one club. The server confirms the player is in that club
// before accepting the connection. Dance messages are cosmetic: money and mood never
// change through this room.
export async function joinPartyRoom(locationId: string) {
  return joinGameRoom("party", locationId, "Sign in again to join the party.");
}

// Joins a two-player penalty match at the sports ground. The server verifies saved location.
export async function joinFootballRoom(locationId: string) {
  return joinGameRoom("football", locationId, "Sign in again to join a football match.");
}

// Joins the mall room for one mall location. The server checks the character is in that mall.
export async function joinMallRoom(locationId: string) {
  return joinGameRoom("mall", locationId, "Sign in again to enter the mall.");
}

async function joinGameRoom(
  roomName: "party" | "mall" | "football",
  locationId: string,
  signInMessage: string,
) {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  const accessToken = data.session?.access_token;
  if (!accessToken) throw new Error(signInMessage);

  const endpoints = multiplayerEndpoints(
    import.meta.env["VITE_MULTIPLAYER_URL"],
    import.meta.env.DEV,
  );
  const startIndex = Math.floor(Math.random() * endpoints.length);
  let lastError: unknown;

  for (let offset = 0; offset < endpoints.length; offset += 1) {
    const endpoint = endpoints[(startIndex + offset) % endpoints.length];
    if (!endpoint) continue;
    try {
      const client = new Client(endpoint);
      return await client.joinOrCreate(roomName, { locationId, accessToken });
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError ?? new Error("No multiplayer server endpoint is configured.");
}
