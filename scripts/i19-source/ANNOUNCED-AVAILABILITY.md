# D9.1 — Announced availability and inherited baseline review

Owner scope decisions: 23 December 2026, project-docs commit
4dd9acde353c9d9df0810a332cef016540a7760f. This is a read-only
review candidate, not an activated source, migration or publication.

- Existing schema-1 DB bytes stay intact. The preview metadata binds the
  precise DB Git blob, revision, region (BE in this review), form ID, exact
  projected form fingerprint and reviewed numeric-source commit/blob IDs.
- The initial bootstrap is restricted to the exact previously reconciled
  Rev4 -> Rev5 bytes; every new identity is reviewed. An unchanged Rev5
  cannot skip the inherited Mega Froslass review. Existing ordinary and
  Mega/Primal entries outside the delta are legacy unreviewed by this
  mechanism, not implicitly certified available by it.
- Official announcement, scheduled UTC instant (with local conditions),
  review time and separate actual-release evidence are distinct. Date
  passage only flags a review due. The source's released flag is not an
  observation of availability. Cancellation/conflict/absence, stale
  baseline metadata, unreviewed IDs and incorrect form fingerprints hold.
  This first implementation requires a separate official URL for actual
  release; any alternative evidence policy needs explicit review.
- Later previews require the prior sidecar digest and complete tracked
  identities, even if the DB bytes are unchanged. Metadata-only promotion
  does not alter the legacy revision. Review origin and exact status
  changes are reported. This does not yet define the public metadata
  revision/notification contract or authorize a status-only publication.
- Trusted digest inputs in tests are deliberately synthetic; a production
  trust root must be protected and independent of untrusted data.
  Neither this module nor the fixture grants source rights, authenticates
  a Git tree, authorizes a migration or writes anything.
- Real case: Mega Froslass, announced for 9 Jan 2027 at 14:00 Belgian
  time, status Announced, not yet available. The observed legacy Rev5
  remains unchanged. Test actual-release URL and timing are synthetic,
  never a factual report of release.
- Remaining implementation: adapt B9 generator for explicitly reviewed
  announced forms even when the upstream flag is false, connect to the
  existing independent numeric/source and release gates, rebaseline
  migration from exact Rev5, atomically persist and consume validated
  availability metadata, include exact reports and preserve manual
  changes from silent automatic overwrite. Shadow/CPM/removal and other
  existing controls are NOT replaced. Scope currently specifically covers
  ordinary and Mega forms; broader regional and event conditions need
  reviewed rules before a global public label. No UI change or live
  updater change in this checkpoint.

Run targeted tests locally with exact Rev4/Rev5 files (default scratch
paths or IV_AVAILABILITY_PATHS). GitHub workflow is read-only and
checks out pinned commits with no persisted credentials.
