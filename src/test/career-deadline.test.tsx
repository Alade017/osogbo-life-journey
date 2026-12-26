// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useCareerDeadline } from "@/hooks/use-career-deadline";

afterEach(() => vi.useRealTimers());
describe("career deadline clock", () => {
  it("does not schedule an idle timer", () => {
    vi.useFakeTimers();
    renderHook(() => useCareerDeadline(0));
    expect(vi.getTimerCount()).toBe(0);
  });
  it("stops at the deadline and cleans up after unmount", () => {
    vi.useFakeTimers();
    vi.setSystemTime(1000);
    const view = renderHook(() => useCareerDeadline(2500));
    expect(vi.getTimerCount()).toBe(1);
    act(() => vi.advanceTimersByTime(1500));
    expect(view.result.current).toBe(2500);
    expect(vi.getTimerCount()).toBe(0);
    view.unmount();
  });
});
