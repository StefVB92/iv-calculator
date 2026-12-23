# I19 — isolated package authority and authenticated current floor

This is a continuation of the D9.2 local security proof, **not an implementation
of GitHub-hosted atomic authorization**. It starts closed in a new temporary bare
repo containing exact Rev5 IV (paused package) and Rev3 XP migration data. All
credentials, source/recovery examples, times and test values are synthetic;
there is no remote, network, production ref, token, or actual writer admission.

* The authority, rather than a worker with arbitrary file access, performs the
  existing IV reviewed content/metadata preparation and XP strict source,
  reservation, daily/manual refresh and state planning. Per-database opaque
  writer capabilities, explicit individual permits, operator-only controls and
  monotonically increasing closed-state trust checkpoints fence the planners.
  A worker cannot supply trust digests as authority, inject output files, choose
  arbitrary paths/refs or provide its own independently trusted intake.
  Operator-only manual correction requires the exact approval digest and
  reviewed intake stored in the operator trust checkpoint; ordinary verified
  automatic confirmation/supersession follows the current provisional-lock
  policy. Synthetic trust installation is not an approval process for every
  production source refresh. Real source/trust adapter admission is outstanding.
* A current receipt binds the entire verified immutable package to the exact
  data ref, content/availability revision and independent monotonic floor ref
  (incl. trust epoch and gate commit). The receipt floor is a separate
  operator-authority ref, not supplied by the worker. A local HMAC witness in
  a separate protected directory records each exact gate and per-DB data/floor
  pair; it is authenticated under a third distinct test key. The authority
  verifies each read against both current refs and witness. Replaying only
  valid older data/floor objects or only an older signed witness fails closed.
  A corrupted/held database does not invalidate the other healthy database.
* Server-built content/state successors are validated twice, exact immutable
  history preserved, and final source/approval/lease/freshness checked. Opaque
  one-use tickets bind authority and exact target/floor. A single native local
  Git update-ref transaction verifies the exact gate and updates the exact
  data ref and its floor ref together. Closed-state capability renewal revokes
  old local writer credentials. A stop/resume or renewed trust cannot revive
  an earlier ticket. An independently verified matching confirmation can be
  metadata/state-only; no content revision is fabricated.
* The external witness writes a fsynced pending intent before the atomic ref
  transaction and a settled receipt after readback. A failed operation with
  exact unchanged refs may clear its intent; otherwise it stays pending,
  blocking further writes/reads for the affected database until adjudicated.
  Tests model a stop immediately before the actual atomic transaction, competing
  writers, expired evidence, old signed witness, historical ref replay and
  interrupted post-commit readback. The subsequent local recovery extension
  adds verified restart and explicit pending-intent adjudication; see
  [PACKAGE-RECOVERY.md](PACKAGE-RECOVERY.md).

Limits: the test directory and anchor HMAC key belong to the same simulated
trusted operator. Local exclusive OS lock and genuine process-exit/restart
are tested; independently protected latest witness pins are supplied by the
simulated operator. If both Git and the local witness are rolled back, only
a separately retained latest trusted checkpoint detects that rollback.
A production monotonic checkpoint service, continuously durable independent
pin publication, real key escrow/rotation and real host enforcement remain
required. The demonstration uses a local exclusive authority and atomic Git
transactions; GitHub does not expose this exact multi-ref gate transaction. Previous real-host D9.2 HOLD CLOSED and token expiry/issuance
fence remain mandatory. No production writer or scheduler may use this code.
Exact-current corruption repair now has a distinct isolated operator path
with authenticated current receipt, exact damaged-ref/gate CAS, review expiry
and restart adjudication (see [PACKAGE-RECOVERY.md](PACKAGE-RECOVERY.md)).
It does not accept a historical package or recover loss of trusted objects.
Historical semantic recovery also has a distinct isolated operator path,
with exact historical review, revoked affected writer, expiring approval,
new monotonic revision, immutable history, independent current Rocket
receipt read/final check for IV, and explicit interrupted-recovery settlement.
See [PACKAGE-RECOVERY.md](PACKAGE-RECOVERY.md) for proof boundaries; this is
not an atomic distributed Rocket/data/gate fence. Unsupported normal writer
recovery requests remain held.
