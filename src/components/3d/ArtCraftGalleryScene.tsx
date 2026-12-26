import { useMemo } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Vector3 } from "three";
import type { WalkPoint } from "@/game/grid-walk-path";
import {
  artCraftGallery,
  galleryBuildings,
  galleryExhibits,
  galleryFloor,
  galleryPassages,
  galleryPlants,
  type GalleryArea,
  type GalleryExhibit,
  type GalleryPassage,
} from "@/game/art-craft-gallery";
import { CanvasLabel } from "./CanvasLabel";
import { WorldInstances, WorldTrees, type WorldInstance } from "./WorldScene";

type XYZ = [number, number, number];
const laterite = "#a96d4f";
const timber = "#845036";
const clay = "#b96e50";
const sand = "#e6d2ae";
const green = "#447052";
const indigo = "#29415e";
const bronze = "#80562e";
const cream = "#efe1c5";
const box = (position: XYZ, scale: XYZ, rotation = 0, roll = 0): WorldInstance => ({
  position,
  scale,
  rotation,
  roll,
});

function Blocks({ items, color }: { items: WorldInstance[]; color: string }) {
  return <WorldInstances items={items} tone="wall" color={color} castShadow={false} />;
}

function tap(event: ThreeEvent<MouseEvent>, action: () => void) {
  event.stopPropagation();
  if (event.delta < 7) action();
}

function Sculpture({ exhibit }: { exhibit: GalleryExhibit }) {
  const { x, z, w, d } = exhibit.fixture;
  const tall = exhibit.id === "court-tall";
  const angled = exhibit.id === "court-forms";
  return (
    <group position={[x, 0, z]}>
      <Blocks color={sand} items={[box([0, 0.44, 0], [w, 0.88, d])]} />
      <mesh
        position={[0.04, tall ? 1.77 : 1.52, 0]}
        rotation={[0.18, angled ? 0.58 : 0.2, angled ? -0.35 : 0.27]}
        scale={tall ? [0.66, 1.45, 0.8] : [1, 1, 1]}
      >
        <torusGeometry args={[0.36, angled ? 0.08 : 0.12, 8, angled ? 4 : 14]} />
        <meshStandardMaterial color={bronze} metalness={0.28} roughness={0.52} />
      </mesh>
      <mesh position={[-0.13, tall ? 1.25 : 1.16, 0]} rotation={[0.09, 0.25, -0.23]}>
        <cylinderGeometry args={[0.14, 0.25, tall ? 0.78 : 0.59, 7]} />
        <meshStandardMaterial color={bronze} metalness={0.3} />
      </mesh>
    </group>
  );
}

function Display({ exhibit }: { exhibit: GalleryExhibit }) {
  const { x, z, w } = exhibit.fixture;
  const textile = exhibit.kind === "textile";
  const rotating = exhibit.id === "rotation";
  const fabric = rotating ? "#374d68" : indigo;
  return (
    <group position={[x, 0, z]}>
      <Blocks color={cream} items={[box([0, 1.12, 0], [w, 2.25, 0.2])]} />
      <Blocks
        color={textile ? fabric : timber}
        items={[-w * 0.24, w * 0.24].map((offset) =>
          box([offset, 1.21, 0.13], [w * 0.39, 1.41, 0.1]),
        )}
      />
      <Blocks
        color={textile ? "#b4c7d0" : "#c98250"}
        items={[-w * 0.24, w * 0.24].flatMap((offset, panel) =>
          Array.from({ length: 8 }, (_, column) =>
            Array.from({ length: 7 }, (_, row) => {
              const large = (column + row + panel) % (rotating ? 2 : 3) === 0;
              return box(
                [offset + (column - 3.5) * w * 0.043, 0.65 + row * 0.18, 0.19],
                [w * (large ? 0.023 : 0.011), large ? 0.105 : 0.052, 0.025],
                0,
                large ? Math.PI / 4 : 0,
              );
            }),
          ).flat(),
        )}
      />
      <Blocks
        color="#fbefd7"
        items={[-w * 0.24, w * 0.24].map((offset) => box([offset, 1.96, 0.16], [0.31, 0.07, 0.3]))}
      />
    </group>
  );
}

function ArchiveFurniture({ exhibit }: { exhibit: GalleryExhibit }) {
  const { x, z, w, d } = exhibit.fixture;
  if (exhibit.kind === "shelves") {
    return (
      <>
        <Blocks
          color={timber}
          items={[
            box([x, 1.12, z - 0.27], [w, 2.24, 0.23]),
            ...[0, 1, 2, 3, 4].map((row) => box([x, 0.15 + row * 0.47, z], [w, 0.09, d])),
          ]}
        />
        {["#9d6948", "#516757", "#cbac80"].map((color, group) => (
          <Blocks
            key={color}
            color={color}
            items={[0, 1, 2, 3].flatMap((row) =>
              Array.from({ length: 7 }, (_, col) =>
                box(
                  [x - 2 + (col * 3 + group) * 0.195, 0.37 + row * 0.47, z + 0.13],
                  [0.14, 0.29 + ((row + col) % 3) * 0.026, 0.4],
                ),
              ),
            )}
          />
        ))}
      </>
    );
  }
  const terminal = exhibit.kind === "terminal";
  return (
    <>
      <Blocks
        color={timber}
        items={[
          box([x, 0.93, z], [w, 0.13, d]),
          ...[-1, 1].map((side) =>
            box([x + side * (w / 2 - 0.18), 0.46, z], [0.13, 0.92, d * 0.84]),
          ),
        ]}
      />
      <Blocks
        color={terminal ? "#78a9be" : "#ede3ca"}
        items={[-0.28, 0, 0.28].map((offset) =>
          box(
            [x + w * offset, terminal ? 1.24 : 1.02, z - 0.12],
            [0.36, terminal ? 0.33 : 0.04, terminal ? 0.095 : 0.47],
          ),
        )}
      />
    </>
  );
}

function Exterior({ enter }: { enter: () => void }) {
  return (
    <>
      <Blocks color="#b7aa8b" items={[box([0, -0.13, 0], [25.4, 0.24, 28])]} />
      <Blocks color="#d2ab86" items={[box([0, -0.015, 4.7], [22, 0.06, 16.3])]} />
      {galleryBuildings.map(({ x, z, w, d }) => (
        <group key={x}>
          <Blocks color={laterite} items={[box([x, 3.05, z], [w, 6.1, d])]} />
          <Blocks color={green} items={[box([x, 6.13, z], [w + 0.48, 0.21, d + 0.5])]} />
          <group position={[x, 6.46, z]} rotation={[0, x ? Math.PI / 2 : 0, 0]}>
            {[-1, 1].map((side) => (
              <mesh
                key={side}
                position={[0, 0, (side * (x ? w : d)) / 4]}
                rotation={[side * 0.31, 0, 0]}
              >
                <boxGeometry args={[(x ? d : w) + 0.6, 0.18, (x ? w : d) * 0.55]} />
                <meshStandardMaterial color={clay} />
              </mesh>
            ))}
          </group>
          <Blocks
            color={timber}
            items={[0, 1].flatMap((level) =>
              [-0.36, 0, 0.36].map((offset) =>
                box([x + w * offset, 1.65 + level * 3.14, z + d / 2 + 0.02], [w * 0.16, 1.3, 0.12]),
              ),
            )}
          />
          <Blocks
            color="#c88d69"
            items={Array.from({ length: Math.floor(w * 3) }, (_, i) =>
              box(
                [x - w / 2 + (i + 0.5) / 3, 3.72, z + d / 2 + 0.15],
                [0.065, 0.71, 0.09],
                0,
                i % 2 ? 0.35 : -0.35,
              ),
            )}
          />
        </group>
      ))}
      <Blocks
        color={timber}
        items={[
          box([0, 3.4, -3.9], [5.8, 0.23, 1.15]),
          ...[-2.6, 2.6].map((x) => box([x, 1.68, -3.6], [0.22, 3.34, 0.22])),
          box([0, 3.92, -4.24], [5.2, 0.69, 0.18]),
        ]}
      />
      <mesh position={[0, 1.3, -4.43]} onClick={(event) => tap(event, enter)}>
        <boxGeometry args={[2.4, 2.6, 0.16]} />
        <meshStandardMaterial color="#644a37" />
      </mesh>
      <CanvasLabel position={[0, 3.94, -4.13]} text="ART & CRAFT GALLERY" fontSize={1.13} />
      <WorldTrees
        positions={galleryPlants.map(({ x, z }) => ({
          position: [x, z],
          height: 2.15,
          canopyScale: 1.22,
        }))}
      />
    </>
  );
}

function Interior({ area, stairs }: { area: "exhibition" | "archive"; stairs: () => void }) {
  const y = galleryFloor(area);
  return (
    <>
      <group position={[0, y, 0]}>
        <Blocks
          color={area === "archive" ? "#aa9b83" : "#bd986e"}
          items={
            y
              ? [
                  box([-1.45, -0.12, 0], [18.4, 0.23, 16]),
                  box([9.25, -0.12, -5.5], [3, 0.23, 5]),
                  box([9.25, -0.12, 5.98], [3, 0.23, 4]),
                ]
              : [box([0, -0.12, 0], [21.5, 0.23, 16])]
          }
        />
        <Blocks
          color={laterite}
          items={[
            box([0, 1.7, -7.8], [21.5, 3.4, 0.22]),
            box([-10.65, 1.7, 0], [0.22, 3.4, 15.7]),
            ...(area === "archive" ? [box([-1.3, 0.92, -5.3], [0.22, 1.84, 3.8])] : []),
          ]}
        />
        <Blocks
          color="#9aa899"
          items={[-7.5, -2.5, 2.5, 7.5].map((x) => box([x, 2.0, -7.65], [3.1, 1.27, 0.11]))}
        />
        <Blocks
          color={area === "archive" ? green : cream}
          items={[box([-4.5, 0.015, -0.3], [7, 0.04, 9.6]), box([4, 0.016, -1], [5.8, 0.04, 10.9])]}
        />
      </group>
      <group onClick={(event) => tap(event, stairs)}>
        <Blocks
          color={timber}
          items={Array.from({ length: 14 }, (_, i) => {
            const y = ((i + 1) * artCraftGallery.firstFloor) / 14;
            return box([9, y / 2, 4 - (i + 0.5) * 0.5], [2.1, y, 0.51]);
          })}
        />
        {[-1, 1].map((side) => (
          <mesh key={side} position={[9 + side, 2.32, 0.5]} rotation={[0.447, 0, 0]}>
            <boxGeometry args={[0.1, 0.1, 7.7]} />
            <meshStandardMaterial color={green} />
          </mesh>
        ))}
      </group>
    </>
  );
}

export function ArtCraftGalleryScene({
  area,
  active,
  onWalk,
  onExhibit,
  onPassage,
}: {
  area: GalleryArea;
  active?: string;
  onWalk: (point: WalkPoint) => void;
  onExhibit: (exhibit: GalleryExhibit) => void;
  onPassage: (passage: GalleryPassage) => void;
}) {
  const floor = galleryFloor(area);
  const outside = area === "courtyard";
  const stairs = galleryPassages[area].find((passage) => passage.stair);
  return (
    <>
      {outside ? (
        <Exterior
          enter={() => galleryPassages.courtyard[0] && onPassage(galleryPassages.courtyard[0])}
        />
      ) : (
        <Interior area={area} stairs={() => stairs && onPassage(stairs)} />
      )}
      <mesh
        position={[0, floor + 0.055, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        onClick={(event) => tap(event, () => onWalk([event.point.x, event.point.z]))}
      >
        <planeGeometry args={outside ? [25, 27.4] : [21.2, 15.9]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <group position={[0, floor, 0]}>
        {galleryExhibits[area].map((exhibit) => (
          <group key={exhibit.id} onClick={(event) => tap(event, () => onExhibit(exhibit))}>
            {exhibit.kind === "sculpture" ? (
              <Sculpture exhibit={exhibit} />
            ) : exhibit.kind === "textile" || exhibit.kind === "carving" ? (
              <Display exhibit={exhibit} />
            ) : (
              <ArchiveFurniture exhibit={exhibit} />
            )}
            <mesh
              position={[exhibit.point[0], 0.071, exhibit.point[1]]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <ringGeometry args={[0.23, 0.39, 20]} />
              <meshBasicMaterial color={active === exhibit.id ? "#76f3b9" : "#fff1c3"} />
            </mesh>
          </group>
        ))}
        {galleryPassages[area].map((passage) => (
          <mesh
            key={passage.to}
            position={[passage.approach[0], 0.071, passage.approach[1]]}
            rotation={[-Math.PI / 2, 0, 0]}
            onClick={(event) => tap(event, () => onPassage(passage))}
          >
            <ringGeometry args={[0.27, 0.45, 17]} />
            <meshBasicMaterial color="#b8e5c1" />
          </mesh>
        ))}
      </group>
    </>
  );
}

export function ArtCraftGalleryCamera({ area }: { area: GalleryArea }) {
  const target = useMemo(() => new Vector3(), []);
  const offset = useMemo(() => new Vector3(), []);
  useFrame(({ camera, size }) => {
    const outside = area === "courtyard";
    const aspect = size.width / Math.max(1, size.height);
    const distance = Math.max(1, 1.12 / Math.max(0.5, aspect));
    target.set(0, galleryFloor(area), outside ? 0.4 : -1);
    offset.set(outside ? 22 : 17, outside ? 32 : 21, outside ? 36 : 28).multiplyScalar(distance);
    camera.position.copy(target).add(offset);
    camera.lookAt(target);
  });
  return null;
}
