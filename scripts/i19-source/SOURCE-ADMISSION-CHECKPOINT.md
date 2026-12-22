# D9.1 current metadata and residual source-admission conditions

## Current public metadata (review only)

The reviewed PvPoke public repository/owner numeric identities, master branch,
commit/tree and three relevant blob identities are pinned. The diagnostic sends
only GETs to the fixed GitHub REST repository, exact ref, commit and tree
endpoints, with a forward compare endpoint only if head differs. Public HTTP
transport is anonymous, no credentials or writer; bounded response sizes,
timeouts, no redirects, no retry. Repository/owner ID, default branch, license
metadata, exact commit and tree identities, completeness, relevant ordinary
blob entries and paths are checked. Reviewed commit/tree/blob inconsistency,
missing/duplicate relevant paths, truncated tree, changed license metadata,
rollback or divergent head HOLD. A fresh public Git HTTPS ls-remote observation
must agree with both API head reads, before/after the metadata check. HTTP
Date/Age and per-response SHA-256 receipts are checked within the existing
15-minute transport window. These are consistency/freshness checks, not a
guarantee of origin authenticity, cache invalidation or rights. Two transports
to GitHub are not two independent origins; GitHub signature verification is
reported without assuming signed origin. No automatic re-pin or new blob fetch.

If a forward head contains exactly the same reviewed GM, Pokemon.js and LICENSE
blob identities, the pinned-byte comparison may represent the *currently
observed* content. A changed relevant blob produces exact old/observed IDs and
a source-refresh-required HOLD; the prior snapshot result is historical only.
A failed or expired metadata probe cannot make a pinned comparison current.
Existing IV/XP combined diagnostic runs separately, and XP reports are retained
even if IV metadata fails. XP levels use the already scoped Leek Duck HTTPS
reference; XP action evidence remains a pinned manually reviewed record, not
current unattended activity data. No production trust-registry mutation or
candidate generation, no writer credentials, notifications, schedule or release.

Implementation reference (public GitHub API documentation):
- [References](https://docs.github.com/en/rest/git/refs)
- [Trees](https://docs.github.com/en/rest/git/trees)
- [REST API public rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)
Rate limit or transport failure is reported as unavailable; no paid service,
new secret or automatic retry.

## Residual evidence / authority gate (not an approval)

| Source/condition | Present evidence | Required before automatic admission |
|---|---|---|
| PvPoke primary numeric IV | Exact public Git metadata and previously reviewed byte receipts; MIT notice | Scope/third-party rights, current trust/epoch and approved exact source snapshot, full existing B10 validations. New blobs do not self-authorize. |
| New ordinary form/Shadow/Mega/Primal | No applicable change in observed Rev4 comparison | Exact form identity and effective, actually released condition. Reviewed official or independently corroborated evidence under existing policy. A planned debut, a raid lineup omission, or a species-level release flag is not sufficient. |
| New CPM value | Current 99 values unchanged | Exact independent condition/level/value scope and evidence under existing CPM gate, full rank recalculation/validation. |
| Leek Duck level/task | Owner-recorded scoped factual permission including attribution; actual 80/80/40 agreement, Serebii manual corroboration | Permanent clickable attribution; independently reviewed source rights and underlying origin lineage, complete exact conditions, authenticated current trust. Agreement alone is not rights/independence. |
| XP actions | Manual 58/9/6 amount comparison, all 73 held; seven provisional flags retained | Condition-complete permanent base amount and Lucky Egg eligibility; distinguish mode/tier, event, ticket, optional doubling, component vs total. Exact independently corroborated rights-reviewed source or reviewed official permanent statement under existing policy; preserve conflicts and coupled groups. No complete authorized automatic action feed established. |
| Owner in-game observations | Level 79 requires 30 Rocket Leaders, owner-confirmed; Super Mega 15k prior observation provisional | Record dated exact in-game result and conditions, no paid gameplay or private game-account access. Useful manual corroboration, but cannot bypass source rights/current trust, condition or independent-origin gates. |
| Trust/authority (D9.2) | Synthetic registry, closed sandbox writer rules, unresolved revoked-token anomaly | Authenticated current registry epoch, durable anti-rollback floor, actual authority/expiry and denial proof before any writer is permitted. No bypass or production promotion. |

A feasible no-cost next operating model is automatic **read-only detection** plus
explicit review for new source content and incomplete evidence. This does not
replace the previously approved automatic publication scope or weaken any gate.
It would require a separately agreed scope decision before being activated as
production; the current test workflow is not an operating production service.
Unattended permanent action-value retrieval remains unresolved, not simulated as
a successful feed. The D9.2 expiry and writer-authority problem remains separate.

Targeted tests:

    node --test scripts/i19-source/test-source-freshness.mjs

Actual isolated diagnostic:

    node scripts/i19-source/fresh-source-checkpoint.mjs iv-baseline.json xp-baseline.json pinned-pvpoke-checkout

Exit 0 = current metadata agrees with compared reviewed bytes and all three
diagnostics completed. Exit 2 = current comparison incomplete or new source
content requires review, while available independent reports are retained.
Neither grants publication authority.
