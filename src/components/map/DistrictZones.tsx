import { SceneHtml as Html } from "@/components/3d/SceneHtml";

import type { DistrictFootprint } from "@/lib/osogbo-districts";

type District = DistrictFootprint & {
  id: string;
  name: string;
  theme: string;
  traffic: string;
};

export function DistrictZones({
  districts,
  point,
}: {
  districts: readonly District[];
  point: (x: number, z: number) => [number, number, number];
}) {
  return (
    <>
      {districts.map((district) => {
        const a = district.gridArea;
        const [cx, , cz] = point(a.x + a.width / 2 - 0.5, a.z + a.depth / 2 - 0.5);
        return (
          <group key={district.id}>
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
