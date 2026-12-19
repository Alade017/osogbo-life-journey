import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
const toastSuccess = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: (...args: unknown[]) => rpc(...args) },
}));
vi.mock("sonner", () => ({ toast: { success: (...args: unknown[]) => toastSuccess(...args) } }));

import { useOfflineCareerSettlement } from "@/hooks/use-offline-career-settlement";

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient();
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("useOfflineCareerSettlement", () => {
  beforeEach(() => {
    rpc.mockReset();
    toastSuccess.mockReset();
    rpc.mockResolvedValue({ data: { shifts: 5, earned: 17500, xp: 90 }, error: null });
  });

  it("settles offline work once and shows a summary when shifts were worked", async () => {
    const { unmount } = renderHook(() => useOfflineCareerSettlement("char-settle-1"), { wrapper });

    await waitFor(() => expect(toastSuccess).toHaveBeenCalledTimes(1));
    expect(rpc).toHaveBeenCalledWith("settle_offline_career");
    expect(toastSuccess.mock.calls[0]?.[0]).toContain("5 shifts");
    expect(toastSuccess.mock.calls[0]?.[0]).toContain("₦17,500");
    unmount();
  });

  it("does not settle again for the same character in the same app session", async () => {
    const first = renderHook(() => useOfflineCareerSettlement("char-settle-2"), { wrapper });
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledTimes(1));
    first.unmount();

    const second = renderHook(() => useOfflineCareerSettlement("char-settle-2"), { wrapper });
    await Promise.resolve();
    const settleCalls = rpc.mock.calls.filter((call) => call[0] === "settle_offline_career");
    expect(settleCalls).toHaveLength(1);
    second.unmount();
  });

  it("shows no toast when no shifts were missed", async () => {
    rpc.mockResolvedValue({ data: { shifts: 0, earned: 0, xp: 0 }, error: null });
    const { unmount } = renderHook(() => useOfflineCareerSettlement("char-settle-3"), { wrapper });

    await waitFor(() =>
      expect(rpc.mock.calls.some((call) => call[0] === "settle_offline_career")).toBe(true),
    );
    await Promise.resolve();
    expect(toastSuccess).not.toHaveBeenCalled();
    unmount();
  });
});
