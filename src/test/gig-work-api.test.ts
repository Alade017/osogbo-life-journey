import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    auth: {
      getUser: async () => ({ data: { user: { id: "user-1" } }, error: null }),
    },
    rpc,
  },
}));

import { handleGigActionRequest } from "@/lib/gig-work-api.server";

const KEY = "6b1e0a61-0000-4000-8000-000000000099";

function post(body: unknown) {
  return handleGigActionRequest(
    new Request("https://example.test/api/gig-work", {
      method: "POST",
      headers: {
        authorization: "Bearer token",
        "content-type": "application/json",
        "idempotency-key": KEY,
      },
      body: JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  rpc.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("gig work API error codes", () => {
  it("reports a player who cannot pay as INSUFFICIENT_FUNDS, not an internal error", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "INSUFFICIENT_FUNDS" } });
    const response = await post({
      action: "post",
      title: "Dish wash",
      description: "Wash plates for the evening",
      pay: 1000,
      payMax: 2000,
    });
    expect(response.status).toBe(402);
    expect(await response.json()).toEqual({ error: { code: "INSUFFICIENT_FUNDS" } });
  });

  it("reports a missing wallet as NO_WALLET", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "Wallet not found" } });
    const response = await post({ action: "apply", gigId: "6b1e0a61-0000-4000-8000-000000000001" });
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: { code: "NO_WALLET" } });
  });

  it("keeps unknown database failures as INTERNAL_ERROR", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "column does not exist" } });
    const response = await post({ action: "apply", gigId: "6b1e0a61-0000-4000-8000-000000000001" });
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: { code: "INTERNAL_ERROR" } });
  });
});
