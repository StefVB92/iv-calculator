# D9.2 — hosted publication and independent receipt contract

**Isolation only; no production writer admission.** Reuse the proven local
IV/XP transaction/recovery core and the real host rule and keyless evidence.
The 34 recovery tests and prior actual stale-token hard-stop tests are not
rerun simply because the transport changes. The federation pilot proved
read-only issuance/cutoff, not write admission or immediate old-token expiry.

## Proposed minimal host topology

Keep personal `StefVB92/iv-calculator`, its URL and all live refs unchanged.
Use a separate public, synthetic-only repository in the existing free
organization for the remaining write proof. Do not copy game data, reports,
private evidence or production keys. Keep the frozen read-only pilot intact.
Two independent private org Apps, scoped to only that sandbox, each with
Contents write and mandatory Metadata read. No permanent signing keys, OAuth
or webhook. Exact distinct workflow, repository ID, actor, manual-dispatch,
first attempt, main and immutable workflow SHA federation claims. No generic
GITHUB_TOKEN writer or cross-installation authorization. A trusted workflow
must never run untrusted payload code while holding its credential.

For each database IV/XP: isolated proposal/package ref, separate protected
receipt ref, distinct authority scope. Only its exact writer App is permitted
to advance its candidate package ref at the server. Separate operator-only
receipt authority validates the package using the existing core and trusted
source checkpoint, then advances the receipt by one exact direct descendant.
A package without the new independently accepted receipt is **not published**.
Never have the writer supply the trusted receipt or the checkpoint reader.
The consumer fetches package files by the exact commit in the current receipt,
not by a mutable package branch. The receipt binds every file hash, DB identity,
schema, revisions, source checkpoint digest, gate epoch and receipt lineage.
A durable monotonic independently maintained anchor and consumer cursor bind
the exact receipt commit and digest. Loss of anchor or semantic verification
means hold the affected DB, keep its previous known-good snapshot. No automatic
rollback to an older branch. Independent DB scopes; Rocket remains untouched.

There is no multi-ref atomic CAS via GitHub REST. In this design a receipt
ref advancement is the acceptance point, not the package ref update. GitHub
non-force fast-forward updates from the exact observed parent enforce sibling
CAS only on a properly protected single ref. An independent no-bypass hard
stop must protect **both** package advancement and receipt acceptance. Stop is
complete only after actual server rules are active and ref readback is verified;
previously accepted receipt remains valid. Staged data never become trusted
because a writer was interrupted or because a job was green. If stop and
receipt acceptance overlap, record precisely which commit actually won before
the enforced closure; do not promise retroactive cancellation. Gate/epoch and
receipt authoring must be fenced at the independent authority, not a worker
check before a remote write. Resume must be closed-first: shut down issuance,
exclude legacy identities, verify receipts and exact leases, wait for the
verified legacy credential expiry fence (or permanently exclude old generation),
prove old credentials cannot regain write admission, authorize new generation
only and preserve unrelated DB. No broad personal tokens.

Separate global no-bypass creation/deletion/non-fast-forward rules, all tags
frozen, main/legacy/receipt refs independently restricted. Each writer-specific
update rule permits its exact App only; the hard stop has **no bypass**. Operator
receipt maintenance must be distinct from writer rights. A public repo's
unreachable Git objects and Actions output must also be considered public;
never upload private report contents or even private digest inputs as public logs.

## Targeted real test acceptance (remaining)

1. Exact independently read back identities, no keys, installation scope,
   repository and rules inventory, all closed. Confirm explicit rule denial
   for valid direct successors under keyless writer tokens, not generic 422.
2. Individually and temporarily permit only the selected sandbox publisher;
   own direct successor succeeds, protected other DB/main/receipt updates denied,
   all refs read back. Close hard stop; delayed valid direct successor under
   the still-live token explicitly denied. No destructive tests or release.
3. Cut off previously allowed workload, independently verify new issuance
   refused; preserve closed posture while old credentials expire or permanently
   exclude generation. Only a new authorized generation can be admitted.
   Reuse old-sandbox natural-expiry proof for provider TTL characteristics,
   not as evidence that these exact credentials are expired.
4. Independent receipt authority checks the exact synthetic candidate and
   receipt lineage, advances only approved receipt; verify consumer does not
   accept package-only, tampered, interrupted, historical or cross-DB inputs.
   Demonstrate independent protection/identity and durable monotonic anchor
   on actual host (not merely the test callbacks).
5. Re-freeze all rules, seal issuance, suspend isolated Apps and confirm all
   workflows terminal. Check live app/IV/XP/Rocket unchanged.

An operator-only receipt and externally retained pin are sufficient for a
supervised isolated demonstration; they do not prove an unattended production
pin service. Before deployment the independent automated receipt/anchor authority
and durable latest pin recovery must be demonstrated under actual free-only
constraints. Public trust is ultimately GitHub/provider and separately trusted
checkpoint authority, not a cryptographic guarantee against coordinated rollback
of both authority and independent pin. If true free independence cannot be
obtained, keep automated publication off rather than silently weaken the gate.
Production endpoints/organization placement and any additional credential scope
are a separate decision and not authorized by this design or the read-only pilot.

## Implemented here

`receipt.mjs` verifies exact package bytes, per-DB bootstrapped immutable receipt
chain, monotonic cursor, bounded catch-up, independent current anchor read twice,
mandatory product-specific validator and cursor compare-and-swap. It returns an
accepted package only after the cursor operation. This is an isolated Node
transport contract, **not an app cache integration or live provider adapter**.
The product-specific validator and independent authenticated read/cursor store
are injected trusted dependencies; the fixtures are synthetic. A production
consumer must atomically install its bytes and cursor, or durably stage/resume
installation so a crash cannot separate them. The sample does not provide that
storage or cross-process lock. No network, credentials, dispatch, config, app
changes, source promotion or production publication. Verify via
`node --test scripts/i19-security/hosted-publication/receipt.test.mjs`.
