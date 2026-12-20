# OSOGBO LIFE — Architectural House Blueprint Programme

Status: Working architectural specification
Branch: `feat/architectural-house-blueprints`
Scope: Building shell and architectural plan only. Furniture, appliances, décor, inventory, placement slots and furniture interactions are excluded.

## Design rules

1. Model every house in metres using one consistent world scale.
2. Define the room schedule and circulation before generating geometry.
3. Separate architectural room identity from furniture placement data.
4. Use continuous, dimensioned floor slabs; connected exterior walls; explicit wall thickness; real door/window openings; lintels; and complete roof geometry.
5. Provide ventilation and daylight through plausible window placement on exterior walls.
6. Keep wet rooms and kitchens adjacent where practical to reduce plumbing runs, without forcing every house into one template.
7. Every room must have a usable access path from the main entrance. Door swings and clear widths must not collide with partitions or stairs.
8. Duplex floor plans must be designed together: stair position, landing, stair opening, upper-floor slab opening, supporting walls and roof must align.
9. The architectural shell must not include furniture, appliances, decorative props, people, vehicles or environmental filler.
10. Existing saved room IDs, room navigation, floor IDs and furniture placement compatibility must be preserved or migrated deliberately. Do not silently move or delete saved furniture.

## Catalogue and room programme

The catalogue has eight proposed types. Room names below define architectural spaces, not furnishing requirements.

### 01. Single Room

Purpose: One private habitable room in a compound/tenement setting; shared household facilities are outside this unit.

Required spaces:
- One enclosed multipurpose living/sleeping room.
- One external entrance threshold.

Not included inside the unit:
- Private kitchen.
- Private bathroom or toilet.
- Internal corridor or additional room.

Architectural requirements:
- Compact, simple footprint.
- One secure entrance door.
- At least two appropriately placed windows where the external walls permit cross-ventilation.
- A complete roof and floor slab.
- Shared toilets, bathrooms and cooking facilities belong to the compound/site plan, not this unit shell.

Compatibility note: Existing game ID is `single-room`; current game data calls it a private room and marks `shared_facilities: true`.

### 02. Self-Contained Studio

Purpose: A compact, independent dwelling for one occupant or a couple.

Required spaces:
- One open-plan living/sleeping room.
- A distinct kitchenette zone, open to the main room unless the approved plan requires a short partition.
- One enclosed private bathroom with toilet and shower.
- One entrance/short entry zone where footprint permits.

Architectural requirements:
- Bathroom must be enclosed and not open directly to the sleeping zone without a privacy turn or door arrangement.
- Kitchenette and bathroom should share a wet-services wall where practical.
- Provide kitchen ventilation and bathroom ventilation.
- Avoid creating a separate bedroom.

Compatibility note: Existing game ID is `studio-flat`.

### 03. Room-and-Parlour

Purpose: A modest one-bedroom dwelling with a separate parlour. To avoid duplicating the self-contained studio, this category must have a genuinely separate bedroom and parlour, not one open-plan room.

Required spaces:
- One separate bedroom.
- One separate parlour/living room.
- One kitchen or cooking room.
- One private bathroom/toilet only if the category is approved as self-contained; otherwise shared facilities must be explicitly represented at compound level.
- Short connecting passage or direct room-to-room circulation.

Architectural requirements:
- Bedroom and parlour are separated by a full-height partition and a real doorway.
- Main entrance should lead into the parlour, not through the bedroom.
- Kitchen access should be from the parlour or a small service passage.
- Bathroom access should be private and not require passage through the bedroom.

Decision gate: Nigerian usage often treats “room-and-parlour” and “one-bedroom mini-flat” as overlapping terms. Before implementation, confirm whether this category is the shared-facility/older compound version. If both categories are self-contained with the same room schedule, merge them instead of maintaining duplicate blueprints.

### 04. One-Bedroom Mini Flat

Purpose: A fully self-contained one-bedroom apartment.

Required spaces:
- One separate bedroom.
- One separate living room/parlour.
- One enclosed kitchen.
- One private bathroom/toilet.
- A small entrance/circulation zone.

Architectural requirements:
- Main entrance opens to living room or a small foyer.
- Bedroom is accessed from living/circulation space, not through the kitchen or bathroom.
- Kitchen and bathroom should be placed on a shared or adjacent service zone where practical.
- Bathroom door must not open directly into the kitchen.
- Ensure independent window/daylight provision for the bedroom and living room; kitchen and bathroom receive suitable ventilation.

Compatibility note: Existing game ID is `mini-flat`; its current blueprint shares much of the studio layout and must be redesigned without breaking saved placement coordinates until a compatibility plan is approved.

### 05. Two-Bedroom Apartment

Purpose: A compact family apartment in a multi-unit residential block.

Required spaces:
- Two separate bedrooms.
- One living room.
- One dining area (can be open-plan with living room, but should be spatially identifiable).
- One kitchen.
- At least one bathroom/toilet.
- Optional ensuite for the main bedroom only if footprint and tier justify it.
- Short corridor/entry circulation.

Architectural requirements:
- Bedrooms must not be entered through one another.
- Public and private zones should be legible.
- Kitchen should connect naturally to dining.
- Bathroom should be accessible from common circulation.
- Provide windows to habitable rooms on exterior walls; avoid windowless bedrooms.

### 06. Three-Bedroom Apartment

Purpose: A larger family apartment in a multi-unit residential block.

Required spaces:
- Three separate bedrooms.
- One living room.
- One dining area, open-plan or separate.
- One kitchen.
- One common bathroom/toilet.
- One ensuite for the main bedroom where the selected floor area supports it.
- Entry and corridor circulation.
- Optional small utility/laundry balcony only if the building footprint supports it.

Architectural requirements:
- Keep all bedrooms independently accessible.
- Group bathrooms and kitchen around a practical plumbing zone where possible.
- Avoid long, wasted corridors.
- Provide daylight and ventilation to each habitable room.

### 07. Bungalow

Purpose: A detached single-storey family house. Bedroom count is a configuration within this type, not a separate catalogue category.

Default configuration for the first blueprint:
- Three bedrooms, including one master bedroom.
- One living room.
- One dining area.
- One kitchen.
- One common bathroom/toilet.
- One master ensuite.
- One circulation hall/passage.
- Front porch/veranda.
- Optional rear service door.

Optional room modules, only when explicitly selected:
- Fourth bedroom or study.
- Dedicated gym room. Do not include a gym in the default plan unless the property tier/configuration explicitly calls for it.

Architectural requirements:
- Public spaces near the main entrance; bedrooms in a private zone.
- Main bedroom ensuite must be directly accessed from the master bedroom.
- Common bathroom must be reachable without crossing a bedroom.
- Kitchen should connect to dining and may have a rear/service exit.
- Veranda must connect to the entrance and be supported by a plausible roof extension.
- One-storey roof form must cover the actual footprint and any veranda.

Compatibility note: Existing `bungalow` currently has a two-bedroom-plus-gym layout. This is a known programme mismatch to resolve through an explicit blueprint/data compatibility change, not by silently preserving an inaccurate room schedule.

### 08. Duplex

Purpose: A two-storey family house. This is one category; do not split into detached, semi-detached or terraced subcategories.

Default configuration:
- Three bedrooms total.
- Ground floor: entrance/foyer, living room, dining area, kitchen, guest bathroom/toilet, one guest bedroom, staircase and circulation.
- Upper floor: master bedroom with ensuite, one additional bedroom, one shared bathroom, family lounge/landing and balcony.
- Optional study or gym is a configurable extra, not mandatory in the base plan.

Architectural requirements:
- Stairs must connect the ground floor to a genuine upper landing.
- Stairwell opening must be cut from the upper floor slab and guarded with a balustrade.
- Upper-floor walls and columns must align plausibly with the lower-floor structure.
- Wet areas should be stacked or clustered to reduce plumbing complexity.
- Balcony must connect to an upper-floor habitable space through a real door.
- Roof geometry must cover the upper-floor footprint, not the ground-floor footprint by assumption.

Compatibility note: Existing `duplex` has a three-bedroom programme with an upstairs gym, office and balcony. The proposed default programme removes mandatory gym/office; these can remain optional upgrades if the game economy requires them.

## Geometry and modelling standards

The following are project targets to validate against the existing game scale and renderer before implementation. They are not a substitute for local statutory building approval.

- Exterior residential wall thickness: target 150 mm; internal partitions: target 100–125 mm, subject to renderer scale and visual readability.
- Typical clear room height: target 2.7–3.0 m.
- Main entrance clear width: target 900 mm.
- Internal door clear width: target 800–900 mm.
- Bathroom door clear width: target 750–800 mm where accessibility constraints permit.
- Habitable room windows must be real wall openings with frames and glazing, not surface decals.
- Window sill/head heights and opening sizes must be explicit in blueprint data.
- Roof must include actual slopes/planes, ridge, eaves and gable/hip geometry as appropriate; gable-end triangles alone are not a complete roof.
- Walls must stop at door/window openings and include appropriate lintels or header geometry.
- Avoid overlapping coplanar floor meshes and duplicated wall segments.
- Exterior ground, compound landscaping and neighbouring buildings are separate scene assets.

## Implementation sequence

1. Audit current blueprint consumers, room IDs, dimensions, door/window generation, wall partitions, navigation obstacles, stairs and saved furniture compatibility.
2. Approve room programmes and floor-plan adjacency diagrams for all eight types.
3. Implement the Single Room first as the geometry-engine foundation.
4. Validate dimensions, openings, wall continuity, collision/navigation and cutaway views.
5. Implement the remaining house types in catalogue order, reusing geometry primitives but not forcing identical layouts.
6. Add regression tests for room reachability, door clearances, window placement, floor alignment and saved-placement compatibility.
7. Export GLB previews for visual inspection and integrate only after the architectural shell passes validation.

## Explicit exclusions

No furniture meshes, appliances, decorations, inventory, furniture slots, placement behaviour, furniture interactions, or furnishing presets are part of this architectural workstream.
