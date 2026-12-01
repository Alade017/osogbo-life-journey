// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { readFileSync, readdirSync } from "node:fs";
import { beforeAll, afterAll, describe, expect, it } from "vitest";

let db: PGlite;

async function location(slug: string) {
  const row = await db.query<{
    name: string;
    type: string;
    is_active: boolean;
    description: string;
  }>("select name, type, is_active, description from public.locations where slug = $1", [slug]);
  return row.rows[0]!;
}

describe("repurposed fictional places", () => {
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
    // Seed the six places and the safety guide as they exist on the live project.
    await db.exec(`insert into public.locations (slug, name, type, description, is_active, canvas_x, canvas_y) values
      ('fuel-station','Fuel Station','shop','A fictional fuel station.',true,0.5,0.5),
      ('cinema-event-hall','Cinema and Event Hall','entertainment','A fictional cinema.',true,0.5,0.5),
      ('post-office-cafe','Post Office and Internet Cafe','shop','A fictional post office.',true,0.5,0.5),
      ('community-police','Community Police Station','government','A fictional station.',true,0.5,0.5),
      ('central-mosque','Central Mosque','landmark','A fictional mosque.',true,0.5,0.5),
      ('central-church','Central Church','landmark','A fictional church.',true,0.5,0.5)
      on conflict (slug) do update set name = excluded.name, type = excluded.type, description = excluded.description, is_active = true;
      insert into public.jobs (slug, name, description, salary, energy_cost, category, location_id)
        select 'community_safety_guide','Community Safety Guide','Guide people.',3600,16,'security', id
        from public.locations where slug='community-police'
        on conflict (slug) do nothing;`);
    await db.exec(
      readFileSync("supabase/migrations/20261201100000_repurpose_six_places.sql", "utf8"),
    );
  }, 180_000);

  afterAll(async () => {
    await db?.close();
  });

  it("renames and retypes the six places, keeping their slugs", async () => {
    expect(await location("car-dealership")).toMatchObject({
      name: "PrimeRide",
      type: "shop",
      is_active: true,
    });
    expect(await location("post-office-cafe")).toMatchObject({
      name: "Electronics World",
      type: "shop",
    });
    expect(await location("community-police")).toMatchObject({
      name: "Fire and Rescue Station",
      type: "government",
    });
    expect(await location("central-mosque")).toMatchObject({
      name: "Islamic Learning Centre",
      type: "school",
    });
    expect(await location("central-church")).toMatchObject({
      name: "Community Event Centre",
      type: "entertainment",
    });
  });

  it("retires the cinema without deleting it", async () => {
    expect(await location("cinema-event-hall")).toMatchObject({ is_active: false });
  });

  it("removes the safety guide and adds one job per repurposed place", async () => {
    const guide = await db.query("select 1 from public.jobs where slug = 'community_safety_guide'");
    expect(guide.rows).toHaveLength(0);
    const jobs = await db.query<{ slug: string; slug_loc: string }>(
      `select j.slug, l.slug as slug_loc from public.jobs j join public.locations l on l.id = j.location_id
       where j.slug in ('car_sales_assistant','electronics_sales_assistant','fire_safety_officer','learning_assistant','event_coordinator')
       order by j.slug`,
    );
    expect(jobs.rows).toEqual([
      { slug: "car_sales_assistant", slug_loc: "car-dealership" },
      { slug: "electronics_sales_assistant", slug_loc: "post-office-cafe" },
      { slug: "event_coordinator", slug_loc: "central-church" },
      { slug: "fire_safety_officer", slug_loc: "community-police" },
      { slug: "learning_assistant", slug_loc: "central-mosque" },
    ]);
  });
});
