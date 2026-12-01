# IV Calculator – v1.9.0 quality update – audit progress

Status: OPEN; no public release or audit acceptance. B15 remains 0/5. User approved the approach to N01/N03 and accepted Build 1 for the tested desktop scenarios. Remaining checks and final release/audit acceptance are still open.

## Basis
- Last approved public build: v1.8.7 Build 5, publication 85bbde317154e9ef3026281230bdac85a24c0659.
- Branch base: 654e2b7b2c2371fde521578df4445cfca27454bd; test branch: test-v1.9.0.
- Leading project documentation: project-docs/IV-Calculator-Projectdocumentatie-Revisie-1.md.
- Initial audit: IV-Calculator-Nulmeting-v1.8.7-Build-5.md (1 Dec 2026).
- One cumulative v1.9.0 update, successive test builds and conversations; publish only after explicit user approval. Keep I01–I05 outside this round.

## Build 1 – 1 Dec 2026, 20:43 CET (test only)
N01: canonical user-state record, exclusive Web Locks across tabs, atomic snapshot writes, stable History row IDs, per-field settings changes, per-ID service announcement decisions, replacement epoch and reset generation, storage/focus synchronization. Existing backup schema 1 remains. The legacy data is migrated once; older app versions cannot read/write the canonical record. Reopen older tabs after updating; calculations entered in an older tab after migration cannot be merged safely. If locks/storage are unavailable, saving fails closed rather than overwriting data. Ordinary calculations/copy remain available.
N03: same pinned build restored from verified intact cache alias or exact live HTML; the audited v1.8.7 B5 also has a commit-pinned, Git-blob-digest-checked historical recovery source on the production origin. If exact recovery fails, explicitly offer the complete staged candidate; no automatic change to the user's selection or settings. Offline without a usable copy: recovery screen and retry. A newer worker can activate without changing the pin when the selected HTML is missing. A user still running an older worker needs the new recovery code before its behaviour changes. No general cache cleanup (N18).
Help updated. No changes to the IV/PvP/XP engines, data sources, main, public feed, or idea board. FORCED=false.

## Tests actually performed for Build 1
- JavaScript syntax checked for all inline scripts, structured data and service worker; generated recovery page action script checked.
- Eight pure state assertions, six recovery helper assertions.
- Seventeen further isolated mocked checks using the actual new core and worker functions: legacy migration, simultaneous writes, grouped duplicates, reset plus stale legacy write, import plus write, disabling History, stable deletion, announcement merge, simulated storage failure, stale settings rejection, exact offline/online restore, wrong-version recovery offer, page script, stale approval rejection, explicit selection and offline without a valid replacement.
- These are simulated logic tests, not actual browser/service-worker tests or physical device tests. Full app startup, multi-tab storage events and locks in Chromium/Safari, upgrade and recovery in real Cache Storage, desktop isolation, iPhone 13 mini/18 Pro, OnePlus Nord 5, installed PWA/offline startup, actual backup export/import and interruption tests remain open. No user acceptance yet.
- Keep this document on the test branch; update with test and decision evidence. Remove temporary test-only material from the public candidate.

## User desktop browser test – Build 1 (1 Dec 2026)
- User completed all eight N01 checklist steps: two tabs, both results preserved, duplicate grouped x2, reset in A, B restarted, fresh calculation did not resurrect old History. User reported all worked perfectly.
- Additional observations: choosing Automatic updates in one tab after reset closed the initial preference question in the other tab; dismissing What have you missed? was also reflected in the other tab.
- Desktop basic browser test passed. User subsequently replied “Klaar” after the additional eight-step checklist (export, individual deletion, clear History, import, disable/reenable History and calculate in the other tab). Interpreted as completion without reported issues; no individual results supplied. Physical phone/PWA tests remain open. No overall audit acceptance.

## User desktop browser recovery tests – Build 1 (1 Dec 2026)
- Actual Microsoft Edge DevTools / Cache Storage, isolated test build at commit e58337434220c653673d479d964a5dbab7ddda9a.
- N03: selected index.html removed while online; user reported it returned and confirmed History, Dark Mode and update preference were retained.
- N03: selected index.html removed offline with intact alias; user reported everything looked good.
- N03: both index.html copies removed offline; screenshot confirms the recovery page, v1.9.0 Build 1, dark appearance, no verified replacement, Try again and the data-preservation text.
- N03: after reconnect and Try again, user reported 'Ziet er goed uit' in response to the app reopening and data-preservation checklist. No issues reported.
- Desktop same-build recovery checks completed successfully. Real-browser recovery to a different staged release, original historical source verification on production-equivalent setup, actual upgrade from v1.8.7, interrupted recovery and physical device/PWA checks remain open; the commit-pinned Githack URL does not reproduce an evolving release on one scope. No public-site destructive tests.

## Agreed conversation workflow (1 Dec 2026; incorporate into Revision 1 at audit close)
- Use a separate, clearly titled conversation for each update or coherent development phase: `IV Calculator vX.Y.Z – specific subject`, adding the N-number(s) for audit phases. Avoid generic continuation titles.
- Discuss the next update's rough scope at the end of the current conversation, using ideas and decisions already discussed during development. Do not implement unrelated ideas without agreement.
- End each approved phase with a self-contained, copyable handover prompt starting with the intended conversation title, links/commits, decisions, open tests and any necessary files. Request that the new conversation use that title; actual automatic title generation is controlled by the ChatGPT interface and may require manual renaming.
- For the audit, keep the same cumulative test branch and sequential builds. Next conversation: `IV Calculator v1.9.0 – Raid Assistant (N02)`. N02 gets a separate correction/build; N08 may follow after agreement, not bundled silently.
- Build 1 app-code commit e58337434220c653673d479d964a5dbab7ddda9a is accepted as the next development basis, subject to outstanding upgrade, alternate-release recovery and mobile/PWA checks. Later commits on this branch record documentation only. No live release approved.

## Build 2 – 1 Dec 2026 · 21:31 CET (test only)
- N02 approved for implementation by the user. Raid-only catch mapping for Black/White Kyurem, Dawn Wings/Dusk Mane Necrozma, Crowned Sword Zacian and Crowned Shield Zamazenta. Catch CP, minimum CP and weather use the encounter; weaknesses, resistances and neutral damage use the boss.
- Conditional `Catch form: <name>` text between the form selector and perfect CP line, also for existing Mega/Primal encounters; hidden for unchanged and Shadow forms. Help updated.
- Explicit ID mappings in the app and generator. Schema 1 and older/cached databases remain compatible through app fallback. The generator writes and preserves catchId metadata; missing targets, conflicting mappings and chains are rejected. Shadow clones do not inherit normal boss exceptions. The new generator does not publish to the public database branch during this test phase. A metadata-only future generator run after the eventual approved release can create a new database revision. No change to the PvP engine or rank index, user data logic, existing recovery logic, public feed, main, public databases or idea board.
- Executed isolated JavaScript logic checks on actual extracted app and generator functions with mocked DOM nodes: 5 syntax/JSON checks, 1613 raid options, 6452 CP formula comparisons, 1613 weather checks, 1613 boss type-group comparisons against Build 1, 1614 mock UI assertions and 23 database assertions. Six fixed expected CP/weather cases passed. Ordinary, Mega, Primal and Shadow encounter stats/types unchanged versus Build 1. The generator was exercised with a synthetic upstream fixture derived from the embedded database, not a live upstream run; mapping-only revision, no-op regeneration, unchanged PvP rank index and rejection of invalid/missing targets confirmed. Added repeatable `node scripts/test-raid-catch-forms.mjs` (optional Build 1 HTML comparison).
- Actual browser, visual/portrait/landscape, physical device, real database installation, and cumulative N01/N03 upgrade/PWA regression tests remain open. No user acceptance of Build 2 yet. FORCED=false; no public deployment. The Build 2 commit is preserved on test-v1.9.0.

## User feedback – Build 2 (1 Dec 2026)
- User reported “Lijkt goed” after testing Build 2. Record N02 as provisionally accepted for the observed results; no individual checklist confirmations, device or orientation specified. Real database installation, final visual/mobile and cumulative regression checks remain open.
- Two additional observations reported during testing; user requests separate N-numbers. They extend the open audit from 19 to 21 findings. No app changes yet.
- N20: Pokémon card type colours are missing in Light Mode (“in white”). Code confirms the generic light-theme button background has greater specificity than the .pvpCard type-tinted background; affects button cards shared by PvP Assistant, Rank 1 matches and Raid Assistant. Selected non-button cards may behave differently. Proposed scoped light-mode CSS fix preserving the original type palette, dark mode and contrast; verify all card variants. No visual reproduction in this session.
- N21: Settings > Backup & restore uses a down arrow for Export app data and an up arrow for Import app data, confirmed in HTML. User requests adjustment. Proposed outward/up arrow for export, inward/down arrow for import, from the app's perspective; agree on final icon design before changing. No change to export/import behaviour.

## Agreed next phase – 1 Dec 2026
- User agrees to combine N08 (wrong PvP search form selection) and N20 (type-tinted Pokémon cards in Light Mode) in Build 3, in a new regular ChatGPT conversation titled `IV Calculator v1.9.0 – Pokémon Search & Appearance (N08, N20)`. Discuss exact implementation first, then obtain approval before modifying code.
- For N21, user wants to explore nicer, more expressive export/import icons instead of simply reversing the existing arrows. Discuss visual alternatives matching the existing app style (e.g. outlined file/folder or tray with outward/inward arrow), ensure consistent Light/Dark appearance and unambiguous app-relative direction; no icon choice approved yet. Defer N21 to a later UI correction phase.
- Build 2 app-code commit d48ae4e3ba66e5484c73614c868736923a69c220 is the next development basis, provisionally accepted from user feedback. All final regressions remain open. No live release approved. The idea board and B15 remain unchanged.

## Build 3 – 1 Dec 2026 · 21:52 CET (test only)
- User approved N08/N20 and app-wide identical type-label dimensions. Both assistants share normalized group search and unique form selection, with database-derived reversed and unparenthesized form names. Exact form search shows the matched form name and types and passes its ID to selection. Plain group names and Pokédex numbers retain the group default; ambiguous form matches retain the group selector. Existing result limit, rank calculations and N02 catch logic unchanged.
- Light-theme Pokémon card background specificity corrected centrally. All type badges share 76 × 24 CSS px, 11 px text, 5 px corner radius and centred content. Existing raid damage icons and type palette retained; chips wrap where needed. No N21 change. Help and test-only release notes updated.
- Isolated simulated search and render checks: {"syntax":4,"groupNames":1908,"dex":1908,"formNames":2680,"aliases":608,"partial":9,"ui":2680,"contrast":18,"css":5,"unchanged":12}. All 18 white-text badge colours meet 4.5:1 contrast. Existing raid regression script rerun: {"syntax":5,"forms":1613,"cpComparisons":6452,"weather":1613,"typeGroups":1613,"ui":1614,"db":23}; separately compared 12 source lines to Build 2. These are JavaScript/mock DOM and CSS source checks, not browser layout or physical tests. Real-browser theme, wrapping, mobile, database installation and cumulative PWA checks remain open. Added scripts/test-pokemon-search.mjs. N08/N20 implemented for testing, awaiting user acceptance; B15 0/5. No main/public DB changes.

## User feedback – Build 3 (1 Dec 2026)
- Actual desktop Edge screenshots show Light Mode type backgrounds and uniform chips in both assistants. User reported that a broad "alolan" search in PvP Assistant displays Alolan Diglett, Dugtrio and Exeggutor, but Raid Assistant shows their ordinary non-regional forms. User requested consistent behaviour and approved the targeted N08 refinement. No separate confirmation of other checklist items; N20 visual evidence limited to Light Mode search cards, final acceptance remains open.

## Build 4 – 1 Dec 2026 · 22:05 CET (test only)
- N08 refinement: exact form names retain precedence. For partial matches, ordinary Pokémon forms take precedence over matching raid-only Shadow/Mega/Primal variants; if no ordinary form matches, explicit or partial special-form searches remain available. Ambiguous ordinary matches still use the group default and form selector. Shared search function retained; no CSS/layout, calculation, data or N21 changes. Build 3 archived by its immutable commit de1c60dd228c591031231c0b6b422168f6524a2a.
- Reran search checks, including new regional parity, ordinary preference and explicit raid variant regressions: {"syntax":4,"groupNames":1908,"dex":1908,"formNames":2680,"aliases":608,"partial":9,"ui":2680,"contrast":18,"css":5,"unchanged":12,"regional":54,"ordinaryPreference":138,"explicitVariants":549}. All CSS blocks byte-identical to Build 3. Raid regression rerun: {"syntax":5,"forms":1613,"cpComparisons":6452,"weather":1613,"typeGroups":1613,"ui":1614,"db":23}. These are isolated logic/mock DOM tests; actual Build 4 desktop/mobile and cumulative PWA checks remain open. No main/public DB changes, B15 0/5. Awaiting user acceptance.

## User feedback – Build 4 (1 Dec 2026)
- User reported "Ziet er goed uit" after the Build 4 retest request. N08 and N20 provisionally accepted; individual checklist items, devices and modes not separately confirmed. Previous desktop Light Mode screenshots are evidence for the card tints and uniform labels. Full mobile, Dark/System, Rank 1 Detection, selected cards, damage chips, actual database installation and cumulative PWA regressions remain open.
- Accepted app-code basis for the next phase: v1.9.0 Build 4, b8e64b7313c3b5ffa6a9159041d92f66c4f2c62c. Archive: https://github.com/StefVB92/iv-calculator/archive/b8e64b7313c3b5ffa6a9159041d92f66c4f2c62c.zip. Named local ZIP not yet confirmed.
- User proposed future idea I06: move History out of Menu onto the main calculator, alongside Menu. Portrait: History left, Menu right on one row; landscape: History next to Menu, before Output. Sketch colour is not binding. Exact design, layout constraints and disabled-history behaviour to be discussed before implementation. This is an idea, not a new audit finding; keep outside v1.9.0. I01–I05 unchanged.

## Agreed next phase and post-audit priority (1 Dec 2026)
- User approved grouping N04–N07 for the next regular conversation: `IV Calculator v1.9.0 – Updates & Service Announcements (N04–N07)`. Discuss exact solutions before implementation. Build 4 remains the accepted app-code basis; next test build is Build 5. No public release approved.
- I06 (History shortcut) is the user's first development priority after the audit is closed and the public quality update is approved. It remains outside v1.9.0; exact design still requires discussion and approval. I01–I05 unchanged.

## Findings register
| ID | Priority | Status |
|---|---|---|
| N01 | Critical | Build 1 implementation; simulated checks passed; desktop checklists completed without reported issues; mobile/PWA checks open |
| N02 | High | Build 2; isolated checks passed; user provisionally positive; final visual/device and actual database checks open |
| N03 | High | Build 1 implementation; simulated and desktop same-build recovery checks passed; alternate-release, upgrade and mobile/PWA checks open |
| N04 | High | Build 6 provisionally accepted; five-item user checklist completed; final cumulative device/PWA checks open |
| N05 | Medium | Build 7 implemented; isolated lifecycle/offer checks passed; actual PWA upgrade tests open |
| N06 | Medium | Historical limitation documented; actual v1.8.1 to v1.9.0 migration regression open |
| N07 | Medium | Build 8 provisionally accepted; all four user revision-preview steps passed; actual HTTP feed and cumulative regressions open |
| N08 | Medium | Build 4 provisionally accepted; simulated checks passed; final regressions open |
| N09 | Medium | Open |
| N10 | Medium | Open – preserve Unconfirmed; evidence required |
| N11 | Low | Open |
| N12 | Medium | Open |
| N13 | Low | Open |
| N14 | Low | Open |
| N15 | Low | Open |
| N16 | Low | Open |
| N17 | Improvement | Open – separate design discussion |
| N18 | Improvement | Open – separate design discussion |
| N19 | Low | Open |
| N20 | Low | Build 3/4 provisionally accepted; Light Mode desktop screenshots supplied; full visual/device testing open |
| N21 | Low | Open – export/import icon direction and design; discuss nicer alternatives before implementation |

Provisionally accepted: 7/21 (N01/N02/N03/N04/N07/N08/N20; device coverage incomplete; no final audit acceptance). Implemented for testing: 8/21; N06 documented separately, pending historical upgrade test. B15: 0/5. Final report and new baseline only after explicit approval.

## Build 5 – 1 Dec 2026 · 22:28 CET (test only)
- User explicitly approved N04–N07 and the two-build split: N04 first, N05–N07 in Build 6 after the N04 check. All application text remains English; illustrative Dutch labels are not part of N07.
- N04: only when both the Rank 1 link and update offer are visible in landscape at 540px or wider and 430px or shorter, share a row between the Rank 1 link and footer, put Update/Skip on the next full-width row, and permit vertical overflow with bottom safe-area clearance. No reduction of number-key sizes. Normal states preserve prior layout; exceptional short viewports can scroll. No change to calculation, update preferences, update installation, user data or public databases/feed.
- Temporary test-only `?layout-test=1` on non-production origin exposes the existing Update/Skip row and intercepts its clicks with an English test notice, without installing or skipping. Remove this harness before public release. The normal commit-pinned link has no simulated offer. This is a layout simulation, not an actual available release or worker upgrade.
- Source checks: parsed 3 HTML script/JSON blocks plus service worker; verified VERSION/BUILD alignment, FORCED=false and exact reversal of the scoped HTML and worker edits back to Build 4. No real browser measurements or physical device tests in this commit; small-screen, safe-area, browser chrome, simultaneous status and ordinary layout visual checks remain open. No main/public DB changes; B15 0/5. Awaiting user acceptance.

## Build 5 feedback and Build 6 – 1 Dec 2026 · 22:41 CET (test only)
- User supplied a landscape browser screenshot showing 0/15/14, 156 Rank 1 matches, fully visible Update/Skip and the compact footer. User noted Add me/Share jump horizontally when the compact layout activates. User approved a stable landscape layout: Rank 1 left, Add me/Share right in every state, separate update row only when present, portrait unchanged. N05–N07 move to Build 7 after N04 acceptance.
- Build 6 replaces only the N04 CSS block and advances synchronized build metadata and test notes. Both footer states share grid row 4, Rank 1 left, sharing links right; update actions always row 5 when visible. Wrapping and vertical overflow remain possible for constrained viewports. No functional update, data, or portrait change. Existing temporary layout-test harness retained, remove before public release.
- Parsed 3 HTML script/JSON blocks plus worker; exact reversal to Build 5 passed; FORCED=false. No actual browser geometry or device test of Build 6 performed here. User screenshot is evidence for Build 5 only. All other pending N04 checks remain open, awaiting acceptance. B15 0/5. No public release.

## Build 6 user acceptance and Build 7 – 1 Dec 2026 · 22:47 CET (test only)
- User replied “oke” following the Build 6 acceptance checklist; all five checklist items were checked (landscape without/with Rank 1, reset, simulated update, portrait). N04 provisionally accepted; individual devices/themes not specified. Final cumulative mobile and real update checks remain open. Build 6 commit 57186350431ab329d251cce8528221e319e45a35 preserved.
- N05: explicit service-worker update discovery on registration/open, visible return, focus (throttled), and reconnect, including manual mode. Uses existing serialized check, current-release pin, candidate selection, same-version forced-higher-build gate, modal deferral and retry protections. Ordinary releases can be staged by the browser but are not offered/selected by manual-mode discovery. No periodic network check in manual mode; existing pending-hotfix refresh retained. Database preferences, skip decisions and installation protocol unchanged.
- N06: known historical limitation: “If you are updating from v1.8.1 and the app refreshes without installing the new version, tap Update app in Settings once more.” No retroactive fix possible; no new compatibility code or permanent in-app Help note. Repeat actual v1.8.1 → v1.9.0 upgrade with legacy History, theme, preference and IV output migration before closure; carry this technical note into the final audit documentation. Three original attempts needed two taps; no new historical migration run in this build.
- N07: compare visible content (ID, type, title, message, publication date) rather than IDs alone. Refresh open dialog in place, keeping scroll position, status and surviving focus; restore focus to remaining action if necessary. Reconcile deferred changes after update action ends. Shared-state decision sync uses same reconciliation. Acknowledgement and 30-day postponement remain ID-based; use a new ID for a new reason or information-to-update type change. Feed validation, cache-on-success, failure retention, version/platform filters and grouping remain. Help log description updated; all app text English.
- Test-only `?announcement-test=edit` and `?announcement-test=decisions` work only on raw.githack.com. Simulated feed changes 15 and 35 seconds after the first announcement opens; edit scenario changes duration from 30 to 60 minutes then withdraws; decisions scenario corrects two existing IDs then adds a new ID. Test uses actual annCheck/validation/render/decision path, but no HTTP feed and no feed-cache writes; unique test IDs can persist in Githack-only local decisions. Remove harness and original N04 preview harness before public release. Public feed unchanged.
- Executed 4 syntax/JSON checks and 41 isolated JavaScript assertions using extracted actual lifecycle, offer and decision functions with mocked registration/DOM/reload/render. Added repeatable `node scripts/test-updates-announcements.mjs`. Exact reversal to Build 6 verified outside approved HTML patches; worker only BUILD advanced; FORCED=false. No real service-worker update, browser layout, HTTP feed change or historical migration performed here; physical and cumulative PWA tests remain open. Awaiting user acceptance. Main/public database branches unchanged; B15 0/5.

## Build 7 feedback and Build 8 – 1 Dec 2026 · 23:01 CET (test only)
- User reported the Build 7 tests work. Approved per-announcement revisions so materially changed information (e.g. maintenance 30 to 60 minutes) is shown again even after acknowledgement. Build 7 commit fc5054fbdb7b03bcbc3ffe8e7dae4e46e2eb96c0 preserved. N07 remains provisional pending refinement acceptance. N05/N06 actual upgrade tests remain open.
- Optional positive safe integer revision defaults to 1 (feed schema 1 unchanged). Same ID/revision keeps the existing decision and displays updated content if open; raising revision deliberately makes an active applicable item eligible again, including an ignored update recommendation. New ID still identifies a new item. Do not decrease/reuse revisions. Decisions tied to revision shown; stale lower-revision writes cannot overwrite higher revision. Legacy true/numeric decisions retained as revision 1; newer decisions use {revision,value}. Older app code cannot interpret new decision objects; close/reopen old tabs after upgrade as already required. Reset clears decisions. No new label in pop-up. Help wording updated. No public feed edits.
- Test-only ?announcement-test=revision: dismiss both initial revision-1 announcements; after 15s minor edits at revision 1 stay dismissed; after 35s the same IDs with revision 2 reappear. Prior previews retained; remove all test harnesses before release.
- Executed 4 syntax/JSON checks and 67 isolated JavaScript assertions, including prior lifecycle/offer/decision regressions and revision/default/validation/stale-write tests. Exact reversal to Build 7 outside approved changes; worker only BUILD advanced; FORCED=false. No actual browser/HTTP/PWA upgrade tested here. B15 0/5. No public release.
- New future idea I07: small status label in Service Announcement Log. Exact status semantics (e.g. active/ended or user-specific state), placement, colours and appearance to be discussed later; no UI change in v1.9.0. I06 retains first post-audit priority. I01–I06 unchanged.

## Build 8 user acceptance (1 Dec 2026)
- User confirmed “Yes gelukt” with all four revision-test checklist items checked: initial Dismiss all, no repeat for minor edit at 15s, same IDs reappear at revision 2 at 35s, and acknowledgement of revised messages. N07 provisionally accepted for the simulated feed scenario. Build 7 preview tests were also reported successful. Actual HTTP-feed changes, physical-device coverage and final regressions remain open.
- Build 8 app-code commit cb35f267c493edea9fe64740b38a56df562d497e is the accepted basis for the next phase. Commit-pinned ZIP archive retained; separately named local ZIP not confirmed. N05 implemented with isolated checks, N06 documented; actual PWA/historical migration tests remain outstanding, not claimed accepted. Total treated 9/21, implemented 8/21, provisionally accepted 7/21. B15 0/5. I07 recorded on project-docs at 1451d3eb8f8769d99644a4f24252cafee1a95780. I06 first after audit. Suggested next phase N09–N11 (Level Up Calculator), subject to user agreement; N10 requires sourced evidence and preservation of uncertainty labels. No public release authorized.
