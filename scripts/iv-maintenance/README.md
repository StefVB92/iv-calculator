# I19 B9 – isolated IV maintenance candidate

Status: partial implementation, not approved for production. No active workflow or remote writer. Base: public v1.9.7 Build 46 app archive 109a56180674794fe92886ded0faa3e5068c03d6, documented main head 19c901f3b4aeaedaea421a8b572295be7d17e74c. Design: project-docs 9fa73a9bc0eaafc59c125fdabf2f73c12e05d3f4. No app build, no change to legacy client, Rocket or XP. The generator is unchanged apart from an import/export guard preserving its CLI. Source consistency SC01–SC11 passes.

## Evidence and reproduction

- Exact current legacy IV Rev4 Git blob `5c99bbd3268ff623fd05a5d9dd5d81d9bafb6dab`, reconstructed locally from archived Rev1 plus GitHub-confirmed differences, exact blob hash. 955 groups, 1069 forms, 64 Mega/Primal. The tests use this raw file; no simulated data is published.
- Read-only upstream check: PvPoke commit `e19c05632673bfa9b5f4ea6e4516fb76e1c5297e`, GM blob `44ac91a859bf300cbabef8d23b71058adca07ffb`, CPM blob `2935ecf78fece4e088c1717d730afd2d66145b3c`, timestamp 2026-12-13 21:54:36, MIT LICENSE blob `19295f2ae4280e78e4ac77cd70cbcb6089dd3f6e`. 1754 upstream records; 1624 flagged released; 518 Shadow list entries, 513 unique. Read-only comparison: no relevant regular forms/Shadow/Mega/CPM differences. Exact upstream full raw file not transferred into local runtime. This is not a full live execution of the new writer.
- `node scripts/iv-maintenance/test-b9.mjs /path/to/verified-rev4.json` — 113 targeted assertions across T01–T12, not full acceptance of all gates. Uses synthetic snapshot/release fixtures and temporary local Git repos. `node scripts/iv-maintenance/test-client.mjs /path/to/verified-rev4.json` — 8/8 app and archived Rocket contract. `node scripts/test-source-consistency.mjs` — 11/11. `node scripts/test-database-concurrency.mjs` — 103 assertions. All new JS and generator parse in Node 22.
- The isolated storage adapter refuses repositories with remotes and only writes `refs/heads/test-i19-iv-b9-storage`. CAS uses `git update-ref ... expectedHead`, atomic payload/manifest/state/status, preserved immutable payloads, byte-identical Rev4 migration. In-flight stop checked immediately before CAS; once CAS happens, no rollback or retroactive stop is implied. Local test keys are not production secrets. No production global-stop enforcement.

## Open gates before B9 completion / B10 acceptance

1. Real authorized source adapter and corroboration for new releases. MIT license verified; scope/third-party rights, independent machine-readable availability and terms still unverified. No automatic scraping or fallback. Test callbacks are not evidence of live release confirmation. 15-minute retrieval-age threshold and >25% stat-change flag are conservative candidate defaults, not separately approved thresholds. Need evaluate source timestamp freshness independent of retrieval and upstream commit selection; full CPM change run and stronger anomalous-change coverage.
2. Historical Rev1–3 recovery: only Rev4 migration bytes proven here; existing embedded Rev1 is not assumed byte-identical historical publication. GitHub commit search returned no historical writer results; exact prior Git history/payload recovery still needed. Do not invent history.
3. GitHub staging transport, scoped writer and same-DB serialization, independently read actual stop gate, real CAS/readback/failure tests, interrupted run recovery and global stop design across all writers. No production path or workflow enabled. Existing legacy writer remains unchanged.
4. GitHub supports IANA timezone schedules; actual isolated scheduling execution and persistent missed/aborted runs/retries need validation. Current core uses Europe/Brussels local day and 05:17, retry due after 30 minutes, max four total attempts. A future draft workflow can use timezone and retry/catch-up triggers, no event scheduling until I02.
5. Sanitized `status.json` provides stable notice identities; no external delivery or acknowledgement channel tested. Manual persistent failure tracking needs explicit coverage. Actual personal watch/email, Timeline dispatch and dedup integration remain later gates. Timeline adapter only emits metadata, no public events written. Full app/physical/offline end-to-end testing in D.

No production publication, activation, real database write, Rocket changes, UI change, new app version/build or archive-register entry. B15 remains 6/10. Source files are an unapproved technical checkpoint, not an E14 approved app archive.


## B9 continuation checkpoint — 15 December 2026 CET

The above records the initial core checkpoint; the following supersedes its statements about missing historical bytes, CPM test and absent staging adapter. B9 remains incomplete, no production approval or new appbuild.

- Exact published historical Rev1–3 recovered from Git history, all SHA-1 Git blob matches and SHA-256 verified locally. `test-history.mjs <exact Rev4 file> [output-dir]`: 30/30 checks, independent recovery of Rev1/2/3 as Rev5, preserved historical bytes and migration event suppression. Staging data ref `test-i19-iv-b9-storage` migration commit `db63f65a6f381a0e6fee3aff5a374fab2767769b`: preserved all 11 original blobs, atomically added 7 files (four exact history blobs, manifest, encrypted test state, status); no app endpoints changed. Test-only state disabled; connector transaction/readback, not a hosted automated writer.
- `test-cpm-full.mjs <exact Rev4 file>`: full synthetic 0.1% CPM adjustment, all 1,069 regular forms × 3 leagues = 3,207/3,207 independent checks; 10/10 assertions, old-index rejection, unchanged form and Mega/Primal data. Not a real upstream CPM change.
- `staging-git-store.mjs`: only the exact staging ref and repository URL, or explicit local bare test remote. Preserve unmanaged branch files; immutable verified history; direct successor plus exact Git lease, pre-push gate, readback. `test-staging-git.mjs <exact Rev4 file> <history-dir>`: 30/30 checks with real local bare Git remote; migration, historical integrity, rejection of unrelated writes, stale lease, stop before push, after-write interruption and no duplicate daily retry, recovery. Direct hosted shell transport blocked by DNS; no claim of hosted execution, scoped production credential or operational global stop.
- Previous 235/235 scoped assertions retained, no unnecessary rerun. New 70/70 assertions + 3,207 form/league checks. Source transfer Library `libfile_41beedbdde408191a8724d0a00dd03e4`.
- Open gates: rights and independent released-form evidence (PvPoke MIT covers its own material, not third-party rights; Leak Duck MIT is source code, not blanket data permission; PoGoAPI species-level release data insufficient for all forms); full live source transport; production-safety credential scope; actual isolated hosted writer and schedule execution. GitHub scheduled workflows run on default branch only; no default/main or existing workflow modifications. Actual notification delivery/ack dedup and interrupted-before-state-write persistent attempt accounting still open. Draft 15-min source retrieval age and >25% stat change thresholds require user approval; consider retrieval-to-publication freshness and fail-closed multi-form/CPM corroboration. New policy/design decisions must be discussed first. No production, Rocket, XP, Timeline or app changes.

## B9.1–B9.3 approved follow-up

- User approved B9.1–B9.3. Scheduled attempt reservation persists before source work, exact attempt ID, atomic lease, minimum 30-minute retry interval, four attempts per local day. Termination after reservation consumes attempt; an interrupted fourth attempt emits one persistent failure notice on next due reconciliation. Failed reservation never starts source work. Missing, expired or superseded completion rejected.
- Approved 15-minute retrieval age enforced at candidate validation, publication planning and final write gate. Strict >25% individual base-stat anomaly check retained. CPM change requires explicit independent evidence via verifyCpm and full recomputation; missing evidence fails closed. No additional automated sources authorized.
- Local targeted tests on exact Rev4: existing impacted core 113/113, local bare Git 30/30, full CPM 10/10 + 3,207/3,207 form/league comparisons repeated because of changed gate. New test-b9-policy.mjs 54/54. Repeat results not added to cumulative assertion count. Hosted staging test extended to verify reservation and retry with synthetic clock; actual hosted result pending verification.
- schedule-probe.yml intentionally outside .github/workflows. Draft for separate private StefVB92/iv-calculator-schedule-test default main, read-only, no secrets, no database writes or production access. Four timezone-aware scheduled probes; not a full production scheduler or missed-trigger catch-up. GitHub connector cannot create repositories; actual trigger/delay observation remains open pending private repository creation/access.
- Personal notification delivery, independent source rights/release evidence, production credential scoping and global stop remain open. No production authorization. Source transfer Library libfile_6b9c7c55116c8191aad5f1f005c74e39.

### B9.6 recovery preview (16 December 2026, isolated only)

Use previewRecovery with verified IV files, key, revision and a trusted Rocket snapshot
(manifest object plus raw payload string). Present the entire report to the operator.
It includes the changes, removals, potentially unavailable PvP and Raid favorite IDs,
and exact current, archived and proposed revision hashes. Favorites are device-local.
No user lists are collected. Preserve the approval object from that reviewed report.
Only after explicit confirmation submit kind recover, revision, recoveryApproved true
and that approval. Never generate an approval automatically at execution time.
The synthetic decision helper is restricted to tests.

The planner repeats the checks and rejects missing or stale approvals. Effective Raid
catch mappings, rank indices, Rocket payload integrity and IV references must validate.
The cycle needs a synchronous trusted readRocket callback and rechecks the snapshot
at its write gate. The IV store still requires an exact head lease. Separate repository
refs are not an atomic transaction. No production transport, operator UI or activation.

The first schedule observation replay uses four measured Brussels arrivals and
simulated immediate failures. Only three attempts were eligible. The private probe adds
07:17 and 08:17 Europe/Brussels as observation-only fallbacks. Replay tests use
synthetic arrivals for those two slots, preserving the 30-minute minimum and
four-attempt maximum. The production schedule is unchanged.
