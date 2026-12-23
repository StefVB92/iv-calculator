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
mismatched DB pin or invalid trusted package remains independently held, and a
mismatched gate prevents startup entirely. If the witness and trusted package
remain valid but current refs differ, normal reads/writes remain held while a
separately approved exact-current repair can be reviewed. Runtime witness pins
also reject replacement by an older correctly authenticated witness. New in-memory credentials/tickets replace all old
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
Explicit semantic rollback still requires its own historical-content review
and current independently verified Rocket fence; it remains out of scope here.

## Exact-current corruption repair (distinct from semantic rollback)

* A revoked affected writer, an explicit open operator gate, no startup hold,
  settled authenticated current witness and matching independently held pin are
  mandatory. The normal worker prepare/finish interface cannot issue repairs.
  A global stop invalidates the operator repair gate as well.
* Review is bound to the exact observed damaged ref pair and independently
  trusted current pair, witness pin, gate, receipt, current content and
  availability revisions, next monotonic transport sequence and review time.
  Only an operator may approve that exact preview within 15 minutes. A valid
  current package needs no repair. Another valid data head or floor (including
  an old authentic package) is ambiguous and remains held, not overwritten.
* Both observed and trusted Git commit/tree/blob identities must be readable and
  hash-verified; the trusted pair must also pass the existing complete
  authenticated package and receipt-floor validators. No caller-supplied bytes
  or selection of a historical revision is accepted. Missing or physically
  corrupted objects and lost/invalid external trust require a separate
  independently escrowed recovery path; they are not guessed or repaired.
* Prepare an exact byte-for-byte package successor of the trusted head and a
  new receipt floor successor of the trusted floor. Content and availability
  revisions, state, report/history bytes and receipt are identical; only the
  transport floor sequence advances. Native atomic Git ref CAS compares the
  explicit reviewed damaged refs and the exact still-open revoked gate. A
  fsynced repair intent precedes CAS; append the approved preview and outcome to
  authenticated witness audit history. The damaged observed identities remain
  recorded; this model does not provide external retention of damaged objects.
* If a process stops or CAS fails, explicit pending-repair adjudication settles
  only the exact reviewed damaged pair (not committed; restore trusted witness
  only, DB still blocked), or the exact repaired successor (committed; same
  revision/receipt). Mixed refs stay held. Adjudication never retries repair;
  a fresh operator review is necessary for a subsequent repair. No new game
  database revision, Timeline event, permission or automatic permit is created.
* Tests cover actual invalid IV content and XP floor commits, alternate valid
  state rejection, altered trusted object, old signed witness, exact approval
  and expiration, stop at atomic CAS, unaffected healthy DB, and actual child
  process exits before and after repair CAS. This is isolated transport proof,
  not recovery from real remote damage, total object loss or power failure.

All data/keys/corrections are test-only; no production writes or game claims.
