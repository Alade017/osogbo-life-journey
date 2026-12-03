# Unified NPC population — implementation boundary

NPC-02 establishes a deterministic, read-only frontend registry of 100 identities, including the six social catalogue entries and five authored neighborhood service NPCs. Existing IDs are preserved. The remaining 89 identities are generated from stable IDs and assigned to authored district IDs.

This is not a count of simultaneous rendered NPCs. Existing ambient, mall, venue, social and multiplayer rendering systems remain untouched until their integration steps. Generated identities are not registered in the database and must not be sent to existing social or economy RPCs.

Unresolved authored home districts stay null rather than inventing home assignments or changing saved location slugs. The provisional even district distribution and role cycle will be replaced with weighted allocation in NPC-05 without silently changing established identity IDs.

Verification: run `npx vitest run src/test/npc-population.test.ts` and `npm run typecheck` with the project's supported Node version. No migrations are required.

## NPC-03 — Appearance

Population appearances use stable per-field hashes and existing avatar palette indices. The adapter supplies male/female model selection, skin, hair, clothing, footwear and body proportions. Workwear is palette-based; new garment geometry, facial morphology, rigging and scene renderer integration are deferred. Existing active NPC renderers and authored uniforms remain unchanged. No headwear is generated. Run `npx vitest run src/test/npc-population-appearance.test.ts` for regression coverage.

## NPC-04 — First renderer integration

Registered neighborhood actors use the existing 18-bone CharacterBody and wardrobe with deterministic appearance and a 15 Hz pose budget. Existing collision and route logic is retained. Unregistered ambient actors and zone-specific uniforms retain lightweight renderers. No new run clip, facial geometry or full citywide spawning is included. Runtime and performance verification remain required.
