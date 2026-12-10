# OSUN LIFE city map

The authenticated `/map` route renders the town through the React Three Fiber / Three.js surface in `src/components/map/R3FTownSurface.tsx`, loaded by `MapCanvas.tsx`. The overview combines a north-up illustrated atlas texture (`public/maps/osogbo_masterplan.svg`) with 3D landmark/building, property, billboard and player-location overlays. The authored layout is fictional and Osogbo-inspired, not surveyed geographic data.

The town camera supports open exploration: desktop users can drag to rotate and use the wheel to zoom; touch users can rotate with one finger, pan with two fingers, and pinch to zoom. Camera controls are presentation-only and must not alter server-authoritative player movement, transport, location, property, or multiplayer state.

## World data and save compatibility

District geometry, road nodes, pathfinding, building placement, and legacy location-slug mapping live in `src/lib/city-world.ts`. The graph is presentation/game data and is not duplicated in the database. Existing location rows remain the source for names, availability, descriptions, and travel fares.

Migration `0021_fictional_city_world.sql` adds bounded world coordinates and a position revision to characters. It backfills each existing `current_location_id` to an entrance node, retains existing wallet, career, inventory, and employment records, and adds an idempotency ledger for movement/travel operations. The old virtual latitude/longitude columns are retained for compatibility.

Apply the ordered SQL migrations through `0023_restore_travel_to_location_rpc.sql` using the repository's controlled Supabase migration workflow (`DATABASE_URL` is migration-job-only). Do not deploy the updated client before the migration is applied. Migration 0023 restores the mode-aware `travel_to_location(uuid,text)` function and asks PostgREST to reload its schema cache; this resolves the missing-function error when migrations are behind or the cache is stale. The frontend falls back to the mapped entrance for old/null coordinate values, but authoritative walking and travel RPCs require these migrations.

## Movement and location interaction

- Drag to pan, scroll or use the controls to zoom, and pinch on touch screens. Reduced-motion settings disable animated traffic and panel transitions.
- The authored road tiles are checked by a connectivity test so a disconnected road segment cannot silently enter the town data. Tapping an open street calculates a route on the local road graph. The avatar follows a short route and the server validates distance, energy, game-time cost, bounds, and expected position revision before persisting it.
- Selecting a different district opens a drawer over the map. Danfo, keke, okada, and car choices call the existing authoritative travel operation through the idempotent `travel_to_city_location` wrapper. The server remains authoritative for fare, simulation time, destination requirements, and wallet changes.
- Selecting a location in the current district provides its details and the existing location page. Shops, jobs, and social systems remain connected through their existing routes and server actions.
- Place, job, and NPC counts come from the existing Supabase records; decorative roads, trees, traffic, and district areas are client-side scenery.

## Reproducible checks

1. Apply migrations through `0021_fictional_city_world.sql` to the staging Supabase database.
2. Sign in with a character whose `current_location_id` is populated. Confirm the character appears at the mapped entrance and that wallet and employment history are unchanged.
3. Tap a nearby street. Verify the avatar follows the local route, energy and simulation time are charged once, and `world_position_revision` increments.
4. Select a different district and travel by Danfo. Verify the existing wallet transaction, time advance, destination, and world position update once. Retry the same request ID in an RPC-level test and verify the idempotency ledger returns the original result.
5. Test a low-energy walk, invalid/stale revision, and invalid position; the server must reject each without changing money or position.
6. Verify drag, wheel/zoom controls, pinch zoom, filters, drawer dismissal, keyboard location selection, and mobile layout at narrow widths.

The SQL migration must still be applied and exercised against staging before claiming database-level save compatibility or idempotency has been verified.

## 10-district masterplan overview

The city overview's ground texture is authored in `public/maps/osogbo_masterplan.svg`. It adapts the supplied Osogbo masterplan reference into a schematic game-world layout: the ten district zones, primary road corridors, local street fabric, transit nodes, bridges, Osun River corridor and green spaces are drawn as a north-up illustrated atlas. It is not a surveyed or navigationally accurate street map.

`src/data/osogbo-atlas-geography.json` is the presentation-space source for district anchors, label numbering, district subtitles and the simplified river curve. These coordinates position overview landmarks, decorative housing and billboards only. They do not replace `src/data/osogbo-town.json`, `src/lib/city-world.ts`, the road graph, saved character positions, neighborhood movement, or authoritative travel coordinates.

The ten district callouts follow the masterplan index:
1. Olaiya — Central Hub
2. Oja-Oba — Historic Center
3. Oke-Fia — West Transit Hub
4. Old Garage — Central North
5. Isale-Aro — Historic Quarter
6. Ogo-Oluwa — South Commercial Corridor
7. Riverside — Waterfront & Heritage
8. Ota-Efun & Testing Ground — North Development Zone
9. Oke-Baale — East Academic Hub
10. Abere & Ring Road — South/Southeast Administrative

The overview texture and map callouts are visual presentation. Landmark selection continues to use existing landmark IDs and the current authenticated destination flow. The map legend identifies district zones, major roads, transit hubs, the river and green spaces. Do not use the illustrative road strokes as server-authoritative routes or real-world distance measurements.

### Coordinate-aligned masterplan artwork

The masterplan SVG uses the same 40-by-24 atlas coordinate space as the overview plane. District-zone centres and extents are generated from `osogbo-atlas-geography.json`; the river polyline is drawn from that file's river coordinates. The illustrative building footprints, local street fabric, primary road corridors, bridges and green spaces are presentation layers only. They do not alter the town grid, player movement, or server-side travel graph.

The default camera now fits the complete city footprint in portrait and landscape viewports. On narrow screens, this intentionally introduces additional ground margin above and below the landscape-oriented city rather than cropping the western and eastern districts. The legend is collapsible to keep the map surface clear.
