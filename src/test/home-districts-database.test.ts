// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const userId = "82222222-2222-4222-8222-222222222222";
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

  it("creates one copy of each active housing listing in every district", async () => {
    const rows = await query<{ n: string }>(
      "select count(*)::text as n from public.game_properties where slug like 'housing-%-%' and is_active and metadata->>'home_district' is not null",
    );
    expect(rows[0]?.n).toBe("50");
    const locations = await query<{ n: string }>(
      "select count(distinct location_id)::text as n from public.game_properties where metadata->>'home_district' is not null",
    );
    expect(locations[0]?.n).toBe("10");
  });

  it("publishes the ten districts with their location names", async () => {
    const state = await query<{
      state: { districts: { slug: string }[]; chosenSlug: string | null };
    }>("select public.home_district_state() as state");
    expect(state[0]?.state.districts.map((district) => district.slug)).toEqual(districts);
    expect(state[0]?.state.chosenSlug).toBeNull();
  });

  it("rents a home in the district the player picks and remembers the choice", async () => {
    await db.exec(`set test.user_id = '${userId}'`);
    const response = await query<{ r: { ok: boolean } }>(
      "select public.housing_rent($1, 'studio-flat', '6b1e0a61-0000-4000-8000-000000000001', 'oke-fia') as r",
      [userId],
    );
    expect(response[0]?.r, JSON.stringify(response[0]?.r)).toMatchObject({ ok: true });
    const home = await query<{ slug: string; location_slug: string }>(
      `select listing.slug, location.slug as location_slug
         from public.player_properties tenancy
         join public.game_properties listing on listing.id = tenancy.property_id
         join public.locations location on location.id = listing.location_id
        where tenancy.is_active and tenancy.housing_kind = 'home'`,
    );
    expect(home).toEqual([{ slug: "housing-studio-flat-oke-fia", location_slug: "oke-fia" }]);
    const chosen = await query<{ district_slug: string }>(
      "select district_slug from public.character_home_districts",
    );
    expect(chosen).toEqual([{ district_slug: "oke-fia" }]);
  });

  it("asks for a district before renting when none is chosen", async () => {
    await db.exec(`set test.user_id = '${userId}'`);
    const response = await query<{ r: { ok: boolean; code: string } }>(
      "select public.housing_rent($1, 'studio-flat', '6b1e0a61-0000-4000-8000-000000000002', null) as r",
      [userId],
    );
    expect(response[0]?.r).toEqual({ ok: false, code: "CHOOSE_DISTRICT" });
  });

  it("moves an existing home to the same house type in the newly chosen district", async () => {
    await db.exec(`set test.user_id = '${userId}'`);
    await query(
      "select public.housing_rent($1, 'studio-flat', '6b1e0a61-0000-4000-8000-000000000003', 'isale-aro') as r",
      [userId],
    );
    const moved = await query<{ r: { chosenSlug: string; movedHome: boolean } }>(
      "select public.choose_home_district('riverside') as r",
    );
    expect(moved[0]?.r).toEqual({ chosenSlug: "riverside", movedHome: true });
    const home = await query<{ slug: string }>(
      `select listing.slug from public.player_properties tenancy
         join public.game_properties listing on listing.id = tenancy.property_id
        where tenancy.is_active and tenancy.housing_kind = 'home'`,
    );
    expect(home).toEqual([{ slug: "housing-studio-flat-riverside" }]);
    const rentCycles = await query<{ n: string }>(
      "select count(*)::text as n from public.property_rent_cycles",
    );
    expect(rentCycles[0]?.n).toBe("1");
  });

  it("chooses a district without a home without moving anything", async () => {
    await db.exec(`set test.user_id = '${userId}'`);
    const chosen = await query<{ r: { movedHome: boolean } }>(
      "select public.choose_home_district('oke-baale') as r",
    );
    expect(chosen[0]?.r.movedHome).toBe(false);
    const state = await query<{ state: { chosenSlug: string } }>(
      "select public.home_district_state() as state",
    );
    expect(state[0]?.state.chosenSlug).toBe("oke-baale");
  });

  it("rejects an unknown district", async () => {
    await db.exec(`set test.user_id = '${userId}'`);
    await expect(query("select public.choose_home_district('atiku')")).rejects.toThrow(
      "That district is not available",
    );
  });

  it("removes the shared-home tables and deactivates shared rooms", async () => {
    const tables = await query<{ n: string }>(
      "select count(*)::text as n from information_schema.tables where table_schema='public' and table_name like 'shared_home_%'",
    );
    expect(tables[0]?.n).toBe("0");
    const shared = await query<{ n: string }>(
      "select count(*)::text as n from public.game_properties where house_type_id='shared-room' and is_active",
    );
    expect(shared[0]?.n).toBe("0");
  });
});
