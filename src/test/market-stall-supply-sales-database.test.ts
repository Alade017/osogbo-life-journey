// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { readFileSync, readdirSync } from "node:fs";
import { beforeAll, beforeEach, afterEach, afterAll, describe, it, expect } from "vitest";

let db: PGlite;
const uid = "11111111-1111-4111-8111-111111111111";
const rival = "22222222-2222-4222-8222-222222222222";
const id = (n: number) => n.toString(16).padStart(8, "0") + "-1111-4111-8111-111111111111";

async function denied(work: () => Promise<unknown>, message: string) {
  await db.exec("savepoint denial");
  await expect(work()).rejects.toThrow(message);
  await db.exec("rollback to denial;release denial");
}

async function scalar<T = unknown>(sql: string, params: unknown[] = []): Promise<T> {
  return (await db.query<{ value: T }>(`select (${sql}) as value`, params)).rows[0]!.value;
}

async function asUser(account: string) {
  await db.query("select set_config('test.user_id',$1,false)", [account]);
}

beforeAll(async () => {
  db = new PGlite({ extensions: { pg_trgm } });
  await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create schema extensions;create schema realtime;
  create table auth.users(id uuid primary key,email text,is_anonymous boolean not null default false);create table realtime.messages(id bigint generated always as identity);
  create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.user_id',true),'')::uuid$$;
  create function realtime.topic() returns text language sql stable as $$select ''::text$$;
  create function realtime.broadcast_changes(text,text,text,text,text,anyelement,anyelement) returns void language plpgsql as $$begin return;end$$;
  grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;`);
  // Same base chain as the public stall suite, then the two supply and sales migrations.
  for (const file of readdirSync("drizzle/migrations")
    .filter(
      (f) =>
        f.endsWith(".sql") &&
        !f.startsWith("0075_") &&
        !f.startsWith("0083_") &&
        !f.startsWith("0084_") &&
        !f.startsWith("0077_"),
    )
    .sort())
    await db.exec(readFileSync(`drizzle/migrations/${file}`, "utf8"));
  for (const file of [
    "supabase/migrations/20261027104102_stall_passive_income.sql",
    "supabase/migrations/20261028143246_public_player_stall_discovery.sql",
    "drizzle/migrations/0077_market_stall_rent_categories_sales.sql",
    "supabase/migrations/20261121234233_stall_stock_receipts.sql",
    "supabase/migrations/20261122210000_record_live_behaviour_functions.sql",
    "supabase/migrations/20261129170345_stall_suppliers_and_bulk_supply.sql",
    "supabase/migrations/20261129175251_stall_sales_salesmen_takings.sql",
    "supabase/migrations/20261129190543_stall_categories_six_short_labels.sql",
    "supabase/migrations/20261129192833_stall_depot_map_locations.sql",
    "supabase/migrations/20261204150000_bulk_depot_and_stall_scope.sql",
  ])
    await db.exec(readFileSync(file, "utf8"));

  for (const account of [uid, rival]) {
    await db.query("insert into auth.users(id) values($1)", [account]);
    await db.query("insert into profiles(id) values($1)", [account]);
    await db.query(
      "insert into characters(user_id,name,gender,age,personality) values($1,$2,'female',21,'creative')",
      [account, account === uid ? "Owner" : "Rival"],
    );
  }
  await db.exec("insert into wallets(user_id,character_id) select user_id,id from characters;");
  await db.exec("update wallets set balance=500000;");
  // A 30-phone bulk order costs 850,500 with the delivery fee.
  await db.query("update wallets set balance=2000000 where user_id=$1", [uid]);
  await asUser(uid);
  await db.query("select public.rent_market_stall($1::uuid)", [id(1)]);
  // Equal open and close hours mean always open, so these tests do not depend on the real clock.
  await db.exec("update public.stall_suppliers set open_hour = 0, close_hour = 0;");
  // Saved closed so the setup works at any real time of day; tests open it explicitly.
  await db.query(
    "select public.save_player_stall('Test Stall','Household Goods, Plastics & Hardware',false)",
  );
  await asUser(rival);
  await db.query("select public.rent_market_stall($1::uuid)", [id(2)]);
  await asUser(uid);
}, 180000);

beforeEach(async () => {
  await db.exec("begin");
  await asUser(uid);
});
afterEach(async () => {
  await db.exec("rollback;reset role;");
});
afterAll(async () => {
  await db?.close();
});

describe("stall supply: bulk buying only", () => {
  it("refuses individual buying, even at the supplier", async () => {
    const supplier = await scalar<string>(
      "select id from public.stall_suppliers where slug='oja-oba-electronics-depot'",
    );
    const phone = await scalar<string>("select id from public.inventory_items where slug='phone'");
    await denied(
      () =>
        db.query("select public.buy_stall_supply($1,$2,'individual',1,gen_random_uuid())", [
          supplier,
          phone,
        ]),
      "BULK_ONLY",
    );
  });

  it("enforces the bulk minimum of 30 and charges goods plus a 5% fee", async () => {
    const supplier = await scalar<string>(
      "select id from public.stall_suppliers where slug='oja-oba-electronics-depot'",
    );
    const phone = await scalar<string>("select id from public.inventory_items where slug='phone'");
    await db.query(
      "update public.characters set current_location_id=(select id from public.locations where slug='oja-oba-electronics-depot') where user_id=$1",
      [uid],
    );
    await denied(
      () =>
        db.query("select public.buy_stall_supply($1,$2,'bulk',29,gen_random_uuid())", [
          supplier,
          phone,
        ]),
      "BULK_QUANTITY_OUT_OF_RANGE",
    );
    const receipt = await scalar<{ goodsMinor: number; feeMinor: number; totalMinor: number }>(
      "public.buy_stall_supply($1,$2,'bulk',30,$3)::jsonb",
      [supplier, phone, "33333333-3333-4333-8333-333333333333"],
    );
    expect(receipt.goodsMinor).toBe(810000);
    expect(receipt.feeMinor).toBe(40500);
    expect(receipt.totalMinor).toBe(850500);
  });

  it("holds bulk stock in transit until the van arrives, then moves it to market stock", async () => {
    const supplier = await scalar<string>(
      "select id from public.stall_suppliers where slug='oja-oba-electronics-depot'",
    );
    const phone = await scalar<string>("select id from public.inventory_items where slug='phone'");
    await db.query(
      "update public.characters set current_location_id=(select id from public.locations where slug='oja-oba-electronics-depot') where user_id=$1",
      [uid],
    );
    await db.query("select public.buy_stall_supply($1,$2,'bulk',30,gen_random_uuid())", [
      supplier,
      phone,
    ]);
    const before = await scalar<{ stock: unknown[]; inTransit: unknown[] }>(
      "public.get_my_market_stock()::jsonb",
    );
    expect(before.stock).toHaveLength(0);
    expect(before.inTransit).toHaveLength(1);

    await db.exec("update public.stall_supply_orders set arrive_at = now() - interval '1 minute'");
    const after = await scalar<{ stock: { quantity: number }[]; inTransit: unknown[] }>(
      "public.get_my_market_stock()::jsonb",
    );
    expect(after.stock[0]!.quantity).toBe(30);
    expect(after.inTransit).toHaveLength(0);
  });

  it("only lets a stall list goods for its category or goods ordered from a depot", async () => {
    const phone = await scalar<string>("select id from public.inventory_items where slug='phone'");
    expect(
      await scalar<boolean>("public._stall_item_in_scope(gen_random_uuid(), 'phones', $1)", [
        phone,
      ]),
    ).toBe(true);
    expect(
      await scalar<boolean>("public._stall_item_in_scope(gen_random_uuid(), 'fabrics', $1)", [
        phone,
      ]),
    ).toBe(false);
  });

  it("returns the same receipt for a repeated request id", async () => {
    const supplier = await scalar<string>(
      "select id from public.stall_suppliers where slug='oja-oba-drinks-depot'",
    );
    const bottle = await scalar<string>(
      "select id from public.inventory_items where slug='water_bottle'",
    );
    await db.query(
      "update public.characters set current_location_id=(select id from public.locations where slug='oja-oba-drinks-depot') where user_id=$1",
      [uid],
    );
    const request = "44444444-4444-4444-8444-444444444444";
    const first = await scalar<{ totalMinor: number; duplicate: boolean }>(
      "public.buy_stall_supply($1,$2,'bulk',30,$3)::jsonb",
      [supplier, bottle, request],
    );
    const second = await scalar<{ totalMinor: number; duplicate: boolean }>(
      "public.buy_stall_supply($1,$2,'bulk',30,$3)::jsonb",
      [supplier, bottle, request],
    );
    expect(first.duplicate).toBe(false);
    expect(second.duplicate).toBe(true);
    expect(second.totalMinor).toBe(first.totalMinor);
  });
});

// The sales tests check money and stock, not the hour rule (that is tested with fixed times below).
// Swapping the clock rule only inside the test's rolled-back transaction keeps them the same at any time of day.
async function openEveryHourForThisTest() {
  await db.exec(
    "reset role; create or replace function public._stall_closed_hour(p_at timestamptz) returns boolean language sql stable as $$ select false $$;",
  );
  await asUser(uid);
}

describe("stall sales, salesmen, takings and hours", () => {
  it("closes from midnight to 07:00 Lagos time and opens again at 07:00", async () => {
    const check = (hour: string) =>
      scalar<boolean>("public._stall_closed_hour($1::timestamptz)", [`2026-11-29 ${hour}+01`]);
    expect(await check("00:00:00")).toBe(true);
    expect(await check("06:59:00")).toBe(true);
    expect(await check("07:00:00")).toBe(false);
    expect(await check("23:59:00")).toBe(false);
  });

  it("settles NPC sales into takings for completed open hours", async () => {
    const stall = await scalar<string>("select id from public.player_stalls where user_id=$1", [
      uid,
    ]);
    const cotton = await scalar<string>(
      "select id from public.inventory_items where slug='adire_cotton'",
    );
    await db.query(
      "insert into public.stall_items(stall_id,item_id,reference_buy_price,price_minor,quantity) values($1,$2,500,800,50)",
      [stall, cotton],
    );
    await openEveryHourForThisTest();
    await db.query(
      "update public.player_stalls set is_open=true, sales_settled_at=now()-interval '24 hours' where id=$1",
      [stall],
    );
    const overview = await scalar<{ takingsMinor: number }>(
      "public.get_my_stall_overview()::jsonb",
    );
    expect(overview.takingsMinor).toBeGreaterThan(0);
    const sales = await scalar<number>(
      "select count(*)::int from public.stall_sales where stall_id=$1 and buyer_kind='npc'",
      [stall],
    );
    expect(sales).toBeGreaterThan(0);
  });

  it("pays player purchases into takings and not into the seller's wallet", async () => {
    const stall = await scalar<string>("select id from public.player_stalls where user_id=$1", [
      uid,
    ]);
    const cotton = await scalar<string>(
      "select id from public.inventory_items where slug='adire_cotton'",
    );
    await openEveryHourForThisTest();
    const item = (
      await db.query<{ id: string }>(
        "insert into public.stall_items(stall_id,item_id,reference_buy_price,price_minor,quantity) values($1,$2,500,800,10) returning id",
        [stall, cotton],
      )
    ).rows[0]!.id;
    const sellerBefore = await scalar<number>(
      "select balance from public.wallets where user_id=$1",
      [uid],
    );
    const takingsBefore = await scalar<number>(
      "select takings_minor from public.player_stalls where id=$1",
      [stall],
    );
    await db.query(
      "select public.save_player_stall('Test Stall','Household Goods, Plastics & Hardware',true)",
    );
    await db.query("update public.player_stalls set sales_settled_at=now() where id=$1", [stall]);
    const sellerEligible = await scalar<boolean>(
      `select stall.is_open
        and public._market_stall_active(stall.character_id, statement_timestamp())
        and not public._stall_closed_hour(statement_timestamp())
       from public.player_stalls stall
       where stall.id=$1`,
      [stall],
    );
    expect(sellerEligible).toBe(true);
    await db.query(
      "update public.characters set current_location_id=(select id from public.locations where slug='oja-oba-electronics-depot') where user_id=$1",
      [rival],
    );
    await asUser(rival);
    await db.query("select public.purchase_player_stall_item(gen_random_uuid(),$1,1)", [item]);
    await asUser(uid);
    expect(await scalar<number>("select balance from public.wallets where user_id=$1", [uid])).toBe(
      sellerBefore,
    );
    expect(
      await scalar<number>("select takings_minor from public.player_stalls where id=$1", [stall]),
    ).toBeGreaterThan(takingsBefore);
  });

  it("charges a weekly wage from takings and turns unpaid wages into arrears", async () => {
    const stall = await scalar<string>("select id from public.player_stalls where user_id=$1", [
      uid,
    ]);
    await db.query("update public.player_stalls set takings_minor=0 where id=$1", [stall]);
    await db.query("select public.hire_stall_salesman('Tunde Ade')");
    await db.query(
      "update public.stall_salesmen set next_wage_due=now()-interval '1 day' where stall_id=$1",
      [stall],
    );
    await db.query("select public._settle_stall_sales($1)", [stall]);
    const man = (
      await db.query<{ arrears_minor: string }>(
        "select arrears_minor from public.stall_salesmen where stall_id=$1",
        [stall],
      )
    ).rows[0]!;
    expect(Number(man.arrears_minor)).toBe(50000);

    await db.query("update public.player_stalls set takings_minor=60000 where id=$1", [stall]);
    await db.query("select public._settle_stall_sales($1)", [stall]);
    const cleared = (
      await db.query<{ arrears_minor: string }>(
        "select arrears_minor from public.stall_salesmen where stall_id=$1",
        [stall],
      )
    ).rows[0]!;
    expect(Number(cleared.arrears_minor)).toBe(0);
  });

  it("withdraws takings into the wallet and refuses to overdraw", async () => {
    const stall = await scalar<string>("select id from public.player_stalls where user_id=$1", [
      uid,
    ]);
    await db.query("update public.player_stalls set takings_minor=5000 where id=$1", [stall]);
    await db.query("update public.player_stalls set sales_settled_at=now() where id=$1", [stall]);
    const before = await scalar<number>("select balance from public.wallets where user_id=$1", [
      uid,
    ]);
    await denied(
      () => db.query("select public.withdraw_stall_takings(9000, gen_random_uuid())"),
      "INSUFFICIENT_TAKINGS",
    );
    await db.query("select public.withdraw_stall_takings(2000, gen_random_uuid())");
    expect(await scalar<number>("select balance from public.wallets where user_id=$1", [uid])).toBe(
      before + 2000,
    );
    expect(
      await scalar<number>("select takings_minor from public.player_stalls where id=$1", [stall]),
    ).toBe(3000);
  });

  it("allows at most two salesmen per stall", async () => {
    const stall = await scalar<string>("select id from public.player_stalls where user_id=$1", [
      uid,
    ]);
    await db.query("delete from public.stall_salesmen where stall_id=$1", [stall]);
    await db.query("select public.hire_stall_salesman('Ada Ngozi')");
    await db.query("select public.hire_stall_salesman('Bola Hassan')");
    await denied(
      () => db.query("select public.hire_stall_salesman('Chidi Eze')"),
      "SALESMAN_LIMIT",
    );
  });
});
