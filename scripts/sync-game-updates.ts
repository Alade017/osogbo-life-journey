// Syncs src/data/game-updates.json into the game_updates table (Town News "Game updates").
// Runs on every build. An invalid file fails the build. A missing key or a database error only prints
// a warning, so a database hiccup never blocks a release. Rows are upserted by slug, so re-running is safe.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { parseGameUpdateManifest } from "../src/lib/game-updates-manifest.ts";

const manifest = parseGameUpdateManifest(
  JSON.parse(readFileSync(new URL("../src/data/game-updates.json", import.meta.url), "utf8")),
);

const url = process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"];
const key = process.env["SUPABASE_SECRET_KEY"] || process.env["SUPABASE_SERVICE_ROLE_KEY"];

if (!url || !key) {
  console.warn("game-updates: Supabase URL or secret key is not set, so the sync was skipped.");
  process.exit(0);
}

const db = createClient(url, key, { auth: { persistSession: false } });
const { error } = await db.from("game_updates" as never).upsert(manifest, { onConflict: "slug" });

if (error) {
  console.warn(`game-updates: sync failed, the build continues. ${error.message}`);
  process.exit(0);
}

console.log(`game-updates: synced ${manifest.length} entries.`);
