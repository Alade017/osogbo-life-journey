// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const userId = "83333333-3333-4333-8333-333333333333";
const districts = [
  "city-centre",
  "oja-oba",
  "isale-aro",
  "ogo-oluwa",
  "oke-fia",
  "old-garage",
  "abere-ring-road",
  "ota-efun-testing-ground",
  "riverside",
  "oke-baale",
];
let db: PGlite;

async function query<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
  return (await db.query<T>(sql, params)).rows;
}

describe("home districts database", () => {
  beforeAll(async () => {
    db = new PGlite({ extensions: { pg_trgm } });
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create schema auth; create schema extensions; create schema realtime;
      create table auth.users(id uuid primary key, is_anonymous boolean not null default false); create table realtime.messages(id bigint generated always as identity);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.user_id',true),'')::uuid $$;
      create function realtime.topic() returns text language sql stable as $$ select ''::text $$;
      create function realtime.broadcast_changes(text,text,text,text,text,anyelement,anyelement) returns void language plpgsql as $$ begin return; end $$;
      grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;`);
    const journal = JSON.parse(readFileSync("drizzle/migrations/meta/_journal.json", "utf8"));
    for (const { tag } of journal.entries.filter(
      (entry: { tag: string }) =>
        entry.tag !== "0075_remove_orphaned_player_data" &&
        entry.tag !== "0083_studio_room_layout" &&
        entry.tag !== "0084_other_homes_room_layout" &&
        entry.tag !== "0077_market_stall_rent_categories_sales",
    ))
      await db.exec(readFileSync(`drizzle/migrations/${tag}.sql`, "utf8").replace(/^\uFEFF/, ""));
    await db.exec(
      readFileSync(
        "supabase/migrations/20261102223137_freeform_house_furniture_placement.sql",
        "utf8",
      ),
    );
    for (const file of [
      "supabase/migrations/20261111024351_shared_home_tenancy_tables.sql",
      "supabase/migrations/20261111024630_shared_home_join_leave.sql",
      "supabase/migrations/20261111025428_shared_home_placements.sql",
      "supabase/migrations/20261111025959_shared_home_tenant_space.sql",
      "supabase/migrations/20261123110722_home_and_stall_together.sql",
    ]) {
      await db.exec(readFileSync(file, "utf8"));
    }
    // Ensure the ten district locations exist before the migration maps them.
    for (const slug of districts) {
      await db.query(
        "insert into public.locations(slug,name,canvas_x,canvas_y) values($1,$1,0.5,0.5) on conflict(slug) do nothing",
        [slug],
      );
    }
    await db.exec(readFileSync("supabase/migrations/20261207042213_home_districts.sql", "utf8"));
    await db.exec(
      readFileSync("supabase/migrations/20261207053113_real_estate_districts.sql", "utf8"),
    );
    await db.query("insert into auth.users(id) values($1)", [userId]);
  }, 180_000);

  afterAll(async () => {
    await db?.close();
  });

  beforeEach(async () => {
    await db.exec(
      "reset role; delete from public.character_home_districts; delete from public.property_rent_cycles; delete from public.player_properties; delete from public.player_houses; delete from public.transactions; delete from public.wallets; delete from public.characters; delete from public.profiles; delete from public.jobs where slug='home-district-test-job';",
    );
    await db.query(
      "insert into public.profiles(id,display_name) values($1,'Tenant') on conflict(id) do nothing",
      [userId],
    );
    await db.query(
      "insert into public.jobs(slug,name,description,salary,energy_cost) values('home-district-test-job','Test job','Test wage',10000,1) on conflict(slug) do update set salary=excluded.salary",
    );
    await db.query(
      "insert into public.characters(user_id,name,gender,age,personality,occupation_preference,onboarding_step) values($1,'Tenant','female',22,'ambitious','home-district-test-job','housing')",
      [userId],
    );
    await db.query(
      "insert into public.wallets(user_id,character_id,balance) select $1,id,1000000 from public.characters where user_id=$1",
      [userId],
    );
    await db.exec(`set test.user_id = '${userId}'`);
  });

  it("lists every district copy with its district and marks the current home", async () => {
    await db.exec(`set test.user_id = '${userId}'`);
    await query(
      "select public.housing_rent($1, 'studio-flat', '6b1e0a61-0000-4000-8000-000000000011', 'riverside') as r",
      [userId],
    );
    const rows = await query<{
      l: { districtSlug: string; isCurrentHome: boolean; houseTypeId: string }[];
    }>("select public.housing_property_listings($1) as l", [userId]);
    expect(rows[0]?.l).toHaveLength(50);
    const current = rows[0]!.l.filter((listing) => listing.isCurrentHome);
    expect(current).toEqual([
      expect.objectContaining({
        districtSlug: "riverside",
        houseTypeId: "studio-flat",
        isCurrentHome: true,
      }),
    ]);
  });

  it("ends the tenancy when its legacy home record ends", async () => {
    await db.exec(`set test.user_id = '${userId}'`);
    await query(
      "select public.housing_rent($1, 'studio-flat', '6b1e0a61-0000-4000-8000-000000000012', 'oke-baale') as r",
      [userId],
    );
    await db.exec("reset role");
    await db.query("update public.player_houses set status = 'ended' where player_id = $1", [
      userId,
    ]);
    const active = await query<{ n: string }>(
      "select count(*)::text as n from public.player_properties where is_active and housing_kind = 'home'",
    );
    expect(active[0]?.n).toBe("0");
  });

  it("remembers the district of a home bought or rented from its listing", async () => {
    const copy = await query<{ id: string }>(
      "select id from public.game_properties where slug = 'housing-duplex-ogo-oluwa'",
    );
    await db.exec("reset role");
    await db.query(
      "select public._remember_home_district((select id from public.characters where user_id = $1), $2)",
      [userId, copy[0]!.id],
    );
    const chosen = await query<{ district_slug: string }>(
      "select district_slug from public.character_home_districts",
    );
    expect(chosen).toEqual([{ district_slug: "ogo-oluwa" }]);
  });
});
