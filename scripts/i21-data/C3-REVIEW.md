# I21 Phase C — C3 Database Integration

26 December 2026 CET. Parent C2: `da03f6d7a0afb694043c86ac0ad81a46fb313f44`. Isolated candidate only. Production v1.9.8 Build 3, main `668a20bc39dbe84394d2a72c3b0cce19de51df7b`, IV Rev5, XP Rev3, Rocket Rev1, I19 inloop 0/3 and B15 7/10 not changed.

## Integration

- Extend the existing schema-1 IV database with optional `data.evolutionIntelligence` (extension schema 1). No second runtime database, new workflow, new secret, app build or deployment.
- Keep existing numeric IDs, groups/forms, CPM, Mega data and every existing Rank 1 index entry. Add only the independently reviewed historical releases Spewpa, Cosmog and Cosmoem to the legacy numeric data; generate their nine Rank 1 sets via the existing engine and independent validator. Their unavailable PvPoke league rankings remain N/A, never fabricated.
- As approved by the user, Scatterbug → Spewpa → Vivillon is one performance path, with no cosmetic pattern-specific identity or gate. 756 edges, 157 condition-coded (two cosmetic condition flags removed from C2), 1,560 evolution identities, five view aliases, 2,948 unchanged source ranking rows.
- Historical availability overrides retain two evidence sources each. No false new announcement; preserve existing availability entries and rebind to generated database blob/revision.
- Proposed payload revision 6 (schema unchanged), not an activated revision. 399,142 bytes vs 195,227 original. Deterministic output, no additional generated database committed to the app repository: regenerate with the exact fixture and command below.

## Reproduction and compatibility

Use C1 fixture inputs (same exact Git blobs); IV database blob `a9408b636ecf8f1f400f075d7642dc6eaad29b0f`, availability blob `ca8effcee682c9fcf1d507ca3716d09c874274cd`. Source PvPoke commit `2b9adddd7822643eb81a606d2669f2cdca561c84`. Source root files must be the original main versions from the C2 ancestry.

`node scripts/i21-data/test-database-integration.mjs SNAPSHOT_DIR OUTPUT_DIR` — 58/58, including 9 new Rank 1 sets, preservation of previous numeric content, original production reader/cache install/restore, rollback and same-revision conflict rejection, existing availability interpretation, deterministic output and malformed extension rejection.
`node scripts/i21-data/test-evolution-projection.mjs SNAPSHOT_DIR` — 56/56 (targeted regression after changing the projection). C1 source code unchanged, not redundantly rerun.

Candidate: 958 groups, 1,072 direct forms; database Git blob `b00c07ee54fbcb9b143eafb21ef2f98dc539949d`, SHA256 `b491b1bdc2afe1857b1eb2de13f311d74a35e1809176be3cb92d3c821919d1ab`, availability blob `7cfe34c7534a608413b8b29ab39247a39a93697c`. Production browser functions were executed locally, with simulated local storage; no physical/device/GitHub Actions test claimed.

## Next checkpoint

C4: integrate this extension with existing I19 maintenance, not a second updater. Current I19 generator and semantic comparison do not yet preserve the extension and reviewed historical releases. Bind ranking and Game Master data to the same pinned upstream snapshot, retain reviewed corrections, detect evolution/ranking-only changes, preserve the last validated database on invalid/new unreviewed sources and rebind availability consistently. Wire the optional validation at the relevant ingestion boundary. No production manifest or control-state changed in C3. Phase D app engine/UI integration remains separate.
