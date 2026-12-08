// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { createHousingApiHandlers } from "@/lib/housing-api.server";

function setup() {
  const calls = {
    rent: vi.fn(async () => ({ ok: true })),
    properties: vi.fn(async () => []),
    rentProperty: vi.fn(async () => ({ status: "current" })),
    payRent: vi.fn(async () => ({ status: "current" })),
    resolveOverdue: vi.fn(async () => ({ option: "loan" })),
  };
  return {
    calls,
    handlers: createHousingApiHandlers({
      authenticate: async () => "player-1",
      properties: calls.properties,
      eligible: async () => ({}),
      choose: async () => ({}),
      rent: calls.rent,
      rentProperty: calls.rentProperty,
      payRent: calls.payRent,
      resolveOverdue: calls.resolveOverdue,
      defer: async () => ({}),
      home: async () => ({}),
      mutateItem: async () => ({}),
    }),
  };
}

const requestId = "1f10c784-9835-4b03-aee2-d631ce868007";
const propertyId = "31111111-1111-4111-8111-111111111111";

describe("unified housing API handlers", () => {
  it("lists properties for the authenticated player", async () => {
    const { handlers, calls } = setup();
    const response = await handlers.getProperties(
      new Request("https://game.test/api/housing/properties"),
    );
    expect(response.status).toBe(200);
    expect(calls.properties).toHaveBeenCalledWith("player-1");
  });

  it("explains an overdue home switch instead of reporting an internal error", async () => {
    const { handlers, calls } = setup();
    calls.rentProperty.mockRejectedValueOnce(new Error("PAY_OVERDUE_RENT_FIRST"));
    const response = await handlers.postRent(
      new Request("https://game.test/api/housing/rent", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": requestId },
        body: JSON.stringify({ property_id: propertyId }),
      }),
    );
    const body = (await response.json()) as { error: { code: string; reason: string } };
    expect(response.status).toBe(409);
    expect(body.error.code).toBe("PAY_OVERDUE_RENT_FIRST");
    expect(body.error.reason).toContain("Pay your overdue rent");
    expect(body.error.reason).not.toMatch(/internal error/i);
  });

  it("never shows an unknown server code or 'internal error' to the player", async () => {
    const { handlers, calls } = setup();
    calls.rentProperty.mockRejectedValueOnce(new Error("SOMETHING_UNMAPPED happened"));
    const response = await handlers.postRent(
      new Request("https://game.test/api/housing/rent", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": requestId },
        body: JSON.stringify({ property_id: propertyId }),
      }),
    );
    const body = (await response.json()) as { error: { reason: string } };
    expect(body.error.reason).toBe("That change could not be completed. Try again.");
  });

  it("requires a UUID request receipt when renting a unified property", async () => {
    const { handlers, calls } = setup();
    const response = await handlers.postRent(
      new Request("https://game.test/api/housing/rent", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": requestId },
        body: JSON.stringify({ property_id: propertyId }),
      }),
    );
    expect(response.status).toBe(200);
    expect(calls.rentProperty).toHaveBeenCalledWith("player-1", propertyId, requestId);
  });

  it("delegates rent payment and overdue resolution only after validating receipts", async () => {
    const { handlers, calls } = setup();
    const pay = await handlers.postPayRent(
      new Request("https://game.test/api/housing/pay-rent", {
        method: "POST",
        headers: { "Idempotency-Key": requestId },
      }),
    );
    const resolve = await handlers.postResolveOverdue(
      new Request("https://game.test/api/housing/resolve-overdue", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": requestId },
        body: JSON.stringify({ option: "loan" }),
      }),
    );
    expect(pay.status).toBe(200);
    expect(resolve.status).toBe(200);
    expect(calls.payRent).toHaveBeenCalledWith("player-1", requestId);
    expect(calls.resolveOverdue).toHaveBeenCalledWith("player-1", "loan", requestId, null);
  });

  it("passes the rental kind to overdue resolution and refuses an unknown kind", async () => {
    const { handlers, calls } = setup();
    const stall = await handlers.postResolveOverdue(
      new Request("https://game.test/api/housing/resolve-overdue", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": requestId },
        body: JSON.stringify({ option: "job", kind: "stall" }),
      }),
    );
    expect(stall.status).toBe(200);
    expect(calls.resolveOverdue).toHaveBeenCalledWith("player-1", "job", requestId, "stall");

    const unknown = await handlers.postResolveOverdue(
      new Request("https://game.test/api/housing/resolve-overdue", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": requestId },
        body: JSON.stringify({ option: "job", kind: "garden" }),
      }),
    );
    expect(unknown.status).toBe(400);
    expect(calls.resolveOverdue).toHaveBeenCalledTimes(1);
  });

  it("passes the chosen district with a house rent", async () => {
    const { handlers, calls } = setup();
    const response = await handlers.postRent(
      new Request("https://game.test/api/housing/rent", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": requestId },
        body: JSON.stringify({ house_type_id: "studio-flat", district_slug: "oke-fia" }),
      }),
    );
    expect(response.status).toBe(200);
    expect(calls.rent).toHaveBeenCalledWith("player-1", "studio-flat", requestId, "oke-fia");
  });

  it("rejects a district name that is not a slug", async () => {
    const { handlers, calls } = setup();
    const response = await handlers.postRent(
      new Request("https://game.test/api/housing/rent", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": requestId },
        body: JSON.stringify({ house_type_id: "studio-flat", district_slug: "Oke Fia; drop" }),
      }),
    );
    expect(response.status).toBe(400);
    expect(calls.rent).not.toHaveBeenCalled();
  });

  it("explains that a district must be chosen before renting", async () => {
    const { handlers, calls } = setup();
    calls.rent.mockRejectedValueOnce(new Error("CHOOSE_DISTRICT"));
    const response = await handlers.postRent(
      new Request("https://game.test/api/housing/rent", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": requestId },
        body: JSON.stringify({ house_type_id: "studio-flat" }),
      }),
    );
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error.reason).toBe("Choose the district you want to live in first.");
  });
});
