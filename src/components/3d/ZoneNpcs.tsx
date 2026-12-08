import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { npcVisualProfile } from "@/game/npc-visual-profile";
import { useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import type { ZoneNpcSpec } from "@/game/neighborhood-interactions";
import { InteractableZone } from "./InteractableZone";

type PointFn = (x: number, y: number) => [number, number, number];

function ZoneNpcActor({
  npc,
  position,
  isInRange,
  isTargeted,
  onSelect,
  onHoverChange,
}: {
  npc: ZoneNpcSpec;
  position: [number, number, number];
  isInRange: boolean;
  isTargeted: boolean;
  onSelect: (id: string) => void;
  onHoverChange?: (id: string | null) => void;
}) {
  const visual = useMemo(
    () => npcVisualProfile(npc.id, { shirtColor: npc.shirtColor, trouserColor: npc.trouserColor }),
    [npc.id, npc.shirtColor, npc.trouserColor],
  );

  const shortName = npc.name.split("·")[0]?.trim() ?? npc.name;

  return (
    <InteractableZone
      id={npc.id}
      promptLabel={`Chat · ${shortName}`}
      position={position}
      hitSize={[1.1, 2.2, 1.1]}
      ringRadius={0.68}
      badgeHeight={2.15}
      isInRange={isInRange}
      isTargeted={isTargeted}
      onSelect={onSelect}
      {...(onHoverChange ? { onHoverChange } : {})}
    >
      <group name={`zone-npc-body-${npc.id}`} raycast={() => null}>
        <WorldCharacter
          name={npc.name}
          appearance={visual.appearance}
          gender={visual.gender}
          position={[0, 0, 0]}
          animation={isInRange ? "interact" : "idle"}
          poseUpdateInterval={1 / 15}
        />
      </group>
    </InteractableZone>
  );
}

export function ZoneNpcs({
  npcs,
  point,
  nearbyNpcId,
  targetedId,
  onSelect,
  onHoverChange,
}: {
  npcs: readonly ZoneNpcSpec[];
  point: PointFn;
  nearbyNpcId: string | null;
  targetedId: string | null;
  onSelect: (id: string) => void;
  onHoverChange?: (id: string | null) => void;
}) {
  const { invalidate } = useThree();
  const active = npcs.some((npc) => npc.id === nearbyNpcId || npc.id === targetedId);
  useEffect(() => {
    if (!active) return;
    const interval = window.setInterval(invalidate, 1000 / 12);
    return () => window.clearInterval(interval);
  }, [active, invalidate]);
  return (
    <group name="neighborhood-zone-npcs">
      {npcs.map((npc) => (
        <ZoneNpcActor
          key={npc.id}
          npc={npc}
          position={point(npc.position.x, npc.position.y)}
          isInRange={nearbyNpcId === npc.id}
          isTargeted={targetedId === npc.id}
          onSelect={onSelect}
          {...(onHoverChange ? { onHoverChange } : {})}
        />
      ))}
    </group>
  );
}
