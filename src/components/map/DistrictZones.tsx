import { SceneHtml as Html } from "@/components/3d/SceneHtml";

type District = {
  id: string;
  name: string;
  mapName: string;
  traffic: string;
  x: number;
  z: number;
  depth: number;
  mapIndex: number;
  subtitle: string;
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
        const [cx, , cz] = point(district.x, district.z + district.depth * 0.21);
        return (
          <group key={district.id}>
            <Html position={[cx, 0.2, cz]} center zIndexRange={[10, 0]} pointerEvents="none">
              <span className="district-atlas-label" data-traffic={district.traffic}>
                <span className="district-atlas-number">{district.mapIndex}</span>
                <span className="district-atlas-copy">
                  <strong>{district.mapName}</strong>
                  <small>{district.subtitle}</small>
                </span>
              </span>
            </Html>
          </group>
        );
      })}
    </>
  );
}
