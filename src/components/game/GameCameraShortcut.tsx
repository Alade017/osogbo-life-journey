import { useState } from "react";
import { Camera } from "lucide-react";
import { toast } from "sonner";
import { captureGameScreen } from "@/lib/camera-screen-capture";
import { savePhoto } from "@/lib/camera-gallery";
import "./game-camera-shortcut.css";

/** One tap captures the whole game screen into the Gallery app. */
export function GameCameraShortcut() {
  const [busy, setBusy] = useState(false);
  const [flashing, setFlashing] = useState(false);

  const capture = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const blob = await captureGameScreen();
      if (!blob) {
        toast.error("This screen could not be captured");
        return;
      }
      await savePhoto(blob, "Screen");
      setFlashing(true);
      window.setTimeout(() => setFlashing(false), 260);
      navigator.vibrate?.(40);
      toast.success("Saved to Gallery");
    } catch {
      toast.error("This screen could not be captured");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {flashing && <div className="game-capture-flash" aria-hidden="true" />}
      <button
        type="button"
        className="game-camera-shortcut"
        aria-label="Capture screen"
        aria-busy={busy}
        disabled={busy}
        title="Capture this screen to the Gallery"
        onClick={() => void capture()}
      >
        <Camera size={19} strokeWidth={2.3} aria-hidden="true" />
      </button>
    </>
  );
}

export default GameCameraShortcut;
