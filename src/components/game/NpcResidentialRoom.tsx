import { useMemo, type RefObject } from "react";
import type { AvatarAnimationState, AvatarEquipment } from "@/components/game/Avatar";
import type { Appearance } from "@/game/avatar-appearance";
import type { HousePlacement } from "@/components/game/housing/HouseRoomScene";
import { HouseRoom3D } from "@/components/game/housing/HouseRoom3D";
import { HouseRoom3DCanvas } from "@/components/game/housing/HouseRoom3DCanvas";
import type { NpcResidentialInteriorBlueprint } from "@/game/npc-population-residential-blueprint";

export type NpcResidentialRoomProps = Readonly<{
  blueprint: NpcResidentialInteriorBlueprint;
  npcName: string;
  actorPosition: [number, number, number];
  actorFacing?: string;
  appearance?: Appearance;
  gender?: string;
  equipment?: readonly AvatarEquipment[];
  animationState?: AvatarAnimationState | "interact";
  taskPose?: "sit" | "wash" | "cook" | "collect" | "stretch";
  doorOpen?: boolean;
  wallsClosed?: boolean | null;
  /** Only placements sourced from this residence's authored interior data may be supplied. */
  placements?: readonly HousePlacement[];
  onWalk: (point: [number, number, number]) => void;
  onSceneAvailability?: (available: boolean) => void;
}>;

const noPlacementAction = () => undefined;

/**
 * Renders one NPC's assigned, catalogue-backed residence using the same authored
 * room renderer as player homes. This component does not grant access, move the
 * NPC, create furniture, or register rest stations; those remain scene-adapter duties.
 */
export function NpcResidentialRoom({
  blueprint,
  npcName,
  actorPosition,
  actorFacing = "south",
  appearance,
  gender = "nonbinary",
  equipment = [],
  animationState = "idle",
  taskPose,
  doorOpen = false,
  wallsClosed = null,
  placements = [],
  onWalk,
  onSceneAvailability,
}: NpcResidentialRoomProps) {
  const { slots, authoredPlacements } = useNpcResidentialRoomData(blueprint, placements);

  return (
    <HouseRoom3DCanvas
      onSceneAvailability={onSceneAvailability}
      houseTypeId={blueprint.houseType.id}
      accessoryBand="basic"
      slots={slots}
      placements={authoredPlacements}
      characterName={npcName}
      showCharacter
      actorPosition={actorPosition}
      actorFacing={actorFacing}
      appearance={appearance}
      gender={gender}
      equipment={equipment}
      animationState={animationState}
      {...(taskPose ? { taskPose } : {})}
      doorOpen={doorOpen}
      wallsClosed={wallsClosed}
      onWalk={onWalk}
      editMode={false}
      moveEnabled={false}
      onSelectPlacement={noPlacementAction}
      onSelectSlot={noPlacementAction}
      onMove={noPlacementAction}
      onMovePosition={noPlacementAction}
    />
  );
}


/** Shared validation keeps standalone and embedded rooms on the same authored data. */
function useNpcResidentialRoomData(
  blueprint: NpcResidentialInteriorBlueprint,
  placements: readonly HousePlacement[],
) {
  const slots = useMemo(() => blueprint.slots.map((slot) => ({ ...slot })), [blueprint.slots]);
  const authoredPlacements = useMemo(() => {
    const slotIds = new Set(slots.map((slot) => slot.id));
    return placements
      .filter((placement) =>
        !!placement.id.trim() &&
        !!placement.item_id.trim() &&
        !!placement.art_key.trim() &&
        !!placement.category.trim() &&
        !!placement.slot_type.trim() &&
        slotIds.has(placement.slot) &&
        (placement.x === undefined || (Number.isFinite(placement.x) && placement.x >= 0 && placement.x <= 100)) &&
        (placement.y === undefined || (Number.isFinite(placement.y) && placement.y >= 0 && placement.y <= 100))
      )
      .map((placement) => ({ ...placement }));
  }, [placements, slots]);
  return { slots, authoredPlacements };
}

export type NpcResidentialRoomSceneContentProps = Omit<
  NpcResidentialRoomProps,
  "onSceneAvailability"
> & Readonly<{
  overlayHostRef: RefObject<HTMLDivElement>;
  onSceneAvailability?: (available: boolean) => void;
}>;

/**
 * Renders the same authored residence inside an existing R3F Canvas.
 * The parent scene retains ownership of camera and lighting; no nested Canvas is created.
 */
export function NpcResidentialRoomSceneContent({
  blueprint,
  npcName,
  actorPosition,
  actorFacing = "south",
  appearance,
  gender = "nonbinary",
  equipment = [],
  animationState = "idle",
  taskPose,
  doorOpen = false,
  wallsClosed = null,
  placements = [],
  onWalk,
  onSceneAvailability,
  overlayHostRef,
}: NpcResidentialRoomSceneContentProps) {
  const { slots, authoredPlacements } = useNpcResidentialRoomData(blueprint, placements);
  return (
    <HouseRoom3D
      canvasContentOnly
      externalSceneEnvironment
      overlayHostRef={overlayHostRef}
      onSceneAvailability={onSceneAvailability}
      houseTypeId={blueprint.houseType.id}
      accessoryBand="basic"
      slots={slots}
      placements={authoredPlacements}
      characterName={npcName}
      showCharacter
      actorPosition={actorPosition}
      actorFacing={actorFacing}
      appearance={appearance}
      gender={gender}
      equipment={equipment}
      animationState={animationState}
      {...(taskPose ? { taskPose } : {})}
      doorOpen={doorOpen}
      wallsClosed={wallsClosed}
      onWalk={onWalk}
      editMode={false}
      moveEnabled={false}
      onSelectPlacement={noPlacementAction}
      onSelectSlot={noPlacementAction}
      onMove={noPlacementAction}
      onMovePosition={noPlacementAction}
    />
  );
}
