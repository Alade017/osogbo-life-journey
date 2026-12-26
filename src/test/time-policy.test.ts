import { describe, expect, it } from "vitest";
import { formatCountdown, formatGameMinutesWait } from "@/lib/time-policy";

describe("countdown format", () => {
  it("shows minutes and seconds", () => {
    expect(formatCountdown(6)).toBe("00:06");
    expect(formatCountdown(90)).toBe("01:30");
    expect(formatCountdown(600)).toBe("10:00");
  });

  it("rounds partial seconds up, so a countdown never shows 00:00 early", () => {
    expect(formatCountdown(5.2)).toBe("00:06");
    expect(formatCountdown(0.1)).toBe("00:01");
  });

  it("never goes negative or breaks on bad input", () => {
    expect(formatCountdown(-4)).toBe("00:00");
    expect(formatCountdown(Number.NaN)).toBe("00:00");
  });

  it("shows a game-minute activity as the real time it takes at normal speed", () => {
    expect(formatGameMinutesWait(10)).toBe("01:00");
    expect(formatGameMinutesWait(20)).toBe("02:00");
    expect(formatGameMinutesWait(480)).toBe("48:00");
    expect(formatGameMinutesWait(0.5)).toBe("00:03");
    expect(formatGameMinutesWait(null)).toBe("--:--");
    expect(formatGameMinutesWait(undefined)).toBe("--:--");
  });
});
