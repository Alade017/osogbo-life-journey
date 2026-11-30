import { districtAreas, type DistrictFootprint } from "@/lib/osogbo-districts";
import type { ThreeEvent } from "@react-three/fiber";
import { SceneHtml as Html } from "@/components/3d/SceneHtml";

type District = DistrictFootprint & {
  id: string;
  name: string;
  theme: string;
  traffic: string;
};

export function DistrictZones({
  districts,
  point,
  cell,
  onSelect,
}: {
  districts: readonly District[];
  point: (x: number, z: number) => [number, number, number];
  cell: number;
  onSelect: (id: string, event: ThreeEvent<MouseEvent>) => void;
}) {
  return (
    <>
      {districts.map((district) => {
        const a = district.gridArea;
        const [cx, , cz] = point(a.x + a.width / 2 - 0.5, a.z + a.depth / 2 - 0.5);
        return (
          <group key={district.id}>
            {districtAreas(district).map((area) => {
              const [x, , z] = point(area.x + area.width / 2 - 0.5, area.z + area.depth / 2 - 0.5);
              return (
                <mesh
                  key={`${area.x}:${area.z}`}
                  position={[x, 0.006, z]}
                  rotation={[-Math.PI / 2, 0, 0]}
                  onClick={(event) => onSelect(district.id, event)}
                >
                  <planeGeometry args={[area.width * cell, area.depth * cell]} />
                  <meshBasicMaterial transparent opacity={0} depthWrite={false} />
                </mesh>
              );
            })}
            <Html position={[cx, 0.2, cz]} center zIndexRange={[10, 0]} pointerEvents="none">
              <span className="district-label" data-traffic={district.traffic}>
                {district.name}
              </span>
            </Html>
          </group>
        );
      })}
    </>
  );
}
