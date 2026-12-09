import { useCallback, useEffect, useRef, useState } from "react";
import { NEIGHBORHOOD_CAMERA } from "@/components/3d/world-theme";

/** Camera state is derived from confirmed local-player snapshots, not movement intent. */
export function useNeighborhoodCameraFollow(
  sessionId: string,
  x: number | undefined,
  y: number | undefined,
  onZoomChange: (zoom: number) => void,
) {
  const [manualFollow, setManualFollow] = useState(false);
  const [moving, setMoving] = useState(false);
  const previous = useRef<{ id: string; x: number; y: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resetZoom = useRef(onZoomChange);
  resetZoom.current = onZoomChange;
  const clearTimer = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  useEffect(() => {
    if (!sessionId || x === undefined || y === undefined ||
        !Number.isFinite(x) || !Number.isFinite(y)) {
      previous.current = null;
      clearTimer();
      setMoving(false);
      setManualFollow(false);
      return;
    }
    const last = previous.current;
    previous.current = { id: sessionId, x, y };
    if (!last || last.id !== sessionId) {
      clearTimer();
      setMoving(false);
      setManualFollow(false);
      return;
    }
    if (last.x === x && last.y === y) return;
    setMoving(true);
    clearTimer();
    timer.current = setTimeout(() => {
      timer.current = null;
      setMoving(false);
      setManualFollow(false);
      resetZoom.current(NEIGHBORHOOD_CAMERA.defaultZoom);
    }, NEIGHBORHOOD_CAMERA.movementIdleMs);
  }, [sessionId, x, y, clearTimer]);
  useEffect(() => clearTimer, [clearTimer]);

  return { following: moving || manualFollow, automatic: moving, setManualFollow };
}
