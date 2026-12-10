# Project decisions and working agreements

> Historical decision log (29 November 2026); preserved for context. [Revision 2](IV-Calculator-Projectdocumentatie-Revisie-2.md) is the current leading documentation. Later decisions (e.g. D41 supersedes the no-reuse part of D40) and verified current audit state take precedence. No historical entry is silently rewritten.

Status vocabulary: confirmed = explicitly agreed; observed = present in inspected code; proposed = not yet fully approved/implemented; recovered = earlier conversation context, verify if consequential.

## D01 — Product and UI
Preserve existing branding, English UI, compact controls and accessible layout. Avoid unrelated redesigns.
Recovered landscape decisions: Menu placement and relative Output/Calculate sizes were iterated; verify final code and user-approved layout rather than relying on early mockups. Menu color should match number keys where applicable. Settings order: PvP Assistant above Appearance (agreed). New feature prompts should not re-prompt users who already found/configured the setting.

## D02 — IV and settings
Confirmed: nickname format is rounded IV percentage followed by the three circled IV values, e.g. 78⑭⑩⑪. Keep existing calculation/output behavior.
Preserve existing history, reset options, settings defaults and backup/restore behavior. Inspect actual code for migrations before changing.
Verify prior explicit approval flow for app installation; do not silently force updates. User chooses whether automatic update checks are enabled.

## D03 — PvP and raids
Preserve PvP Assistant, Rank 1 Detection, PvP IV Search, Raid Assistant and Perfect Raid CP. Verify exact mechanics and existing settings before modifying. Keep Pokémon database available offline; avoid relying on external live APIs per calculation.

## D04 — XP calculator
Confirmed: Simple + Extended views; switch styled like PvP Assistant switch and placed below explanatory text. Simple contains selected frequent actions; Extended contains full list. Exact sets currently encoded in LEVEL_SIMPLE and LEVEL_ACTIONS in Build 6; do not silently change them.
Unconfirmed XP: display most likely estimate with a compact Unconfirmed tag directly beside XP (not on a separate line; avoid growing the row). Build 6 uses approximate result indicators. Do not label speculative values confirmed.
Confirmed: one global automatic-update switch covers app, IV database and XP database; when off, IV and XP share one manual update button. Keep manual app update separate. Proposal shown: hide manual buttons when auto on. User asked to implement/show in test build. Not committed yet.
Proposed technical details: separate versioned XP JSON, trusted machine-readable source, offline cache, independent successful update dates, validation and independent failure handling. Exact sources, schema, conflict resolution and migration still open. Never auto-remove Unconfirmed without reliable confirmation.

## D05 — Test and release workflow
Confirmed: separate test branch and commit-pinned rawcdn.githack.com link. User tests actual build (not a mockup unless explicitly requested). Test build numbers increment without casually changing release version. Only publish production after explicit user approval; do not change unrelated UI between approved test and release.
Recommended release checklist (confirm historical conventions before publishing): identify approved test commit; archive previous version; keep ZIP backup; set version/build/release notes and What's New; remove test-only markers and safeguards as appropriate; sync app, service worker and relevant update metadata; preserve existing settings, history, calculations, backup/restore, offline and reporting behavior; check syntax, regressions, storage/migration, offline, portrait/landscape, update behavior. Preserve existing SEO, production canonical and noindex on test pages. Never force user update.
Documentation on project-docs branch updated with every meaningful decision/build. Record exact test URL and verified vs unverified status. No secrets in public docs.

## D06 — Outstanding decisions
- How to migrate legacy users who chose different values for app and database automatic updates.
- Reliable XP data source(s), verification criteria, refresh cadence and schema; avoid replacing user-visible data on a failed or partial fetch.
- Exact final app-update behavior under the unified switch if it conflicts with prior explicit install approval.
- Any additional undocumented conventions from the older conversations; ask when consequential, do not invent.

## D07 — What's New copy
Confirmed 2026-11-29: Keep What's New concise, with an engaging English title and a short introductory paragraph (guideline: two to three short sentences at most). Omit the feature bullet list; detailed changes belong in the changelog. Example copy is illustrative, not approved final release copy.

## D08 — Feature discovery and skipped updates
Confirmed/recovered 2026-11-29: Feature introductions are preference-based, not version-based. What's New for regular updates offers enable/disable choices for newly introduced optional features. Skipped updates must offer previously introduced features for which no conscious choice exists, through the missed-features discovery window (exact displayed title/layout to verify in current source; user refers to 'What have you missed?', earlier discussion also used 'Discover your new features'). Never re-prompt a feature consciously enabled or disabled, including when user independently discovered/configured its setting. Dismissal without a choice leaves it eligible for later discovery. Preserve existing preferences; store choice status locally and include it in Backup & Restore. Existing optional settings can use the same introduction system; update preference already has its own prompt. Regular app releases require user acceptance, not forced installation; necessary hotfixes may be forced, silent and without What's New, subject to explicit release decision. This supersedes blanket 'never force user update' wording for approved hotfixes only. Exact eligibility, copy and existing layout must be verified in source rather than inventing additional toggleable features.

### D08 clarification — scope of feature choices
Confirmed 2026-11-29: What's New and missed-feature enable/disable choices apply specifically to newly introduced optional on/off settings in Settings, not to every new app feature. Choices directly control the corresponding setting. A menu tool, database, layout improvement or bug fix without such a setting does not receive an enable/disable prompt. Keep existing special onboarding/update-preference handling. Examples in chat are illustrative, not new requirements to add toggles.

## D09 — Visual design continuity
Confirmed 2026-11-29: The existing approved app design is the visual reference for all future builds. Preserve colors, typography, icons, corner radii, controls, spacing, sizing, alignment, light/dark/system appearance, portrait/landscape behavior, menus, settings, dialogs, What's New and missed-feature discovery. Inspect and reuse existing CSS/components and the latest approved implementation rather than recreating the design from conversational mockups. New features must fit the established visual language. Do not redesign unrelated elements or change existing layout without first discussing and obtaining user agreement. Check both orientations and appearance modes when relevant. Chat mockups are illustrative, not authoritative design specifications.

## D10 — Manual update controls always available
Confirmed 2026-11-29: Supersedes earlier proposals to hide manual update buttons when Automatic updates is on. Both the manual app-update action and the shared manual IV + XP database-update action must remain visible and usable regardless of the global Automatic updates switch. Manual checks bypass normal automatic check intervals, but retain validation, existing install approval and protections against concurrent requests. The global switch controls automatic behavior only.

## D11 — Migration of automatic update preferences
Confirmed 2026-11-29: Do not prompt existing users again when merging autoUpdates and autoDatabase into one global setting. If either previously saved preference is explicitly true, migrate to true; if both are explicitly false, migrate to false. Preserve the existing first-time preference onboarding for users who have not yet made a choice; inspect missing/null legacy values and existing initialization before implementing. Do not treat a default or absent preference as an explicit opt-in. Manual update buttons remain available in either state (D10).

## D12 — Commit messages
Confirmed 2026-11-29: Keep commit message subjects concise, preferably no more than 50 characters, including version/build identifiers and spaces. Use a short descriptive subject; put additional detail in the commit body or changelog if needed. Do not rewrite existing commit history just to shorten a message.

## D13 — Updates section layout
Confirmed 2026-11-29: One Updates section includes the global automatic updates switch, manual app update, version/build and update log, both database details/statuses and shared manual database update. No separate App updates or Database updates section headings or internal dividers. Keep the matching divider above Backup & Restore and preserve established controls and spacing.

## D14 — Settings action button alignment
Confirmed 2026-11-29: Use centered text (including existing inline icons) for Settings action buttons, consistent with the existing Update now button and other standard app actions. Keep explanatory text left-aligned and preserve menu/navigation alignment and existing styling.

## D15 — Settings dividers and update terminology
Confirmed 2026-11-29: Dividers separate Settings categories, not individual settings within the same category. Use Update app and Update databases as distinct centered action labels; keep help and onboarding wording consistent. Distinguish IV database and XP database explicitly in version and status text, including errors. Separate status messages chosen so one database's success or failure is identifiable.

## D16 — Compact update metadata
Confirmed 2026-11-29: Keep update details compact and consistent. Do not display redundant last-checked dates in Settings; retain internal diagnostic timestamps. Group version/build and database date/revision details with their respective action buttons; keep separate clear IV/XP success and error messages. Preserve existing visual language and avoid clutter. Build 13 layout awaits device review.

## D17 — Temporary database success messages
Confirmed 2026-11-29: Show successful IV and XP database check/update messages for five seconds, then clear independently. Keep error and other non-success statuses visible until replaced, and prevent old timers from clearing newer errors. Keep revision dates and numbers permanently visible; distinguish these source dates from the actual time a device last fetched data. Do not reintroduce the redundant checked date without agreement.

## D18 — XP beta fallback and community evidence
2026-11-29: User agrees it may be sensible to release XP as beta if reliable external sources cannot be established, after functional tests and explicit release approval. Keep estimated rewards visibly Unconfirmed. User reports 15,000 XP from Mega Clefable without paid event ticket; Fandom Raid Battle indexed result supports 15,000 (full page inaccessible). Official event announcement supports +5,000 ticket bonus, not base reward. Keep ordinary 5-star raids 10,000 XP. Build 15 tests BETA markers, XP data correction category and evidence guidance in existing issue form; reports are inputs for human review, never automatic confirmation. Verify report delivery and offline/cache behavior before release. XP upstream automatic publication remains unresolved.

## D19 — Consistent BETA labels
Confirmed 2026-11-29: Reuse Reports' existing BETA style rather than introducing a new badge design. Menu uses the existing reportMenuBeta inline small text and theme colors; dialog shares the original reportBeta badge CSS. Preserve the existing Reports appearance and use this pattern for future beta features.

## D20 — One BETA style and consistent Back navigation
2026-11-29: Supersedes D19. User wants one BETA label style, preferring the one next to Report an issue. Build 17 interprets this as the plain inline help-menu label (photos not visible in request), applies to menu and dialog headings. Every menu level except main menu gets Back immediately left of Close X; Back returns to actual parent, not always main menu. Preserve close behavior. Standalone onboarding and confirmation dialogs are not menu levels. Device review pending.

## D21 — Filled BETA badge and initial dialog focus
2026-11-29: User screenshots clarify D20: use the original Report an issue dialog BETA label with filled amber/brown background for all four occurrences, not the plain menu text. Shared betaBadge CSS uses original report colors in both themes. Back button should not be automatically highlighted on opening a topic. Focus the noninteractive heading initially; retain ordinary keyboard focus styling for interactive controls. Actual device verification pending.

## D22 — Final usability refinements
2026-11-29: Rank 1 league sections default collapsed, single-result sections open. Raid cards show small minimum CP below perfect CP, normal floor 10 and Shadow floor 6, with event exceptions noted. Do not display redundant automatic-off database status messages; retain error states. Divider between Appearance and Updates. Reset PvP IV check on leaving/reopening and with Reset on return, but retain intended Rank 1 detail prefill. Keep search input visible above landscape keyboard using visual viewport adaptation. Build 19 device review pending.

## D23 — Appearance description
2026-11-29: User approves other Build 19 changes; Appearance explanatory text belongs outside the radio selection frame, left-aligned with other Settings descriptions. Build 20 implements this without behavioral changes.

## D24 — Level Up beta notice and feedback shortcut
Confirmed 2026-11-29: Use the existing Reports warning-box style for Level Up Calculator beta guidance, including light/dark colors. Link Report an issue → XP data correction directly to the existing report form with category preselected. Preserve actual-parent Back navigation and entered level values. Targeted retest only for this change; no unrelated redesign.

## D25 — Release test workflow clarification
2026-11-29: User prefers existing commit-pinned Githack tests, followed by publication only after definitive approval. No separate staging, Python/local server or TinyFish. Real PWA upgrade/offline cannot be fully verified via commit-specific Githack URLs and remain live verification items; actual feedback delivery must be tested. Preserve release backup and approval policy.

## D26 — Concise XP beta guidance
2026-11-29: User requested a shorter warning paragraph; retain estimates disclosure, direct XP correction link, bonus/Lucky Egg and screenshot guidance, existing warning design and navigation.

## D27 — Permanent XP correction shortcut
2026-11-29: Keep a direct XP data correction feedback link in the Level Up Calculator footer guidance, independent of the temporary BETA warning. Both links use the same existing form, category preselection and parent navigation. Removing the BETA notice in a future release must not remove the footer link or its behavior.

## D28 — Portrait alignment hotfix
2026-11-29: User approved a 20px upward shift of the whole standalone iOS portrait main screen, with equal additional bottom padding, preserving control sizes and internal spacing, with or without the update button. Explicitly requested forced Build 2 deployment. No landscape changes.

## D29 — Version/build display synchronization
Confirmed 2026-11-29: No separate hotfix for the stale visible Build 1 label in v1.8.0 Build 2. At the next planned app release, render Settings #buildInfo directly from the canonical JavaScript VERSION and BUILD constants rather than maintaining a separate hardcoded string. Keep existing presentation. Add a release preflight check for consistency between visible version/build (including Settings and relevant test labels), internal constants, HTML build marker, and service worker metadata. Verify the actual rendered label in the Githack test and production after publishing. Preserve existing regular/forced update approval rules; do not deploy solely for this cosmetic issue.


## D30 — Optional unattended app installation
2026-11-29: User approved development in v1.8.1 (live base v1.8.0 Build 2). Do not prompt shown only under enabled Automatic updates, defaults off; install normal app releases automatically on actual return from background, not periodic checks or ordinary keyboard focus. Defer if dialogs open or user interacts before approval, offline or busy. Keep manual controls, normal What's New, backup migration and existing forced hotfix/database policy. Preserve opt-in when master off, but never act on it while master off (implementation choice, device review pending). New optional setting uses feature discovery when Automatic updates enabled. No publication without explicit approval.

## D31 — Canonical visible metadata
2026-11-29: Extend D29 to main screen brand version as well as Settings buildInfo. Both derived from VERSION/BUILD; check rendered labels, HTML build marker and sw.js together for release preflight. Test candidate is not a public release.


## D32 — Reset automatic installation opt-in
2026-11-29: Supersedes retention choice in D30. Turning Automatic updates off always clears Do not prompt; on re-enabling, user must explicitly enable Do not prompt again. Normalize inconsistent stored/imported settings; do not re-prompt a previously chosen feature solely due to reset. No other update behavior changes.


## D33 — Automatic update checks terminology
2026-11-29: Rename the master switch and current explanatory copy from Automatic updates to Automatic update checks, distinguishing checking from opt-in app installation (Do not prompt). Use concise approved Settings description; update onboarding and Help/privacy. Historical release notes remain unchanged. Internal settings keys and behavior unchanged.


## D34 — Proposed onboarding and skip update layout
2026-11-29: User proposes three initial update options (automatic installation, prompted updates/checks, manual); skip a specific regular version while preserving existing nonintrusive blue offer. Visual preference confirmed: 5/6 update, 1/6 neutral button labeled Skip update, may wrap. No extra modal; ignoring offer serves as later. Manual update still available; newer release should offer again; forced same-version hotfixes unaffected. Only visual preview authorized at this stage, no production changes; final functional details to confirm.


## D35 — Skip label and functional update modes
2026-11-29: User approved short label Skip, 5/6 blue and 1/6 neutral, after both device previews wrapped Skip update. Implement three initial modes; existing preferences migrate unchanged and no repeat prompt. Persist exact skipped regular version; manual update bypasses, newer version offered. In automatic mode, no Skip button; respect previously skipped exact version even after changing mode (implementation choice), still check for newer version. Initial mode choice counts as conscious Do not prompt selection. Forced hotfixes unaffected. Test before release; no live publication authorized.


## D36 — Commit information in update overviews
2026-11-29: User clarified that every update overview must include the commit message (subject), maximum 50 characters. For planned releases, label it as proposed; for committed releases, give the actual subject. Proposed v1.8.2 production message: `v1.8.2 - Update preferences and skip`. SHA/link may be provided separately when useful but is not what the user meant.


## D37 — Hide update offer in silent mode
2026-11-29: User reports blue update offer on iPhone 18 with Do not prompt enabled, manually installed v1.8.2 before automatic return test. Approved preparing v1.8.3 regular (not forced) release. Automatic mode must hide the entire blue/Skip offer, not just Skip; keep normal What's New after installation, install only on genuine return under existing safety conditions, no extra prompts. Preserve prior skips/manual override and prompted behavior. Implementation additionally serializes refreshes and awaits registration/in-flight checks to reduce timing races; real cause of missed auto-install not established. No publication yet.


## D38 — Sequential live update verification
2026-11-29: User requested two successive nonforced releases without functionality changes: 1.8.4 for Prompted updates, then 1.8.5 for Do not prompt. Keep code identical except required release metadata and maintenance release notes; publish 1.8.5 only after user confirms first test and enables Do not prompt on 1.8.4. No inference of automatic success merely from version being installed.


## D39 — Explicit readiness gate for update tests
2026-11-29: User narrowly disabled Do not prompt in time for v1.8.4, confirms Update and Skip appeared and requests double-check before publishing future update tests. Revised sequence: 1.8.5 skipped manually from 1.8.4 in prompted mode; 1.8.6 tested in silent mode from 1.8.4 with 1.8.5 skipped. Before 1.8.6 and future update-test releases, explicitly verify required installed version, relevant setting and user readiness prior to publication. Do not publish 1.8.6 until user confirms Skip test and Do not prompt enabled. No functional changes to these test releases.


## D40 — Retire update verification releases
2026-11-29: All prompted, automatic, skip persistence and newer-release update tests completed successfully on user's device. User requests silent return to last significant v1.8.3 and removal of metadata-only 1.8.4–1.8.7 from public Update log. Prepare v1.8.3 Build 2 forced special migration for precisely those four retired versions; stage assets first, restore selected version on worker activation, no interruption of open calculations, serve on next full navigation. Existing 1.8.3 uses standard same-version hotfix; older versions not forced across versions. No What's New/duplicate initial feature popup during rollback; keep local storage/history and choices. Retain Git history/archives, avoid force-push and never reuse retired version numbers. This exception is not a general forced-downgrade policy; future normal updates retain regular approval/opt-in rules. Actual device behavior remains to be verified; RC awaits final approval.


## D41 — Reuse version numbers after verification rollback
User explicitly wants public version sequence restored to 1.8.3, then normal v1.8.4 Build 1, as if the test releases never existed. Supersedes D40 permanent-number-retirement provision. Preserve Git history and archives internally. Differentiate legacy test worker and new real release by internal generation 1; migrate old skipped test-version preferences once, including old backup imports, and preserve future real skips. Separate caches and generation-aware selection protect real releases from accidental rollback. Future real v1.8.4 must keep generation metadata, verify skipped-version reoffer, and address clients that did not receive rollback before publication. No public test entries. RC2 23f56778023b53d3f8fa96bc7b829aa9f66d7579 not yet published.


### v1.9.4 Build 2 – production validation and Quick Tour refinement (7 December 2026)
User reports 5/8 production checks passed, 0 failed, 3 not confirmed: update and What's New, retention of History/Settings/favorites, Type Effectiveness Tester, updated Quick Tour/Help, and offline reopening of installed app all passed. iPhone 13 mini, OnePlus Nord 5 and Google Pixel 9 remain not confirmed; user will test when convenient and explicitly requests no follow-up unless they report something. Do not remind, block next work, or treat unconfirmed checks as failures or passes. Live Service Announcements still not validated; separate authorization remains required for live test messages. Main remains exact published commit `05ffad97def64a37a4242a182a9ed869d5e94673`; deployment/archives already complete; B15 remains 3/10.
Quick Tour refinement (follow-up to I09, not a new numbered feature): user accepts the existing behavior that Rank 1 Detection is shown in its tour step even if already configured/enabled. Wants History capacity likewise always visible in History and settings when the Quick Tour is actually opened, including for previously confirmed choices. Source checked: Rank 1 visibility depends on step title only; capacity currently also depends on prior offer/confirmation flags. Show existing capacity controls with actual saved selection (20/50/100/150), no forced default or automatic changes. Preserve existing confirmation before trimming, history disabled behavior, safe persistence, prior feature acknowledgement, skip/finish behavior, exclusive What's New/missed-features routing and no automatic repeat of completed/skipped tour or already acknowledged separate capacity offers. Existing Rank 1 behavior unchanged. Proposed narrow refinement for next approved implementation; no application change or new release authorized in this validation step. No TinyFish/Work.

## v1.9.7 – Rocket Intelligence (I03) – scope approved, phase A next (10 December 2026)

Full Rocket Assistant including Grunts approved; I18 Usage Insights on hold (A1 discussed, not approved; preserve prior scope; version reassigned). Leading Revision 2 and PROJECT_STATUS.md contain the complete design and phase boundaries. Baseline v1.9.6 B11, main 9ce143fff660b12f4a10db80988bf0604fd01bd4; B15 5/10. N31 remains open; B18 priority before functional implementation, especially update-system work. A: source rights, Rocket DB and isolated automation (24-hour source check; no live activation). B: independent app/database update settings and migration, silent compatible DB updates. C: Rocket Assistant core, offline and compact footer. D: Battle Coverage and encounters. E: targeted integration, release and archives; explicit public approval. First three actual DB changes reviewed; autonomous Rocket DB-only publication exception effective only after explicit approval of tested system. No implementation or public changes in scope discussion.
