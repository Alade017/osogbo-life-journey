import { useLayoutEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { LoadingSpinner } from "./LoadingSpinner";
import "./world-loading.css";

/** Full-page loaders: a bouncing ball by default, or a house being built for home loads. */
export type LoadingVisual = "ball" | "house";

function ScreenVisual({ visual }: { visual: LoadingVisual }) {
  if (visual === "house") {
    return (
      <svg
        className="world-loading-house"
        viewBox="0 0 120 100"
        aria-hidden="true"
        focusable="false"
      >
        <line className="world-loading-house-ground" x1="8" y1="92" x2="112" y2="92" />
        <path
          className="world-loading-house-walls"
          pathLength={1}
          d="M30 92 V50 M90 92 V50 M30 50 L60 24 L90 50"
        />
        <path className="world-loading-house-chimney" pathLength={1} d="M76 34 V18 H84 V40" />
        <rect className="world-loading-house-door" x="52" y="66" width="16" height="26" rx="1" />
        <circle className="world-loading-house-knob" cx="64" cy="80" r="1.4" />
      </svg>
    );
  }
  return (
    <span className="world-loading-bounce" aria-hidden="true">
      <span className="world-loading-ball" />
      <span className="world-loading-ball-shadow" />
    </span>
  );
}

export function WorldLoadingIndicator({
  title,
  detail,
  progress,
  presentation = "inline",
  visual = "ball",
  action,
  animated = true,
}: {
  title: string;
  detail?: string;
  progress?: number;
  presentation?: "inline" | "screen";
  visual?: LoadingVisual;
  action?: ReactNode;
  /** Static loaders keep their text but drop the spinner, ball and house animation. */
  animated?: boolean;
}) {
  // Layout effect: the full-page screen mounts before the browser paints, so the
  // page underneath never shows for a frame.
  const [mounted, setMounted] = useState(false);
  useLayoutEffect(() => {
    if (presentation === "screen") setMounted(true);
  }, [presentation]);
  const isDeterminate = typeof progress === "number";
  const value = isDeterminate ? Math.max(0, Math.min(100, progress)) : undefined;
  const isScreen = presentation === "screen";
  const showBar = (isScreen && animated) || isDeterminate;
  const indicator = (
    <div
      className={isScreen ? "world-loading-indicator is-screen" : "world-loading-indicator"}
      role="status"
      aria-live="polite"
    >
      {!isScreen && animated && <LoadingSpinner className="world-loading-spinner" />}
      {isScreen && animated && <ScreenVisual visual={visual} />}
      <strong>{title}</strong>
      {showBar && (
        <div
          className={`world-loading-bar${isDeterminate ? "" : " is-indeterminate"}`}
          role="progressbar"
          aria-label={title}
          aria-valuemin={0}
          aria-valuemax={100}
          {...(value === undefined ? {} : { "aria-valuenow": value })}
        >
          <span style={value === undefined ? undefined : { width: `${value}%` }} />
        </div>
      )}
      {detail && <span className="world-loading-detail">{detail}</span>}
      {action}
    </div>
  );
  if (!isScreen && !animated) return <div className="world-loading-static">{indicator}</div>;
  if (!isScreen) return indicator;
  return mounted && typeof document !== "undefined"
    ? createPortal(<div className="world-loading-overlay">{indicator}</div>, document.body)
    : null;
}
