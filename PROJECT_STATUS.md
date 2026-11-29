# Current project status

Last verified: 2026-11-29, Europe/Brussels.

## Baseline
- Public release: v1.7.0 (reported in conversation; verify live before release).
- Main head unchanged: 42201c5ecb5e2eab70bf9cc41d951ec1a4f2cc45.
- Active development: v1.8.0 — Release Candidate 1 (production Build 1, unpublished).
- Branch: test-v1.8.0-level-up-calculator.
- Commit: 56e8bc04f38f634da5dcdfba12f05f96df18835c
- File: level-test.html
- Test URL: https://rawcdn.githack.com/StefVB92/iv-calculator/56e8bc04f38f634da5dcdfba12f05f96df18835c/level-test.html
- Verified file blob: a65a31bc6a255c022383f06267ec8b3b1dbf8aa3.
- Build 19: 1d3b99e1def75b2dd5c9a8e69265311d3d57de04.
- Build 18: 588029beea9c4324396323e74ba8ae2903ae3044.
- Build 17: ef63fef848b3c764e17de52a772d347c51202bfc.
- Build 16: 77c32ec331e905fd6aee98f28ca447eaa67fc039.
- Build 15: 133bb22eca29ffae192b71469932fbb8ecd326c4.
- Build 14: f150d7282a80d20cf747656599333823e18c2044.
- Build 13: 63923ca28e81087bd1b4874426ae99fe91e60f37.
- Build 12: 8caced3b1acb223eb5d820274c34823c336b04cf.
- Build 11: 4f5ae62772830b4f395766f0b142303dc12ed980.
- Build 10: c4d6dfe668781505277f69ad4a9b85403519297d.
- Build 9: 7a606a42ee51e5a52422219ca4015b891087f7f5.
- Build 8: 98fd2b2163892202a89ae1d432296ec7438ecc33.
- Build 7: f2e2a53ad0b8b1e016e4ae28263e14dfb4a3adea.
- Build 6: 9d0f6c8be45ed0341f25a7ef59fba4f223ba2f4a.

## Implemented
Build 6: XP/level calculator, Simple and Extended, inline Unconfirmed estimates.
Build 7: unified automatic updates setting, always available manual actions, OR migration of explicit opt-ins, old backup migration, one onboarding prompt. Real app installation disabled in test.
Build 8: separate XP JSON on xp-data branch, revision 1, data commit 00e53ae2ee6fe15856d1f9577d27b91df33315be, blob 45cc5740758268dcdc16974bf24b39484bb2ac95. Endpoint https://raw.githubusercontent.com/StefVB92/iv-calculator/xp-data/xp-database-v1.json. Seeded from existing Build 7 data (67 actions, 80 cumulative thresholds, 10 sets of tasks), no changes to reward amounts or confirmation flags. Embedded fallback, isolated local cache, revision checks, schema validation, evidence metadata required for changed values or removal of provisional status, separate last successful check date, hourly automatic check when enabled plus initial/focus/online hooks; manual bypasses interval; independent IV/XP requests and statuses. Divider above Backup & Restore. Existing action list and views preserved.
Unconfirmed: Elite raid, Super Mega raid, 2-star Max Battle, 4-star Max Battle, 5-star Max Battle.

Build 9: user requested merging Updates and App updates under a single Updates heading. Removed the intervening divider, preserved manual app action and update log; Database updates remains separate with matching divider. No behavior changes.

Build 10: user clarified all update controls (app, IV and XP database) belong under one Updates heading with no internal section titles/dividers. Removed Database updates heading/divider, retained spacing, manual controls, status and divider above Backup & Restore. Supersedes Build 9 layout.

Build 11: user requested consistent centered Settings action-button text. Changed shared backupAction alignment from left to center (Update databases, Export app data, Import app data); Update now already centered. Descriptions and menu unchanged.

Build 12: bundled three user requests: removed divider between the two Calculator reset settings while preserving section divider; renamed Update now to Update app throughout current UI and help; clearly distinguished IV and XP database labels and status messages, including failures, keeping independent statuses. No update behavior changes.

Build 13: compact Updates section. Centered app version/build and database metadata below respective buttons, shortened revision label, removed displayed last-checked date (retained internal timestamp), tightened status spacing, kept separate IV/XP messages and shorter offline note. Test app-install warning only shown after manual action when online. No update-fetch/install policy changes.

Build 14: successful IV/XP database status messages automatically disappear after five seconds, independently. Checking, error and other non-success statuses persist until replaced; stale timers cannot erase subsequent errors. Visible database dates remain source/revision dates, not device retrieval timestamps. Existing XP check timestamp retained internally. No update policy changes.

Build 15: XP data revision 2 (commit 9a4396bc3bb7d5edb09e01a6e35451aef48cab08, blob 3fea233f2748559e6de61661df09db47e4a415f2). Super Mega raid 25,000 → 15,000 XP, still Unconfirmed; user observation and Fandom Raid Battle search-index snippet support it, full Fandom page inaccessible; official Clefable announcement supports +5,000 paid ticket bonus only. All other data unchanged. Embedded revision 2 for offline starts, ignore older cached revisions. Level Up Calculator BETA tags in menu/title, brief evidence guidance and XP data correction category in existing issue form. No new backend, reporting delivery/category acceptance not end-to-end verified. Beta release is a fallback if reliable source monitoring remains unresolved.

Build 16: Level Up Calculator menu uses existing Reports inline small BETA text/colors; dialog label shares Reports original badge CSS exactly. Scoped menu override preserves inline placement. No functionality changes.

Build 17: unify all four BETA label occurrences to inline Reports help-menu style (no background, shared font and theme colors). User referred to photos but none visible in this turn; interpreted preferred style as label beside Report an issue in Help menu. Add back arrows immediately left of close X in menu children and nested Help/Reports/Settings/Update log/import paths; main menu unchanged. Settings opened via History returns to History; PvP opened via Rank 1 matches returns to matches. Standalone onboarding/confirmation prompts remain unchanged. Preserve close actions.

Build 18: user screenshots clarified preferred BETA style is original report dialog filled badge. Shared betaBadge style for four labels, original report theme colors and dimensions; bold inline text. Added tabindex=-1 and autofocus on 11 menu/dialog headings plus explicit title focus on Help page changes, retaining visible focus for actual keyboard-operated buttons. No navigation logic change.

## Verified / limits
Build 18: scripts compiled; 4 shared badges and 11 heading autofocus targets verified in pinned source. Actual iPhone/desktop focus and layout test pending.
Build 17: scripts compiled, checked header button order and shared BETA markup; pinned file verified. Actual navigation and layout device tests pending.
Build 16: scripts compiled and compared (only build metadata changed); pinned file verified; visual device test pending.
Build 15: scripts compiled, data validation passed, missing-evidence future change rejected; pinned file verified. Device, offline/cache upgrade and report submission tests pending.
Build 14: scripts compiled, isolated status timer test passed (separate timers, cancellation on newer error, successful expiry); pinned file verified. Device test pending.
Build 13: scripts compiled, element IDs checked, pinned GitHub file verified; device layout and interactions pending.
Build 12: scripts compiled and compared to Build 11 (only build metadata and text changes); pinned file verified. Device test pending.
Build 11: scripts compiled and compared to Build 10 (only build metadata changed); pinned GitHub file verified. Device test pending.
Build 10: scripts compiled and compared to Build 9 (only build metadata changed); pinned GitHub file verified. Device test pending.
Build 9: scripts compiled and compared to Build 8 (only internal build metadata changed); pinned GitHub file verified. Device test pending.
Build 8: both scripts compiled; 10 XP validator cases passed (baseline, eight invalid cases rejected, synthetic evidence metadata accepted). GitHub app and data commits verified, main unchanged. Browser rendering, actual network fetch, cache/offline, tag transitions, concurrent requests, end-to-end migration and iPhone interactions not tested by assistant. Evidence metadata validation is structural, not proof of truth. No trustworthy comprehensive machine-readable upstream XP reward feed was verified. Client automatically checks our published JSON revisions, but upstream source monitoring/automatic revision publication is NOT implemented. Source links are references; initial data is inherited, not fully independently reverified. Official level overview https://pokemongo.com/news/pgo-leveling-update-details-2025; secondary source https://www.serebii.net/pokemongo/trainer.shtml; sources may disagree or be incomplete. Never remove Unconfirmed based solely on a single ambiguous source/event bonus. Do not claim a fully autonomous XP source pipeline.

## Next
1. User tests Build 20: divider, automatic toggle, manual database check, two status messages, offline use and XP calculation.
2. Establish reliable upstream monitoring and reviewed publication process; assess partial automated source ingestion where unambiguous. Record evidence and increment revision for any changed data. No production change without approval.
3. Full regression and production storage/service-worker/backup migration tests before release. Preserve approval and essential-hotfix policy.

## Build 14 user review
2026-11-29: User said the current design looks good and asked about readiness for launch. Treat Settings visual design as accepted, not full functional/regression approval or permission to publish. Remaining: upstream XP source monitoring/reviewed publication, functional and offline checks, isolated production-style upgrade and backup migration tests, release preparation and final explicit approval.

## Build 18 user review
2026-11-29: User says Build 18 looks good. Treat filled BETA labels and current visual design as accepted; proceed to functional release verification. No permission to publish yet. XP calculator may ship as BETA with provisional rewards and reviewed feedback if comprehensive upstream verification is unavailable. Freeze new feature scope; prioritize regression, production-style migration, offline/update behavior and actual feedback delivery, then release preparation and explicit approval.

## Build 18 technical release verification
2026-11-29, pinned Build 18 588029beea9c4324396323e74ba8ae2903ae3044, blob a479a90435e5abf7e42354f51a4b23c4066abce9.
- 68 isolated checks passed: 2 script compilation, 20 XP calculation/count/invalid-input, 13 XP data schema/embedded parity/reward evidence, 21 update preference migration/feature discovery, 7 backup validation fixtures, 5 IV data validation/revision selection. All 67 XP rewards match published revision 2; 35 Simple actions are a subset of Extended.
- 10 mocked update-flow checks passed: automatic off, manual bypass, hourly throttle, offline, independent failure and revision update, stale and altered same-revision XP rejection, IV assistant guard, overlapping checks. Mocked fetch/storage, not live browser/network/service worker.
- Existing production v1.7.0 sw.js compiles. Compared first lines of existing named functions; principal IV/PvP/raid functions retained their first lines, not proof of full functional equivalence. Production keys, service worker version and release notes must be synchronized in release candidate. Build 18 deliberately disables real reporting submission, live app installation and What's New; production handler is present in main, must restore in release candidate and verify XP data correction category accepted by Forminit.
- No source/app modifications during technical checks. 78 isolated checks passed, no actual PWA install/upgrade, browser offline restart, report delivery or full device regression verified. User device checklist next. Prepare isolated production-style release candidate before final live approval. Beta upstream XP monitoring remains unresolved, accepted as nonblocking if transparent and human-reviewed.

## Build 19 — device feedback fixes
2026-11-29: User reports Build 18 generally works, requested six refinements. Rank 1 league sections initially collapsed unless exactly one result; minimum CP in existing raid cards using standard floor 10/10/10 and Shadow 6/6/6 (event exceptions noted), Mega/Primal uses catch form; remove automatic-off IV/XP messages while preserving real errors; divider above Updates; clear PvP check IVs/results when leaving/reopening assistant, selecting new Pokémon, and on app return if Reset on return enabled; preserve intentional Rank 1 prefilling; adapt landscape PvP/Raid focused search dialog to visualViewport when keyboard reduces available height, blur search on selection. Scripts compile; CP ordering checked for 2,134 form/level combinations. GitHub commit verified. iOS keyboard behavior and device regression need retest; previous 78 checks apply to Build 18. No public release changes.

## Build 20 — final Appearance alignment
2026-11-29: User reports Build 19 looks good except Appearance description placement. Move description outside radio group border, aligned with other Settings descriptions; preserve accessible association via aria-describedby. Scripts compiled and compared (only build metadata changed); pinned source verified. Visual confirmation pending. No public release changes.

## v1.8.0 release candidate 1
29 Nov 2026 · 13:28 CET. User approved Build 20 visually and authorized release preparation, NOT publication. Release branch release-v1.8.0 based on main 42201c5ecb5e2eab70bf9cc41d951ec1a4f2cc45. Candidate 85c6d64b9115f5a7805efc30104d46f7ac810850, HTML blob 77828c2c4205a6f27d4ee50b5e292c901102564f, SW blob d2efc52fdd68f01d09c4934a745a297948005a80. Commits: v1.8.0 RC1 - Prepare app release (1e2d88a140de124d79337ccfa6d2369270361f27); v1.8.0 RC1 - Sync service worker (85c6d64b9115f5a7805efc30104d46f7ac810850). Public Build 1, non-forced. Only index.html and sw.js differ from main. Restored production storage keys, service worker availability guard and update flow, manifest, indexing metadata, real report submit handler, What's New and feature discovery. Help privacy text updated for unified automatic checks. Release note: Level up your game! Plan your next level with the new Level Up Calculator (BETA), from XP rewards to level-up tasks. Enjoy minimum raid catch CP, smoother navigation and one setting for all automatic updates. No new optional Settings toggles. 18/18 release structure and simulated production storage checks passed; 8/8 mocked SW staging, old selection preservation, approval, nonforced and cached navigation checks passed. No actual browser PWA migration or report delivery tested. Main verified unchanged. Previous release-v1.7.0-final points to 42201c5ecb5e2eab70bf9cc41d951ec1a4f2cc45. Commit-pinned GitHub ZIP links: https://github.com/StefVB92/iv-calculator/archive/42201c5ecb5e2eab70bf9cc41d951ec1a4f2cc45.zip and https://github.com/StefVB92/iv-calculator/archive/85c6d64b9115f5a7805efc30104d46f7ac810850.zip; separate data snapshots https://github.com/StefVB92/iv-calculator/archive/ce04f11eb4966bf135b8c3c9eb450ffcde018a62.zip and https://github.com/StefVB92/iv-calculator/archive/9a4396bc3bb7d5edb09e01a6e35451aef48cab08.zip. Attempted direct local ZIP download, failed DNS; no locally verified ZIP bytes. User should download before publishing; external database branches are independent. Next: isolated actual PWA upgrade, offline and Forminit XP report delivery/category check, final user approval. Do not equate Githack preview with real production PWA scope.

## RC1 ZIP verification and local browser test
2026-11-29: User uploaded exact v1.7.0 and RC1 GitHub ZIPs. Both CRC checks passed, 12 files each, Git blob hashes for index.html and sw.js match verified commits. Only index.html and sw.js differ. Both versions' inline JavaScript and service workers pass Node syntax checks. Chromium 144 launched locally but administrator policy blocked localhost navigation (ERR_BLOCKED_BY_ADMINISTRATOR); real service-worker upgrade/offline test not completed. No TinyFish credits used, per user's low-credit concern. Provided local Windows test kit containing the two unchanged archives, Python 3 loopback-only test server with version switch, START-TEST.bat and instructions. Actual upgrade, offline reload and reporting delivery remain pending; no live changes or publication approval.

## v1.8.0 RC2 — targeted beta notice and feedback navigation
2026-11-29: User requested Level Up Calculator beta guidance in same warning box as Reports, with direct link to report form and XP data correction preselected. Release branch release-v1.8.0 commit bb925876f2367fcdecc6943490eb2485838919f5, HTML blob a32163f9835ab319091f3e5fc65c8ad73eaa4f71. Shared warning colors/style in light and dark themes; report Back returns to actual parent (Level Up Calculator or Help), preserving level inputs; close behavior preserved. Only index.html changed from RC1, production Build 1 and sw.js unchanged (unpublished). Both scripts compile; six mocked navigation checks passed. Device visual/navigation, actual Forminit delivery, live PWA upgrade and offline restart remain unverified. User prefers commit-pinned Githack tests, no separate staging/Python/TinyFish; actual PWA upgrade/offline to be verified on production after explicit release approval. RC2 test https://rawcdn.githack.com/StefVB92/iv-calculator/bb925876f2367fcdecc6943490eb2485838919f5/index.html . RC1 ZIP is no longer final candidate; download RC2 archive before release. Main unchanged; no publication authorized.

## v1.8.0 RC3 — concise XP beta notice
2026-11-29: User requested shorter Level Up Calculator warning copy. Release branch release-v1.8.0 commit 30e32b64176911bfd2f7cc1cd0266891dfe274cd; only warning paragraph text/link label changed, scripts identical to RC2. Same warning styling, XP correction preselection and navigation. Production Build 1, non-forced, unpublished. Test https://rawcdn.githack.com/StefVB92/iv-calculator/30e32b64176911bfd2f7cc1cd0266891dfe274cd/index.html . Targeted device/feedback checks remain; final ZIP must be RC3. No publication approval.

## v1.8.0 RC4 — permanent XP report link
2026-11-29: User requested same XP correction shortcut in permanent Level Up Calculator footer guidance so it remains when BETA warning is eventually removed. Release branch release-v1.8.0 commit 544e478b2c5fc615c24b7f8ff2be29a6e986ca02; HTML blob a884309a99234b9c9dfcd0e58ceb89c70e0f2e07. Both links share existing report handler; optional element binding supports future removal of top link. Both scripts compile and two mocked link-binding checks passed; device/feedback delivery still to verify. Only index.html changed from RC3; Build 1, non-forced, unpublished. Test https://rawcdn.githack.com/StefVB92/iv-calculator/544e478b2c5fc615c24b7f8ff2be29a6e986ca02/index.html . Final backup must be RC4. Main unchanged; no publication approval.

## v1.8.0 production publication
2026-11-29: User explicitly approved RC4 and requested go-live. Published to main as single commit 5989459aef218066fd5712f342d34f7fa4e5c24e, message "v1.8.0 - Level Up Calculator (BETA)", using exact RC4 tree 3dc6044413e186eb5604c580997a71556c10e474 (RC4 544e478b2c5fc615c24b7f8ff2be29a6e986ca02). Main verified at production commit. Build 1, non-forced. Previous v1.7.0 remains archived on release-v1.7.0-final. GitHub Pages deployment started (https://github.com/StefVB92/iv-calculator/actions/runs/46271485926); live response not yet verified. Final RC4 ZIP link supplied; local download/CRC of RC4 not independently confirmed. Actual PWA upgrade, offline restart, settings/history retention and Forminit delivery still require user verification. No TinyFish used.

## v1.8.0 Build 2 — portrait alignment preview
2026-11-29: User screenshots confirm production update offered on v1.7.0 and installed v1.8.0 on iPhone. User requests shifting whole portrait main screen up 20 CSS px, preserving internal proportions and transferring same padding to bottom, including when update button visible. Test branch test-v1.8.0-portrait-alignment, commit 418e7db2791d3844d0c98595bfee4f7dae3d2b2f; pinned Githack index.html. Preview emulates standalone padding in browser (40/16 before vs 20/36 after; small-height bottom 8/28), hash #update simulates update button, #before and #before-update compare old layout. Service worker disabled in preview; no real update action; noindex. Three scripts compile. Actual device visual approval pending; landscape CSS unchanged. Production remains Build 1. Do not publish without approval; production change should be scoped to standalone portrait and omit preview fixture. Offline, history retention and reporting delivery still unverified.

## Build 2 — separate full alignment test environment
2026-11-29: At user request, added full app preview alignment-test.html and separate manifest alignment-test.webmanifest on test-v1.8.0-portrait-alignment, pinned commit e286f66b657b677f85da068211c6465803c617bd. URL https://rawcdn.githack.com/StefVB92/iv-calculator/e286f66b657b677f85da068211c6465803c617bd/alignment-test.html . Portrait padding 20/36px (20/28px on short screens), landscape unchanged; test version label toggles simulated update button. Isolated storage keys, noindex, real app updates and report submission disabled. Separate home-screen identity via manifest; actual iOS install/display not verified. Three scripts compile; both files verified on pinned commit; main unchanged at 5989459aef218066fd5712f342d34f7fa4e5c24e. Await visual approval only, no production changes authorized.

## v1.8.0 Build 2 — forced portrait alignment hotfix
2026-11-29: User explicitly requested "Force deploy build 2". Production commit 21de8d356c13e2b91a4d8c6e2236d1d2c318292c, message "v1.8.0 Build 2 - Portrait alignment hotfix". Scoped to iOS standalone portrait: padding top 40→20 CSS px, bottom 16→36 (short screens 8→28); same total padding and unchanged layout ratios. Landscape and browser unchanged. No test fixture or storage changes. HTML build marker and service worker Build 2 synchronized, FORCED=true; existing same-version hotfix behavior retained, no new What's New. Three scripts compile; exact diff limited to index.html CSS/build metadata and sw.js build/forced metadata. Main verified. Pages deployment in_progress https://github.com/StefVB92/iv-calculator/actions/runs/46272842614; actual device hotfix installation and alignment still to verify. Build 1 remains recoverable at 5989459aef218066fd5712f342d34f7fa4e5c24e.

## Build 2 — device confirmation and known display issue
2026-11-29: User confirms adjusted portrait height looks correct on live app. GitHub Pages deployment: completed, conclusion success. Source inspection of production commit 21de8d356c13e2b91a4d8c6e2236d1d2c318292c confirms internal BUILD=2, build revision 1.8.0-2 and worker BUILD=2, but Settings #buildInfo is still hardcoded to "v1.8.0 · Build 1". Cosmetic discrepancy only; user explicitly declines a separate hotfix. Next planned release: derive visible version/build from VERSION and BUILD, test displayed metadata against worker and release markers, preserve styling. User's visual confirmation supports hotfix installation, but offline/history retention and feedback delivery remain unverified. No production modification for this issue.
