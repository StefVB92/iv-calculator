# IV Calculator – Source structure and consistency

Status: N17 maintenance design, approved 2 December 2026. Runtime basis: v1.9.0 Build 13 (4888c0071f2a2edcb549bf0a4d65c215668bac75). Leading project agreements remain Revision 2. This document does not authorize a refactor, publication or data update.

## Distribution and source responsibilities

- `index.html`: self-contained runtime HTML, CSS, JS, IV/PvP/Raid/XP logic and embedded offline data. The browser does not load the standalone PvP engine or PvP snapshot. Preserve script order and standalone distribution.
- `sw.js`: stages and pins release HTML plus manifest/icons, validates version/build and handles updates and recovery. No change to its runtime assets or cache protocol under N17.
- `pvp-engine.js`: designated maintenance reference for the PvP calculation core. Synchronize its executable block into HTML and `scripts/update-pokemon-data.mjs`; the introductory comment is intentionally excluded from the generator comparison.
- `pvp-data.json`: maintenance reference for the embedded PvP snapshot, not the current online feed. Keep it aligned with HTML `PVP_DATA` at the embedded revision. HTML `RAID_MEGA_FORMS` and `DB_BASE` revision must match the corresponding full historical database snapshot when the embedded data is refreshed. The historical full database is not a local test fixture; verify against a pinned data-branch commit when changing the embedded revision.
- `xp-database-v2.json`: maintenance reference for the embedded schema 2 XP baseline. Synchronize `XP_BASE`, `LEVEL_XP`, `LEVEL_TASKS`, action reward and Lucky Egg values in `LEVEL_ACTIONS`, and `LEVEL_UNCONFIRMED`. Category presentation and Simple/Extended membership remain app concerns. Do not equate older schema 1 with schema 2.
- HTML `DB_TYPES`, `validateDatabase`, `RAID_CATCH_EXCEPTIONS` and `raidCatchMappings`: designated maintenance references; synchronize equivalent blocks into the generator. `chooseDatabase` deliberately differs because installation policy and generator policy have different responsibilities.
- `scripts/update-pokemon-data.mjs`: Node generator for independent Pokémon database revisions; existing scheduled workflow checks out main and publishes only to pokemon-data on relevant changes. The test generator is not automatically deployed. If the PvP ranking algorithm changes, explicitly review invalidation/recomputation of cached rank-1 entries (the generator currently reuses entries when stats/CPMs are unchanged).
- `service-announcements.json`: independent announcement feed; not part of the embedded data equality checks.
- `scripts/test-*.mjs`: development-only regression and consistency tests. No browser dependency. Existing tests read runtime HTML/worker and, where needed, generator, XP snapshot and optional historical/public fixtures.

## Required read-only consistency check

From the repository root, run `node scripts/test-source-consistency.mjs` before technical acceptance of a changed candidate and as part of the existing regression/release checklist and periodic Work audit. The script uses Node built-ins only, reads six local text files and performs SC01–SC11. It never writes files, fetches data or publishes anything. A missing source, ambiguous extraction marker or failed comparison is an error; do not treat a failing check as accepted. JSON comparisons ignore object-key order but preserve array order. Executable shared blocks are compared as text, with CRLF normalized and surrounding whitespace ignored. If source layout changes, update the extraction rules deliberately and repeat negative tests.

The check guards local consistency, not factual correctness, runtime behavior, rank-index accuracy, historical data provenance or complete database schema validation. Independent formula, generator, browser and upgrade regressions remain required. Do not require the embedded snapshot to equal the latest remote database: an older embedded baseline plus a newer validated online revision is intentional. For Build 13, the original IV Rev. 1 snapshot matches historical pokemon-data@ce04f11 including Mega forms, while the public Rev. 2 is newer. XP schema 2 Rev. 3 is a test candidate; public schema 1 Rev. 2 stays unchanged. Remove the temporary test endpoint and obtain separate explicit authorization before publishing the schema 2 feed.

## Future design

Option A approved: retain the current distribution and add checks/documentation. Canonical-source generation of a self-contained offline bundle (Option C) may be discussed separately after the audit, with deterministic output and full regressions; no new build pipeline, runtime split, external dependency, Actions workflow or generator changes authorized under N17. N18 cache design is separate. All outstanding audit checks and E14 evidence requirements remain in force.
