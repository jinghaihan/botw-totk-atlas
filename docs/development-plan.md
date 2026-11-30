# Zelda Notes Development Plan

One project and one web application support multiple independent profiles for BOTW Normal Mode, BOTW Master Mode, and TOTK. The browser reads imported saves locally and maps completed and incomplete objectives. The website provides map imagery and point data; users do not need to install Recomp or provide game assets.

This document records the original development stages and their historical acceptance criteria. Refer to the README for current product behavior and AGENTS.md for publishing rules. At the time of the original plan, read-only imports for both games, independent profiles, maps and checklists, shrine chest filters, manual tracking, backup and restore, and Simplified Chinese, Traditional Chinese, and English localization were implemented. Core rules had command-line coverage; maps, details, mobile layouts, and accessibility were subsequently checked in an isolated headless browser without opening the user's browser. Commits use English Conventional Commits, address independently reviewable changes, and include relevant verification.

## Architecture and Dependencies

| Area            | Choice                                                                                                                           |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Application     | Vue 3, TypeScript, Vite, UnoCSS, VueUse, and localization from starter-vue                                                       |
| Pages and state | A single-page application with Vue composables; remove Vue Router, Pinia, and route progress indicators from the initial version |
| Persistence     | Dexie for IndexedDB, indexes, transactions, and database version migrations                                                      |
| Preferences     | VueUse storage utilities for the active profile, filters, and display settings                                                   |
| Map             | Stable Leaflet with a custom coordinate system and layered game map resources                                                    |
| Validation      | Zod for backups, catalogs, and parsed import structures                                                                          |
| Game logic      | Separate read-only parsers, catalogs, completion rules, and coordinate conversion for each game                                  |

Introduce and pin dependencies in the commits that need them. Read binary data with browser DataView and BigInt APIs; prefer established libraries for the database, map, persistence, and validation.

Proposed directory structure:

```text
src/
  app/                 Application shell and themes
  domain/              Profile, point, status, and game adapter contracts
  storage/             Dexie database and data access
  games/
    botw/              Save parsing, versions, catalogs, and completion rules
    totk/              Save parsing, versions, catalogs, and completion rules
  features/
    profiles/          Profile management
    imports/           Import previews, history, and change comparisons
    map/               Map, layers, filters, and details
    collections/       Collection checklists and statistics
    backup/            Export and restore
  data/                Shared catalog structure and source information
```

## Original Data and Interaction Rules

- Bind each profile to a game and mode, with an independent name, import history, imported progress, manual marks, and map view.
- Store detected progress separately from manual records. The original proposal included complete, incomplete, and unknown states with their sources.
- The original proposal treated skipped objectives as a preference that could hide points without changing save completion counts.
- Validate and preview imports before writing them in a database transaction. Preserve manual completion records on subsequent imports.
- Store parsed results and necessary import metadata. Keep real saves outside version control and use them only for local verification.
- Track shrine completion independently from chest collection and link shrines to their interior chests. Show opened and total counts when exact data is available; preserve the all-chests-opened meaning when only an aggregate flag exists.
- Model caves, cave entrances, and Bubbulfrogs separately. Count TOTK Korok locations separately from seeds.
- Keep official map completion separate from checklist completion. Exclude unused catalog entries from ordinary collection totals.
- Verify shrine and overworld chest rules separately. TOTK shrine chests have independent open flags and cannot all use the global GUID list.
- Show Lynel locations; enable automatic permanent defeat tracking only after confirming that the save has corresponding flags.
- Load catalogs by game, mode, version, and map layer. Record sources, versions, licenses, counts, and verified coverage for each batch.

## Stage One: Foundation and Visual Preview

Confirm the layout and themes early so the user can review the result. Label demonstration data clearly and distinguish it from real imports.

- `chore: bootstrap botw-totk-tracker from starter-vue`
- `refactor: remove unused routing and state management`
- `docs: define development milestones and visual direction`
- `feat: define game and collection contracts`
- `feat: add the atlas application shell`
- `feat: add Sheikah and Purah interface themes`

Acceptance: preview the desktop map, filter sidebar, point details, and mobile drawers. Themes can switch while keeping the main content clear.

## Stage Two: Profiles and Local Persistence

- `feat: add versioned Dexie storage`
- `feat: add profile creation and switching`
- `feat: add profile rename and deletion`
- `feat: persist profile view preferences`

Acceptance: create profiles for the same or different games. Progress and preferences remain independent after switching, refreshing, and reopening the page. Deletion explains its actual effect.

## Stage Three: Game Catalogs and Save Parsing

- `feat: add the BOTW collection catalog`
- `feat: add the TOTK collection catalog`
- `feat: parse BOTW save progress`
- `feat: parse TOTK save progress`

Commit each game's catalog and parser separately, including sources and rule verification. Cover shrines, Koroks, chests, towers and Lightroots, explored locations, and major enemies before expanding other categories.

Acceptance: identify the game and supported save versions; invalid files never write to a profile. Check key rules with synthetic fixtures and compare the user's three real saves read-only outside version control. Handle Normal Mode, Master Mode, DLC, version-specific additions, shrine chests, and post-completion save behavior explicitly.

## Stage Four: Imports and Progress Updates

- `feat: add save import preview and validation`
- `feat: apply imported progress to profiles`
- `feat: compare successive save imports`

Acceptance: show the file, game, version, target profile, and recognized coverage. Apply imported progress after confirmation. Subsequent imports show newly completed objectives and conflicts with manual records.

## Stage Five: Real Maps and Remaining Objectives

- `feat: add Leaflet map rendering`
- `feat: add game-specific map layers`
- `feat: add collection markers and point details`
- `feat: add category and progress filters`
- `feat: filter cleared shrines with unopened chests`
- `feat: search chest rewards and locations`

Acceptance: switch between BOTW and TOTK Sky, Surface, and Depths maps. Point details show the status source, location, and reward. Shrines show their chests and support filtering cleared shrines with unopened chests. Large point collections remain responsive; load catalogs and images on demand.

## Stage Six: Manual Tracking and Additional Collections

- `feat: add manual point completion`
- `feat: add collection summaries and checklist views`

Additional collections include quests, the compendium, armor acquisition, and TOTK recipes, fabrics, and pristine weapon unlocks. Extend map categories to memories and Dragon's Tears, facilities, Old Maps, Sage's Wills, Yiga Schematics, Schema Stones, signs, and ancient tablets.

Acceptance: users can mark progress manually, and subsequent imports preserve those records.

## Stage Seven: Backups and Full Verification

- `feat: export profile and workspace backups`
- `feat: restore validated progress backups`
- `fix: resolve cross-game import and tracking discrepancies`

Acceptance: export one profile or all profiles. Validate structure, versions, and conflicts during restore; failures preserve existing data. Verify the three saves, mobile interactions, and persistence after reopening the browser.

## Verification and Commit Scope

Use the template's lint, typecheck, and build checks. Database isolation, transaction recovery, binary parsing rules, and import conflicts require focused verification with the relevant feature commits. Review visual changes in the running application; demonstration counts do not prove successful parsing.

Keep each commit focused on one independently reviewable change. Do not bundle the interface, catalogs, parsers, and persistence into one large commit. Never include the user's real saves in test fixtures or verification artifacts.

## References

- [Dexie Vue documentation](https://dexie.org/docs/Tutorial/Vue)
- [Leaflet stable API](https://leafletjs.com/reference-1.9.4.html)
- [Zod](https://zod.dev/)
- [Visual direction](visual-direction.md)
