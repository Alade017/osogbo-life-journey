import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCamera, WorldLighting, WorldMaterial } from "@/components/3d/WorldScene";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { SceneInteractionOverlay } from "@/components/3d/SceneInteractionOverlay";
import { ShowroomAsset, SHOWROOM_LOAD_RADIUS, clearFailedShowroomAsset } from "@/components/3d/ShowroomAsset";
import { getShowroomModels } from "@/data/showroom-models";
import { showroomDestinations } from "@/data/showroom-destinations";
import { electronicsDisplays, electronicsNavigation, RETAIL_ROOM, RETAIL_COUNTER } from "@/game/electronics-navigation";
import type { WalkPoint } from "@/game/grid-walk-path";
import { useHouseMovement } from "@/hooks/use-house-movement";
import { useProductInspection } from "@/hooks/use-product-inspection";
import { useRenderQuality } from "@/hooks/use-render-quality";
import { q } from "@/lib/game";
import { normalizeEquippedItems } from "@/lib/equipment-service";
import { parseSavedAppearance } from "@/game/character-animation";
import type { Appearance } from "@/game/avatar-appearance";
import { VenueSceneBoundary } from "./VenueSceneBoundary";
import { useContextualVenueTarget, ContextualVenueControls, type ContextualVenueTarget } from "./ContextualVenueControls";

const slug = "post-office-cafe";
const models = getShowroomModels(slug);
const displays = electronicsDisplays(models.length);
const navigation = electronicsNavigation(displays);
const worldPoint = ([x,z]: WalkPoint): [number,number,number] => [x,0.06,z];

export default function ElectronicsShowroom() {
  const { data: character } = useQuery(q.character());
  const { data: equipment } = useQuery(q.equipment());
  const outfit = useMemo(() => normalizeEquippedItems(equipment), [equipment]);
  const raw = character?.appearance;
  const appearance = useMemo(() => raw && typeof raw === "object" && !Array.isArray(raw)
    ? raw as Appearance : parseSavedAppearance(raw), [raw]);
  const walker = useHouseMovement(slug, worldPoint(RETAIL_ROOM.spawn));
  const interaction = useContextualVenueTarget();
  const p = useProductInspection();
  const [status,setStatus] = useState("");
  const [failed,setFailed] = useState(false);
  const quality = useRenderQuality();
  const viewer: WalkPoint = [walker.position[0],walker.position[2]];
  const product = p.station === null ? undefined : models[p.station];
  const display = p.station === null ? undefined : displays[p.station];
  const inspecting = p.inspection && !!product && p.assets[product.id] === "ready";
  const blocked = failed || walker.walking || !character;

  async function move(point: WalkPoint, index?: number) {
    interaction.clear();
    p.setStation(null);
    p.setInspection(false);
    const [x,,z] = walker.positionRef.current;
    const route = index === undefined ? navigation.route([x,z],point) : navigation.approach([x,z],index);
    if (!route) { setStatus("Choose a clear aisle."); return; }
    setStatus("Walking…");
    if (await walker.walk(route.map(worldPoint))) {
      if (index !== undefined) p.setStation(index);
      setStatus("");
    }
  }
  const targets: ContextualVenueTarget[] = displays.flatMap((item,index) => {
    const model = models[index];
    return model ? [{ id: model.id, label: model.label, point: [item.x,item.z] as WalkPoint,
      run: () => void move([item.x,item.z],index) }] : [];
  });
  const active = interaction.resolve(targets,viewer,blocked || p.station !== null);
  return (
    <section className="destination-venue-root" aria-label={showroomDestinations[slug].name}>
      <header><h2>{showroomDestinations[slug].name}</h2></header>
      <div data-venue-viewport>
        <VenueSceneBoundary onError={() => setFailed(true)}>
          <WorldCanvas frameloop="demand" dpr={[1,1.25]} onSceneError={() => setFailed(true)}
            fallback={<p>The showroom could not load.</p>}>
            <WorldCamera width={inspecting ? 5 : RETAIL_ROOM.width} depth={inspecting ? 5 : RETAIL_ROOM.depth}
              stage horizontalOrbit={inspecting} verticalOrbit={inspecting}
              target={inspecting && display ? [display.x,1.4,display.z] : [viewer[0],1,viewer[1]]} zoom={1.5} />
            <WorldLighting size={20} />
            <mesh position={[0,-0.1,0]} onClick={(event) => {
              event.stopPropagation();
              if (event.delta <= 5 && !failed && character) void move([event.point.x,event.point.z]);
            }}>
              <boxGeometry args={[RETAIL_ROOM.width,0.2,RETAIL_ROOM.depth]} />
              <WorldMaterial tone="tileLight" />
            </mesh>
            <mesh position={[0,1.5,-RETAIL_ROOM.depth/2]}><boxGeometry args={[RETAIL_ROOM.width,3,0.2]} /><WorldMaterial /></mesh>
            {[-1,1].map(side => <mesh key={side} position={[side*RETAIL_ROOM.width/2,0.65,0]}><boxGeometry args={[0.2,1.3,RETAIL_ROOM.depth]} /><WorldMaterial /></mesh>)}
            <mesh position={[RETAIL_COUNTER.x,0.55,RETAIL_COUNTER.z]}><boxGeometry args={[RETAIL_COUNTER.width,1.1,RETAIL_COUNTER.depth]} /><WorldMaterial tone="timber" /></mesh>
            {displays.map((item,index) => {
              const model = models[index];
              if (!model) return null;
              return <group key={model.id} position={[item.x,0,item.z]} onClick={(event) => {
                event.stopPropagation();
                if (event.delta <= 5 && !blocked) { p.setStation(null); p.setInspection(false); interaction.select(model.id); }
              }}>
                <mesh position={[0,0.45,0]}><boxGeometry args={[item.width,0.9,item.depth]} /><WorldMaterial tone="timber" /></mesh>
                <group position={[0,0.9,0]}>
                  <ShowroomAsset product={model} viewer={viewer} position={[item.x,item.z]}
                    radius={SHOWROOM_LOAD_RADIUS[quality]} pinned={p.station === index}
                    limits={[item.width-0.2,1.8,item.depth-0.1]} attempt={p.attempts[model.id] ?? 0}
                    onReady={p.assetReady} onError={p.assetError} onUnmount={p.assetUnmounted} />
                </group>
              </group>;
            })}
            {active && <SceneInteractionOverlay position={[active.point[0],2.5,active.point[1]]}
              targetId={active.id} targetLabel={active.label}
              actions={[{id:active.id,label:"Approach "+active.label,onSelect:active.run}]}
              onDismiss={() => interaction.dismiss(active.id)} />}
            {product && display && !blocked && !inspecting && <SceneInteractionOverlay
              position={[display.x,2.5,display.z]} targetId={product.id} targetLabel={product.label}
              actions={p.assets[product.id] === "ready" ? [{id:"inspect",label:"Inspect product",onSelect:()=>p.setInspection(true)}]
                : p.assets[product.id] === "failed" ? [{id:"retry",label:"Retry model",onSelect:()=>{clearFailedShowroomAsset(product.url);p.retryAsset(product.id);}}]
                : [{id:"loading",label:"Loading model",disabledReason:"Please wait",onSelect:()=>undefined}]}
              onDismiss={()=>p.setStation(null)} />}
            {character && <WorldCharacter position={walker.position} facing={walker.facing}
              animation={walker.walking?"walk":"idle"} name={character.name} gender={character.gender}
              appearance={appearance} equipment={outfit} />}
          </WorldCanvas>
        </VenueSceneBoundary>
      </div>
      {inspecting ? <div className="hospital-context-controls"><button type="button" className="scene-interaction-pill" onClick={()=>p.setInspection(false)}>Return to character</button></div>
        : <ContextualVenueControls targets={targets} interaction={interaction} disabled={blocked} status={status} failed={failed} />}
    </section>
  );
}
