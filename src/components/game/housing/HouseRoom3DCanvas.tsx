import { useMemo, useRef } from "react";
import { PerspectiveCamera } from "three";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { ScreenCaptureBridge } from "@/components/3d/ScreenCaptureBridge";
import { useRenderQuality } from "@/hooks/use-render-quality";
import { WORLD_RENDER_QUALITY } from "@/components/3d/render-quality";
import { HouseRoom3D, type HouseRoom3DProps } from "./HouseRoom3D";

/**
 * Reusable host for the authored house interior. The scene tree itself can also be
 * mounted directly inside an existing R3F Canvas through HouseRoom3D's
 * canvasContentOnly mode.
 */
export type HouseRoom3DCanvasProps = Omit<HouseRoom3DProps, "canvasContentOnly" | "overlayHostRef">;

export function HouseRoom3DCanvas(props: HouseRoom3DCanvasProps) {
  const quality = WORLD_RENDER_QUALITY[useRenderQuality()];
  const camera = useMemo(() => {
    const value = new PerspectiveCamera(42, 1, 0.1, 80);
    value.position.set(0, 4, 12);
    value.lookAt(0, 0, 0);
    return value;
  }, []);
  const overlayHost = useRef<HTMLDivElement>(null!);

  return (
    <div
      className="house-3d-scene"
      aria-label={`${props.houseTypeId.replaceAll("-", " ")} 3D room`}
    >
      <WorldCanvas
        onSceneError={() => props.onSceneAvailability?.(false)}
        style={{ touchAction: "none" }}
        frameloop="demand"
        dpr={[1, Math.min(1.25, quality.maxDpr)]}
        shadows="percentage"
        camera={camera}
        gl={{ antialias: false, powerPreference: "low-power" }}
      >
        <ScreenCaptureBridge />
        <HouseRoom3D
          {...props}
          canvasContentOnly
          overlayHostRef={overlayHost}
        />
      </WorldCanvas>
      <div
        ref={overlayHost}
        style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 2 }}
      />
    </div>
  );
}
