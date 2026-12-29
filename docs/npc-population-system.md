# Unified NPC population — implementation boundary

NPC-02 establishes a deterministic, read-only frontend registry of 100 identities, including the six social catalogue entries and five authored neighborhood service NPCs. Existing IDs are preserved. The remaining 89 identities are generated from stable IDs and assigned to authored district IDs.

This is not a count of simultaneous rendered NPCs. Existing ambient, mall, venue, social and multiplayer rendering systems remain untouched until their integration steps. Generated identities are not registered in the database and must not be sent to existing social or economy RPCs.

Unresolved authored home districts stay null rather than inventing home assignments or changing saved location slugs. The provisional even district distribution and role cycle will be replaced with weighted allocation in NPC-05 without silently changing established identity IDs.

Verification: run `npx vitest run src/test/npc-population.test.ts` and `npm run typecheck` with the project's supported Node version. No migrations are required.

## NPC-03 — Appearance

Population appearances use stable per-field hashes and existing avatar palette indices. The adapter supplies male/female model selection, skin, hair, clothing, footwear and body proportions. Workwear is palette-based; new garment geometry, facial morphology, rigging and scene renderer integration are deferred. Existing active NPC renderers and authored uniforms remain unchanged. No headwear is generated. Run `npx vitest run src/test/npc-population-appearance.test.ts` for regression coverage.

## NPC-04 — First renderer integration

Registered neighborhood actors use the existing 18-bone CharacterBody and wardrobe with deterministic appearance and a 15 Hz pose budget. Existing collision and route logic is retained. Unregistered ambient actors and zone-specific uniforms retain lightweight renderers. No new run clip, facial geometry or full citywide spawning is included. Runtime and performance verification remain required.

## NPC-05 — District allocation

Generated identities use weighted cumulative allocation over the authored district list. The original IDs, names and seeds stay intact; provisional district and occupational assignments change once in this phase. Existing authored home addresses remain unresolved. Canonical neighborhood scenes use registered generated identities in their existing eight-resident spawn budget, with no extra actors. Olaiya uses city-centre as the canonical scene. Other destinations retain their previous anonymous crowds. Generated residents keep lightweight geometry pending LOD profiling; they are not yet scheduled travelers or owners of individual properties.

## NPC-06 — Daily and weekly routine foundation

Generated characters have complete minute-based daily schedules by occupation, weekend variants and stable staggered transitions. Evaluation consumes the existing GameTime shape, without timers or server writes. Authored characters retain existing routines. The new evaluator is not yet connected to outdoor spawning: applying it before destination/transport integration would empty residential scenes without placing those NPCs at their destinations. The visibility helper is reserved for that integration. Destination kinds are semantic intentions, not resolved venue IDs.

## NPC-07 — Needs and decision foundation

Seven satisfaction values are initialized deterministically. Pure bounded integration consumes at most 15 game minutes per call; callers must substep elapsed time. Recovery requires the activity actually being performed, not simply selected. Ordered need priorities, hysteresis and minimum override duration prevent rapid switching while allowing higher-priority interruption. Authored NPCs are excluded from decision overrides. This is a foundation only: no live clock scheduler, persistence, medical outcomes, destination availability, travel or economic effects are wired yet. Rates and thresholds are provisional gameplay tuning values.

## NPC-08 — Destination and local movement foundation

Generated NPC intentions resolve to authored map landmarks, with active-location filtering and deterministic local preference. Home remains a district-level assignment; restrooms and individual property doors are unresolved. Local movement delegates to the existing neighborhood pathfinder and avoidance step, retains blocked state instead of teleporting, and exposes arrival state. The adapter is not yet wired into scene actors or a continuous population scheduler; cross-district transport, actual entrance mapping and runtime verification remain pending. Player navigation and existing NPC actors remain unchanged.

## NPC-09 — Inter-district journey foundation

NPC-only travel modes include Korope, Keke, Okada, car and walking. Vehicle paths reuse the authored town road graph and reject disconnected or snapped access endpoints. Walking requires a caller-validated pedestrian path. Journey phases are clock-derived with a single scene owner (none in transit). Mode availability and verified access cells must be supplied by the caller; stop discovery, vehicle capacity, boarding animation, scene ownership integration and actual transport operations are pending. The existing player transport service still uses the legacy danfo identifier on this branch; it is not modified by this NPC-only implementation. No fares, balances, RPCs or database writes are performed. Timing is provisional.

## NPC-10 — Venue activity foundation

Generated NPCs can select scene-compatible visual tasks and reserve existing fixture IDs using the venue-specific approach function supplied by the caller. Unreachable or occupied task stations are skipped. Task animation begins only at the approach target; no player RPCs, service outcomes or rewards are triggered. Task profiles are provisional and do not add staff qualifications, exact seat poses, new fixture geometry or live actor integration. Specialized scenes still need individual adapters, especially hospital rooms, mall, transport, campus and banks. Regression tests cover task selection and market navigation integration; execution remains pending.

## NPC-11 — Compact conversation UI

The existing social NPC conversation dialog now uses a small responsive sheet and pill actions. Connection, proximity, availability, movement, relationship query and pending request gates remain enforced. Only the three previously exposed RPC actions are retained. Large business/work dialogs and zone NPC dialogs are unchanged. Generated NPC interaction is deferred until its own local relationship system is connected. This remains an accessible modal, not a world-anchored overlay. Runtime visual and keyboard verification remain pending.

## NPC-12 — Generated NPC relationships

Pure local relationship transitions support personality, interests, friendship, trust, familiarity, respect, conflict and bounded conversation memories. Caller supplies proximity and availability; a five-game-minute cooldown limits repeat gains. Invitations are conversational only, not scheduled events. No romance or family simulation, persistence, live UI hookup or server RPC is added. Existing authored NPC relationships remain authoritative and unchanged. Values and thresholds are provisional. Tests are authored but not executed.

## NPC-13 — Local economy foundation

Generated NPCs receive deterministic local budgets derived from existing fictional game-value assumptions. A pure chronological transaction reducer validates completed-work income, expenses and savings transfers, protects essential funds from discretionary spending, and rejects stale or duplicate same-minute events. Purchase selection uses supplied available offers. Event IDs must remain stable at their original minute; this is not a durable ledger or security boundary. Employment assignments and local wage credits are connected to verified work completions. Recurring rent, fare quotes, authoritative shared stock, cross-device persistence and population scheduler activation remain pending. No player funds, catalog stock, property records, RPCs or backend are changed. Tests are authored but not executed.

## NPC-14 — Environment reactions

A pure overlay handles rain, venue closures, explicit unsafe-district flags and deterministic optional participation in active city events. Existing Weather and CityEventOccurrence types and travelConditionAdjustment are reused. Urgent need decisions remain intact; safety/closure flags require the caller to hold or replan rather than entering an unsafe or closed venue. Events use server-provided status, never a comparison between real timestamps and the game clock. No live weather requests, emergency detection, event joins, actual shelter routing or scene scheduler integration are added. Event attendance fraction and fallback behavior are provisional. Tests authored, not executed.

## NPC-15 — Render budget foundation

Existing device quality selects five lightweight ambient actors in performance mode and eight in standard mode; story NPCs remain unchanged. A pure proximity selector supports retention margins but live scene selection intentionally uses a stable identity order at scene entry/quality changes, avoiding actor remounts as the player moves. The existing shared demand-render invalidation scheduler now includes ambient actors and uses 10/15 Hz quality targets. This may increase idle rendering compared with the previous ambient-only freeze, and needs profiling. Live distance LOD, offscreen simulation, instancing and 500-NPC performance verification are not implemented here. Tests authored, not executed.

## NPC-16A — Central runtime integration foundation

A character-scoped pure runtime owns generated identities, needs, decisions, destination intentions, relationship and budget state. It advances using the existing GameTime, in five-minute substeps with a maximum 60-minute catch-up, retaining original decisions separately from environmental overlays. It refuses unsafe or closed targets and does not award income or recovery for unperformed tasks. Clock rollback rebases decisions without negative decay. The runtime is not mounted in GameTimeProvider yet: live access/arrival/execution adapters are required before activation, otherwise needs would decay without recovery and NPCs would disappear or stall. No player/server state changes. Tests are authored, not executed; full NPC-16 remains open.

## NPC-16B/C — Clock bridge and journey ownership adapters

An opt-in hook reads the existing GameTimeProvider, scopes state to the character and advances only while ready and unpaused. It is not mounted yet. The journey adapter requires explicit validated access endpoints and available modes, applies shared weather timing once, cancels invalidated pre-departure trips and retains departed trips until arrival. It exposes a single scene owner without teleporting to unresolved destinations. Access discovery, live actor execution, runtime location-state wiring and activity confirmation remain pending; no gameplay activation or backend changes. Tests authored, not executed.

## NPC-16D/E — Runtime ownership and venue execution foundation

The runtime now stores confirmed location separately from destination intent and advances journeys when explicit access adapters are supplied. Scene rosters derive from current ownership only; unlocated agents are excluded. Venue execution requires a matching arrived agent, an available fixture and confirmed approach arrival. Invalidated stations release their execution. Need recovery requires a safe stationary location and matching externally confirmed activity. Backward clock correction discards in-flight location rather than inventing a position. No live renderer or provider is mounted yet; physical access discovery, shared fixture reservations, movement animation and actual task completion remain outstanding. Tests authored, not executed.

## NPC-16F/G — Runtime social and economy commands

Central runtime commands apply local conversations with confirmed scene ownership, caller-provided distance and availability, and existing cooldown rules. Completed work requires an arrived worker, matching execution and elapsed duration plus adapter-provided completion evidence. Local purchases require a matching scene and shopping/eating intent and supplied offers. Stable completion/purchase keys prevent repeats across game minutes within the runtime session. IDs are retained in memory; long-session growth and durable ledger policy require review. No live UI dispatch, transport fare settlement, actual work-completion adapter, stock changes or persistence added. Tests authored, not executed.

## NPC-16H/I — Environment snapshot adapter and live ambient visibility

Environment inputs now support existing weather and city-event snapshots without additional requests. The population runtime remains unmounted; live event/closure feed wiring is pending. Neighborhood ambient visibility now refreshes at one-second intervals, using actual actor positions, player focus and a two-world-unit retention margin. Actors remain mounted with routes, timers and collision state, so visibility changes do not recreate models. Hidden ambient actors still simulate and retain geometry allocations; performance mode therefore limits visible bodies, not CPU actor count. Ambient no-op click meshes are removed. This is visibility culling, not mesh LOD or offscreen city simulation. Visual, performance and regression tests remain unexecuted.

## NPC-16J — Compatibility audit, first pass

At eddfc52 the branch was 19 commits ahead and 14 behind main (5f60bd4), with 43 changed files and no direct file overlap against their common ancestor. No workflow runs were returned for that head. Fixed recovery gating to require matching confirmed and intended scene ownership; added a regression case. Live provider, access discovery, venue actors, command dispatch, offscreen simulation and full verification remain open. This audit is partial, not a merge approval. No tests executed.

## NPC-16J1/J2 — Road frontage and mounted planning provider

Discover directly adjacent road cells from authored landmarks/building footprints and active playable location rows. Road candidates are not verified physical entrances and cannot authorize journeys. Mount one character-scoped population provider beneath GameTimeProvider in the game shell using its existing locations query. Planning-only mode freezes needs, avoids unearned recovery and leaves current actors and transactions untouched. The provider exposes runtime and road access through context; actual endpoint/scene adapters, event/closure feeds and task execution remain pending. Tests authored, not executed. No backend or database changes.

## NPC-16J3/J4 — Neighborhood planning consumer and route safety

Neighborhood surface consumes the mounted population context. Registered ambient residents wander only during local street intentions; other intentions pause their existing outdoor visual stand-ins, not actual home or venue activity. Anonymous crowds retain behavior. Paused timers clear and resume on arrival; ambient actor position is retained on target changes. Failed route planning now blocks movement and retries rather than snapping to the target, and final arrival requires proximity. This shared actor change needs runtime regression testing. No venue renderer integration, actual entrance verification, central confirmed actor position or activity completion yet. Planning mode remains enabled; tests authored, not executed.

## NPC-16J3/J4 — Shared market/workplace pilot renderer

Mount a bounded generated actor renderer in the shared BasicLocationVenueScene market/workplace branches. It requires confirmed central venue ownership, matching task and a reachable fixture using existing navigation. It follows the validated route with player clearance, then switches to a task pose. It does not settle work or report recovery. The current planning provider supplies no confirmed venue owners, so no generated pilot actor appears yet. Specialized Oja-Oba and Harvest Tech Hub scenes remain separate. Local entry is the existing scene spawn, not a verified world entrance; dynamic reservations, route changes, spawn clearance and frame performance need further validation before enabling ownership. Tests/build not executed.

## Oja-Oba market pilot access audit

The specialized compound uses its own 12 authored stalls, spawn and navigation, not shared trading-hall coordinates. The generated venue renderer is connected conditionally when the player is at the actual location, and only accepts confirmed population ownership. Independent road and compound access legs can be audited against actual map data; the road path [24,0] → [24,1] → [24,2] was verified from the grid, but there is no authored continuous exterior-to-interior connector or validated boarding point. No ownership transfer is enabled. Existing vendors and shoppers remain untouched; collision against other visitors and dynamic fixture reservations remain pending. Tests authored, not run. Planning-only mode remains active.

## Controlled scene transition contract

Added explicit exterior-to-interior portal entry/exit validation and connected neighborhood ownership filtering to both candidate selection and actor rendering. No portal is activated in the planning provider yet: real departure confirmation, portal registration, scene-ready acknowledgment and centralized command dispatch are still needed. The new pure transition contract does not invent continuous geometry or claim live journey completion. Tests authored, not executed.

## Oja-Oba portal registration and central dispatch

The mounted provider now exposes a functional runtime dispatch gated on character and clock readiness. Oja-Oba has a logical portal factory derived from audited road frontage and compound spawn. Atomic entry/exit commands validate existing ownership and target, preserving all other identities. No scene currently emits confirmed departure or portal entry evidence; therefore the pilot is not activated. No false initial endpoint or transport boarding assumption was introduced. Regression tests authored, not executed. The provider remains planning-only.

## Inactivity correction: initial local venue placement

Restore ordinary wandering for unlocated registered residents except explicit safety/closure reactions. The actual Oja-Oba scene now attempts one initial placement of a previously unlocated local identity with matching scheduled destination and a reachable authored station; the player must clear the entry. This is initial placement, not a completed road journey. Existing owners are never overwritten. The actor reports physical station arrival into central state and reuses stored execution on render. Needs remain frozen and no payment is granted. Actual return routes, other visitor collision, position persistence during walking, and full test/build verification remain open. Tests authored, not executed.

## FIX-02 / FIX-03 — Venue checkpoint and exit path

The Oja-Oba pilot keeps confirmed local position checkpoints at waypoints and on actor cleanup, resumes via the existing pathfinder, retains venue ownership after a scheduled task changes, and routes to the authored gate before dispatching exit. Exit clears stale venue assignment/position. This is a local exit to a logical exterior endpoint, not a completed home commute. Neighborhood exterior spawn continuity, offscreen travel, pause/unmount edge cases and full tests/build remain unverified. No new coordinates or identities.

## FIX-03 — Local return-to-residential approach

A successful market exit marks the pilot for a local return in its owning district. The hand-built neighborhood has independent coordinates, so return endpoints are selected from its authored market and residential approach paths and validated with the actual scaled neighborhood pathfinder. The returning identity is excluded from the ambient roster, rendered via the existing navigation actor, and its measured arrival is recorded in central state. One pilot per venue is retained to avoid unbounded activation. No vehicle journey is invented for a same-district resident. This is a logical scene handoff and local residential approach, not a personal house entry or an interdistrict commute. Mid-return unmount continuity, offscreen execution, a repeat visit, and actual tests/build remain pending; tests authored only.

## FIX-04 — Observed occupational activity

Mounted venue actors now sample actual station position on game-minute changes. The existing routine block and deterministic offset define the remaining activity window; consecutive observations in one mount session are required, and gaps, invalid position or unavailable stations do not grant elapsed time. A unique last completion receipt records verified minutes only, not a full shift or wage. Stored assignments are registered before movement; task motion comes from the existing fixture assignment. Planning-only needs and economy remain unchanged. The pilot uses the current fixture reservation and player clearance; authored crowd reservations and scene-wide occupancy remain incomplete. Wage credit is handled separately by the employment completion guard after configured work duration and shift checks.

## FIX-05A — Verified occupational energy pilot

Only consecutive confirmed work observations consume energy, using the existing bounded needs reducer. A per-agent game-minute high-water mark prevents double charging across repeated observations or clock corrections. Other needs, shopping, global planning-only behavior, economy and unsupported recovery are unchanged. A conservative rollout guard stops energy consumption at the existing rest-exit threshold until actual rest recovery exists; it never increases energy or invents a rest event. This intentionally is not unrestricted needs simulation. Tests authored; typecheck, lint, build and browser verification remain pending.

## FIX-05B.1–B.2 — Food facility discovery and dining planning

Food facility candidates are discovered from active authored map landmarks, registered venue designs and existing food-only neighborhood zones. Dining layouts with tables or seats are separate from convenience stores and markets. Food-only local zones retain their original zone IDs and map landmark IDs; they are not promoted to fabricated location records. All facilities require real catalogue verification before purchase. The meal destination planner prefers an eligible local dining candidate and falls back to existing home planning if none exists. Dining assignments target reachable tables/seats, not order counters, and use idle approach behavior rather than a false consumption pose. Food catalogue access, physical entry and departure adapters, NPC-owned food inventory, consumption and recovery remain pending. No player transaction APIs or database changes. Tests authored, not executed.

## FIX-05B.3 — Food catalogue and isolated inventory

The population provider shares the existing shop-items query cache read-only. The catalogue adapter checks exact storefront IDs, location, opening hours, existing dining item categorisation, purchase price, minimum order, stock snapshot, stack capacity and NPC cash. The local food command atomically debits NPC funds and stores the purchased quantity with a replay-resistant receipt. Catalogue usability distinguishes consumables from ingredients provisionally; no name-based recipes or hunger bonuses are invented. No purchase occurs automatically: a mounted scene still needs to supply confirmed facility identity, storefront mapping and arrival evidence. Shared stock is not reserved/decremented by this local simulation; no player RPC or database mutation occurs. Consumption, meal animation and genuine recovery remain pending. Tests authored, not run.

## FIX-05B.4A — Mounted food venue pilot

Dedicated authored food interiors now reuse the bounded venue actor, food navigation and matching map frontage. Initial placement only accepts previously unlocated local NPCs with a matching eat intention. This is not continuous exterior travel. Existing owners are never relocated. The mounted actor may purchase once per meal decision only at a confirmed reachable dining approach with available station, a matching location catalogue and no existing consumable stock. NPC budget and inventory are updated locally; no hunger recovery, eating animation, shared stock mutation or player purchase RPC. The pilot exits through the existing logical boundary when the intent changes. Neighborhood Buka and Fuel & Go still need their own zone/door/checkout adapters. Tests authored, not run.

## FIX-05B.4B/C — Local food access foundations

Added Buka zone discovery using the authored neighborhood access point and existing dining navigation. Its shop slug is currently absent, so the adapter fails closed rather than attributing district-wide products to Buka. Fuel & Go uses the existing forecourt shop slug and exact catalogue location binding; the access planner reuses real exterior, doorway, snack shelf and checkout coordinates and validates each route separately. Advancing a doorway leg requires observed arrival and an open door. These are pure adapter foundations, not mounted NPC movement or automatic purchasing. Existing player scenes are unchanged. NPC scene ownership, actual door reservation/animation and purchase dispatch still need integration. Tests authored, not executed.

## FIX-05B.4C — Mounted Fuel & Go pilot

A single previously unlocated local NPC with matching meal intent can initialize at the authored forecourt spawn when exact catalogue and road frontage are available. The actor follows existing exterior/shelf/checkout routes and a reverse exit route, checkpointing each waypoint in population state. Door requests are separate from player movement, with a shared visual door and crossing delay. The checkout command uses the current catalogue and NPC funds once per meal decision; no hunger recovery or player/shared stock mutation. Player scene visibility follows the existing cutaway and no NPC camera switch occurs. Continuous district travel, fully symmetric player/NPC collision, browser animation verification and tests remain outstanding. Buka storefront binding remains unresolved.

## FIX-05B.4D.1 — Oja-Oba grocery purchasing pilot

The mounted Oja-Oba population actor now restricts shopping assignments to the real produce and staples stalls, while occupational assignments retain all stalls. On observed arrival the grocery adapter binds the assigned stall to its exact authored shop slug and current location ID; it uses the existing catalogue, affordability, stock snapshot and inventory checks. Purchases are local NPC transactions, once per shopping decision, and never restore hunger. Existing scene entry/exit limitations remain; no shared stock, player inventory or backend changes. No claim of successful browser execution: regression test authored, not run. Osun Mall, Fish Market and Buka remain pending.

## FIX-05B.4D.2/3 — Supermarket and Fish Market pilots

Added shared grocery visit checkpoint reducer and mounted one-local-NPC actor, using real mall shelf/till/entrance routes and fish courtyard/counter/scale/door routes. Mall uses its existing wholesale shop slug; fish requires a unique existing food-selling storefront, otherwise no placement/purchase. The player and existing mall crowd are not replaced. The actor checks player/crowd separation, respects fish trading hours and player crossing, and purchases only on checkout arrival. Fish exit currently waits for the trading gate to reopen if closed; dedicated exit handling and symmetric avoidance need verification. No shared stock or backend changes. Tests authored, not executed; continuous district travel remains unimplemented.

## FIX-05B.5A — Atomic meal consumption

The NPC catalogue now validates the existing item-use effect contract (`effects.stat_changes.hunger` and `time_minutes`), inverts negative player hunger deltas into NPC satisfaction, and snapshots the validated effect with purchased inventory. Meal purchase offers must have a positive hunger restoration; thirst-only items remain eligible groceries but do not satisfy hunger. The local consumption reducer requires a generated NPC with matching stationary scene ownership, eat intent, owned consumable, valid effect, current completion minute, uninterrupted observed duration and an available station. It atomically removes one unit, clamps hunger to 100 and records one completion per decision. Other needs, player state and budgets are untouched. No live consumption observer or eating animation is wired yet; no automatic consumption, cooking, thirst or passive need decay enabled. Tests authored, not executed.

## FIX-05B.5B — Dedicated meal motions

Added smooth looping Eat and Drink poses using the existing biped bones, head movement and right-hand portal. NPC movement still takes priority; neutral low-poly food and drink props appear only during the corresponding stationary motions. Props are generic until the live consumption adapter supplies catalogue-specific item models. Existing rig, wardrobe, player movement and simulation behavior remain intact. Animation does not deduct items or restore hunger; the live consumption observer is still pending. Extended deformation, loop and motion-selection tests; not executed. Hand-to-mouth alignment and clipping need browser verification.

## FIX-05B.5C — Cooking transaction foundation

Existing cooking-menu is presentation-only: no authoritative ingredient quantities or recipe output mappings were found. The existing cook action supplies 35 game minutes and stove requirement. Added explicit recipe contract and atomic cooking reducer requiring actual owned ingredients, valid catalogue output effects, stack capacity, matching stationary scene/intent, authorized kitchen and continuous completion evidence. Duplicate completion cannot spend ingredients again. Cooking does not restore hunger; the prepared item enters NPC inventory for later consumption. No production recipe quantities were invented and no player kitchen was assigned to NPCs. Production recipe registry, kitchen ownership/scene adapter and live cooking observer remain blocked/pending. Tests use synthetic fixtures and were not executed.

## FIX-05B.6 — Mounted dining consumption pilot

The existing dining venue actor now purchases eligible food only when necessary, observes uninterrupted consecutive game minutes at its actual assigned station, displays Eat during active meal progress and invokes atomic consumption only when catalogue duration is satisfied. Session changes, time gaps, station unavailability, pause/unmount and intent changes invalidate progress. Hunger increases only through the owned-item consumption transaction. No generic eat observer fallback. This is limited to mounted dining actors; Fuel & Go takeaway/home consumption, drinking-only products, Buka binding, cooking and passive need decay remain pending. Tests authored, not executed; browser verification outstanding.

## FIX-05C.1 — Rest and sleep intentions

Distinguish daytime exhaustion (rest) from exhaustion during scheduled sleep (sleep). An ongoing daytime rest override promotes to sleep when the scheduled sleep block begins, preserving its original override timestamp and existing 15-minute minimum/65 energy exit threshold. Sleep intent can persist across midnight, while higher-priority needs can interrupt. The existing home destination is still a district-level intention only: no quarters, private house assignment, bed access, animation, or live recovery is inferred. The verified-work energy reserve and planning-only mode remain unchanged until a real rest adapter exists. Regression tests authored, not run.

## FIX-05C.2/3 — Residential station access foundation and rest poses

Map infill homes are scenery, compound private doors remain private, and no NPC-owned residential interiors were established by this inspection. Added an explicit station access planner requiring mounted scene ownership, authorization, reachable approach, finite anchor/facing and an unreserved fixture. Sleep requires a private authorized bed; rest requires an authorized seat. No quarters, invented properties or player-home access. Added Sleep, Rest, LieDown and Wake skeletal poses and NPC mapping, with breathing loops and existing blending. LieDown/Wake are pose targets, not complete furniture-entry/exit choreography. Actual mattress/seat alignment and reservations remain adapter responsibilities; no live residential station registry or recovery is wired. Tests authored, not executed.

## FIX-05C.4/5 — Verified residential recovery foundation

Added a residential rest observation reducer with explicit actual hip-anchor/facing, authorized station, reservation, stationary scene ownership, matching intent and completed sleep/rest posture requirements. Only consecutive observations in the same session credit one game minute; gaps, interruption, unmount and clock corrections cannot grant catch-up recovery. A persistent minute high-water mark prevents replay across sessions. Sleep uses existing 18 energy/hour and seated rest uses existing net 6 energy/hour; energy alone is updated, bounded at 100. The normal decision engine can resume routines on its next clock update. No mounted residential adapter or NPC-owned bed registry exists yet, so the work-energy reserve remains enabled. No actual sleeping actor, furniture choreography or live energy recovery is claimed. Tests authored, not run.

## FIX-05D — Sanitation access and completion foundation

Existing player action catalogue supplies shower (15 minutes, +45 hygiene), handwash (3 minutes, +12 hygiene), and toilet (5 minutes, +65 bladder). Reused these definitions for NPC-only atomic recovery, without player service calls. Station planner requires explicit authorized access, valid scene ownership, reachable approach, and exclusive availability; shower/toilet require private-use fixtures and confirmed privacy. Completion observer requires actual anchor, matching action, reservation and consecutive game-minute observations, rejecting interruption, duplicate completion and clock replay. Reuses Wash and Sit motions as provisional clothed poses. No actual NPC-owned bathroom or mounted restroom adapter was verified, and the existing restroom destination remains unresolved. No live use or passive decay is enabled. Tests authored, not executed.

## FIX-05E — Medical visit foundation

Discovered active Community Clinic and Osun Specialist Hospital interior geometry, reusing real reception/waiting/examination or treatment approach points and route functions. General Hospital is map-only for this adapter; veterinary care and pharmacy are not included. Existing clinic RPC explicitly has no health or money effects, and its examination timer uses real seconds rather than game minutes. No treatment prices, durations or recovery amounts were invented. Added an explicit treatment offer contract, reception/wait/treatment progression, staff/reservation and station checks, consecutive game-minute observation, atomic NPC-only medical expense and health recovery, discharge and duplicate/replay guards. Synthetic test offers are not production data. Production treatment catalogue, staff snapshots, actual station-bound mounted observer, shared player/NPC queue arbitration and exit navigation remain pending. No player RPC, backend or migration changes. Tests authored, not run.

## FIX-05F — Social and mood recovery foundation

Added pairwise NPC relationships independent of player relationships, verified two-actor conversation observations, and reserved recreation station observations. Existing personality, conversation cooldown, memories and social/mood rates are reused. Consecutive game minutes and per-NPC high-water marks prevent catch-up and duplicate recovery. Neither map presence nor intended social activity grants recovery. Actual mounted conversation pairs, recreation station registry, venue-specific animation/navigation and group gathering adapters remain pending. No backend or player relationship changes. Tests authored, not executed.

## FIX-05G — Emergency interruption and safe routine resumption foundation

Centralized transient execution cancellation for venue work, dining, residential rest, sanitation, medical and social progress. Retain execution only for an exact matching decision identity, stationary confirmed scene ownership and safe effective destination. Portal transitions and backward clock corrections clear transient observations without erasing inventory, budgets, relationships, completed receipts or replay guards. Closed destinations are excluded before selection to allow alternatives; unsafe destinations remain blocked. Physical grocery/fuel visit checkpoints are retained to avoid stranding actors or teleporting them on cancellation; their safe exit choreography remains pending. Unresolved critical needs are not silently suppressed or restored. No global timeout that abandons health emergencies was introduced; unavailable recovery adapters still require integration. Tests authored, not executed.

## FIX-05 integration audit — pass 1

Fixed partial atomic recovery deadlocks by renewing the existing need decision only after a verified completion and a later clock minute, if its existing recovery target is still unmet. Hunger, hygiene, bladder and medical care use this path; scheduled meals retain single-completion semantics. Meal high-water mark rejects replay. Venue actor keys include decision identity so repeated attempts remount safely. Dining observation sessions change on pause/reopen and station availability changes, including when paused provider cleanup dispatch is rejected. Fish market food classification uses the same inventory category normalizer as other food venues. This is a static scoped audit, not a successful build or full integration test. Outstanding live adapters, interruption exit routes, medical offers, recipes, clock observation fidelity and physical animation verification remain. No merge or backend changes.

## FIX-05 integration audit — pass 2

Venue execution plans now carry the decision timestamp. Arrival, work observations, dining and grocery callbacks compare execution identity across scene, task, fixture, NPC, target and decision; stale callbacks from a prior retry are rejected. Actor arrival state no longer assumes a stored arrival is valid when the current checkpoint is away from the station. A reserved station can retry arrival confirmation after availability changes. Legacy manually constructed execution fixtures retain optional decision timestamp compatibility. Static inspection only: local git checkout failed DNS resolution, no tests/build executed. Full actor ownership, grocery door exits and live recovery adapters remain outstanding.

## NPC-17 — Existing compound household assignment and courtyard routing

Generated NPC households now receive deterministic logical household, residence and compound IDs. The provider allocates those households only to existing, explicitly assignable neighborhood compound obstacles rendered by the live neighborhood area builder. Authored/protected compounds, environment-covered compounds, ambiguous cross-district lots and unmapped locations are excluded. Allocation is frontend/session state; it does not create player property, database rows or backend mutations.

The live neighborhood renderer upgrades only assigned compound facades and opens their existing south-facing gate in NPC movement collision. A household member with a local home intention can route through that gate to a courtyard approach point derived from the rendered house geometry. The route uses the existing NPC pathfinder and position ownership guards. When the home intention ends, the ambient actor can resume its street route.

This phase ends at the courtyard. The house remains solid; no NPC-specific interior, door transition, bed/seat station, sleep/rest completion, or need recovery is wired. The existing /house route is player-owned and server-guarded, so it must not be reused to expose NPC homes. Only the existing registered-resident neighborhood spawn budget is represented; this is not full-population rendering or a 500-NPC performance result. Tests were added but have not been executed; typecheck, lint and build have not been run. The latest reported Vercel status is a build-rate-limit failure, not a verified source-code result.


## NPC-18 — Independent NPC property ownership foundation

Added a frontend-only NPC housing domain separate from player rental state. The purchasable physical interior types are the existing single-room, studio-flat, mini-flat, bungalow and duplex blueprints; the shared-room rental entry is not treated as a physical owned house. A purchase requires an explicit positive purchase price, a known lot and district, an available lot, a household owner and sufficient NPC funds. Price is never inferred from weekly rent or the player's rental deposit. The pure transaction pools household-member budgets, spends each member's cash above their essential reserve first, then uses savings, and records NPC-household ownership without touching player wallets, player property records, shop stock or rental leases. Duplicate lot ownership and a second property for the same household are rejected. No sell operation is provided.

This is a domain foundation, not a live property market yet. The current generated neighborhood compound allocation does not identify the actual five house types or publish a purchase-price catalogue, and there are no verified available-for-sale lot records to pass as offers. Therefore this code deliberately cannot initiate a real purchase until authored property inventory and explicit purchase prices are supplied. Existing NPC income can contribute to cash through completed-work economy events; goods are not silently converted into cash and need a verified NPC trade/sale receipt before they can fund a purchase. At the NPC-18 stage, NPC housing state was not yet persisted or wired into the household runtime, interior scene, door transitions, or five-type physical building placement; the later NPC-22 section records the schema-v4 persistence foundation, while runtime purchases and physical home integration remain outstanding. No database schema, migration, player housing changes or backend writes were made. Tests were added but not executed; typecheck, lint and build have not been run.


## NPC-19 — Explicit residential inventory contract

Added a typed frontend catalogue boundary for NPC-only residential inventory. Each record must explicitly identify a unique lot, district, one of the five existing physical house types, availability and either a positive purchase price or an explicit null price. Malformed records and unknown house types are rejected; duplicate lot IDs are deterministically ignored. Offers are sorted by district and lot ID. Generic neighborhood compound geometry, player marketplace listings, weekly rent and rental deposits are not accepted as substitutes for authored NPC inventory data.

No live lot records or purchase prices were fabricated, and the catalogue is not yet mounted into the provider or purchase scheduler. This keeps the NPC property transaction domain safe while the actual world inventory and house-type placement metadata are authored. Tests were added but have not been executed; typecheck, lint and build have not been run.


## NPC-20 — Neighborhood-to-property metadata bridge

Neighborhood obstacles now support optional, explicit NPC residential property metadata: one of the five physical house types, an explicit positive purchase price or null, and availability. The catalogue adapter reads only assignable, non-visual-managed compound obstacles carrying this metadata. Generic generated compounds, protected/player-managed buildings and untyped footprints are excluded. Stable lot IDs are derived from the actual neighborhood scene and obstacle identifiers.

This is a bridge, not a fabricated live inventory. The current town map's building records describe public venues (banks, court, clinic, market, transport, etc.); generated residential plots and district house blocks currently contain generic footprints and no authored house-type or price metadata. Therefore the adapter returns no offers for those generic plots until each residential building is deliberately authored with its actual type, price and availability. No existing player property is reclassified or made purchasable by NPCs. Tests were added but have not been executed; typecheck, lint and build have not been run.


## NPC-21 — Authored Oke-Fia residential lot types

The fifteen Oke-Fia compound lots now carry explicit NPC property metadata identifying their existing exterior model as a duplex. The TypeScript neighborhood model is the source of truth: the Blender layout exporter includes each lot's `house_type_id`, and the Blender environment generator consumes that exported field instead of maintaining a second per-lot house-type map. This keeps the visible exterior model and the NPC property catalogue aligned.

The existing housing catalogue sets the duplex weekly rent to 35,000 minor units, and the established property-market migration sets purchase price to 52 weeks of the house-type weekly rent. The authored Oke-Fia duplex lot price therefore follows that existing game rule: 1,820,000 minor units. The provider now exposes these 15 explicit offers from live neighborhood data; this is still only an offer catalogue, not an executed purchase or persistent ownership flow. The existing environment GLB covers these lots, so they are not treated as generic procedural courtyard assignments. The other four house types currently exist as interior blueprints, but no verified exterior lots for them have been authored in the ten-district neighborhood. Do not fabricate those lots or prices. Tests are authored but not executed; regenerate the layout JSON with `npx tsx scripts/blender/export-layouts.ts` and rebuild the neighborhood GLB with Blender when asset generation is available.


The NPC population context now exposes residentialPropertyOffers, generated from the same active NeighborhoodArea sources used for household compound allocation. It includes only explicit npcResidentialProperty metadata and does not read player listings, player wallets or rental leases. The 1,820,000 value is aligned with the existing 52-week property-price rule in migration 0065_owned_homes_marketplace.sql; it is not a runtime-derived estimate.

## NPC-22 — Persistent NPC household property ownership contract

The browser household repository now uses schema v4 and includes an ownedProperties collection for NPC-household purchases. Valid schema-v3 household saves are migrated by preserving their household, compound and residence assignments and adding an empty ownership collection. The migrated state is written under the v4 storage key; the v3 key is retained as a recovery copy. Malformed or incompatible data fails closed.

Owned-property validation requires a real household owner, matching home district, one of the five supported physical house types, a positive integer purchase price, a valid purchase minute, and unique property IDs, lot IDs and household ownership. Cross-district ownership is rejected until household relocation exists. This is frontend browser-profile persistence only; it is not server persistence or multiplayer synchronization.

This stage does not execute purchases, connect runtime budgets, or mark a logical residence as a physical owned home. The existing planning-only runtime guard remains unchanged. No player property records, database schema, migrations, or backend writes are involved. Migration and validation tests were added but have not been executed; typecheck, lint and build have not been run.

## NPC-23 — Persistent NPC finances foundation

The browser household repository now uses schema v5 and stores one validated NPC-only budget per generated resident. Budgets include cash, savings, cumulative income and expenses, the last processed game minute, and same-minute transaction IDs. Invalid balances, duplicate NPC entries, unknown identities, malformed replay guards, and incomplete budget sets fail validation.

The runtime hydrates generated NPC agents from the persisted budget snapshot and writes back only when balances change; ordinary clock, movement, and position updates do not rewrite the finance snapshot. Valid schema-v4 household saves migrate to v5 while preserving household assignments and owned-property records. Valid schema-v3 saves also migrate directly to v5. The old v3/v4 storage keys are retained as recovery copies. Migration seeds the same deterministic provisional balances that the runtime previously generated; these are starting game balances, not earned income, and migration does not fabricate income or expense history.

This remains browser-profile persistence, not server, cross-device, or multiplayer persistence. The runtime is still planning-only. Verified work-completion and mounted purchase observers now dispatch local NPC economy events when their evidence checks pass. Property purchases remain disconnected and disabled. No player wallet, player property records, database schema, migration, or backend write is involved. Tests were added but not executed; typecheck, lint, and build have not been run.

## NPC-24 — Work-credit evidence hardening

The local NPC work-credit command now requires a matching `lastVenueCompletion` produced by the mounted venue observer. The completion must match the NPC, work activity, scene, fixture, execution start minute, current game minute, and required verified duration. A caller-supplied `completed: true` flag and elapsed time alone can no longer credit work.

The budget's persisted transaction high-water mark rejects a replay after runtime recreation even when the transient `completedEconomyIds` list has been reset. Tests were added for missing observer evidence, successful observed completion, and replay after hydration.

This does not yet connect a live scene adapter to the work-credit command or define an authoritative NPC wage source. The existing shift-pay estimate is not used as compensation. Ordinary job wage credit is enabled only for a generated NPC with a valid live catalogue assignment and verified work completion. Food and retail purchases debit NPC-only budgets through their mounted scene adapters; the provider persists changed balances. Their execution remains local simulation, not server-authoritative stock or medical transactions. No player economy or database changes are made. Tests were authored but not executed; typecheck, lint and build have not been run.

## NPC-25 — Employment assignment and compensation audit

The existing game contains a job catalogue with named roles, workplace references, configured salary fields and shift windows, plus a separate career-rank catalogue for banking and retail. The career progression flow pays rank salary only after its player-owned career shift is completed and claimed. Those player RPCs and player employment records are not valid NPC execution paths.

Generated NPC identities currently expose only broad occupational labels and population categories (for example Shop assistant, Artisan, Transport worker, Office worker and Public service worker). They do not carry an authored job slug, employer, workplace, employment status, shift agreement or wage rule. There is therefore no deterministic, authored link from a generated NPC to one of the existing job catalogue entries. Matching by broad role text would invent employer/job assignments; using the generic entry-shift estimate or player career salary would invent compensation semantics.

No employment assignment or wage credit was added in this phase. The verified venue-completion guard remains in place, and the pay argument must continue to be supplied only by a future explicit employment/compensation adapter. Before that adapter can be implemented, the game needs authored NPC employment records that identify the NPC, exact job slug, employer/workplace, employment status, applicable shift window and compensation basis. The compensation basis must explicitly state whether the configured job salary is paid per observed shift or on another schedule; the player career-rank payout is not implicitly reusable. Assignments must also define how students, residents without jobs, and generated public-service/transport workers are treated. No database, player employment, wallet, career RPC or backend changes were made. This is a data-contract blocker, not a reason to fabricate mappings.

## NPC-26 — Explicit employment assignment contract

Added a frontend employment-assignment contract for generated NPCs. Assignments must name an exact generated NPC ID, job slug, employer location slug and workplace place slug, and declare the compensation basis. Validation checks the assignment against normalized records from the existing job catalogue: the job must be available, have a positive configured salary and valid shift window, use the exact configured workplace, and not belong to a separate career path. Duplicate NPC assignments, duplicate job definitions, unknown/non-generated NPC IDs, missing job records and mismatched workplaces are rejected.

The contract deliberately does not infer jobs from broad identity labels such as Shop assistant, Artisan, Transport worker or Office worker. It does not create employment assignments for the current population because the current generated identities do not contain authored employer/job links, and the legacy job catalogue's workplace slugs are not proof that a matching current 3D venue/scene adapter exists. Career-path jobs remain excluded because their rank salary is paid through a separate player career-shift workflow. The compensation basis is a data contract only: no pay resolver, live catalogue adapter, work-credit dispatch, shift enforcement, or automatic wage payment is connected yet. A future scene adapter must prove a one-to-one relationship between an observed NPC work completion and the selected ordinary job's configured salary before calling the existing replay-safe economy command. No database, migration, player career, wallet or backend changes were made. Tests were authored but not executed; typecheck, lint and build have not been run.

## NPC-27 — Job catalogue and current venue compatibility audit

The next employment pass compared the legacy ordinary-job seeds with the current venue scene resolver and loader registry. The catalogue contains useful job definitions, but its workplace references are not a safe current-scene contract:

- The original ordinary jobs in migration `0002_city_locations_jobs.sql` reference legacy location/place pairs such as `student-district/elegance-tech-hub`, `city-centre/city-centre-market`, `oke-fia/oke-fia-eatery`, `old-garage/old-garage-terminal`, and `oja-oba/oja-oba-market`. Several newer job seeds also point to legacy location rows; some provide only a location and no exact game-place assignment.
- The current scene resolver uses authored scene identifiers and venue-specific adapters (for example the Elegance Tech Hub, Oja-Oba market, Buka, fish market, bank, workplace and other specialized scenes). A legacy database place slug does not by itself prove that the current scene exposes the right employer, fixture set, staff work task, navigation approach, entrance, or completion observer.
- The current visual task catalogue is scene-kind based. It can render generic work-like activity in several scene kinds, but that is not proof of a particular job being staffed or of a specific employer being present. Visual task compatibility must not be mistaken for employment compatibility.
- Migration `0049_phone_market_and_careers.sql` seeds additional ordinary jobs with configured salaries and a common 08:00–17:00 shift, but some of those records are location-only. Migration `0076_career_progression.sql` adds separate career-path jobs and rank-based pay; those remain excluded from ordinary NPC employment.

No generated NPC roster was authored from these legacy references. In particular, no automatic slug translation, role-name matching, fallback employer, or generic workplace mapping was introduced. The next implementation requirement is an explicit, reviewed workplace bridge from each eligible job record to a current playable venue identity, including its scene kind and a scene adapter that can validate the exact work fixture and completion. Only after that bridge exists can the roster bind named generated NPC IDs to jobs and shifts. Until then, employment remains unassigned and the existing work-credit command remains disconnected from automatic wage dispatch.

This was an audit/documentation-only step. No job catalogue rows, generated identities, scene mappings, NPC budgets, player career flows, database schema, migrations, or backend behavior were changed. Tests, typecheck, lint and build were not run.

## NPC-28 — Venue execution bridge readiness

The implementation check confirms that the shared NPC venue actor pipeline already supports work activity: `PopulationVenueActors` plans a station assignment, routes an arrived NPC, and calls `observePopulationVenueActivity` while the mounted scene is active. The work observer records completion evidence only after consecutive in-scene observations satisfy the scheduled activity duration. This is the correct foundation for NPC work; a separate NPC-only animation or timer should not be introduced.

However, the dedicated Elegance Tech Hub scene is not currently connected to that pipeline. `EleganceTechHubVenue` renders its own forecourt, showroom and upper workplace navigation, player movement, and hub stations. It does not mount `PopulationVenueActors`, expose the hub stations as `VenueFixture` work assignments, or dispatch venue observations for generated NPCs. Its reception station links the player to the jobs screen, and the upper worktable is described as shared workstations, but neither fact proves a generated NPC can execute a verified work shift there. The generic `HarvestTechHubVenue` workplace renderer also has player-only movement and controls; its presence does not establish that the dedicated Tech Hub scene is NPC-enabled.

Consequently, no current job-to-scene bridge is approved yet, including the Tech Hub jobs. The next implementation must adapt the dedicated hub's real area transitions, walkability and fixture approaches to the shared NPC execution pipeline, while preserving the player's existing controls. It must ensure NPCs can enter from an authored entrance, cross between the showroom and upstairs workplace, reserve actual work fixtures, avoid the player and other occupants, and produce observer evidence only while physically present at an available station. The adapter must also release or route an NPC out when its shift ends, the venue closes, the scene unmounts, or its assignment changes. Only after that integration is mounted and covered by tests can a Tech Hub job be admitted to the employment bridge.

No job assignments, wages, venue behavior, player controls, database objects, migrations or backend behavior were changed in this audit. Tests, typecheck, lint and build were not run.


## NPC-owned non-food shopping pilot

Generated NPC shoppers can now purchase non-food goods at the authored Oja-Oba household and textiles stalls. The adapter binds the purchase to the current shop catalogue row, the matching market-sector shop slug, the assigned stall fixture, the current shop decision, a confirmed arrival observation, shop hours, available stock, NPC cash reserve and remaining item-stack capacity. Successful purchases add to NPC-owned goods inventory and deduct NPC cash; they never write to player inventory or invoke the authenticated player purchase RPC.

NPC goods inventory and per-offer stock reservations are persisted through the existing browser household repository (schema v6), with v5/v4/v3 local-save migration. Reservations prevent two NPCs in the same local simulation save from buying the same remaining catalogue units. This is intentionally not shared authoritative stock settlement: it does not decrement shop_items.stock in Supabase, reserve stock against player purchases, or synchronize across devices. That requires a separately authorized server-side NPC economy boundary; reusing purchase_shop_item is invalid because it derives the buyer from the authenticated player character.

The Oja-Oba adapter remains limited to the household and textiles sectors. A reusable catalogue purchase path is now mounted for standard `retail` venue scenes: it binds the purchase to the scene slug, current location ID, exact assigned fixture kind, current shop decision, confirmed actor position, catalogue availability, shop hours, NPC cash reserve and inventory capacity. It accepts only non-food goods and writes to NPC-owned inventory/local stock reservations. The actor is mounted only when the location scene resolves to the standard retail scene and has a location ID. It does not add new destination routing or infer entrances for retail venues that the population travel/access index does not already resolve.

Osun Mall and Fuel & Go remain separate custom scene implementations and are not covered by this standard retail actor. They require their own verified actor/fixture integration before non-food shopping can be enabled there. Food remains on its existing dedicated purchase/consumption path. Tests have been added for NPC inventory persistence, save migration, Oja-Oba purchases, generic retail command validation and cross-NPC local stock reservation; they have not yet been executed.

## NPC retail purchasing — Osun Mall and Fuel & Go

The custom Osun Mall supermarket and Fuel & Go mini-mart retain their own checkpointed visit routes. Non-food catalogue purchases are accepted only at the existing authored supermarket stop or mini-mart checkout, for the exact location-scoped shop slug and a current NPC shopping decision. Successful purchases deduct NPC cash, add to NPC-owned inventory, and reserve finite catalogue stock in the local household runtime. Food purchases and meal consumption remain on their existing paths.

These reservations are local to the household save. They do not decrement authoritative shared shop stock, synchronize between devices, or call the authenticated player's purchase RPC. The custom integrations do not create new entrances or travel routes.

## Current employment integration status

Generated worker, transport and public-service identities are assigned deterministically from the live ordinary-jobs catalogue. Career-path jobs are excluded because their salary is paid through the separate career-rank workflow. Salary amounts, shift windows, duration and workplace references are read from the catalogue; no wage amounts are hardcoded.

The ordinary player job flow advances game time by the configured `duration_minutes` and credits the configured `jobs.salary` once per completed work action. NPC settlement follows that same duration and salary basis, but requires consecutive mounted work observations, the exact assigned scene, fixture, shift window and a replay-safe local economy event.

**Place binding safeguard:** a job is eligible for the NPC employment adapter only when its location has exactly one live `game_places` row. The mounted venue scene passes that exact location ID and place slug into the settlement command. Assignments are further limited to the currently mounted market, workplace and retail actor types with a compatible authored work fixture. Locations with multiple places are deliberately excluded until a scene-specific place-to-fixture bridge exists; a location match alone is not enough to pay an NPC.

This remains a client-side simulation and browser-profile persistence, not server-authoritative employment or a shared multiplayer payroll. Workplaces without a mounted compatible venue actor do not produce wage credits. Tests are authored but remain unexecuted pending the final verification pass.

## NPC-29 — Verified neighborhood approaches and scene-entry gating

Town-generated neighborhood venues now derive a local approach point from the same landmark anchor and tile transform used to build the rendered neighborhood. A bounded four-direction BFS verifies a route from an adjacent authored road cell to that approach point. The route is rejected when it leaves the neighborhood window, crosses non-walkable tiles, or intersects the final rendered neighborhood's obstacles. Hand-built Fuel & Go, Oja-Oba, Oke-Fia and City Centre scenes are not passed through this transform.

The neighborhood renderer now routes eligible generated residents with a same-district venue intention to the verified approach point using its existing local pathfinder. The actor records arrival only after reaching that point. The runtime retains district ownership at the approach; it does not claim venue ownership merely because a destination was selected.

Food-scene portals now bind the exterior endpoint to the reached neighborhood approach cell and the interior endpoint to the scene's authored walkable entry threshold. Venue initialization requires the matching generated NPC, current decision minute, confirmed approach, exact district endpoint, continuous route evidence, walkable entry/exit, active location, and a live environment snapshot. Closed venues and unsafe districts reject entry. The Riverside food court uses its authored hall-door threshold; other food scenes use their existing front-edge entry point from scene navigation.

Olaiya's hand-built Buka is handled separately. Residents route to the existing zone-buka-stall access point in the city-centre neighborhood. The Buka actor cannot start a visit until that approach is confirmed, after which the existing forecourt-to-hall door-crossing adapter owns the interior transition. Completing the visit clears the approach marker.

Oja-Oba's generated venue ownership was subsequently enabled through an explicit hand-built scene boundary: the existing `stalls-approach` neighborhood path terminates at the road-side approach, and the Oja-Oba market scene's authored spawn sits outside its physical compound gate. The actor must reach the exact neighborhood path endpoint before the local district endpoint is recorded; the venue actor then starts at the authored market spawn and uses the existing walkability route through the gate to its assigned stall. The district road route and the hand-built neighborhood path remain separate coordinate systems; this is a scene portal, not a claim of one continuous metric route or cross-district travel.

The runtime remains planning-only. This work does not enable need decay, cross-district travel, automatic venue entry while a scene is unmounted, medical treatment, or a global NPC scheduler. Tests were updated/added for route continuity, actor arrival, portal gating, closed/unsafe entry, Buka access and transition evidence, but were not run as final verification is still deferred. No database changes, migrations, backend calls, merges or deployments were made.


## NPC-30 — Hand-built Fuel & Go access and Oke-Fia residential audit

Fuel & Go's playable location belongs to Oke-Fia and has its own hand-built area, `FUEL_AND_GO_AREA`. The NPC approach adapter now uses the existing `fuel-forecourt-walkway` path's authored `from` point as its entrance target. It does not use Olaiya's separate `zone-mini-mart` interaction point. Only generated Oke-Fia residents with a current Fuel & Go venue intention are eligible; the active area is scoped so unrelated Oke-Fia residents are not duplicated into it. Arrival is confirmed from the mounted neighborhood actor's actual position and tied to the exact venue identity and decision minute.

The Fuel & Go venue initializer requires that confirmed approach and validates it against the same authored walkway entrance before assigning an NPC to the existing forecourt spawn. From there, the current Fuel & Go actor still owns the authored forecourt-to-mart doorway crossing, checkout route, and return path. The scene-local approach does not invent a new entrance, move an NPC directly into the shop interior, or change player movement or catalogue purchasing. It also does not establish continuous travel from the main Oke-Fia district neighborhood into the separate Fuel & Go area; that cross-area connector remains unavailable, and planning-only mode remains enabled.

Oke-Fia does not need a second bespoke residential access adapter. Its hand-built area already exposes assignable compound obstacles. The shared residential pipeline resolves those obstacles through the same gate and house-door geometry used by the rendered compound boundary. The mounted neighborhood surface routes assigned residents to the computed courtyard approach, then requires actor arrival at the house threshold before confirming interior ownership. A separate Oke-Fia-only state machine would duplicate the existing portal contract.

Fuel & Go approach/ownership confirmation tests were added. Oke-Fia remains on the shared residential portal path; no new entrance coordinates or alternate house geometry were introduced. Tests, typecheck, lint and build remain deferred to the requested final verification pass. No database changes, migrations, backend calls, merge, or deployment were made.


## NPC-31 — Oja-Oba authored neighborhood-to-market portal

The Oja-Oba market access adapter now binds three existing pieces of geometry without adding coordinates: the town-grid road route to the market frontage, the hand-built `OJA_OBA_AREA.paths["stalls-approach"]` road-side endpoint, and the market compound's existing `OJA_OBA_MARKET.spawn` outside its gate. The local connector metadata records the exact scene slug, path ID and path endpoints. The road-grid and hand-built scene coordinates are deliberately not treated as one coordinate system.

Generated Oja-Oba residents with a current same-district shop/work intention are routed by the mounted neighborhood actor to the authored path endpoint. Only measured arrival at that exact endpoint records the district-side location and approach marker. The existing `PopulationVenueActors` portal initializer then validates the road-route evidence, local connector, current intention, active venue, environment and walkable market spawn before transferring the NPC into the market scene. The market actor continues to use the authored compound gate, existing stall fixtures and existing pathfinding; it does not spawn NPCs directly at stalls.

The existing portal exit returns the resident to the recorded neighborhood approach and uses the mounted neighborhood pathfinder for the return leg. No vehicle journey or cross-district travel is inferred. The road route and local connector are still separate scene legs, so `continuousEntranceVerified` remains false. Tests were added for portal construction, local connector identity, measured arrival and stale-decision rejection; final test/typecheck/lint/build verification remains deferred. No database changes, migrations, backend calls, merges or deployments were made.


## NPC-32 — Remaining hand-built entrance audit

The hand-built neighborhood registry contains four special cases: City Centre/Olaiya, Oja-Oba, Fuel & Go, and Oke-Fia. Their current NPC access paths are now accounted for as follows:

- **City Centre / Olaiya:** Buka uses the existing `zone-buka-stall` access point and its own forecourt-to-hall door actor. The other Olaiya interaction zones remain player-facing local interactions; they are not treated as venue interiors.
- **Oja-Oba:** Uses the newly connected `stalls-approach` local portal and the existing market compound gate/spawn. District-road and neighborhood-scene coordinates remain separate.
- **Fuel & Go:** Uses the existing `fuel-forecourt-walkway` road-side endpoint and the existing forecourt-to-mart actor. Travel from the main Oke-Fia district scene into the separate Fuel & Go area is still not simulated.
- **Oke-Fia residential:** Uses the shared assignable-compound gate and house-threshold pipeline. No separate residential entrance state machine is needed.

The Oke-Fia neighborhood's displayed `Oke-Fia Mini-Mart` is currently an area object/obstacle with no matching town landmark, location slug, shop slug, catalogue binding or authored interior doorway. It is therefore not a valid NPC shopping venue. The separate Olaiya `zone-mini-mart` is bound to `olaiya-mini-mart` and must not be reused as the Oke-Fia Fuel & Go entrance. No shop or entrance was invented to fill this gap.

No other hand-built neighborhood area is registered in `HAND_BUILT_SLUGS`; ordinary generated neighborhoods continue to use the town-grid approach adapter. This audit does not enable cross-district travel, unmounted-scene execution or `planningOnly: false`. Final tests, typecheck, lint and build remain deferred until the remaining simulation work is complete.

## NPC-33 — Fuel & Go cross-area connector and execution/observer audit

The follow-up connector audit confirms that the Fuel & Go local access route is complete only inside its own hand-built area. `FUEL_AND_GO_AREA` has the authored `fuel-forecourt-walkway` path from its road entrance to the forecourt. The main `OKE_FIA_AREA` has no corresponding path, connector identifier, matching location/landmark binding, or scene-transition endpoint for Fuel & Go. Its displayed Mini-Mart is a decorative market object with `shopSlug: null` and a separate obstacle footprint; it is not the Fuel & Go scene entrance. The two areas therefore cannot be joined safely by reusing their local coordinates or by treating the decorative Mini-Mart as a portal. No connector was invented. Main-neighborhood-to-Fuel-&-Go NPC travel remains blocked until an authored, walkable connector and matching scene transition are supplied.

The mounted execution/observer audit found these implemented paths:

- **Residential:** the neighborhood surface mounts the authored rest, sanitation, cooking and meal actors for eligible household members and stations. Their observers require matching residence ownership and consecutive actor observations before changing needs or inventory.
- **Generic venues:** `PopulationVenueActors` is mounted by the standard location venue scene for supported market, workplace, retail and food scene kinds, and by the dedicated Oja-Oba and Riverside Food Court scenes. It requires confirmed venue ownership, fixture assignment, actor arrival and consecutive mounted observations. Work eligibility is additionally restricted to exact live location/place bindings and supported work fixtures.
- **Specialized food/retail:** Buka, Fuel & Go and Osun Mall retain their separate scene-specific actors and checkpointed visit/purchase flows. These do not create missing travel connectors.
- **Medical:** the medical observer remains a reducer with strict treatment-offer/staff/arrival requirements. There is no mounted production NPC treatment actor or authoritative treatment offer/staff assignment feeding it, so medical-care completion and payment are not executable in production.

The provider still sets `planningOnly: true`. This freezes need decay globally; it is intentional because mounted adapters cover only a subset of all generated identities, destinations and activities. The presence of some verified actors is not sufficient to enable global decay. The current runtime also does not supply a `performedActivity` callback to the provider, so the generic runtime cannot independently infer a performed activity from an intention. Social/relationship state and other planned activities must not be treated as completed scene execution without an equivalent mounted observer. Do not disable planning-only mode until every eligible agent has a valid spawn/route, activity adapter, observer, interruption path and reconciliation rule, with unmounted/off-screen behavior explicitly handled.

This pass is an audit/documentation update only. It adds no scene coordinates, doors, shop slugs, treatment offers, staff, database changes, migrations, or backend calls. Final tests, typecheck, lint and build remain deferred until implementation is complete.

## NPC-34 — Enforce mounted venue execution capabilities

The venue task catalogue contains descriptions for several scene kinds beyond the currently mounted generic NPC actor adapter. A task definition alone is not proof that a scene can execute it. Added one shared capability registry for the scene kinds that actually mount `PopulationVenueActors` with navigation and observers: `market`, `workplace`, `ojaObaMarket`, `food` and `retail`.

Venue execution planning now rejects all other scene kinds even if a descriptive task definition exists. Ordinary NPC employment assignment uses the same registry, so job assignment and runtime execution cannot drift into separate allowlists. Tests cover the five mounted scene kinds and representative unsupported kinds (bank, civic, post office, transport, campus and health facilities), including rejection of a bank execution plan.

This does not add new scene actors or claim that campus study, social conversations, recreation, medical care, transport work or other unmounted activities are executable. Those remain blocked until their dedicated mounted adapters and observers exist. No database changes, migrations or new scene geometry were added. Final verification remains deferred.

## NPC-35 — Deterministic neighborhood conversation rendezvous

Added a first-stage neighborhood conversation approach for generated residents with active socialize decisions. The planner only pairs residents whose current destination and confirmed location endpoint belong to the same active neighborhood scene and district. It uses the existing ambient resident actors and their pathfinder rather than introducing a second movement controller.

Pairing is deterministic: candidates are sorted by stable NPC ID, nearest routable pairs are selected, and each pair receives two distinct approach points around a shared midpoint. Both routes must pass the existing neighborhood pathfinder before either NPC is assigned. An unmatched resident or a blocked pair receives no conversation target. The mounted actors route to their assigned points, stop there, use the existing socializing idle motion and orient toward their assigned partner. Existing home, venue, Buka, Fuel & Go and Oja-Oba approaches take priority.

Tests cover deterministic pairing, reciprocal partner assignments, separation, blocked routes, incompatible intentions and unmatched residents.

The mounted neighborhood surface now samples each paired actor once per game minute from its measured world position, movement reservation and actual facing angle. Both actors must be visible, stationary at their assigned rendezvous points, within conversation range and facing one another. The observer also confirms that both still own the same district scene, have the same local venue destination, and have not started a travel journey. A first valid observation starts progress; only the next consecutive valid minute credits social need and applies the existing bounded NPC-to-NPC greeting/relationship rules. Invalid observations, scene changes, interruptions, hidden actors and removed pair assignments clear incomplete progress. Player relationship state is not modified.

This does not claim that the park venue has been entered; the conversation is a local neighborhood interaction staged before a same-district venue trip. Cross-district destinations are rejected. Recreation remains blocked until a real reserved station actor exists. No database changes, migrations, new scene geometry or backend calls were added. planningOnly remains enabled and final tests, typecheck, lint and build remain deferred.

## NPC-36 — Recreation scene access and station execution audit

The recreation observer remains a reducer contract, not a mounted production activity. The scene audit found authored recreation geometry and local navigation, but no NPC-owned scene-entry bridge or mounted NPC actor in those specialized scenes:

- **Pulse Play Park:** the existing park scene has grounds and pavilion navigation, with authored destinations for playground, swings, splash pad, shaded seating, football pitch, snack bar, lounge and restrooms. Its route validator is local to the park scene. The player scene currently mounts only the player character; it does not mount generated residents, transfer their district endpoint into the park, reserve a station, or call the recreation observer.
- **Sports Ground:** the specialized scene has authored compound destinations and a local route validator. Its team benches are real rendered geometry, but the player-only scene does not expose NPC scene ownership, fixture reservations or a recreation observer.
- **Township Stadium:** the specialized scene has a verified local route function, a pitch, grandstand seats, changing-room benches and stair/aisle navigation. The scene mounts the player character only; no NPC portal, reserved seat/bench actor or recreation observer is connected.
- **Other catalogue scenes:** nightclub, cinema and Pulse Play Park are described as recreation-capable in the task catalogue, but that description is not evidence of a mounted NPC execution adapter. Their specialized scene branches do not mount PopulationVenueActors. The generic venue actor remains restricted to its existing supported scene kinds.

The generic location-venue design also includes a stadium grandstand seat fixture and sports-ground bench fixture, but those catalogue fixtures are not the authoritative geometry or navigation used by the dedicated immersive stadium and sports-ground scenes. Reusing them as actor targets would create a second, potentially mismatched coordinate system.

**Implementation gate:** do not mount a recreation actor against catalogue fixture coordinates or local stop points alone. The next implementation requires an explicit, verified scene portal from the district-side approach to the specialized scene's authored entry, then an adapter that uses that scene's actual navigation and geometry, exclusive station reservation, measured arrival/pose/activity evidence, consecutive game-minute observation, and interruption/exit cleanup. No existing production portal contract was found for these specialized recreation scenes in this audit.

No recreation recovery was enabled, no station or entrance coordinates were invented, and no generic scene capability was widened. planningOnly remains enabled. Tests, typecheck, lint and build remain deferred to the final verification pass. No database changes, migrations, backend calls, merges or deployments were made.


## NPC-37 — Recreation portal feasibility and ownership audit

The follow-up source audit checked the dedicated scene entry points against the town map and the existing population portal contract. It confirms that the remaining blocker is not simply a missing NPC component:

- **Pulse Play Park** resolves from the location slug `neighborhood-play-park` and has a dedicated player scene and local navigation. The town map data contains a place entry, but no matching `town.landmarks` record with a district endpoint/access cell was found. The existing location design's park seating/display/planter fixtures belong to a generic catalogue layout and do not match the dedicated park scene's coordinates.
- **Community Sports Ground** has a town place entry and a landmark record in Oke-Baale, plus its dedicated scene spawn and local `sportsGroundRoute`. The scene's player movement starts at the authored compound spawn. No authored hand-built neighborhood connector or NPC portal registration joins the Oke-Baale neighborhood actor coordinate system to the town-grid access cell and sports-scene spawn.
- **Osogbo Township Stadium** has a town landmark record and dedicated scene spawn/route. Its map landmark currently names district `ota-efun-testing-ground`, which is not one of the active ten district IDs. The landmark is also marked `verify: false`. That metadata cannot be used as authoritative district ownership for NPC travel.

The existing `PopulationScenePortal` contract requires a verified exterior district endpoint and pedestrian approach, plus a destination-scene entry and exit that the scene adapter can validate. A destination's local `spawn` and pathfinder prove only that the player can move inside that scene; they do not prove the NPC's district-side origin or the connection between coordinate systems.

**Decision:** no recreation portal was added in this pass. Deriving one from a location slug, catalogue fixture, unverified landmark, or scene spawn would fabricate authoritative ownership/access data and could transfer an NPC into a scene without a valid journey. The next safe implementation is to correct/confirm the stadium's district metadata and author the district-side entrance/connector for each destination (or provide a shared verified connector source). Once that data exists, the portal can be derived and tested against the existing contract, then wired to the scene-specific navigation and station reservations.

No code, map metadata, scene geometry, database schema, migrations or runtime behavior changed. No recreation recovery is granted. `planningOnly` remains enabled. Final tests, typecheck, lint and build remain deferred.


### NPC-37 audit correction — district registry

A re-check of the authoritative `src/data/osogbo-town.json` district array corrects one statement in the original NPC-37 entry: `ota-efun-testing-ground` **is** one of the ten configured districts. The stadium landmark's `districtId` therefore references a valid configured district, and the Community Sports Ground uses the same valid district. No district-ID migration or reassignment is warranted from this evidence.

Both landmarks still have `verify: false`, and the stadium has no configured actions. That flag is not evidence of a usable NPC entrance. The map records provide a district ID and grid cell, while the dedicated venue scenes use independent local coordinate systems and local-only pathfinders. The current generic road-access adapter derives a town-grid neighborhood approach from a location slug; it does not prove that the resulting location-slug area is the owning district's hand-built neighborhood or that it connects to the dedicated venue spawn. In particular, the Oke-Fia hand-built neighborhood and the `neighborhood-play-park` location slug must not be treated as interchangeable scene IDs.

The next implementation must therefore bind each recreation destination to its **owning district's** actual exterior approach and an authored destination-scene gate. It must validate the connector against the district renderer's pathfinder and the venue's local route function. For the stadium and sports ground, the district ID is already configured; for Pulse Play Park, the Oke-Fia district ownership is already configured. The unresolved work is the connector/scene transition, not guessing or changing district ownership.

No map metadata, code, database schema, migrations or runtime behavior changed in this correction. Recreation execution remains disabled, `planningOnly` remains enabled, and final verification remains deferred.

## NPC-38 — Freedom Park rename and recreation integration audit

The latest `main` branch has renamed Pulse Play Park to **Freedom Park**. This is a canonical destination change, not a label-only update:

- The active game module is now `src/game/freedom-park.ts`, with slug `freedom-park`.
- The dedicated player scene and venue are `FreedomParkScene.tsx` and `FreedomParkVenue.tsx`; the venue loader and scene resolver use `freedomPark`.
- Migration `20261214070000_freedom_park_owambe_and_event_venues.sql` changes the location slug and replaces the map landmark ID with `freedom-park`, while preserving the location row identity and repointing dependent event, travel and receipt references.
- Migration `20261215100000_freedom_park_playground_action.sql` changes the old action to `freedom-park-play`, with the playground description and matching receipt IDs.
- The later ten-district migration `20261218120000_ten_districts_and_remove_legacy_locations.sql` maps the surviving `freedom-park` location to `old-garage`. The current `main` town-map landmark also records `districtId: "old-garage"` and grid cell `[4, 11]`. This later ownership mapping supersedes the earlier temporary Oke-Fia assignment in the December 14 migration.

The active `feat/complete-npc-life-simulation` branch has not incorporated that rename. It still contains `src/game/pulse-play-park.ts`, `PulsePlayParkVenue.tsx`, `PulsePlayParkScene.tsx`, slug `neighborhood-play-park`, landmark ID `neighborhood-play-park`, and Oke-Fia ownership. Its map action is still the old football action. These identifiers and coordinates must not be mixed with the current Freedom Park map contract.

The current Freedom Park scene has a local grounds/pavilion route validator and authored local points: spawn `[0, 13]`, outside door `[7, -5]`, and inside door `[7, -7]`. Those prove navigation inside the park scene only. They do not prove the approach from the owning Old Garage district scene. The current generic NPC road-access adapter also does not supply a verified Old Garage-to-Freedom Park scene connector.

The NPC venue registry on `main` describes recreation tasks for `freedomPark`, but the mounted execution allowlist still excludes that scene. The dedicated player venue does not mount generated NPC actors, reserve park stations, or report measured recreation activity. Therefore no NPC recreation recovery or park entry is enabled.

**Implementation decision:** do not construct a portal from the former Oke-Fia coordinates, the old Pulse Play Park slug, the park's local spawn, or generic catalogue fixtures. First integrate the canonical Freedom Park rename and current Old Garage map ownership into this feature branch as a targeted, reviewed change. Then author and validate the actual Old Garage neighborhood approach and park-side gate as separate scene-coordinate contracts. Only after both route validators and the return transition are verified should the recreation actor/station adapter be mounted.

Branch comparison against `main` reports the NPC branch as diverged (767 commits ahead, 263 behind). No merge, rebase, broad synchronization, database migration execution, or live database change was performed. The rename migrations exist on `main`; they are not present on this feature branch. `planningOnly` remains enabled. Tests, typecheck, lint and build remain deferred to the final verification pass.

## NPC-39 — Freedom Park code backport and remaining access boundary

The canonical Freedom Park client implementation is now backported to this branch from the current `main` implementation:

- Added `src/game/freedom-park.ts`, `src/components/3d/FreedomParkScene.tsx`, and `src/components/game/FreedomParkVenue.tsx` using the current main-branch versions.
- Removed the retired Pulse Play Park module, scene, venue, and test files.
- Updated `VenueSceneKind`, scene resolution, lazy loading, and `LocationVenueScene` to use `freedomPark`.
- Updated `location-venue-designs.ts` to use the canonical `freedom-park` key and current description without the retired football-pitch feature.
- Replaced the map landmark with the current main-branch record: ID and slug `freedom-park`, owner `old-garage`, grid cell `[4, 11]`, and action `freedom-park-play`. Updated the town-grid building's `placeId` to the new landmark ID as well.
- Updated NPC park destination selection to the canonical landmark and removed the retired Shrine Garden Park from the NPC park candidate set.
- Kept `neighborhood-play-park` as a scene-resolver compatibility alias only. It is not the canonical map or NPC destination ID.
- Added Freedom Park map/route tests, resolver compatibility coverage, and a test asserting that `freedomPark` is not yet an executable NPC venue.

### Database release dependency

No database migration was added or executed in this backport. The current `main` branch contains the rename and action migrations (`20261214070000`, `20261215100000`) and the later district ownership migration (`20261218120000`); those files are not present on this feature branch. Do not copy the first migration wholesale because it also changes unrelated event and party-venue data.

Before releasing this feature branch against a database that still has the old records, a focused migration must converge these records while preserving their foreign-key references:

1. Rename the location slug/name from `neighborhood-play-park` / `Pulse Play Park` to `freedom-park` / `Freedom Park`; replace the old slug in `neighbor_slugs`.
2. Replace landmark primary key `neighborhood-play-park` with `freedom-park`, retaining the location relationship and setting its district to `old-garage`.
3. Replace action `neighborhood-play-park-football` (or the intermediate `freedom-park-football`) with `freedom-park-play` and the playground label/description.
4. Repoint `map_place_action_receipts`, `city_event_occurrences`, `map_travels`, and any other landmark references before deleting the legacy landmark/action rows.
5. Ensure `map_location_districts` assigns the Freedom Park location to `old-garage`.

The existing main-branch migrations are the source of truth for the intended final records. The focused migration must be checked against this branch's migration history and actual constraints before it is authored or applied. No live database was changed.

### Recreation portal remains blocked

The dedicated park scene validates only its own grounds/pavilion navigation. Its authored local spawn and thresholds are `[0, 13]`, `[7, -5]`, and `[7, -7]`. The map landmark still has `verify: false`; these local points do not prove a district-side entrance.

Old Garage does have a generated district neighborhood from OSOGBO_WORLD_NODES and NEIGHBORHOOD_AREAS; it does not fall back to the city-centre area. However, it has no town-landmark anchor with locationSlug old-garage, so townAreaForSlug(old-garage) cannot build that district from the town grid. The road-access adapter derives Freedom Park's current approach from the separate freedom-park town landmark and its location-local town-grid area. The generated Old Garage neighborhood and that location-local approach are separate coordinate systems, and no authored path/gate currently connects them.

Consequently, no Freedom Park portal, NPC station reservation, recreation actor, or performed-activity observer has been enabled. `freedomPark` remains outside `MOUNTED_POPULATION_VENUE_SCENES`; the test explicitly protects that boundary. Do not enable recreation recovery or turn off `planningOnly` until an authored Old Garage scene/approach, the park-side gate, return transition, station reservations, and measured actor observations are all validated.

No merge, rebase, live database operation, or final test/typecheck/lint/build pass was performed.


## NPC-40 — Old Garage scene clarification

The NPC-39 access note is corrected: Old Garage already has a generated neighborhood area via OSOGBO_WORLD_NODES; it is not a missing scene and does not fall back to City Centre. The missing piece is narrower: that generated area is not built from the town-grid anchor used by Freedom Park's populationRoadAccess result, and no authored Old Garage-to-Freedom Park path or gate bridges the two coordinate systems.

Do not replace or regenerate the existing Old Garage district scene. The next safe implementation is a data-backed connector between its existing walkable road network and the Freedom Park landmark approach, with a validated park-side entry/return threshold. Its exterior point must be derived from an authored Old Garage scene feature or explicitly approved entrance metadata—not inferred from the town-grid cell or an arbitrary point on a generated road. Portal validation must check the exterior scene path, town-road approach, park-side routeInPark path, and return transition independently.
