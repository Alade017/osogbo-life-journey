// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { readFileSync, readdirSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const uid = "44444444-4444-4444-8444-444444444444";
let db: PGlite;
let characterId: string;
let homeId: string;
let destA: string;
let destB: string;

async function visitCount(locationId: string) {
  const row = await db.query<{ visit_count: number }>(
    "select visit_count from public.location_visits where character_id=$1 and location_id=$2",
    [characterId, locationId],
  );
  return row.rows[0]?.visit_count ?? 0;
}

describe("server-detected location arrival", () => {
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
    await db.exec(
      readFileSync("supabase/migrations/20261201090000_server_location_arrival.sql", "utf8"),
    );

    const places = await db.query<{ id: string }>(
      `select id from public.locations where is_active and level_required <= 1
         and travel_fare is not null and travel_minutes is not null order by slug limit 4`,
    );
    [homeId, destA, destB] = places.rows.map((r) => r.id) as [string, string, string];

    await db.exec(`insert into auth.users values('${uid}'); insert into public.profiles(id) values('${uid}');
      insert into public.characters(user_id,name,gender,age,personality,energy,hunger,happiness,social,level,current_location_id,game_time_hour)
      values('${uid}','Ade','male',21,'ambitious',80,20,70,60,1,'${homeId}',12);
      select set_config('test.user_id','${uid}',false);`);
    const character = await db.query<{ id: string }>(
      "select id from public.characters where user_id=$1",
      [uid],
    );
    characterId = character.rows[0]!.id;
    await db.query(
      `insert into public.wallets(user_id,character_id,balance,total_expenses) values($1,$2,500000,0)
       on conflict(character_id) do update set balance=500000,total_expenses=0`,
      [uid, characterId],
    );
  }, 180_000);

  afterAll(async () => {
    await db?.close();
  });

  it("removes the client-callable visit RPC", async () => {
    const found = await db.query<{ oid: string | null }>(
      "select to_regprocedure('public.visit_location(uuid)')::text as oid",
    );
    expect(found.rows[0]!.oid).toBeNull();
  });

  it("records a real travel once: one visit and +10 XP", async () => {
    const before = await db.query<{ xp: number }>("select xp from public.characters where id=$1", [
      characterId,
    ]);
    await db.query("select public.travel_to_location($1,'walking')", [destA]);
    const after = await db.query<{ xp: number }>("select xp from public.characters where id=$1", [
      characterId,
    ]);
    expect(await visitCount(destA)).toBe(1);
    expect(after.rows[0]!.xp - before.rows[0]!.xp).toBe(10);
  });

  it("records a direct server-side arrival (e.g. map travel) the same way", async () => {
    const before = await db.query<{ xp: number }>("select xp from public.characters where id=$1", [
      characterId,
    ]);
    await db.query("update public.characters set current_location_id=$1 where id=$2", [
      destB,
      characterId,
    ]);
    const after = await db.query<{ xp: number }>("select xp from public.characters where id=$1", [
      characterId,
    ]);
    expect(await visitCount(destB)).toBe(1);
    expect(after.rows[0]!.xp - before.rows[0]!.xp).toBe(10);
  });

  it("counts a repeat visit without granting XP again", async () => {
    const before = await db.query<{ xp: number }>("select xp from public.characters where id=$1", [
      characterId,
    ]);
    await db.query("select public.travel_to_location($1,'walking')", [destA]);
    const after = await db.query<{ xp: number }>("select xp from public.characters where id=$1", [
      characterId,
    ]);
    expect(await visitCount(destA)).toBe(2);
    expect(after.rows[0]!.xp).toBe(before.rows[0]!.xp);
  });
});
