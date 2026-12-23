# D9.1 — paused Rev5 migration package and exact recovery

Isolated storage draft after integration candidate f48681e38b78948fa0a5899b3d63f9ba2545dfd8.
No live writer, real source admission, activation or release permission.

- Exact original schema-1 Revision 5 is preserved at
  pokemon-database-v1.json and immutable revisions/5-<sha256>.json.
  Reconcile the seven exact historical Git blobs again before packaging,
  including the exact announced Mega Froslass delta and licence. The
  offline draft uses the reviewed pins, not an operator trust grant.
  On GitHub, the additional test independently verifies the actual
  pinned PvPoke checkout through the integrated source review before
  preparing the package (rights/evidence fixtures remain synthetic).
- Separate schema-2 **isolated-rev5-paused** manifest and encrypted state.
  AES-256-GCM domain-separated AAD; exact manifest hash, metadata hashes,
  revision, mode and notices in authenticated state. Both enabled and
  stopped are false (paused), no enable operation. Old B9 verifier
  refuses the new isolated package. It cannot be processed by the old
  writer; integration must explicitly adopt this contract.
- Availability metadata starts at independent revision 1. Its permanent
  history is stored under availability-revisions/<revision>-<sha256>.json,
  and availability.json is the current copy. Every history entry binds
  exact source commit+blobs, review/evidence digest and precise before/
  after record changes. Rev5 stays Rev5 on metadata-only change. No
  content revision/timeline event at migration, no initial notice.
  Synthetic actual-release review can advance metadata revision and add
  a review notice, not an actual in-game confirmation. Date passage and
  review timestamp-only change do not churn revisions. Strict current/
  historical identity, fingerprint and evidence chronology checks.
- Local Git storage only, fixed test ref; refuses configured remotes,
  unbranded/cloned drafts, stale leases, invalid paths and any historical
  mutation. Entire seven-file migration, metadata-only update and state
  changes are one direct-successor transaction. Prewrite stop and final
  lease race leave the current authoritative ref alone.
- Exact corruption recovery is deliberately distinct from semantic
  rollback. Verify a separate backup against a trusted expected-current
  full-package receipt. A valid older snapshot cannot replace a valid
  current package; a stale receipt cannot restore a damaged package when
  supplied with the actual expected-current receipt. In the disposable
  local repository only, recovery creates a direct successor of a
  corrupt commit, retains Git history and restores exact current bytes
  without revision churn. No force/reset. No authenticated production
  receipt/floor yet; the trusted receipt is an operator/test input, not a
  value that may be taken from the damaged tree. Broader old-content
  recovery with Rocket/availability compatibility remains to integrate.
- Static old-client check: actual production Build 46 index.html at
  7c240fcefeea2a398d11ab08eaa3c791178c91ba (blob
  68d3bfcab46bda7a07b25cb3091fd5fb380f34cd), line 2424, DB_URL loads
  pokemon-data/pokemon-database-v1.json directly. Exact byte preservation
  therefore retains its legacy DB input. This is not a mobile practical
  test or a claim that schema 2 is live/consumed by the old app.

Still pending: secure current-receipt authority and anti-rollback floor,
atomic production writer/transport with D9.2 gates, ordinary content
revision/semantic recovery and manual-data preservation, interface and
metadata notification consumers, broader region/actual-only policy,
remaining XP source admission and shared integration. No production
branch, app build, live updater or existing DB file changed.
