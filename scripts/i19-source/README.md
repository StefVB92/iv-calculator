# D9.1 isolated source/evidence bridge

Only explicit synthetic inputs are accepted; never a production source. No network
fetch, no source scraping, no credential, no writer, no new schedule. SOURCE-REVIEW.md
records the real source rights assessment. Real source integration remains blocked
where rights, verified exact coverage, provenance or authenticated retrieval are absent.

`openIntake` checks canonical, bounded, separately pinned reviewed registry and evidence
bytes with a trusted reader, minimum trust epoch, current review/source expiry,
15-minute observation transport window, exact HTTPS URL and owner allowlist,
scoped retrieval/distribution/offline/history rights, third-party-clearance and
attribution, per-source lineage, duplicate/invalid/future-evidence rejection,
and exact artifact digest. It rechecks current trust before admission/return.
Conflicting applicable evidence holds the change. Two matching reports must have
distinct reviewed organizations and independent original lineages; different
domains alone are insufficient. The epoch floor and readTrust are currently
local injection points, not proof of server authentication or durable protection.

`candidateIV` and `candidateXP` bridge the approved existing candidate contracts.
IV checks the actual local pinned Git snapshot identity plus reviewed exact source
binding, form/Shadow/Mega actual-release condition and separate CPM confirmation.
XP uses C9 condition, value, coupled-group, quarantine and exact semantic checks;
the bridge passes non-admitted claims as unverified, never upgrades uncertainty.
The evidence envelope binds reviewed observations to supplied artifact bytes; it
does not itself establish a real remote origin or parse arbitrary untrusted pages.
Only operator-reviewed fixture claims are admissible here. Never use a digest from
the source itself as authorization; no live policy/transport or cycle is enabled.

Run with an independently verified existing IV Rev4 baseline:
```sh
node scripts/i19-source/test-d9-1.mjs /path/to/pokemon-database-v1.json
```
Targeted integration assertions only; prior IV 459/459 and XP 179/179 are not
re-run or counted again. This branch overlays exact approved IV and XP candidate
trees; the original refs, public application and data are untouched. Remove
test-only workflow/fixture paths before any future production promotion.
