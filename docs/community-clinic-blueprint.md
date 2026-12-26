# Community clinic blueprint rebuild

## Scope and source of truth

The Community Clinic is rebuilt from the uploaded Osun Life Community Health Clinic & Maternity Centre blueprint. The drawing provides room adjacency and building form, but no dimension scale; the authored 44 m × 36 m shell is therefore a proportional game layout, not a construction drawing.

The old TierOneClinicScene and tier-one-clinic.ts implementation have been retired. The replacement is a single-storey facility with two coordinated views:

- Exterior compound: hipped roof, cream facade, front veranda, perimeter wall and gates, security post, ambulance drop-off, parking, trees and elevated water-supply tank.
- Interior cutaway: room floors, shared wall/door geometry, windows, furniture and clickable clinical fixtures.

## Blueprint room plan

The 12 authored rooms are:

1. Doctor's Consultation Room 1
2. Doctor's Consultation Room 2
3. Emergency Treatment Room
4. Nurses' Station
5. Laboratory / Diagnostic Room
6. Patient Waiting Area
7. Patient Observation Ward
8. Triage & Records Desk
9. Patient Reception
10. Pharmacy Dispensary
11. Maternity & Observation Unit
12. Diagnostics & Staff

The circulation model uses a north cross-corridor, a south cross-corridor, a central connector and the entrance lobby. Rendering and player pathfinding share CLINIC_WALLS, room door openings, room approaches and furniture collision footprints from community-clinic-layout.ts.

## Gameplay and action connections

Existing map landmark action IDs are retained; no duplicate action executor or new map action is introduced.

| Room / interaction point | Existing action or service |
| --- | --- |
| Reception | clinic-information, clinic-careers |
| Triage & records | clinic-information |
| Patient waiting area | clinic-waiting-area, clinic-wellness |
| Maternity & observation | clinic-wellness |
| Reception visit controls | clinic_visit_command check-in, new visit, status and cancellation |

VenueActivitiesSheet remains the server-backed map-action executor. Its optional action-ID filter lets a room expose only the actions mapped to that room. The visit lifecycle remains in ClinicVisitPanel and the existing clinic_visit_command RPC.

The older community-clinic-wellness row in the location-activity seed is not used as a second executor: the current perform_location_activity RPC is restricted to the supported court activity. The active clinic wellness interaction is the existing clinic-wellness map action. The legacy seed is left untouched rather than calling an RPC that does not support it.

NPC medical-care routing keeps the stable reception, waiting and exam approach aliases consumed by npc-population-medical-access.ts.

## Server and simulation boundaries

The existing 0100_clinic_patient_flow.sql and 0101_clinic_staff_assignment.sql contracts are not changed by this scene rebuild. The clinic visit lifecycle remains server-owned and verifies the player's current location and configured staff roster.

This is a fictional visit flow. It does not diagnose, treat, change player health, dispense medicine, charge money or award unsupported rewards. The new pharmacy and clinical equipment are scene assets; they do not imply unimplemented medical or inventory services. No database migration is added or applied by this feature.

## Validation checklist

- Confirm every blueprint room is inside the single-storey shell.
- Confirm room doors connect to the authored corridors and all public room approaches are reachable.
- Confirm furniture collision footprints match the fixture positions.
- Confirm every existing clinic map action is mapped to at least one room.
- Confirm all 12 scene fixtures map to an authored room.
- Verify clinic check-in, queue, examination, discharge and cancellation still use the existing RPC.
- Verify NPC medical-care routes to reception, waiting and consultation.
- Check exterior and interior cutaway framing on Android and desktop.
- Verify the fallback path leaves clinic services available when WebGL is unavailable.

The automated layout and navigation tests are part of this branch. Repository test, typecheck, lint and hosted-preview results must be checked before merging; no local test result is claimed by this document.
