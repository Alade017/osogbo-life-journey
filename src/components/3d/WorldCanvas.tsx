import { Canvas, type CanvasProps, type Camera } from "@react-three/fiber";
import { OrthographicCamera, PerspectiveCamera } from "three";
import {
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useRenderQuality } from "@/hooks/use-render-quality";
import { WORLD_RENDER_QUALITY } from "./render-quality";
import { HostContext } from "./world-scene-context";
import type { WorldSceneRegistry } from "./world-scene-registry";
const emptySnapshot = () => null;

/** Opt in only for audited, props-driven scenes whose providers live above the game host. */
export function WorldCanvas({
  persistent = true,
  inactiveFallback = true,
  ...props
}: Omit<CanvasProps, "camera"> & {
  camera?: Camera;
  persistent?: boolean;
  /** Allow secondary previews without duplicating an exclusive gameplay canvas. */
  inactiveFallback?: boolean;
  onSceneError?: (error: Error) => void;
}) {
  const registry = useContext(HostContext);
  const quality = WORLD_RENDER_QUALITY[useRenderQuality()];
  // Keep explicit lower DPR settings, but cap expensive canvases on constrained devices.
  const requested = props.dpr;
  const minDpr = Array.isArray(requested) ? requested[0] : 1;
  const maxDpr = Array.isArray(requested) ? requested[1] : quality.maxDpr;
  const fixedDpr = typeof requested === "number" ? requested : null;
  const dpr = useMemo<NonNullable<CanvasProps["dpr"]>>(
    () =>
      fixedDpr !== null
        ? Math.min(fixedDpr, quality.maxDpr)
        : [Math.min(minDpr, maxDpr, quality.maxDpr), Math.min(maxDpr, quality.maxDpr)],
    [fixedDpr, minDpr, maxDpr, quality.maxDpr],
  );
  if (!registry || !persistent) {
    const { onSceneError: _onSceneError, ...canvasProps } = props;
    return <Canvas {...canvasProps} dpr={dpr} />;
  }
  return <RegisteredCanvas registry={registry} {...props} dpr={dpr} inactiveFallback={inactiveFallback} />;
}
function RegisteredCanvas({
  registry,
  onSceneError,
  inactiveFallback,
  ...props
}: Omit<CanvasProps, "camera"> & {
  camera?: Camera;
  registry: WorldSceneRegistry;
  inactiveFallback: boolean;
  onSceneError?: ((error: Error) => void) | undefined;
}) {
  const id = useId();
  const anchor = useRef<HTMLDivElement>(null);
  const [registered, setRegistered] = useState(false);
  const isActive = useSyncExternalStore(
    registry.subscribe,
    () => registry.getSnapshot()?.id === id,
    () => false,
  );
  const error = useSyncExternalStore(
    registry.subscribe,
    () => registry.getSource(id)?.error ?? null,
    emptySnapshot,
  );
  const camera = useMemo(() => {
    if (props.camera) return props.camera;
    const next = props.orthographic
      ? new OrthographicCamera(-1, 1, 1, -1, 0.1, 1000)
      : new PerspectiveCamera(75, 1, 0.1, 1000);
    next.position.z = 5;
    return next;
  }, [props.camera, props.orthographic]);
  useLayoutEffect(() => {
    if (!anchor.current) return;
    registry.register({ id, anchor: anchor.current, props, camera, onError: onSceneError });
  }, [registry, id, props, camera, onSceneError]);
  useLayoutEffect(() => {
    setRegistered(true);
    return () => registry.unregister(id);
  }, [registry, id]);
  return (
    <div
      ref={anchor}
      className={props.className}
      style={{ width: "100%", height: "100%", position: "relative", ...props.style }}
    >
      {error ? (
        <div role="alert">
          <p>The 3D scene could not load.</p>
          <button type="button" onClick={() => registry.retry(id)}>
            Retry scene
          </button>
        </div>
      ) : registered && !isActive && inactiveFallback ? (
        <Canvas {...props} />
      ) : null}
    </div>
  );
}
