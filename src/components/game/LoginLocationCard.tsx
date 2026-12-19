import { useState } from "react";
import "./login-location-card.css";

const SHOWN_KEY = "osun-login-location-card";

function readShown(): boolean {
  try {
    return window.sessionStorage.getItem(SHOWN_KEY) === "shown";
  } catch {
    return false;
  }
}

function markShown() {
  try {
    window.sessionStorage.setItem(SHOWN_KEY, "shown");
  } catch {
    // Storage can be blocked; the card then shows once per page load.
  }
}

/**
 * Shows once per login session where the character is, for example "Your player is at Elegance
 * Tech Hub". Dismissed with a button; the choice is remembered for the session only.
 */
export function LoginLocationCard({ locationName }: { locationName: string | undefined }) {
  const [open, setOpen] = useState(() => !!locationName && !readShown());

  if (!open || !locationName) return null;

  return (
    <section className="login-location-card" role="status" aria-label="Where your player is">
      <p>
        Your player is at <strong>{locationName}</strong>
      </p>
      <button
        type="button"
        onClick={() => {
          markShown();
          setOpen(false);
        }}
      >
        OK
      </button>
    </section>
  );
}
