# Development changelog

## v1.9.0 Build 24 — public, 5 December 2026

- Explicit publication approval; production commit `67b91ac15e305bc7902eb908b122a5ff09bf3ebf` on main, one commit ahead of previous head, exact approved B24 tree `0918258df58512a18cce27737205197be01afd37`.
- Build time 4 December 2026 23:23 CET; deployment successful 5 December 2026 08:00:27 CET, [Pages run 47491735931](https://github.com/StefVB92/iv-calculator/actions/runs/47491735931). Regular/nonforced, generation 1.
- Protected shared History/settings, safe recovery, database migration/concurrency, conservative cache retention; improved Raid/PvP search and type labels, Level Up XP validation/empty input/formatting, Check IV, layout, zoom, accessibility, backup actions, notifications and Help. D07 removed all temporary runtime test harnesses. What's New “We did a biggie.”; “Let's go!” retained; approved Update Log preserved.
- Audit baseline B22 accepted 4 December; B15 0/10 functional updates, flexible guideline. XP schema 2 Rev. 3 published separately, schema 1 Rev. 2 unchanged; IV Rev. 2 unchanged. No I-number implemented.
- Preflight: CRC/tree, source metadata/syntax, SC01–SC11 11/11, XP 1498, updates/announcements 67, cache 102, exit 0. Pages build/deploy/report all successful. Direct live HTTP comparison blocked by network restrictions; phone smoke test pending.
- Production ZIP IV-Calculator-v1.9.0-Build-24.zip verified, 28 files, SHA-256 `203e687c08dc6b2db197b7028f1b9f17e0a37352f89be26cce1ea55b221921c0`, delivered; local storage confirmation pending. See [Archive register](ARCHIVE-REGISTER.md) and [Project status](PROJECT_STATUS.md).

## Historical development entries

## v1.8.0 — Build 20 (TEST), 2026-11-29
- Commit: 56e8bc04f38f634da5dcdfba12f05f96df18835c.
- Test: https://rawcdn.githack.com/StefVB92/iv-calculator/56e8bc04f38f634da5dcdfba12f05f96df18835c/level-test.html
- Appearance description moved outside selection frame, consistent with Settings descriptions; accessible description association retained.
- Syntax and script comparison passed; pinned file verified. Visual confirmation pending.

## v1.8.0 — Build 19 (TEST), 2026-11-29
- Commit: 1d3b99e1def75b2dd5c9a8e69265311d3d57de04.
- Test: https://rawcdn.githack.com/StefVB92/iv-calculator/1d3b99e1def75b2dd5c9a8e69265311d3d57de04/level-test.html
- Collapse Rank 1 league results by default except single-result categories; display minimum catch CP for both raid levels with regular/Shadow IV floors.
- Remove redundant automatic-off status text; divider above Updates; reset Check my IVs when returning; landscape search visual viewport adjustment.
- Syntax and 2,134 CP ordering checks passed. Device regression/keyboard retest pending.

## v1.8.0 — Build 18 (TEST), 2026-11-29
- Commit: 588029beea9c4324396323e74ba8ae2903ae3044.
- Test: https://rawcdn.githack.com/StefVB92/iv-calculator/588029beea9c4324396323e74ba8ae2903ae3044/level-test.html
- Shared filled BETA badge matching the original report dialog, as clarified by user screenshots.
- Focus the noninteractive title on opening menu/dialog and switching Help topics, preventing unwanted initial Back focus highlight while retaining keyboard focus indicators on controls.
- Syntax and markup checks passed; pinned file verified. Device test pending.

## v1.8.0 — Build 17 (TEST), 2026-11-29
- Commit: ef63fef848b3c764e17de52a772d347c51202bfc.
- Test: https://rawcdn.githack.com/StefVB92/iv-calculator/ef63fef848b3c764e17de52a772d347c51202bfc/level-test.html
- All BETA labels use the inline Reports help-menu style.
- Back arrows immediately left of X in menu subpages and nested navigation; return to actual parent, preserve close behavior and standalone prompts.
- Syntax and header structure checks passed; pinned file verified. Device navigation/visual tests pending.

## v1.8.0 — Build 16 (TEST), 2026-11-29
- Commit: 77c32ec331e905fd6aee98f28ca447eaa67fc039.
- Test: https://rawcdn.githack.com/StefVB92/iv-calculator/77c32ec331e905fd6aee98f28ca447eaa67fc039/level-test.html
- Matched Level Up Calculator BETA labels to Reports: inline menu text and shared dialog badge CSS, including theme colors.
- Syntax and script comparison passed; pinned file verified. Device visual check pending.

## v1.8.0 — Build 15 (TEST), 2026-11-29
- Commit: 133bb22eca29ffae192b71469932fbb8ecd326c4.
- Test: https://rawcdn.githack.com/StefVB92/iv-calculator/133bb22eca29ffae192b71469932fbb8ecd326c4/level-test.html
- XP revision 2: provisional Super Mega raid reward 15,000 XP instead of 25,000. Embedded revision 2; retain Unconfirmed. Older cache cannot override embedded revision.
- Level Up Calculator BETA tag in menu/dialog, short feedback guidance, XP data correction report category.
- Syntax and validator tests passed; pinned file verified. Device, cache/offline, and actual report delivery tests pending.

## v1.8.0 — Build 14 (TEST), 2026-11-29
- Commit: f150d7282a80d20cf747656599333823e18c2044.
- Test: https://rawcdn.githack.com/StefVB92/iv-calculator/f150d7282a80d20cf747656599333823e18c2044/level-test.html
- Successful IV and XP database status messages disappear after five seconds, independently. Errors remain until replaced by a subsequent status. Revision dates and numbers remain visible; displayed dates are not device retrieval timestamps.
- JavaScript syntax and isolated status timer test passed; pinned file verified. Device test pending.

## v1.8.0 — Build 13 (TEST), 2026-11-29
- Commit: 63923ca28e81087bd1b4874426ae99fe91e60f37.
- Test: https://rawcdn.githack.com/StefVB92/iv-calculator/63923ca28e81087bd1b4874426ae99fe91e60f37/level-test.html
- Compacted update metadata/status layout; matching centered version/revision details below buttons, no displayed last-checked date, retained internal XP check timestamp, separate IV/XP statuses and concise offline note. Test app-update notice shown on manual action rather than routine checks.
- Scripts compiled and element IDs checked; pinned file verified. Device test pending.

## v1.8.0 — Build 12 (TEST), 2026-11-29
- Commit: 8caced3b1acb223eb5d820274c34823c336b04cf.
- Test: https://rawcdn.githack.com/StefVB92/iv-calculator/8caced3b1acb223eb5d820274c34823c336b04cf/level-test.html
- Removed internal Calculator divider; renamed Update now to Update app including help and status references; clarified IV database name and all IV statuses, keeping separate IV/XP messages.
- Syntax passed and script changes restricted to text/build metadata; pinned file verified. Device test pending.

## v1.8.0 — Build 11 (TEST), 2026-11-29
- Commit: 4f5ae62772830b4f395766f0b142303dc12ed980.
- Test: https://rawcdn.githack.com/StefVB92/iv-calculator/4f5ae62772830b4f395766f0b142303dc12ed980/level-test.html
- Centered Settings action buttons (database update, export, import), matching existing app-update button. Descriptions and menu unchanged.
- Syntax passed, no logic changes except build metadata; pinned file verified. Device test pending.

## v1.8.0 — Build 10 (TEST), 2026-11-29
- Commit: c4d6dfe668781505277f69ad4a9b85403519297d.
- Test: https://rawcdn.githack.com/StefVB92/iv-calculator/c4d6dfe668781505277f69ad4a9b85403519297d/level-test.html
- All app and database update controls now share one Updates section. Removed separate database heading/divider; retained spacing and divider above Backup & Restore.
- Syntax passed, no logic changes except build metadata; pinned file verified. Device test pending.

## v1.8.0 — Build 9 (TEST), 2026-11-29
- Commit: 7a606a42ee51e5a52422219ca4015b891087f7f5.
- Test: https://rawcdn.githack.com/StefVB92/iv-calculator/7a606a42ee51e5a52422219ca4015b891087f7f5/level-test.html
- Merged Updates and App updates headings; removed internal divider and added matching divider above Database updates. No functional changes.
- Syntax passed; scripts identical to Build 8 apart from build metadata; pinned file verified. Device test pending.

## v1.8.0 — Build 8 (TEST), 2026-11-29
- Commit: 98fd2b2163892202a89ae1d432296ec7438ecc33.
- Test: https://rawcdn.githack.com/StefVB92/iv-calculator/98fd2b2163892202a89ae1d432296ec7438ecc33/level-test.html
- XP JSON revision 1 on xp-data, commit 00e53ae2ee6fe15856d1f9577d27b91df33315be; automatic/manual fetch, validation, isolated cache, evidence metadata, separate status. Original rewards and flags preserved.
- Added matching divider above Backup & Restore. Syntax and 10 validation cases passed; main unchanged. Browser tests and automatic upstream data collection still pending.
- Awaiting user test.

## v1.8.0 — Build 7 (TEST), 2026-11-29
- Commit: f2e2a53ad0b8b1e016e4ae28263e14dfb4a3adea on test-v1.8.0-level-up-calculator.
- Test: https://rawcdn.githack.com/StefVB92/iv-calculator/f2e2a53ad0b8b1e016e4ae28263e14dfb4a3adea/level-test.html
- Unified automatic update setting, legacy preference migration (OR), single onboarding prompt, always-available manual app and combined database actions. Preserved XP calculations and UI style; synchronized internal build number.
- Syntax and 11 preference migration tests passed; commit verified. Actual browser/device and network tests pending. App installation disabled for test; Pokémon database read-only test cache; XP endpoint pending Build 8. Main unchanged.
- Awaiting user test/approval.

## 2026-11-29 — Documentation checkpoint
- Created permanent project handoff documentation on separate project-docs branch; app branches and production remain unchanged.
- Verified v1.8.0 TEST 6 baseline, pinned commit 9d0f6c8be45ed0341f25a7ef59fba4f223ba2f4a, test-v1.8.0-level-up-calculator, level-test.html.
- Build 7 requirements recorded: global Automatic updates switch and combined manual database action. Remote XP source not yet confirmed. Previous local Build 7 not an online verified release.
- Correct test link pattern is commit-pinned rawcdn.githack.com, not GitHub Pages.

## v1.8.0 — Build 6 (TEST)
Verified: level/XP calculator, Simple/Extended, inline Unconfirmed estimates, embedded XP/level tables. Separate auto update preferences remain. No remote XP database yet.

## v1.7.0
Recovered project history: Raid Assistant and Perfect Raid CP; public version reported as v1.7.0. Verify main before release.

## Earlier versions
Historical details incomplete. Existing features include PvP Assistant, Rank 1 Detection, PvP IV Search, settings/history, update management, help, reporting, offline support and SEO. Recover exact milestones from repository history when needed.

## Logging convention
For each subsequent test/release log date, version/build, exact branch and commit, changes, checks performed, open issues and approval status. Update PROJECT_STATUS.md as the single current handoff pointer. Never mark a local draft as published.

## v1.8.0 — Release Candidate 1 (unpublished)
- 29 Nov 2026 · 13:28 CET; production Build 1, non-forced.
- Candidate: 85c6d64b9115f5a7805efc30104d46f7ac810850; branch release-v1.8.0. Main unchanged.
- Production storage, reporting, release discovery, manifest, SEO and service worker restored from approved Build 20; release note added.
- 18 release/migration checks + 8 simulated service-worker checks passed. Real browser/PWA migration and reporting delivery pending. Commit-pinned GitHub ZIP archives available; local ZIP download blocked by DNS.

## v1.8.0 — Release Candidate 2 (unpublished)
- 2026-11-29, release-v1.8.0, bb925876f2367fcdecc6943490eb2485838919f5; production Build 1, non-forced.
- Reuse Reports BETA warning style in Level Up Calculator; link to preselected XP data correction report. Back returns to originating dialog.
- Both scripts compile; six mocked navigation checks pass. Only index.html differs from RC1; actual device and delivery tests pending. Main unchanged.

## v1.8.0 — Release Candidate 3 (unpublished)
- 30e32b64176911bfd2f7cc1cd0266891dfe274cd: shortened Level Up Calculator BETA guidance and link label; scripts unchanged from RC2. Build 1 retained.

## v1.8.0 — Release Candidate 4 (unpublished)
- 544e478b2c5fc615c24b7f8ff2be29a6e986ca02: added permanent Report incorrect XP link to footer guidance; both links share handler and tolerate absence of beta link. Syntax and two mocked link tests passed.

## v1.8.0 — Build 1 (production commit)
- 2026-11-29: published approved RC4 tree to main as 5989459aef218066fd5712f342d34f7fa4e5c24e, commit message "v1.8.0 - Level Up Calculator (BETA)". Non-forced release; previous version retained. GitHub Pages deployment and actual user-device upgrade/offline/report delivery verification pending.

## v1.8.0 — Build 2 (forced hotfix)
- 21de8d356c13e2b91a4d8c6e2236d1d2c318292c: shift standalone iOS portrait main screen up 20 CSS px, add equal bottom spacing; preserve internal layout and landscape. Same version, silent hotfix, no new What's New. Main verified; Pages and device verification pending.

### Build 2 follow-up
- User confirms portrait alignment corrected. Known cosmetic issue: Settings shows Build 1 although internal build and service worker are Build 2. Deferred to next planned release by user agreement; no separate deployment.


## v1.8.1 — Build 1 (TEST), 2026-11-29
- Base: v1.8.0 Build 2 production 21de8d356c13e2b91a4d8c6e2236d1d2c318292c; test commit d0d7e6cd262f9b600f766a80583a6bc40c2861e2.
- Optional Do not prompt switch, automatic normal release installation on background-to-foreground return with interaction/dialog/offline guards; backup/feature discovery support.
- Dynamic header version and Settings version/build labels; aligned app and worker metadata; updated Help/privacy and draft release notes.
- 17 isolated behavior/backup checks, two label checks, three script syntax checks passed. Githack preview has worker installation and report submission disabled; actual device and real PWA upgrade pending. Main unchanged.


## v1.8.1 — Build 2 (TEST), 2026-11-29
- f45fdcc32f75d5881111cc02e4a25f084b633aef: Clear Do not prompt when master disabled, require fresh opt-in, normalize local/backup settings. 9 isolated checks and syntax passed. Main unchanged; device retest pending.


## v1.8.1 — Build 3 (TEST), 2026-11-29
- b394167e1b79f56f163caecc58d551b69203c70a: Automatic update checks terminology in Settings, onboarding, Help/privacy and current release note; no behavior changes. Script syntax and metadata checks passed; main unchanged.


## v1.8.1 — RC1 (unpublished), 2026-11-29 · 17:35 CET
- Candidate f7d07364100a44c84080d40e13920ed4956500d4, production Build 1, nonforced; approved TEST Build 3 behavior preserved.
- Production SEO, worker and reporting restored; release note timestamp finalized. 21 release checks and 3 syntax checks passed. Previous live Build 2 archived; main unchanged. ZIP backup and final approval pending.


## v1.8.1 — Build 1 (production), 2026-11-29
- Explicitly approved and published to main at 0dbf93402de435c9326be18e5a33c37371b160c7, exact approved RC1 tree; nonforced update.
- Pages deployment in_progress; production source verified. User confirmed backups saved; live device checks pending.


## v1.8.2 — Skip button visual preview, 2026-11-29
- 7a5170cc33360a73c5d24309dfedc637bdd8d939: separate full-app layout preview, 5:1 update/Skip update row, isolated storage/manifest, simulated actions only. No actual onboarding or release skipping logic changed. Main unchanged; iPhone 13 mini review pending.


## v1.8.2 — Build 1 (TEST), 2026-11-29
- ad155e08731708d295b4553659d89a21c178bc37: three initial update choices, Skip button and persistent per-version skip, manual override/new version reoffer, backup and Help updates. Simulated future release via preview only; 19 isolated checks and three syntax checks passed. Main unchanged.


## v1.8.2 — Build 1 (production), 29 Nov 2026 · 18:14 CET
Commit: da31b55c80c76d34906534520b9b71e6800f6735 — v1.8.2 - Update preferences and skip
- New three-mode initial update preferences; existing choices preserved.
- Prompted update offer: 5:1 blue update and neutral Skip; version-specific persistent skip, manual override and newer release reoffer.
- Backup, help, privacy and release notes aligned; nonforced, existing hotfix and database behavior preserved.
- Exact RC1 production tree published to main, Pages status pending; 22 release checks, 3 syntax checks and prior 19 functional checks passed.


## v1.8.3 — Build 1 (TEST), 2026-11-29
- 291b9fb2167d1bfe48fe75838bee3160f4c8488e: hide blue update offer in silent mode, synchronize preference changes, serialize worker refreshes and wait for registration/check on return. 22 mocked controller checks and 3 syntax checks passed; simulated preview and no production changes. Proposed release commit: v1.8.3 - Silent automatic updates.


## v1.8.3 — Build 1 (production), 29 Nov 2026 · 19:48 CET
Commit: 7e2be1a75ee3935d016b73cf1e384fc589e8f9cf — v1.8.3 - Silent automatic updates
- Hide update offer in automatic mode, improve synchronization of worker refresh and return checks, preserve manual/prompted/skip behavior.
- Exact RC1 published, nonforced; 22 mocked functional, 24 release and 3 syntax checks passed. Real unattended iOS update remains to be verified.


## v1.8.4 — Build 1 (production), 29 Nov 2026 · 20:45 CET
Commit: 1aa271e7c0528def6f93bd50168118167ba654ef — v1.8.4 - Prompted update verification
- Version-only maintenance release for prompted update verification. No functional or interface changes. Nonforced. Next unchanged-code release 1.8.5 reserved for silent update verification, after user confirms first test.


## v1.8.5 — Build 1 (production), 29 Nov 2026 · 20:50 CET
Commit: eb288a5b3071e7f4275f88b1251ca932485697bf — v1.8.5 - Skip update verification
- Version-only maintenance release for Skip testing. No functional or interface changes. Nonforced. Next unchanged-code release 1.8.6 reserved for silent update verification, after user confirms Skip and device preferences.


## v1.8.6 — Build 1 (production), 29 Nov 2026
Commit: 4c4561afe89816656d9853046be878b68721a025 — v1.8.6 - Skip persistence verification
- Metadata-only, nonforced release to test Skip from v1.8.5. User confirmed prompted mode before publication. No functional or interface changes. v1.8.7 reserved for testing newer-version offer after skip, pending user confirmation.


## v1.8.7 — Build 1 (production), 29 Nov 2026
Commit: 5aa443eb1304855408b0aa48c9abf293edcb49bb — v1.8.7 - Newer update verification
- Metadata-only, nonforced release to verify newer-version offer after skipping v1.8.6. Prior Skip persistence checklist completed by user. No functional or interface changes. Await final device result.


## v1.8.3 Build 2 — rollback RC1 (not yet published)
2026-11-29: 17ea6296f9fcfad3189b52ba5336b9fb2abab936. Restore original significant release and Update log, targeted silent rollback for 1.8.4–1.8.7, preserve older user preferences and data. Prior live update verification checklist completed. 28 simulated checks, 15 static checks, 3 syntax checks passed. Proposed commit message: v1.8.3 B2 - Retire test releases. Retain test release history internally; retire their version numbers permanently. Main unchanged.


## v1.8.3 Build 2 — rollback RC2 (not published)
23f56778023b53d3f8fa96bc7b829aa9f66d7579: adapt rollback for reuse of public version numbers, next real 1.8.4 Build 1. Generation-aware legacy skip migration, worker offer discrimination and cache isolation. No user-visible feature changes. 20 client checks, 25 worker simulation checks and cache isolation checks passed. Actual device behavior pending. Supersedes RC1.

## v1.9.3 — Android Update Fix (production candidate, unpublished)
- 6 Dec 2026: approved B2 test commit `5b7922ea5f3cc0a0f3c8b5096dda93f3ef46cc32`; B3 candidate `7b0e10bae7b9eca930c9c6055ba569e14b04ef82`, branch `release-v1.9.3`. Commit message: v1.9.3 - Android update fix.
- Android-only early viewport cap and bounded layout reconciliation after reload; no extra reload, iOS changes, new I-number, update protocol changes or storage changes. What's New: Back in view! Removed temporary test facilities.
- B2 physical tests 11/11: Nord 5 6/6, iPhone 18 Pro 5/5. B3 preparation checks 59/59. Actual update validation and Pixel 9 deferred to production by user agreement. Normal nonforced maintenance update; B15 remains 2/10.
- Main unchanged; ZIP verification and explicit publication approval pending.

## v1.9.3 — Build 3 (public publication), 6 December 2026
- User explicitly approved; exact candidate `7b0e10bae7b9eca930c9c6055ba569e14b04ef82` fast-forwarded to main. Normal, nonforced maintenance update; no new code changes. Pages run 47691825059: in_progress/pending at 2026-12-06T19:30:15Z.
- Verified B2 and B3 ZIPs delivered before approval; public archive is identical B3 ZIP. Actual Android upgrade on Nord 5 and Pixel 9 and production regression validation pending. B15 remains 2/10.

### v1.9.3 Build 3 – production validation complete
- 6 Dec 2026: Pages deployment 47691825059 completed successfully at 20:30:48 CET.
- User confirmed production tests 5/5: actual update and What's New, Android footer correction on both OnePlus Nord 5 and Google Pixel 9 after real update and Menu close, existing user data retained, offline use works. No unconfirmed checks or remarks.
- Release and archiving administratively closed. B15 remains 2/10; maintenance fix, no functional update counted.


### v1.9.4 Build 1 – Effective Changes (TEST), 6 December 2026
- User authorized I01/I07 implementation including Attacking color inversion. Commit `f36a1e54fe643a645acd258e1a2a197d37b8eae9`, isolated branch `test-v1.9.4-effective-changes`, [preview](https://raw.githack.com/StefVB92/iv-calculator/f36a1e54fe643a645acd258e1a2a197d37b8eae9/index.html). Only index.html/sw.js changed. Main unchanged.
- Added standalone type tester, independent announcement read indicators, protected schema 6 migration; backup schema 4 unchanged. Full reset clears read status, restore preserves local read state. Test-only fixtures for minor/major edits. 4,019 preflight assertions and 17 additional simulated popup/lifecycle checks passed. Physical validation pending. B15 2/10; no release or ZIP approval, no TinyFish/Work.


### v1.9.4 Build 2 – Effective Changes (production candidate), 7 December 2026
- Candidate `05ffad97def64a37a4242a182a9ed869d5e94673`; approved B1 `f36a1e54fe643a645acd258e1a2a197d37b8eae9`. Clean production build includes approved Quick Tour and Help updates, one new type tester tour step and favorites descriptions; Service Announcements excluded from tour. Resume migration protects saved tour progress. D07 cleanup, no functional UI changes. 113/113 preparation checks; 33 tracked files compared. ZIP verification pending due to runtime DNS. No public release, main unchanged, B15 2/10.


### v1.9.4 Build 2 – public publication (7 December 2026)
User explicitly confirmed receipt of the verified ZIP backups and authorized public publication. Main fast-forwarded without force from v1.9.3 B3 `7b0e10bae7b9eca930c9c6055ba569e14b04ef82` to exact approved v1.9.4 B2 candidate `05ffad97def64a37a4242a182a9ed869d5e94673`, tree `6940a9e72ce9d1338744e10bd26ddf6ef0e6b624`. No new app changes or commit created. Main and both source blobs rechecked; HTML and SW both version 1.9.4 build 2. Regular update, FORCED=false, release generation 1. Build time 13:16 CET, Pages run initiated 13:22:57 CET; [GitHub Pages run 47819488624](https://github.com/StefVB92/iv-calculator/actions/runs/47819488624) completed/success at 13:23:35 CET. Public URL https://stefvb92.github.io/iv-calculator/. Deployment confirmed successful; direct device/browser operation not yet tested. I01/I07 publicly deployed; functional acceptance previously recorded, production validation remains pending. B15 cumulative audit counter now 3/10. Public archive is the exact already verified and delivered IV-Calculator-v1.9.4-Build-2.zip (360367 bytes, SHA-256 `83cfb1653d8b22d76cfed66d10647c463eeb232c91ec3b17b1d0d4904a06f131`); user confirms receipt, no repeat download. No live announcement publication or changes to announcement feed. No TinyFish/Work. Pending targeted production checks: update/What's New, existing settings/history/favorites, offline PWA restart, Quick Tour/Help content, iPhone 13 mini, OnePlus Nord 5 and Google Pixel 9 (footer after update), live service announcements subject to separate explicit approval of content, timing, audience and cleanup. No additional physical testbuild.


### Live Service Announcement test – results and cleanup (7 December 2026)
User confirmed live initial information popup, minor edited content blue unread dot, reading the log entry (user's brief OK after request to check disappearance/persistence; no separate detailed restart confirmation), important revision 2 reoffer (user OK and noted revision number not visible), and explicitly confirmed clear Ended label. No reported failures. The same temporary iOS v1.9.4-only announcement was edited without revision increment at `feeac7dc01b890f41aa1c8ee8c31dc83dd72f2fe`, raised to revision 2 at `482df4bacb0b353d8f941360940f1e158ebd8601`, ended without changing text at `7634d9ec1101ecfac98e9d1a8d67cfb8f4854f24`, then removed from the feed at `28bdaffb558fc35fb3ce648bd5d510e3dd37732c`. Main and empty schema-1 feed read back successfully. Complete main tree restored exactly to approved v1.9.4 B2 tree `6940a9e72ce9d1338744e10bd26ddf6ef0e6b624`; no app files altered, no build increment, no new archive required, historical commits retained. Cleanup Pages run 47828686954 status in_progress/pending at verification. Actual device log disappearance not yet confirmed. Revision convention accepted: original text revision 1 without prefix; minor edits keep revision and may show unread dot without reoffer after acknowledgement; substantive reoffers increment revision; start the message text with (Rev. 2), (Rev. 3), etc. from revision 2 onward, no separate badge or title label. Minor edits within higher revisions retain current prefix. Apply in future feed text, not an app code change. Live I07 core scenarios accepted; no new tests for warning/update recommendation or Android live behavior claimed. B15 remains 3/10; three other device tests remain unconfirmed without follow-up unless user reports; Quick Tour I09 refinement remains queued for next approved update. No TinyFish/Work.

## v1.9.5 Build 1 — superseded TEST status (8 December 2026)

v1.9.5 Build 1 – Beyond the Calculator (TEST, 8 December 2026). Scope: I05 splash screen (1.5 s, 30 min inactivity), I08 15 local hidden discoveries including 10 unchanged SVG regional icons, I09 follow-up (History capacity visible whenever the actual Quick Tour is opened, current selection retained), I13 Development Timeline (online-only, Update Log, inherited appearance, return and retry), B20 maintenance rule registered in leading Revision 2 (98 agreements). User authorized continuation from prior screenshot; previous 45/45 timeline integration checks carried forward, not repeated. Build code commit `e8034a7eb0e80e77de90d0b0cd7902714b3c4342`; timeline-only B20 maintenance commit `cd51e5823312481c2cf804004857988087d34f6d` (161 events, previous 160 unchanged). Test branch `test-v1.9.5-beyond-calculator`; [commit-pinned preview](https://raw.githack.com/StefVB92/iv-calculator/cd51e5823312481c2cf804004857988087d34f6d/index.html). New readback checks: 1025/1025 actual reducer calculation transitions, 56/56 other reducer/source/metadata/syntax/integration assertions; total 1081/1081. Original source was recovered; original composite PNG not recovered, existing SVG art byte-identical. Test-only storage namespace beyond-test-b1; worker registration/confirmation and report sending disabled; noindex; separate fixture user records for ?achievement-test=regions (1024 synthetic calculations, nine prior regional discoveries) and ?achievement-test=fallback (simulated original logo fallback). Remove all test-only fixtures and guards under D07 before production. No physical/browser execution or installed PWA/offline/service-worker acceptance claimed; runtime cannot resolve github.com for local clone. No Work/TinyFish, no public deployment, no change to main `28bdaffb558fc35fb3ce648bd5d510e3dd37732c` (public v1.9.4 B2), B15 3/10, no release/archive approval. Previous v1.9.4 unconfirmed device tests remain deferred as agreed. Next: targeted user practical tests, then approval and release preparation according to D07/D08/E14.

## v1.9.5 Build 2 — superseded TEST status (8 December 2026)

v1.9.5 Build 2 – Beyond the Calculator (TEST, 8 December 2026). User reported generally good Build 1 tests except nonworking splash and Perfect Explosion animations; unlock toast lacked artwork and should appear at the top. First fallback test showed achievement notice but not old logo; second opening displayed old logo. No formal new aggregate physical pass score claimed because feedback corrects earlier checklist. User requested an alternate Back to the Roots trigger: 59 rapid header-logo taps (Arcanine Pokédex number). Implementation: frame-driven SVG splash starts from a rendering frame, 1.5 s animation with original artwork preloaded, reduced-motion respected; startup preference/onboarding prompts wait for splash completion, background/modal safety maintained; fallback eligibility only after visible frame progression. Pixel bomb uses DOM SVG/particles instead of canvas, preserves original pixel art, frame-based timing and reduced motion. Top safe-area toast displays the corresponding achievement artwork beside each name; manual popover where supported, older-browser dialog fallback. Hidden logo tap sequence resets after a gap >1 s; at tap 59 hides header logo without reflow, displays old logo and uses existing achievement event (no new ID), restores header on reopening/return from background; no public hint. B2 isolated storage and both existing fixture links retained with fresh namespace; worker registration/confirmation and report sending disabled; noindex. No production changes. Code commit `4a4d2e59b2751102381ebbeb60026d7a8f10ab43`; timeline-only B20 commit `b6b6e36a95d3c69a8dda9778b8acb85549257b00`, 162 events with original 161 unchanged; [pinned preview](https://raw.githack.com/StefVB92/iv-calculator/b6b6e36a95d3c69a8dda9778b8acb85549257b00/index.html). Final source readback: 104/104 targeted syntax, simulated splash frame/lifecycle, tap-sequence, bomb-frame and structural/regression assertions. Actual visual rendering and iPhone/PWA/offline operation not independently verified. All ten region SVGs, achievement registry/reducer, Quick Tour capacity and timeline communication unchanged. Prior Build 1 retained; targeted retest only, no full repetition or public release approval. Main remains public v1.9.4 B2; B15 3/10; no Work/TinyFish. D07 cleanup and release verification remain mandatory.

## v1.9.5 Build 3 — superseded TEST status (8 December 2026)

v1.9.5 Build 3 – Beyond the Calculator (TEST, 8 December 2026). Build 2 user reported 5/9 passed, 3 failed, 1 not confirmed. Clarification: splash static logo and bomb explosion without fall match enabled iOS Reduce Motion; user confirmed setting enabled and accepted animation behavior. These are resolved by explanation, not independently retested with motion enabled. Top unlock toast/artwork, replay, first fallback splash, and Paldea artwork passed; 59-tap trigger failed, restoration not confirmed, old logo did not persist on main screen in fallback. User approved shared fallback design, including no broken Safari question mark. B3 replaces independent embedded current splash PNG with common external icon-192.png for normal final splash and main; SVG assembly unchanged, old PNG kept once inline as independent reserve, header uses same loaded image source as background (no native broken-image icon, original layout preserved). Real/current image failure selects old logo on both screens; animation failure recovers to old splash only, leaving valid main logo intact; old logo shown qualifies for existing Back to the Roots achievement, not merely a failed request. Manual trigger uses direct stationary single-touch events (N29 capture guard previously suppressed synthetic clicks on nonbutton logos); desktop click fallback and duplicate suppression; 59 taps, maximum 1 s gap, no zoom guard change, old logo replaces current until foreground/reopen, then retries current source if needed. No new achievement ID or public hints. TEST ONLY: separate B3 storage, fallback simulates failed shared image, splash-failure simulates animation exception, regions retained. Worker registration/confirmation and report sending disabled; noindex. Code commit `72531ce98760423b31e3da7e102099d78df01fdb`; timeline-only B20 commit `f68f8d01b7f5e13f65766be68185d7b323c5e885`, 163 events, previous 162 retained. [Pinned preview](https://raw.githack.com/StefVB92/iv-calculator/f68f8d01b7f5e13f65766be68185d7b323c5e885/index.html). Final code readback: 102/102 targeted syntax, mocked DOM/image-load/animation frame and touch-event checks; source comparisons preserve region art, achievement reducer, bomb code, N29 guard, tour capacity and timeline communication. Real Safari rendering, actual current image failure during production update, installed/offline PWA behavior remain unverified. No Work/TinyFish, no public deployment, no change to main, B15 3/10; D07 cleanup and release preparation still required.

## v1.9.5 Build 4 — superseded TEST status (8 December 2026)

v1.9.5 Build 4 – Beyond the Calculator (TEST, 8 December 2026). User reported Build 3 targeted practical checklist 7/7 passed, confirming shared logo fallback, direct 59 taps, return to current logo, separate splash fault and no broken-image glyph. User requested an extra short “Oops” explanation under the achievement unlock card only when the original logo was shown due to a fault. Build 4 keeps the first visible fallback reason for the session, propagates it only after committed achievement discovery, and shows the separate small note below the existing card only for newly unlocked Back to the Roots after logo-error or splash-error. Text: “Oops! The current logo couldn’t load, so we brought back the original.” / “Oops! The splash screen couldn’t finish, so we brought back the original logo.” Fault explanation toast lasts 5 s; manual 59-tap and all other normal toasts remain 3.2 s, no hints. No persistent schema or reducer changes; logo recovery and gestures preserved. User reports conversation checklist text areas erase text while typing and interfere with submission; omit note fields from future checklists, receive remarks separately in chat. Code commit `01b149a432aebd4aba5e1a4869b55f87518b192f`; timeline-only B20 commit `1f7d6f1673b81c4d10b6473ebc571d4b4441ab33`, 164 events, prior 163 retained, no hidden achievement details added to timeline. [Pinned preview](https://raw.githack.com/StefVB92/iv-calculator/1f7d6f1673b81c4d10b6473ebc571d4b4441ab33/index.html). 40/40 targeted technical assertions: 24 syntax/source/reason-selection preflight and 16 readback simulated DOM/toast/cause/durable notification checks. Visual rendering of extra line not yet physically confirmed. Separate B4 storage, existing fixture links, SW registration/confirmation and report disabled, noindex; D07 cleanup required. No Work/TinyFish, no public deployment, B15 3/10, main unchanged v1.9.4 B2. Retest only note shown on logo and splash fault, no note for 59 taps, with previous accepted functionality carried forward.

## v1.9.5 Build 5 — superseded TEST status (8 December 2026)

v1.9.5 Build 5 – Beyond the Calculator (TEST, 8 December 2026). User relayed Lotte’s suggestion to leave completed normal splash logo on screen a little longer, explicitly retaining original fallback duration. Implemented 2000 ms normal total (previously 1500 ms), unchanged assembly and final logo at 900 ms, hold until 1700 ms then original 300 ms fade; both failed-image splash and animation-failure recovery remain 1500 ms. Reduce Motion respected; no modification to other approved behavior. Build 4 fault-specific Oops notes unchanged and their practical tests still pending, not assumed passed. 37/37 targeted technical assertions: 18 syntax/source comparison/metadata preflight plus 19 readback simulated frame and recovery timing checks. Actual visual timing on user device not independently verified. B5 isolated test namespace and fixtures retained; worker registration/confirmation/report disabled, noindex; D07 cleanup required. Code commit `c51cc653188035946df467848294b0131f83a085`; timeline-only B20 commit `7b31b0e5659cda51664f2413c080439878c66626`, 165 events (previous 164 retained). [Pinned preview](https://raw.githack.com/StefVB92/iv-calculator/7b31b0e5659cda51664f2413c080439878c66626/index.html). Final practical test: normal duration, unchanged fallback durations, Build 4 Oops notes on both faults and no note for manual discovery. No note fields in checklists. No Work/TinyFish, no public deployment, B15 3/10, main unchanged v1.9.4 B2.

## v1.9.5 Build 6 — superseded TEST status (8 December 2026)

v1.9.5 Build 6 – Beyond the Calculator (TEST, 8 December 2026). User reported Build 5 targeted end test 5/5 passed, including Build 4 fault-specific Oops notes and no note for manual discovery. User requested extra hold for the failed-image splash too, because branding/version appeared just before dismissal. Normal and failed-image splash now both use 2000 ms total, branding/version fully visible by 900 ms, hold until 1700 ms then original 300 ms fade; animation-failure recovery remains 1500 ms. Reduce Motion respected; no other functional changes. 43/43 technical assertions: 18 syntax/source comparison/metadata preflight plus 25 readback simulated frame and recovery timing checks. Actual visual timing on user device not independently verified. B6 isolated test namespace and fixtures retained; worker registration/confirmation/report disabled, noindex; D07 cleanup required. Code commit `47716f36ee1f0401329d7d6784ec851a9ba72757`; timeline-only B20 commit `4dd65b62aa986cb776b88a82ff167b7bb80d7438`, 166 events (previous 165 retained). [Pinned preview](https://raw.githack.com/StefVB92/iv-calculator/4dd65b62aa986cb776b88a82ff167b7bb80d7438/index.html). Only targeted failed-image timing confirmation needed; earlier passed tests retained. No Work/TinyFish, no public deployment, B15 3/10, main unchanged v1.9.4 B2.

## v1.9.5 Build 7 — prior TEST preparation (8 December 2026)

v1.9.5 Build 7 – Beyond the Calculator (TEST, 8 December 2026). User superseded the Build 6 timing refinement with explicit instruction to make all splash variants 2.5 seconds. Normal and failed-image splash now both use 2500 ms total (full branding by 900 ms, hold until 2200 ms, original 300 ms fade); animation-failure recovery displays old logo for 2500 ms from recovery. Animation speed, Reduce Motion, Oops messages and all previously approved functional behavior unchanged. Build 5 practical tests 5/5 remain accepted; Build 6 was superseded before separate practical confirmation. 35/35 targeted technical assertions: 9 syntax/exact-diff/isolation checks plus 26 readback simulated frame/recovery timing checks. Actual visual timing on user device not independently verified. B7 isolated namespace, existing fixture links, SW registration/confirmation/report disabled, noindex; D07 cleanup required. Code commit `6219e082f50325405c047c34ad9698d1c8836517`; timeline-only B20 commit `b6f2b1c4a7c0a7491fbfe3830aace3e45f043df7`, 167 events (previous 166 retained). [Pinned preview](https://raw.githack.com/StefVB92/iv-calculator/b6f2b1c4a7c0a7491fbfe3830aace3e45f043df7/index.html). Only three splash timing confirmations needed before release preparation; no note field in checklist. No Work/TinyFish, no public deployment, B15 3/10, main unchanged v1.9.4 B2.

## v1.9.5 Build 7 — functional acceptance and approved release overview

v1.9.5 Build 7 – functional acceptance and proposed release overview (8 December 2026). User reported 3/3 timing tests passed (“3/3 moving on”); Build 7 functionally accepted, earlier targeted practical acceptance carried forward: B3 7/7, B5 5/5, B7 3/3; Build 2 animation issue attributed to enabled Reduce Motion and accepted by user. No new full physical regression score, no actual production upgrade/offline validation claimed. Approved preview commit `b6f2b1c4a7c0a7491fbfe3830aace3e45f043df7`, code commit `6219e082f50325405c047c34ad9698d1c8836517`. Proposed production Build 8, regular, FORCED=false, release generation retained, actual build date/time to be established when creating candidate. Proposed public What's New title: “Beyond the Calculator”. Exact summary: “There's more to IV Calculator than meets the eye! Enjoy a brand-new animated welcome screen, explore the story behind the app with the Development Timeline and revisit your History preferences in the improved Quick Tour. And remember, there’s more to the IV Calculator than meets the eye…” User requested the closing hint explicitly. Confirmed from B7 source: migration to schema 7 initializes emptyAchievements() with calculations=0; prior History is not counted retroactively; subsequent calculation events count independently of History enablement. Production migration and backup preservation still to be verified during D07 preparation. Proposed public Update Log: “Introduced a new animated splash screen with improved logo recovery and reduced-motion support. Added an interactive Development Timeline, accessible from the Update Log, featuring historical milestones, release notes, filters and development statistics. Improved the Quick Tour to display your current History capacity whenever the tour is opened.” Proposed commit message: `v1.9.5 Beyond the Calculator`. Hidden discoveries excluded from public notes and timeline. Private scope I05/I08/I09 follow-up/I13, 15 discoveries, 2.5 s all splash variants, 30 min inactivity, shared external current logo and embedded original fallback, direct taps with existing N29 zoom guard unchanged. Git comparison main→B7: exactly index.html/sw.js modified, timeline/index.html and timeline/timeline-data.json added, no database changes or removed files. Main remains `28bdaffb558fc35fb3ce648bd5d510e3dd37732c` (v1.9.4 B2); comparison with archived published `05ffad97def64a37a4242a182a9ed869d5e94673` has no final file differences, existing verified previous release archive retained without redundant download. B15 remains 3/10; increment once only after accepted public update. Await explicit approval of release overview and clean candidate preparation, then D07/D08 technical checks and E14 archive verification, then separate explicit public deployment approval. No candidate created or public deployment authorized. No Work/TinyFish.

## v1.9.5 Build 8 — prior production candidate preparation

v1.9.5 Build 8 – Beyond the Calculator (production candidate, 8 December 2026). User explicitly approved amended release overview and clean production preparation, not publication. Approved B7 preview `b6f2b1c4a7c0a7491fbfe3830aace3e45f043df7`; candidate `e945bab539d4e3b09b1c1c90e38d5c39ca719c59`, tree `e896052bff61f2e361df58ff9229aa5d09c45c1f`, branch candidate-v1.9.5-production, direct parent current public main `28bdaffb558fc35fb3ce648bd5d510e3dd37732c` (v1.9.4 B2). Build time in app and Update Log 08 Dec 2026 · 22:15 CET; candidate Git commit 22:17:49 CET. Regular, FORCED=false, release generation 1. D07 removed all B7 fixture query switches, synthetic seeding, separate test storage prefixes, test-only messages/worker/report guards; restored main SEO and made standalone timeline indexable; approved artwork comment corrected. D08 approved styles, artwork, achievements, bomb, tap guard and functional behavior retained; shared production user-data key and write lock preserved. Exact approved What's New title and summary including final sentence “And remember, there’s more to the IV Calculator than meets the eye…” incorporated, public Update Log as approved. No hidden discovery details in public notes/timeline. Timeline updated B7 acceptance and candidate milestone, 168 events; actual public-release event and deployment date/commit to be added only following verified public deployment. No database changes, only index.html/sw.js modified, timeline/index.html and timeline/timeline-data.json added. Preflight 1099/1099 includes actual schema-6→7 migration of synthetic records across all four capacities and both History states; existing settings/history/favorites/tour/announcement data preserved, new achievement record empty despite 10,000 old grouped calculations; new identical calculations count separately regardless of History setting; 1025/1025 milestone transitions through actual recordHistory with History disabled and mocked successful transaction; clearing/trimming History and restoring older backup preserve progress, new backup restores progress, full reset resets it. Git readback 21/21, including all four exact blob SHAs, candidate parent, production flags, syntax, timeline and main unchanged. Additional 4103/4103 checks: 4096 actual calculator-expression combinations; prior expression unchanged; actual worker validBuildHTML accepts old/new correct releases and rejects wrong version/build/generation/truncated HTML. Total 5223/5223 targeted assertions, not a physical production-browser test or complete service-worker lifecycle simulation. Physical production upgrade/offline, portrait/landscape, themes and report submission not independently retested in candidate. D07/D08 source checks passed; E14 direct ZIP retrieval attempted for B7 and B8, DNS could not resolve codeload.github.com, no downloaded files. Both ZIPs still require bytes, CRC, exact Git tree, SHA-256, E13 renaming and delivery; user assistance needed only for these two archives. Previous v1.9.4 B2 ZIP already verified and delivered, no repeat download; current main compared to archived prior release, no final file differences. No Work/TinyFish, no deployment, B15 3/10, main unchanged. Do not open candidate via Githack, since production storage and worker are active. Await actual archive verification and separate explicit public deployment approval.

## v1.9.5 Build 8 — prepublication archive verification

v1.9.5 Build 7 TEST and Build 8 production candidate – E14 ZIP verification (8 December 2026). User supplied both commit-bound GitHub ZIPs. ZIP CRC, exact commit comment, all 35 files and recursively reconstructed full Git tree verified against GitHub commit/tree API metadata (35 blobs each, all mode 100644, not truncated). Both ZIPs have correct v1.9.5 BUILD in HTML/worker; B7 test isolation present, B8 test fixtures absent, FORCED=false and approved final What's New hint present. Timeline events B7 167, B8 168. Byte-identical copies with E13 filenames created and supplied in this conversation. User receipt/local storage of renamed copies not yet confirmed. B7: commit `b6f2b1c4a7c0a7491fbfe3830aace3e45f043df7`, tree `d7855e91f180c55a1a4b7c1b741c650fdeea8209`, IV-Calculator-v1.9.5-Build-7-Test.zip, 406101 bytes, SHA-256 `6e66edc43853930cd8eb9e3795f872beafe5ac20dd1dc802eafece3e0d73c872`, /mnt/data/IV-Calculator-v1.9.5-Build-7-Test.zip. B8: commit `e945bab539d4e3b09b1c1c90e38d5c39ca719c59`, tree `e896052bff61f2e361df58ff9229aa5d09c45c1f`, IV-Calculator-v1.9.5-Build-8.zip, 405728 bytes, SHA-256 `53bc0ed35c03223d98966b5aeed4bc681285067100eeba96993138c97a47c4b9`, /mnt/data/IV-Calculator-v1.9.5-Build-8.zip. Previous v1.9.4 B2 archive retained as already verified/delivered, no redundant download. Main rechecked unchanged `28bdaffb558fc35fb3ce648bd5d510e3dd37732c`; no app modification or deployment. All prepublication technical checks and E14 verification passed; separate explicit public deployment approval still required. B15 remains 3/10. Physical production upgrade/offline checks pending after deployment. No Work/TinyFish.

### v1.9.5 Build 8 – public deployment (8 December 2026)
v1.9.5 Build 8 – Beyond the Calculator (public deployment, 8 December 2026). User explicitly confirmed receipt of the verified ZIP backups and authorized public publication. Main fast-forwarded without force from v1.9.4 B2 `28bdaffb558fc35fb3ce648bd5d510e3dd37732c` to exact approved v1.9.5 B8 candidate `e945bab539d4e3b09b1c1c90e38d5c39ca719c59`, tree `e896052bff61f2e361df58ff9229aa5d09c45c1f`. No app modifications during promotion. Build time 22:15 CET; regular update, FORCED=false, release generation 1. [GitHub Pages run 48164959541](https://github.com/StefVB92/iv-calculator/actions/runs/48164959541) started 22:25:09 CET, completed/success 22:25:49 CET, exact approved release SHA. Public app https://stefvb92.github.io/iv-calculator/. 5223/5223 prior technical checks, E14 verified and delivered B7 and B8 ZIPs; user confirmed receipt. Public archive is the exact already delivered candidate ZIP IV-Calculator-v1.9.5-Build-8.zip (405728 bytes, SHA-256 `53bc0ed35c03223d98966b5aeed4bc681285067100eeba96993138c97a47c4b9`); no repeat download. B7 test ZIP (406101 bytes, SHA-256 `6e66edc43853930cd8eb9e3795f872beafe5ac20dd1dc802eafece3e0d73c872`) also received. B20 independent timeline maintenance after confirmed deployment: commit `5e5c2f56cb3e02578453768382987dedccca83dc` on main, exactly timeline/timeline-data.json modified, 169 events including public release event with verified deployment timestamp and exact original What's New; HTML and SW blob SHAs unchanged `41226a578b017c729a348cf432f30c2072fb99d4` and `c2caecf405e02f88966eff8419742da9cd13a88e`. Separate [timeline-only Pages run 48165168781](https://github.com/StefVB92/iv-calculator/actions/runs/48165168781) completed/success at 22:27:02 CET; app blobs unchanged. The public timeline has 169 events; real browser loading not independently verified. No hidden discovery details in public notes/timeline. The verified release archive remains the immutable app release commit, not a later independent timeline data revision. I05/I08/I09 follow-up/I13 publicly deployed; production practical acceptance still pending. B15 4/10 (one functional update). No Work/TinyFish. Targeted practical production tests: update/What's New, existing settings/history/favorites, splash/normal reopen, new valid calculation with History off and progress retention, Quick Tour capacity, online timeline from Update Log and return, offline installed calculator plus clear timeline offline state. Actual live client behavior and installed PWA migration not yet independently verified. Prior unconfirmed device tests are not chased per user instruction.

## v1.9.5 Build 8 – production practical acceptance and closure (8 December 2026)

On 8 December 2026, following the conversation limit, the user explicitly reconfirmed that the v1.9.5 Build 8 production practical tests were approved. The original item-by-item submission, exact numerical score and any separate remarks could not be recovered; do not invent them. Overall production practical acceptance is confirmed by the user, not independently tested in this conversation. The previously verified public deployment and delivered E14 archives remain valid. I05, I08, I09 follow-up and I13 are completed and accepted; v1.9.5 is administratively closed. B15 remains 4/10 functional updates (no second increment). No additional tests, ZIP downloads, app changes or deployment required. The existing public B20 release milestone already records the release; this is administrative confirmation only. Next scope to be selected under B17–B19.
