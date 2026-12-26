import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isOjaObaWalkable, OJA_OBA_MARKET } from "@/game/oja-oba-market";

const directions = ["north", "south", "east", "west"] as const;
type Facing = (typeof directions)[number];
type MarketPose = { x: number; z: number; facing: Facing; walking: boolean };
export type MarketVisitor = MarketPose & { name: string; gender: string };

const initialPose: MarketPose = {
  x: OJA_OBA_MARKET.spawn[0],
  z: OJA_OBA_MARKET.spawn[1],
  facing: "north",
  walking: false,
};

export function useOjaObaPresence(
  locationId: string | undefined,
  characterId: string | undefined,
  name: string | undefined,
  gender: string | undefined,
  pose: MarketPose,
) {
  const poseRef = useRef(pose);
  useEffect(() => {
    poseRef.current = pose;
  }, [pose]);

  const [visitors, setVisitors] = useState<Array<MarketVisitor & { id: string }>>([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!locationId || !characterId || !name) return;
    let active = true;
    let subscribed = false;
    let inFlight = false;
    let lastPose: MarketPose | null = null;
    const channel = supabase.channel(`oja-oba-scene:v1:${locationId}`, {
      config: { presence: { key: characterId } },
    });

    async function publish() {
      if (!active || !subscribed || inFlight || document.hidden) return;
      const { x, z, facing, walking } = poseRef.current;
      if (
        lastPose?.x === x &&
        lastPose.z === z &&
        lastPose.facing === facing &&
        lastPose.walking === walking
      )
        return;
      const next = { x, z, facing, walking };
      inFlight = true;
      try {
        if (
          (await channel.track({ ...next, name, gender: gender ?? "nonbinary" })) === "ok" &&
          subscribed
        ) {
          lastPose = next;
        }
      } catch {
        // A later heartbeat can retry after the transport recovers.
      } finally {
        inFlight = false;
      }
    }

    channel.on("presence", { event: "sync" }, () => {
      if (!active || !subscribed) return;
      const next = [];
      for (const [id, entries] of Object.entries(channel.presenceState<MarketVisitor>())) {
        if (id === characterId) continue;
        const player = entries.find(
          (entry) =>
            typeof entry.name === "string" &&
            entry.name.length > 0 &&
            isOjaObaWalkable([entry.x, entry.z]),
        );
        if (!player) continue;
        next.push({
          id,
          name: player.name.slice(0, 48),
          gender:
            player.gender === "male" || player.gender === "female" ? player.gender : "nonbinary",
          x: player.x,
          z: player.z,
          facing: directions.includes(player.facing) ? player.facing : initialPose.facing,
          walking: player.walking === true,
        });
      }
      setVisitors(next);
    });

    channel.subscribe((status) => {
      if (!active) return;
      subscribed = status === "SUBSCRIBED";
      lastPose = null;
      setConnected(subscribed);
      if (subscribed) void publish();
      else setVisitors([]);
    });

    const timer = window.setInterval(publish, 350);
    return () => {
      active = false;
      subscribed = false;
      window.clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [locationId, characterId, name, gender]);

  return { visitors, connected };
}
