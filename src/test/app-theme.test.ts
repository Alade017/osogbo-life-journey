import { describe, expect, it } from "vitest";
import { DEFAULT_APP_THEME, parseAppTheme } from "@/lib/app-theme";

describe("parseAppTheme", () => {
  it("keeps the two saved themes", () => {
    expect(parseAppTheme("light")).toBe("light");
    expect(parseAppTheme("dark")).toBe("dark");
  });

  it("falls back to light for anything unexpected", () => {
    expect(DEFAULT_APP_THEME).toBe("light");
    expect(parseAppTheme(undefined)).toBe("light");
    expect(parseAppTheme("neon")).toBe("light");
  });
});
