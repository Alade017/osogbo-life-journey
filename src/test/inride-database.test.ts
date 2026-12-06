// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from "vitest";

const migrationPath = "supabase/migrations/20261206120000_inride_rides.sql";
const alice = "11111111-1111-4111-8111-111111111111";
const aliceCharacter = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const mallId = "66666666-aaaa-4aaa-8aaa-666666666666";
const marketId = "77777777-aaaa-4aaa-8aaa-777777777777";
let db: PGlite;

async function query<T>(sql: string, params: unknown[] = []) {
  await db.exec("savepoint inride_call");
  try {
    const response = await db.query<T>(sql, params);
    await db.exec("release savepoint inride_call");
    return response.rows;
  } catch (error) {
    await db.exec("rollback to savepoint inride_call;release savepoint inride_call");
    throw error;
  }
}

async function value<T>(sql: string, params: unknown[] = []) {
  return (await query<{ result: T }>(`select ${sql} as result`, params))[0]!.result;
}

/** Moves the rider's trip back in time, so the server sees a due change on its next sync. */
async function ageTrip(column: string, seconds: number) {
  await query(
    `update public.inride_trips set ${column} = now() - make_interval(secs => $1)
     where character_id = $2`,
    [seconds, aliceCharacter],
  );
}

async function sync() {
  await query("select public.inride_sync()");
}

async function cash() {
  return (
    await query<{ balance: number; total_expenses: number }>(
      "select balance, total_expenses from public.wallets where user_id = $1",
      [alice],
    )
  )[0]!;
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('test.user_id', true), '')::uuid
    $$;
    grant usage on schema auth to authenticated;
    grant execute on function auth.uid() to authenticated;
    grant usage on schema public to authenticated;

    create table public.locations (
      id uuid primary key, slug text not null unique, name text not null,
      is_active boolean not null default true
    );
    create table public.characters (
      id uuid primary key, user_id uuid not null, current_location_id uuid
    );
    create table public.town_service_prices (
      service text primary key, amount_minor bigint not null, active boolean not null default true
    );
    create table public.wallets (
      id uuid primary key default gen_random_uuid(),
      user_id uuid not null, character_id uuid not null,
      balance bigint not null, total_expenses bigint not null default 0
    );
    create table public.transactions (
      id uuid primary key default gen_random_uuid(),
      user_id uuid not null, wallet_id uuid not null, character_id uuid not null,
      amount bigint not null, kind text not null, category text not null,
      description text not null, transaction_type text not null, account text not null,
      source text not null, destination text not null, balance_after bigint not null,
      metadata jsonb not null
    );
    create table public.economy_request_results (
      character_id uuid not null, request_id uuid not null, operation text not null,
      result jsonb not null, primary key(character_id, request_id, operation)
    );
    create function public._my_character_id() returns uuid
      language sql stable security definer set search_path = public as $$
      select id from public.characters where user_id = auth.uid() order by id limit 1
    $$;

    insert into public.locations(id, slug, name) values
      ('${mallId}', 'osun-mall', 'Osun Mall'),
      ('${marketId}', 'town-market', 'Town market');
    insert into public.characters values ('${aliceCharacter}', '${alice}', '${mallId}');
    insert into public.town_service_prices values ('okada_ride', 650, true);
    insert into public.wallets(user_id, character_id, balance, total_expenses)
      values ('${alice}', '${aliceCharacter}', 5000, 0);
  `);
  await db.exec(readFileSync(migrationPath, "utf8"));
}, 60_000);

beforeEach(async () => {
  await db.exec("begin");
  await db.query("select set_config('test.user_id', $1, true)", [alice]);
});

afterEach(async () => {
  await db.exec("rollback;reset role");
});

afterAll(async () => {
  await db?.close();
});

it("prices InRide at ₦1,000 and removes the old Okada price", async () => {
  expect(
    await query("select service, amount_minor from public.town_service_prices order by service"),
  ).toEqual([{ service: "inride_fare", amount_minor: 1000 }]);
});

it("orders a ride from inside a building, with the building as the pick-up", async () => {
  const result = await value<{ status: string; suggested: number }>(
    "public.inride_request($1, $2, $3)",
    ["town-market", 1000, "10000000-0000-4000-8000-000000000001"],
  );
  expect(result).toMatchObject({ status: "searching", suggested: 1000, offer: 1000 });
  expect(
    await query("select pickup_location_id = $1 as from_mall from public.inride_trips", [mallId]),
  ).toEqual([{ from_mall: true }]);
});

it("refuses an offer below 70% of the suggested fare", async () => {
  await expect(
    value("public.inride_request($1, $2, $3)", [
      "town-market",
      650,
      "10000000-0000-4000-8000-000000000002",
    ]),
  ).rejects.toThrow("Offer at least 700");
});

it("returns the original trip when the same request is sent again", async () => {
  const requestId = "10000000-0000-4000-8000-000000000003";
  const first = await value("public.inride_request($1, $2, $3)", ["town-market", 1000, requestId]);
  const again = await value("public.inride_request($1, $2, $3)", ["town-market", 1000, requestId]);
  expect(again).toEqual(first);
  expect(await query("select id from public.inride_trips")).toHaveLength(1);
});

it("refuses a ride the rider cannot pay for", async () => {
  await query("update public.wallets set balance = 500 where user_id = $1", [alice]);
  await expect(
    value("public.inride_request($1, $2, $3)", [
      "town-market",
      1000,
      "10000000-0000-4000-8000-000000000004",
    ]),
  ).rejects.toThrow("Insufficient cash");
});

it("charges the offer once a driver accepts it at or above the suggested fare", async () => {
  await value("public.inride_request($1, $2, $3)", [
    "town-market",
    1200,
    "10000000-0000-4000-8000-000000000005",
  ]);
  await ageTrip("created_at", 11);
  await sync();
  expect(await query("select status, agreed_fare_minor from public.inride_trips")).toEqual([
    { status: "driver_en_route", agreed_fare_minor: 1200 },
  ]);
  expect(await cash()).toEqual({ balance: 3800, total_expenses: 1200 });
  expect(
    await query("select source, amount from public.transactions where user_id = $1", [alice]),
  ).toEqual([{ source: "InRide", amount: 1200 }]);
});

it("counter-offers a low offer, and charges the counter-offer only when the rider accepts", async () => {
  await value("public.inride_request($1, $2, $3)", [
    "town-market",
    700,
    "10000000-0000-4000-8000-000000000006",
  ]);
  await ageTrip("created_at", 11);
  await sync();
  const [trip] = await query<{ id: string; status: string; counter_minor: number }>(
    "select id, status, counter_minor from public.inride_trips",
  );
  expect(trip!.status).toBe("counter_offer");
  expect(trip!.counter_minor).toBeGreaterThanOrEqual(1000);
  expect(trip!.counter_minor).toBeLessThanOrEqual(1150);
  expect(await cash()).toEqual({ balance: 5000, total_expenses: 0 });

  await value("public.inride_respond($1, $2)", [trip!.id, true]);
  expect(await query("select status from public.inride_trips")).toEqual([
    { status: "driver_en_route" },
  ]);
  expect(await cash()).toEqual({
    balance: 5000 - trip!.counter_minor,
    total_expenses: trip!.counter_minor,
  });
});

it("cancels a counter-offer the rider declines without charging", async () => {
  await value("public.inride_request($1, $2, $3)", [
    "town-market",
    700,
    "10000000-0000-4000-8000-000000000007",
  ]);
  await ageTrip("created_at", 11);
  await sync();
  const [trip] = await query<{ id: string }>("select id from public.inride_trips");
  await value("public.inride_respond($1, $2)", [trip!.id, false]);
  expect(await query("select status from public.inride_trips")).toEqual([{ status: "cancelled" }]);
  expect(await cash()).toEqual({ balance: 5000, total_expenses: 0 });
});

it("moves the car through approaching, arrived, riding and completed as time passes", async () => {
  await value("public.inride_request($1, $2, $3)", [
    "town-market",
    1000,
    "10000000-0000-4000-8000-000000000008",
  ]);
  await ageTrip("created_at", 11);
  await sync();
  await ageTrip("agreed_at", 31);
  await sync();
  expect(await query("select status from public.inride_trips")).toEqual([
    { status: "driver_arrived" },
  ]);
  await ageTrip("arrived_at", 21);
  await sync();
  expect(await query("select status from public.inride_trips")).toEqual([{ status: "riding" }]);
  await ageTrip("riding_at", 181);
  await sync();
  expect(await query("select status from public.inride_trips")).toEqual([{ status: "completed" }]);
});

it("refunds the agreed fare when the rider cancels before the driver arrives", async () => {
  await value("public.inride_request($1, $2, $3)", [
    "town-market",
    1000,
    "10000000-0000-4000-8000-000000000009",
  ]);
  await ageTrip("created_at", 11);
  await sync();
  const [trip] = await query<{ id: string }>("select id from public.inride_trips");
  const result = await value<{ refunded: number }>("public.inride_cancel($1)", [trip!.id]);
  expect(result.refunded).toBe(1000);
  expect(await cash()).toEqual({ balance: 5000, total_expenses: 0 });
  expect(
    await query("select transaction_type from public.transactions where user_id = $1", [alice]),
  ).toHaveLength(2);
});

it("refuses to cancel once the driver is outside", async () => {
  await value("public.inride_request($1, $2, $3)", [
    "town-market",
    1000,
    "10000000-0000-4000-8000-00000000000a",
  ]);
  await ageTrip("created_at", 11);
  await sync();
  await ageTrip("agreed_at", 31);
  await sync();
  const [trip] = await query<{ id: string }>("select id from public.inride_trips");
  await expect(value("public.inride_cancel($1)", [trip!.id])).rejects.toThrow(
    "This ride can no longer be cancelled",
  );
});
