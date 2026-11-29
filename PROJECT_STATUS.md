# Current project status

Last verified: 2026-11-29, Europe/Brussels.

## Baseline
- Public release: v1.7.0 (reported in conversation; verify live metadata before release).
- Main head verified unchanged: 42201c5ecb5e2eab70bf9cc41d951ec1a4f2cc45.
- Active development: v1.8.0 — Build 7 (TEST).
- Branch: test-v1.8.0-level-up-calculator.
- Commit: f2e2a53ad0b8b1e016e4ae28263e14dfb4a3adea
- File: level-test.html
- GitHub: https://github.com/StefVB92/iv-calculator/blob/f2e2a53ad0b8b1e016e4ae28263e14dfb4a3adea/level-test.html
- Test URL: https://rawcdn.githack.com/StefVB92/iv-calculator/f2e2a53ad0b8b1e016e4ae28263e14dfb4a3adea/level-test.html
- Verified file blob: 12ee11d8750b10d1ad463345d3fc0ef86d168050.
- Previous baseline Build 6: 9d0f6c8be45ed0341f25a7ef59fba4f223ba2f4a.

## Implemented
Build 6: XP/level calculator, Simple and Extended views, inline Unconfirmed tag beside estimated XP; approximate counts marked accordingly. LEVEL_ACTIONS, LEVEL_XP, LEVEL_TASKS, LEVEL_SIMPLE and LEVEL_UNCONFIRMED remain embedded and unchanged in Build 7. Unconfirmed: Elite raid, Super Mega raid, 2-star Max Battle, 4-star Max Battle, 5-star Max Battle.
Build 7: one Automatic updates switch; both manual actions always visible/usable regardless of preference; one shared database entry point; no separate database prompt; migration ORs explicit saved true values, otherwise explicit false or null if neither choice; first-time prompt retained; old backups migrate too. Internal build number synchronized. App auto-check guard respects the global preference. Existing visual style retained. Test build deliberately prevents real app installation; manual app action reports this. Pokémon database can be checked read-only with isolated test cache and existing validation. Remote XP update is explicitly not connected yet, with separate status displayed; shared handler invokes XP placeholder independently. See D10/D11 in DECISIONS.md (supersede earlier conflicting proposals).

## Verified checks
Both inline JavaScript scripts compiled; 11 migration cases passed; XP implementation byte-for-byte unchanged; commit re-fetched, header/Settings build and control counts/handlers checked; main unchanged. Browser rendering, actual network fetch/validation, on-device storage, onboarding and interaction tests not executed. User testing pending.

## Next
1. User tests Build 7 on device (Settings toggle, both manual controls, appearance/layout; note actual app install disabled and XP endpoint not connected).
2. Build 8: identify reliable machine-readable XP/level data and confirmation criteria; implement separate versioned JSON, embedded fallback, offline cache, validation, independent refresh/failure status and successful-update metadata. Connect shared update controls. Do not remove Unconfirmed without reliable evidence.
3. Full regression, actual production update/backup migration tests and explicit approval before public release. Preserve the existing approval/essential-hotfix policy and all existing data. Verify live version, production storage keys and service worker before release.

## Build 7 user feedback
- Settings: user noticed missing horizontal divider above Backup & Restore. Add a divider matching the existing settingRow separators (color, thickness, spacing, light/dark behavior) in the next test build; do not redesign other sections. No code change yet.
- iPhone screenshots show Build 7 Settings rendering and Pokémon database status 'Database is up to date.'; this is partial device evidence, not full user approval.
