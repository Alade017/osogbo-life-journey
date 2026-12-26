/** Light or dark styling for venue scenes. Saved on the account (profiles.app_theme). */
export const APP_THEMES = ["light", "dark"] as const;
export type AppTheme = (typeof APP_THEMES)[number];

export const DEFAULT_APP_THEME: AppTheme = "light";

/** Reads the saved value, falling back to light for anything unexpected. */
export function parseAppTheme(value: unknown): AppTheme {
  return typeof value === "string" && (APP_THEMES as readonly string[]).includes(value)
    ? (value as AppTheme)
    : DEFAULT_APP_THEME;
}
