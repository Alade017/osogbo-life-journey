import { toBlob } from "html-to-image";

/**
 * The 3D scene registers how to read its current frame. The game canvas only renders on demand,
 * so the registered function renders first and then reads the frame in the same step.
 */
export type ScreenCapture = () => Promise<Blob | null>;

let activeCapture: ScreenCapture | null = null;

export function registerScreenCapture(capture: ScreenCapture): () => void {
  activeCapture = capture;
  return () => {
    if (activeCapture === capture) activeCapture = null;
  };
}

export function hasScreenCapture(): boolean {
  return activeCapture !== null;
}

/** Elements that must not appear in a capture, such as the camera button itself. */
const EXCLUDED = ".game-camera-shortcut, .game-capture-flash";

/**
 * Everything on the game screen as a PNG: the page UI and the 3D view. The 3D canvas keeps its
 * last frame (preserveDrawingBuffer), so it can be read here. Falls back to the 3D view alone.
 */
export async function captureGameScreen(): Promise<Blob | null> {
  try {
    const blob = await toBlob(document.body, {
      pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
      skipFonts: true,
      cacheBust: true,
      filter: (node) => !(node instanceof Element && node.matches(EXCLUDED)),
    });
    if (blob) return blob;
  } catch {
    // Fall through to the 3D-only capture below.
  }
  if (!activeCapture) return null;
  try {
    return await activeCapture();
  } catch {
    return null;
  }
}
