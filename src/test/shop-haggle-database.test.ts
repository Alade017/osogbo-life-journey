// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { readFileSync, readdirSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const uid = "33333333-3333-4333-8333-333333333333";
let db: PGlite;
let shopItemId: string;
let listPrice: number;
let characterId: string;

async function quote(requestId: string) {
  const row = await db.query<{
    result: { discount_pct: number; unit_price: number; list_price: number };
  }>("select public.haggle_shop_item($1,$2) as result", [shopItemId, requestId]);
  return row.rows[0]!.result;
}

async function purchase(requestId: string, quantity = 1) {
  const row = await db.query<{
    result: { unit_price: number; total: number; haggle_discount_pct: number };
  }>("select public.purchase_shop_item($1,$2,$3) as result", [shopItemId, quantity, requestId]);
  return row.rows[0]!.result;
}

describe("shop haggling (server-authoritative discounts)", { timeout: 60_000 }, () => {
  beforeAll(async () => {
    db = new PGlite({ extensions: { pg_trgm } });
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create schema auth; create schema extensions; create schema realtime;
      create table auth.users(id uuid primary key, is_anonymous boolean not null default false);
      create table realtime.messages(id bigint generated always as identity);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.user_id',true),'')::uuid $$;
      create function realtime.topic() returns text language sql stable as $$ select ''::text $$;
      create function realtime.broadcast_changes(text,text,text,text,text,anyelement,anyelement) returns void language plpgsql as $$ begin return; end $$;
      grant usage on schema auth to authenticated;
      grant execute on function auth.uid() to authenticated;`);
    for (const file of readdirSync("drizzle/migrations")
      .filter(
        (f) =>
          f.endsWith(".sql") &&
          f !== "0075_remove_orphaned_player_data.sql" &&
          f !== "0083_studio_room_layout.sql" &&
          f !== "0084_other_homes_room_layout.sql" &&
          f !== "0077_market_stall_rent_categories_sales.sql",
      )
      .sort()) {
      await db.exec(readFileSync(`drizzle/migrations/${file}`, "utf8"));
    }
    // The change under test: the Supabase migration that adds haggling.
    await db.exec(readFileSync("supabase/migrations/20261130120000_shop_haggle.sql", "utf8"));

    await db.exec(`insert into auth.users values('${uid}'); insert into public.profiles(id) values('${uid}');
      insert into public.characters(user_id,name,gender,age,personality,energy,hunger,happiness,social)
      values('${uid}','Ade','male',21,'ambitious',80,20,70,60);
      select set_config('test.user_id','${uid}',false);`);
    // Shops open by the real wall clock (world_clock), so give every test shop a 12-hour window that
    // starts at the current hour. The tests then pass at any time of day.
    await db.exec(`update public.shops set is_open=true,
      opening_hour=((public.world_clock()->>'hour')::int),
      closing_hour=(((public.world_clock()->>'hour')::int+12)%24)`);
    const offer = await db.query<{
      shop_item_id: string;
      location_id: string;
      list_price: number;
    }>(
      `select si.id as shop_item_id, s.location_id, coalesce(si.buy_price,i.buy_price)::int as list_price
       from public.shop_items si
       join public.shops s on s.id=si.shop_id
       join public.inventory_items i on i.id=si.item_id
       where si.is_available and coalesce(si.buy_price,i.buy_price,0)>0 and i.stackable
         and (si.stock is null or si.stock>=5)
       order by si.id limit 1`,
    );
    const row = offer.rows[0]!;
    shopItemId = row.shop_item_id;
    listPrice = row.list_price;
    const character = await db.query<{ id: string }>(
      "select id from public.characters where user_id=$1",
      [uid],
    );
    characterId = character.rows[0]!.id;
    await db.query(
      "update public.characters set current_location_id=$1,game_time_hour=12 where id=$2",
      [row.location_id, characterId],
    );
    await db.query(
      `insert into public.wallets(user_id,character_id,balance,total_expenses)
       values($1,$2,500000,0)
       on conflict(character_id) do update set balance=500000,total_expenses=0`,
      [uid, characterId],
    );
  }, 180_000);

  afterAll(async () => {
    await db?.close();
  });

  it("stores one live quote per item and returns it unchanged on retry", async () => {
    const first = await quote("aaaaaaaa-0000-4000-8000-000000000001");
    expect([0, ...Array.from({ length: 10 }, (_, i) => i + 3)]).toContain(first.discount_pct);
    expect(first.list_price).toBe(listPrice);
    expect(first.unit_price).toBe(Math.floor((listPrice * (100 - first.discount_pct)) / 100));

    // A new request while the quote is open must not re-roll it.
    const second = await quote("aaaaaaaa-0000-4000-8000-000000000002");
    expect(second.discount_pct).toBe(first.discount_pct);

    // Retrying the same request id returns the identical receipt.
    const retry = await quote("aaaaaaaa-0000-4000-8000-000000000001");
    expect(retry).toEqual(first);
  });

  it("applies the open discount to one purchase, then spends it", async () => {
    const open = await db.query<{ discount_pct: number }>(
      "select discount_pct from public.shop_haggle_offers where character_id=$1 and shop_item_id=$2 and used_at is null order by created_at desc limit 1",
      [characterId, shopItemId],
    );
    const pct = open.rows[0]!.discount_pct;
    const discounted = Math.floor((listPrice * (100 - pct)) / 100);

    const bought = await purchase("bbbbbbbb-0000-4000-8000-000000000001", 2);
    expect(bought.haggle_discount_pct).toBe(pct);
    expect(bought.unit_price).toBe(pct > 0 ? discounted : listPrice);
    expect(bought.total).toBe((pct > 0 ? discounted : listPrice) * 2);

    const after = await purchase("bbbbbbbb-0000-4000-8000-000000000002", 1);
    expect(after.haggle_discount_pct).toBe(0);
    expect(after.unit_price).toBe(listPrice);
  });

  it("ignores a refused quote and an expired quote", async () => {
    await db.query(
      `insert into public.shop_haggle_offers(character_id,shop_item_id,discount_pct,expires_at)
       values($1,$2,0,now()+interval '10 minutes')`,
      [characterId, shopItemId],
    );
    const refused = await purchase("cccccccc-0000-4000-8000-000000000001", 1);
    expect(refused.haggle_discount_pct).toBe(0);
    expect(refused.unit_price).toBe(listPrice);

    await db.query(
      `insert into public.shop_haggle_offers(character_id,shop_item_id,discount_pct,expires_at)
       values($1,$2,10,now()-interval '1 minute')`,
      [characterId, shopItemId],
    );
    const expired = await purchase("cccccccc-0000-4000-8000-000000000002", 1);
    expect(expired.haggle_discount_pct).toBe(0);
    expect(expired.unit_price).toBe(listPrice);
  });

  it("keeps haggle quotes private: the app roles cannot read or write the table", async () => {
    await db.exec("set role authenticated");
    await expect(db.query("select * from public.shop_haggle_offers")).rejects.toThrow(
      /permission denied/,
    );
    await db.exec("reset role");
  });
});
