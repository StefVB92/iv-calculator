# D9.2 — closed-expiry fence (decision-only)

## Actual observation, 22 December 2026

The pinned connector receipt records the five unchanged test refs, six active
repository rules, admin-only IV and XP writer bypasses, the hard-stop rule
with no bypass, eleven manually disabled old workflows, no nonterminal runs,
no tags and no releases. The individual reads are not an atomic snapshot or
proof of uninterrupted closure. This is a historical read-only observation,
not trusted evidence of the time the last installation token could be minted.

Earlier explicit revocation (204) produced 118/120 denied reads (401), with
two remaining 200 responses. Earlier old-token direct-write refusal (422)
did not prove credential invalidation. There was no observed unauthorized
ref mutation. The cause remains unresolved; no retries are assumed to cure it.
No old token value is retained. The existing Apps, keys, installation status,
sandbox rules, workflows, refs and production are unchanged by this addition.

## Proposed conservative quarantine

GitHub documents an installation access token lifetime of one hour, JWT
expiration of at most ten minutes, and temporary installation suspension as
a way to block resource access. Suspension alone does not demonstrate
irreversible expiry after resumption. A private signing key must not be
treated as expired simply because a workflow stopped.

Sources:
- https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/authenticating-as-a-github-app-installation
- https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/obtaining-a-json-web-token-jwt-for-a-github-app
- https://docs.github.com/en/apps/maintaining-github-apps/suspending-a-github-app-installation
- https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/managing-private-keys-for-github-apps
- https://docs.github.com/en/rest/apps/apps#create-an-installation-access-token-for-an-app

Proposed **75 minutes** = 60 minutes installation token TTL + 10 minutes
JWT tail + 5 minutes local safety margin. This is a conservative project
design choice, not a GitHub guarantee or mandate. The clock must not start
before both exact writer installation identities have verified issuer
fences, prior valid mint authority, provider-confirmed suspension and
explicit suspended mint denial, permanent sealing of the old key generation,
exclusion of other mint routes, and verified closed rules/refs/runner state.
No start has been established on the real host. Disabling workflows alone is
insufficient. If issuer closure cannot be proven, retain HOLD; consider a
distinct new principal with the old principal permanently denied instead of
reopening access to the old one.

Continuity must be independently authenticated and tied to the original
closure, current checkpoint and a durable monotonic epoch; no gaps,
alternate routes, trust rollback or premature resumption. The supplied
synthetic model simulates these requirements with pinned canonical receipts
and an injected trusted reader, not with actual signed host evidence.
Current evidence must be fresh. Elapsed wall time cannot promote a stale
receipt. The model never opens, mints, writes, authorizes or mutates anything.

## Required actual proofs and limits

A separately approved closed-only natural-expiry experiment can obtain
short-lived sandbox-only tokens, verify their initial read access, retain
them solely in ephemeral process memory (not artifacts, logs or files),
wait past the returned expiry, then demand 401 for a read and a valid direct
successor write. The hard stop and admin-only rules stay active. A fresh
distinct token must read successfully, be explicitly rule-denied for that
valid successor and be revoked (204). Verify exact ref sets and unchanged
targets throughout. Generic 422 is not sufficient expiry evidence, and
generic validation failure is not proof of rule denial. Any anomaly means
HOLD and escalation; no successful write is expected or allowed.

A natural-expiry experiment on newly issued witness tokens is not proof of
the expiry of discarded historical tokens, of a complete issuance cutoff,
or of safe re-admission. For the proposed operational quarantine, actual
independent issuer and continuity proof must precede the wait. In a separate
supervised, closed-only test after verified quarantine, suspension could
be lifted only with hard stop still active and both writer rules admin-only;
the old witness must be denied (401) after the lift as well. If the required
trusted observation, credential separation or continuity cannot be achieved,
do not lift or readmit. Fresh token issuance may only use the new generation.
No real administrative suspension, private-key change, readmission or
long-running witness dispatch is implemented by this commit.

## Validation scope

Local and GitHub hosted tests exercise synthetic state and the pinned
historical receipt only. The new test workflow runs on the isolated I19
candidate branch; it has read-only contents permission, no test App
credentials and no network operations against the sandbox. These tests are
not a real issuance fence or expiry witness, and cannot grant write authority.
