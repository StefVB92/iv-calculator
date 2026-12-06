# Roadmap


## v1.9.2 Build 1 – Pokémon List Alteration (6 December 2026)
User authorized implementation after design discussion of I10, I14, I15. Separate PvP and Raid favorites, list star beside search, star beside Pokédex number in search cards and selected form, form picker for ambiguous group cards; specific form IDs, alphabetical lists, unavailable IDs retained. Protected user state schema 4 (migration from 2/3 using the existing production key/lock design); backup schema 3, schema 1/2 backups preserve existing favorites, reset clears both lists. Test-only storage keys are namespaced, service worker registration/confirmation and issue submission disabled, noindex. Shared card minimum height 76px with 76×24 type labels in a 52px column; exceptional long names may expand rather than truncate. Removed fixed 230px result-list maximum; dialog body scrolls within existing shared viewport-safe modal cap. Existing PvP ranking, search scoring, Raid CP and damage functions compared byte-for-byte unchanged. No database changes. Test branch `test-v1.9.2-pokemon-list-alteration`; commit `2283261a547359594156330bda4552e405e625a1`, parent `8422be8a93d1975df72b1d0511827aae399d6829`, tree `9c78a87e8779ebf68cf67620cb8db475a44dfb70`. [Preview](https://raw.githack.com/StefVB92/iv-calculator/2283261a547359594156330bda4552e405e625a1/index.html). 18 preflight assertions + 20 additional scoped assertions passed, 3 executable JS syntax compilations passed; actual mobile visual/interaction tests, physical keyboard behavior, and real PWA upgrade not executed. Main unchanged. No Work or TinyFish. Android OnePlus Nord 5 update-related Add/Share footer regression reported separately: normal/manual/forced refresh causes footer offscreen; opening menu temporarily appears normal, closing menu reproduces, reopen restores. CSS update-row-dependent layout and shared reload paths identified, root cause not confirmed; no fix included without separate scope approval. I13 excluded; Max Battle Assistant noted as future I16 only. B15 remains 1/10; no test approval, ZIP delivery, or public release yet.


Updated 5 December 2026 (CET). v1.9.0 Build 24 published; Pages deployment verified successful. Audit closed, B22 remains accepted baseline, B15 0/10 flexible functional-update guideline. N15/N16 release gate, N17, N18, D07 and XP schema 2 publication completed in approved scope. Historical ZIP backlog deferred; production ZIP local confirmation remains unrecorded; user deferred additional v1.9.0 device testing to ordinary use, not recorded as passed.

Current B19 update: v1.9.1 History Alteration (I06 + I09), one functional update. Design and implementation approved, plus the text-selection UX fix without an extra I-number. Build 1 TEST commit `765053a43a16470ab3f9322e9820e4b53ec84c81` on `test-v1.9.1-history-alteration`, [preview](https://raw.githack.com/StefVB92/iv-calculator/765053a43a16470ab3f9322e9820e4b53ec84c81/index.html); 114/114 scoped automated assertions passed with simulated storage; user confirmed 18/18 physical tests on iPhone 18 Pro. Build 2 adds approved Rank 1 header badge, no main reflow, landscape output centering and compact History capacity styling; commit `22ded2aabcd2054e6f57eb5bd4fe88dc289b72f4`, [preview](https://raw.githack.com/StefVB92/iv-calculator/22ded2aabcd2054e6f57eb5bd4fe88dc289b72f4/index.html), 136/136 scoped assertions passed; 9/11 physical tests on iPhone 18 Pro (badge position and Output alignment not accepted). Build 3 adds approved 5 px badge adjustment and unified horizontal Output with stable centered two-line success messages and readable persistent errors; commit `34f89aaa6f8ff544d827efc901e29c93d53d128d`, [preview](https://raw.githack.com/StefVB92/iv-calculator/34f89aaa6f8ff544d827efc901e29c93d53d128d/index.html), 170/170 scoped automated assertions passed; user confirmed 10/10 physical retests on iPhone 18 Pro, no remaining reported deviations. Build 3 definitively approved; production preparation authorized without public publication. Build 4 production candidate `a178ebefa28f8bc9c489fcb65dd629d6084081df` on `release-v1.9.1`, approved UI unchanged; D07 preflight and targeted source/simulated regression checks passed. Build 5 supersedes B4 solely for the requested What's New/Update Log title “Altering History” and synchronized build metadata; commit `b4d7a31d2f6c81e32cf5f815e6705c762673b23f`. Syntax and source consistency 11/11 passed, exact delta verified. Additional user-approved B6 TEST `328253e01c2f6b3af5c8352b28b563548ea4032c`: History capacity selector in What's New and missed features, default 100, safe storage/trim confirmation, tour description. 202/202 source/simulated checks passed. User then approved relocating the capacity control into the existing History and settings tour step instead of What's New, retaining missed-feature discovery and safe settings behavior. Build 7 TEST `c0fedc882e93172aeda5b0e082fc9d8606932082` supersedes B6; 222/222 targeted automated assertions passed (170 earlier + 52 updated capacity/tour checks). User clarified exclusive capacity routing among tour, What's New (direct v1.9.1 update without tour) and What have you missed? (skipped update/tour), one shared confirmation status. Build 8 TEST `1320ff4f5b345bb01b5046e9a4434e93c5d24a0c` supersedes B7; 322/322 checks passed (170 earlier + 85 updated routing/capacity assertions + 67 update/announcement regressions). User accepted the routing principle including no automatic reoffer of consciously skipped tours, and identified remaining tour capacity button alignment. Build 9 TEST `4116efe0e11aaab14fbc8f2df54fe9ecb4341b54` supersedes B8 with only shared button margin/alignment CSS correction, fresh isolated test keys and build metadata. 325/325 checks (322 previous + 3 source alignment assertions), exact delta verified. User requested no duplicate capacity offer after skipping a tour once the history step has been seen. Build 10 TEST `2136a674bc6f076e110bf84f1ddef36cac530eda` supersedes B9; same CSS, safe acknowledgement of seen capacity without changing history/settings, other missed functions remain eligible. 336/336 checks passed (96 capacity routing/tour assertions, 240 other checks); user reported 7/7 physical tests passed with no unconfirmed points or remarks. B10 definitively approved; renewed production preparation authorized, publication withheld. Build 11 production candidate `96944f73a7b47da19f2ca5218ebe66cf1a3aebd8`, title Altering History, D07/D08 verified, 4636/4636 combined automated assertions (336 regressions, 4096 IV combinations, 204 simulated cache and upgrade); physical production upgrade not performed. E14 B3/B10/B11 candidate ZIPs supplied by user after direct download was blocked; all three fully verified against GitHub source and delivered as E13-named downloadable files. Local storage confirmed and public B11 approved explicitly. Main updated by single public commit `8422be8a93d1975df72b1d0511827aae399d6829`, exact approved tree, Pages run 47558080473 completed/success at 20:11:35 CET. User confirmed 4/4 production smoke tests passed, with no unconfirmed checks. Final public ZIP supplied by user, verified against exact public commit/tree (33/33 files) and delivered with E13 filename; administratively closed at user request without duplicate download or separate confirmation of the renamed copy. I06 and I09 implemented and publicly accepted. B5 retained as historical candidate. I13 Development Timeline remains a future idea; graphical horizontal scrolling with width-only zoom, chronological overview, Update Log link, online-only and independent maintenance. Proposed B20 remains pending implementation approval. B15 1/10 after successful rollout; no new cumulative audit.

Current sources: [Revision 2](IV-Calculator-Projectdocumentatie-Revisie-2.md), [Project status](PROJECT_STATUS.md), [archive register](ARCHIVE-REGISTER.md). Historical roadmap below remains a record, not today's instructions.

## Historical roadmap – 29 November 2026

# Roadmap

Working queue, not a promise of release dates. User approval required for new scope and production release.

## Current — v1.8.0
1. [x] Establish verified Build 6 baseline and persistent documentation.
2. [x] Inspect update flows and confirm legacy preference migration (OR of explicit opt-ins; no repeat prompt).
3. [x] Build 7 committed: unified Automatic updates control; shared database entry point; both manual actions always available. Live app install disabled in test; XP remote handler pending. Device test still pending (see PROJECT_STATUS.md).
4. [ ] Establish reliable upstream XP source monitoring and reviewed publication; no comprehensive trustworthy feed verified. If unresolved, release Level Up Calculator as BETA with Unconfirmed rewards and human-reviewed feedback, after functional tests and explicit approval. Build 15 tests beta UI and XP data correction reporting; verify delivery.
5. [x] Build 8: versioned XP JSON, embedded fallback, offline cache, validation, independent refresh/failure status and successful-check metadata. App checks published revisions automatically; upstream ingestion is still pending. Device test pending.
6. [ ] Check Simple/Extended rows, XP math, Lucky Egg and multiplier logic, level tasks, inline Unconfirmed tag and approximate counts against agreed baseline; verify on phone and landscape.
7. [ ] Full regression/release checklist and explicit approval before public v1.8.0.

## Existing features to protect
IV nickname calculation, history and settings, keyboard/portrait/landscape layout, Appearance, PvP Assistant and Rank 1 detection/PvP IV Search, Pokémon data updates, Raid Assistant/Perfect Raid CP, What's New and feature discovery, Help, share/report features, backup/restore, offline functionality, SEO.

## Later
No additional future feature is committed here; recover historical ideas when needed and confirm with user before scheduling. Record new approved tasks here rather than letting them disappear in long chats.

## Release candidate status
- [x] Build 20 user visual approval; user reports prior practical tests generally working.
- [x] RC1 prepared on release-v1.8.0, production Build 1; 26 release/worker checks passed.
- [ ] Download and verify commit-pinned ZIP backups (app and independent database branches). Local download failed DNS.
- [ ] Actual isolated PWA upgrade/approval, offline restart, report delivery and XP category acceptance checks.
- [ ] Explicit final approval and publish atomically; verify live Pages and version; update docs.

## RC2 update
- [x] Targeted beta warning and XP report shortcut implemented on release-v1.8.0 (bb925876f2367fcdecc6943490eb2485838919f5).
- [ ] Targeted Githack device test and actual feedback delivery/category check; download final RC2 ZIP before publication.
- [ ] Explicit approval, publish, and verify actual live PWA upgrade/offline behavior (user chose Githack workflow over separate staging/local server).

RC3 supersedes RC2 as the final candidate for targeted device/feedback tests and final backup; same release approval requirement.

RC4 supersedes RC3 for targeted testing, actual feedback delivery, final ZIP backup and explicit release approval.

## v1.8.0 publication
- [x] Definitive user approval of RC4.
- [x] Publish exact RC4 tree in one production commit (5989459aef218066fd5712f342d34f7fa4e5c24e); main verified.
- [ ] Verify GitHub Pages deployment/live version, actual PWA update, settings/history retention, offline restart and Forminit XP correction delivery.
- Final RC4 ZIP link supplied; local ZIP confirmation not recorded.

## Next planned app release — agreed maintenance
- [ ] Replace hardcoded Settings build label with dynamic VERSION/BUILD display; verify all visible and internal metadata before every release. No dedicated hotfix for this issue.
- [x] Build 2 portrait alignment visually confirmed by user.
- [ ] Remaining production checks: offline restart, settings/history retention and actual Forminit feedback delivery (not yet confirmed).


## v1.8.1 next planned release — 2026-11-29
- Test Build 1 at d0d7e6cd262f9b600f766a80583a6bc40c2861e2: Do not prompt conditional switch, persisted opt-in, auto installation on return, version/build synchronization.
- Verify Settings visibility and labels on device, existing choice discovery and backup migration; real service worker automatic installation requires a subsequent normal release on production or equivalent real PWA test. Finalize release notes date, restore SEO, verify metadata and obtain definitive approval before live publication.


## v1.8.1 RC1 release gate
- Approved TEST Build 3 prepared as RC1 f7d07364100a44c84080d40e13920ed4956500d4. Download commit-pinned previous/current archives, obtain explicit publication approval, then publish exact RC tree and verify Pages and live device upgrade. Actual unattended normal update still requires subsequent normal release or isolated real PWA test.


## v1.8.1 production verification
- Published main 0dbf93402de435c9326be18e5a33c37371b160c7; Pages deployment in_progress. Verify installed-device normal upgrade, feature discovery, labels, preservation and offline use; check report delivery. Validate unattended installation at a later normal release or isolated PWA test.


### v1.9.2 Build 2 – UI refinement (6 December 2026)
Build 1: iPhone 18 Pro functional tests 10/10 passed; iPhone 13 mini portrait width reported good, landscape keyboard clips the search field. User approved scoped Build 2: standard menu width for PvP/Raid/Favorite forms in landscape (460px cap); orientation-independent card font sizes, 6px gap before first card; compact Favorite forms picker without instruction line, equal-height rows based on two 76×24 type chips, type icon and right-side star retained; delayed scroll-to-top button (250ms, 8px hysteresis, smooth scroll unless reduced motion) in both assistants, no keyboard autofocus. Search keyboard: preserve native Done bar, disable correction/capitalization/spellcheck in text/search/email/numeric input where appropriate, including dynamic custom XP; report description unchanged; Enter closes search keyboard. One targeted landscape keyboard-fit attempt: temporarily hide header below 100px available height, restore on blur/close. Native suggestions cannot be guaranteed hidden; no extended workaround/test cycle. Same test storage namespace as B1. Favorites state, backup, search and star logic compared unchanged; 22 scoped assertions and 3 JS syntax compilations passed. No browser/physical verification performed. Commit `a15ddde8f84b868708166f6cc097d11b24324817` (parent `2283261a547359594156330bda4552e405e625a1`), [isolated preview](https://raw.githack.com/StefVB92/iv-calculator/a15ddde8f84b868708166f6cc097d11b24324817/index.html). Only index.html and sw.js changed, main unchanged; no TinyFish/Work, no public release. I16 idea remains separate, Report an issue free-text correction retained. Android update footer bug remains outside approved scope. Audit counter unchanged (1/10).


### 6 December 2026 – I17 / Build 2 praktijktest en Build 3 ontwerp
I17 goedgekeurd: iOS Keyboard Navigation Bar. Volg https://github.com/w3c/editing/issues/545 en officiële Apple/WebKit/Safari-documentatie maandelijks; alleen relevante wijzigingen melden. Automatische opvolging ingesteld, eerste controle 6 januari 2027, daarna maandelijks. Geen ontwikkeltijd besteden aan onbetrouwbare workarounds; geen releaseblokkade. Build 2 iPhone 18 Pro: gebruiker meldt 10/10 geslaagde praktijktests; suggestiebalk weg, Done-toets sluit toetsenbord, landscape zoekveld volledig zichtbaar. Kop met terugpijl/kruisje tijdelijk verborgen bij zeer beperkte toetsenbordhoogte zoals geïmplementeerd; gebruiker accepteert huidig gedrag. Android-suggestiebalk op OnePlus Nord 5 nog niet fysiek bevestigd. Build 3 ontwerp goedgekeurd: compacte uniforme Pokémon-kaarten appbreed, vormnaam op aparte cursieve regel zonder haakjes, Mega/Primal-namen als geheel; favorietenster rechts, ook in Rank 1 Detection (opslaan in bestaande PvP-lijst, geen derde lijst). Nog niet geïmplementeerd; geen publieke release of nieuwe audit. I16 blijft buiten scope.
