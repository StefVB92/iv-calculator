# Current project status

Last verified: 2026-11-29, Europe/Brussels.

## Baseline
- Public release: v1.7.0 (reported in conversation; verify main metadata before next release).
- Active development: v1.8.0 — Build 6 (TEST).
- Branch: test-v1.8.0-level-up-calculator.
- Confirmed baseline commit: 9d0f6c8be45ed0341f25a7ef59fba4f223ba2f4a
- File: level-test.html
- GitHub: https://github.com/StefVB92/iv-calculator/blob/9d0f6c8be45ed0341f25a7ef59fba4f223ba2f4a/level-test.html
- Test URL: https://rawcdn.githack.com/StefVB92/iv-calculator/9d0f6c8be45ed0341f25a7ef59fba4f223ba2f4a/level-test.html
- Verified GitHub file blob on both branch and pinned commit: 3d37b5bf3218c926f3f621a946cea75adf0ac9c5. Header v1.8.0 TEST 6; Settings Build 6 (test). Internal comment Build revision 1.8.0-1 is stale.
- User-supplied current test baseline. No claim of full regression approval.

## Implemented in Build 6
XP/level calculator, Simple and Extended views, inline Unconfirmed tag beside estimated XP; approximate counts marked accordingly. LEVEL_ACTIONS, LEVEL_XP, LEVEL_TASKS, LEVEL_SIMPLE and LEVEL_UNCONFIRMED are embedded in level-test.html. Current unconfirmed entries: Elite raid, Super Mega raid, 2-star Max Battle, 4-star Max Battle, 5-star Max Battle. Preserve existing Simple/Extended action selections unless user requests change.
Separate app/database automatic preferences (autoUpdates, autoDatabase) still exist in code. The test build disables certain live update controls. Existing Pokémon database is separate; XP data is not yet a remotely updating database.

## Next work: Build 7
User approved simplifying update management:
- One Automatic updates switch governs app updates, Pokémon IV database updates and XP database updates.
- When automatic updates is off: one manual app update action, and one shared manual database action for IV + XP. Manual actions hidden when auto is on (latest design proposal shown; user asked to see it in actual test build).
- Both databases stay technically independent. Separate successful-update metadata; only changed data should be fetched/installed where possible. One database failure must not block the other.
- Verify existing app-install approval behavior and clarify any conflict with the new global switch rather than silently forcing an app update.
- Establish reliable machine-readable source, schema and validation for XP updates; no source is confirmed yet. Separate XP database proposal: xp-database-v1.json; cache locally for offline use and keep last known good data on failure. Confirmation status should only change based on reliable evidence.
- Keep production unchanged and test safely. Inspect existing auto update paths, migration, backup/restore and test safeguards before changing anything.
- A local Build 7 ZIP/HTML was previously offered in chat, but not verified as committed/deployed. Do not treat it as the authoritative online build. Restart from verified Build 6 unless a newer committed build is found and reviewed.

## Open verification
- Check actual live production version when relevant.
- Verify XP reward sources and criteria for confirming uncertain values.
- Review existing users' conflicting autoUpdates/autoDatabase values and decide migration behavior before release.
- Verify Githack link after creating Build 7; GitHub content verified for Build 6, browser rendering not independently tested here.
- Documentation only was requested at this checkpoint; no application change or release authorized by this documentation commit.
