# D9.1 — integrated IV announced preparation, Rev5 migration readiness

Based on owner scope approval project-docs 4dd9acde... and availability
review 2a1dd737... . Test branch only, no production authority or writer.

- Shared B9 source and numeric projection verifies exact upstream GM/CPM
  bytes, independently authenticated same-commit Git provenance, operator
  reviewed source rights, timestamp/freshness, removal/anomaly checks,
  strict DB integrity and independent rank-1 calculations. Original
  released-only candidate and verifiedCandidates publication proof remain
  separate and unchanged in behavior.
- Generator default and CLI remain released-only. Its optional explicit
  announced identity allowlist is used by a **review-only** adapter for
  ordinary and Mega forms, including rows with released=false. No
  mutation of the original source bytes/flags. Unknown, unsupported,
  duplicate or missing allowlisted identities fail. Unreviewed false-flag
  rows are ignored; unreviewed released additions also fail review.
- Complete availability metadata review still binds exact candidate and
  prior DB bytes, region, row fingerprint and current source. For an
  unchanged semantic projection, the DB's historic source provenance
  remains unchanged; the independently verified current snapshot binds
  the new review separately. Prior metadata remains mandatory.
- Available status requires a second, separately reviewed B9 release
  record with matching official source, region, effective observation
  time, exact source commit/blob and actual-release chronology. Announced
  date passage does not promote. Source rights and review digests in all
  tests are synthetic operator inputs, not real source admission.
- Rev5 migration readiness proof: actual historical Rev4/Rev5 exact Git
  blobs and real authenticated PvPoke commit 0af1aa78... with exact GM/CPM
  are required. Shared projection must semantically reproduce Revision 5;
  legacy raw Rev5 is kept byte-exact, not regenerated or re-numbered.
  Current review retains Mega Froslass Announced for BE. Local test
  synthetic commit cannot impersonate the real pin; hosted workflow tests
  the actual Git checkout. Migration readiness is not an authorized
  migration package; B9 migrate still deliberately rejects Rev5.
- No new publication route. The preparation result is never registered in
  the B9 verified-candidate proof map; even a forged candidate from it is
  rejected by plan(). The old cycle/production transport is not invoked.
- Scope boundary: previous preview conservatively holds Shadow and CPM
  changes instead of mixing them with preparation; no existing gate removed.
  BE-only pilot, not a worldwide availability classification. Real D9.1
  source trust remains on HOLD; D9.2 HOLD CLOSED remains unchanged.

Next: define and test exact protected Rev5 migration package, with
availability-metadata integrity bound atomically to control state and
manifest, metadata-only revision/reporting, rollback and old clients;
then connect writer, runtime/UI, manual maintenance and anti-overwrite
without weakening current source rights, independent evidence or authority
checks. Existing live database and its legacy updater remain unchanged.
