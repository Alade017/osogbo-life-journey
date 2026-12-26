import { useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { CanvasTexture, SRGBColorSpace } from "three";
import { WorldMaterial } from "@/components/3d/WorldScene";
import type { MapBillboardMarker } from "./MapCanvas";
import type { districtBillboards } from "./atlas-geography";

const defaultBrands: Record<string, { name: string; subtitle: string }> = {
  olaiya: { name: "ALADTECH", subtitle: "Web Solutions" },
  "oke-fia": { name: "ELEGANCE", subtitle: "Tech Hub" },
};

function useBoardFace(name: string, subtitle: string, imageUrl: string | null | undefined) {
  const invalidate = useThree((state) => state.invalidate);
  const texture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 768;
    canvas.height = 288;
    const result = new CanvasTexture(canvas);
    result.colorSpace = SRGBColorSpace;
    return result;
  }, []);
  useEffect(() => () => texture?.dispose(), [texture]);
  useEffect(() => {
    if (!texture) return;
    const canvas = texture.image as HTMLCanvasElement;
    const context = canvas.getContext("2d");
    if (!context) return;
    const draw = (creative?: HTMLImageElement) => {
      context.fillStyle = "#324639";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.strokeStyle = "#d6b775";
      context.lineWidth = 6;
      context.strokeRect(12, 12, 744, 264);
      if (creative) {
        const scale = Math.min(226 / creative.naturalWidth, 222 / creative.naturalHeight);
        const width = creative.naturalWidth * scale;
        const height = creative.naturalHeight * scale;
        context.drawImage(creative, 36 + (226 - width) / 2, (288 - height) / 2, width, height);
      }
      const centre = creative ? 504 : 384;
      const maxWidth = creative ? 438 : 686;
      context.textAlign = "center";
      context.fillStyle = "#fff1d3";
      context.font = "bold 58px Georgia, serif";
      context.fillText(name, centre, 131, maxWidth);
      context.font = "32px system-ui, sans-serif";
      context.fillText(subtitle, centre, 194, maxWidth);
      texture.needsUpdate = true;
      invalidate();
    };
    draw();
    if (!imageUrl || !/^https?:\/\//i.test(imageUrl)) return;
    const creative = new Image();
    creative.crossOrigin = "anonymous";
    creative.onload = () => draw(creative);
    creative.src = imageUrl;
    return () => {
      creative.onload = null;
    };
  }, [name, subtitle, imageUrl, texture, invalidate]);
  return texture;
}

function DistrictBoard({
  name,
  subtitle,
  imageUrl,
  position,
  cell,
}: {
  name: string;
  subtitle: string;
  imageUrl?: string | null | undefined;
  position: [number, number, number];
  cell: number;
}) {
  const texture = useBoardFace(name, subtitle, imageUrl);
  return (
    <group position={position}>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * cell * 0.41, cell * 0.46, 0]} castShadow>
          <boxGeometry args={[0.12, cell * 0.92, 0.12]} />
          <WorldMaterial tone="timber" />
        </mesh>
      ))}
      <group position={[0, cell * 1.12, 0]}>
        <mesh castShadow>
          <boxGeometry args={[cell * 1.45, cell * 0.57, 0.14]} />
          <WorldMaterial tone="timber" />
        </mesh>
        <mesh position={[0, 0, 0.075]}>
          <planeGeometry args={[cell * 1.37, cell * 0.51]} />
          <meshBasicMaterial map={texture} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

export function DistrictBillboards3D({
  boards,
  campaigns,
  point,
  cell,
}: {
  boards: ReturnType<typeof districtBillboards>;
  campaigns: readonly MapBillboardMarker[];
  point: (x: number, z: number) => [number, number, number];
  cell: number;
}) {
  const byDistrict = new Map(campaigns.map((campaign) => [campaign.districtId, campaign]));
  return (
    <group name="district-billboards">
      {boards.map((board) => {
        const campaign = byDistrict.get(board.districtId);
        const fallback = defaultBrands[board.districtId] ?? {
          name: board.name,
          subtitle: "Osun Life",
        };
        return (
          <DistrictBoard
            key={board.districtId}
            name={campaign?.advertiserName ?? fallback.name}
            subtitle={campaign?.title ?? fallback.subtitle}
            imageUrl={campaign?.imageUrl}
            position={point(board.x, board.z)}
            cell={cell}
          />
        );
      })}
    </group>
  );
}
