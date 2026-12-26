import type { ReactNode } from "react";

/** Shared scene chrome: the same header as the house interior, used by every scene. */
export const sceneButtonClass =
  "inline-flex items-center rounded-full border border-border bg-background px-3 py-2 text-sm font-semibold text-ink hover:border-primary hover:text-primary";

export const scenePrimaryButtonClass =
  "inline-flex items-center rounded-full bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90";

export function SceneHeader({
  eyebrow,
  title,
  titleId,
  description,
  actions,
  level = "h2",
}: {
  level?: "h1" | "h2";
  eyebrow: string;
  title: string;
  titleId?: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
          {eyebrow}
        </p>
        {level === "h1" ? (
          <h1 id={titleId} className="font-display text-3xl font-black text-ink">
            {title}
          </h1>
        ) : (
          <h2 id={titleId} className="font-display text-3xl font-black text-ink">
            {title}
          </h2>
        )}
        {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex gap-2">{actions}</div> : null}
    </header>
  );
}
