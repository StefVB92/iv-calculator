# I19 — isolated interrupted-publication recovery and startup

The local authority writes an authenticated/fsynced intent containing exact
before and intended-next ref pairs before the original atomic transaction.
After a lost process or response:

| Exact observed refs | Decision |
|---|---|
| Authenticated before pair | Not committed; settle that receipt |
| Authenticated intended-next pair | Committed; settle the new receipt |
| Mixed, unrelated, invalid, missing, or unverified state | Hold closed for investigation |

An operator-only preview validates both endpoint packages, immutable history,
direct data/floor successors and sequences, original gate/permit/epoch and
exact current gate/observed refs. Approval binds the precise current preview,
including pending witness digest, outcome, receipt and ref identities. The
affected DB is revoked before settlement (an independent healthy DB need not
be stopped). The authority verifies refs in Git without updating them,
rechecks the preview, and settles only the recorded observed pair. It appends
the exact adjudication receipt to authenticated witness history. This does
not re-run a proposal, use expired evidence to authorize a new write, alter
content, roll back, or manufacture a new revision or Timeline event. Already
committed content can be recognized after its original source freshness
window because recognition is not publication. Subsequent transactions retain
the adjudication history.

The local process holds an exclusive Linux OS file lock (flock on the inherited
open file descriptor), released by actual process exit. Reopening requires
distinct keys, an exact isolated temporary root and **independently retained
latest per-witness SHA-256 pins** supplied by the trusted operator, never
derived from the restored repository at startup. It checks the HMAC witnesses,
the allowed bare repo refs/no remotes, and settled package receipts; a
mismatched DB pin/receipt remains independently held, and a mismatched gate
prevents startup entirely. New in-memory credentials/tickets replace all old
ones. On restart a logical global startup hold denies every writer. A pending
gate is adjudicated only against its exact old/new commit, still held even if
the observed commit was open; an explicit fresh stop successor is required
before any normal reopen, which starts without permits. No old credentials,
gate leases or prepared tickets survive restart. Incorrect keys fail closed.

The test child really exits (without calling the authority's close/suspend
method) after fsynced intent or after the native atomic Git write. In the
test hook, a separate operator checkpoint file is fsynced before exit;
it holds the latest witness pins. Parent process reopens and tests XP before
and after content commit, IV after content commit, gate before and after ref
commit. Also checks mixed refs, stale approvals, old/incorrect credentials,
exclusive lock, retained adjudications, combined repository+witness rollback
against independently retained latest pins, wrong key and scoped hold.
This is a process-exit test, not a power-loss/storage hardware guarantee.

No production external independent checkpoint publisher/service exists here.
If the latest independent pin is missing (including a crash between a
witness update and its independently durable checkpoint), the mismatch holds
closed rather than allowing self-trust or guessing. If the supposedly trusted
external checkpoint is itself rolled back together with the repository and
witness, the model cannot detect it. Production monotonic trusted storage,
publication/receipt reconciliation with the actual remote host, key escrow
and credential expiry/issuance enforcement remain mandatory; D9.2 HOLD CLOSED.
Explicit semantic rollback and exact-current corruption repair transport
require a distinct operator review/authority path and remain out of scope.
All data/keys/corrections are test-only; no production writes or game claims.
