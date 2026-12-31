import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CLINIC_FIXTURE_ACTIONS } from "@/game/clinic-furniture";

// clinic_visit_action is redefined by later migrations; the newest definition is the live one.
const migration = readFileSync(
  resolve(__dirname, "../../supabase/migrations/20261231090000_road_accident_injuries.sql"),
  "utf8",
);

/** Reads each `when 'id' then price:=N; health_delta:=N; stress_delta:=N;` line from clinic_visit_action. */
function serverActions() {
  const map = new Map<string, { price: number; health: number; stress: number }>();
  for (const match of migration.matchAll(/when '([a-z-]+)' then ([^\n]*)/g)) {
    const [, id, body] = match;
    if (!id || !body) continue;
    const read = (name: string) => {
      const found = body.match(new RegExp(`${name}:=(-?\\d+)`));
      return found ? Number(found[1]) : 0;
    };
    map.set(id, {
      price: read("price"),
      health: read("health_delta"),
      stress: read("stress_delta"),
    });
  }
  return map;
}

describe("clinic actions match the server", () => {
  const server = serverActions();
  const client = Object.values(CLINIC_FIXTURE_ACTIONS).flat();

  it("lists the same live actions on both sides", () => {
    const live = client
      .filter((action) => action.effects)
      .map((action) => action.id)
      .sort();
    expect(live).toEqual([...server.keys()].sort());
  });

  it("uses the same price and need effects for each live action", () => {
    for (const action of client) {
      if (!action.effects) continue;
      const expected = server.get(action.id);
      expect(expected, action.id).toBeDefined();
      expect(action.priceNaira, action.id).toBe(expected?.price);
      expect(action.effects.health ?? 0, action.id).toBe(expected?.health);
      expect(action.effects.stress ?? 0, action.id).toBe(expected?.stress);
    }
  });
});
