# Actual synthetic package readback / pending independent receipt proof

The two successful writer executions and issuer-cutoff runs are documented
in PROJECT_STATUS.md on project-docs. Both test installations are suspended,
both issuer policies fenced, and the independent no-bypass hard stop is
active. No production authorization. No additional permissions needed for
the following local verification.

This directory retains two minimal public synthetic evidence records
and the exact relevant commit, tree and receipt-ref fields read from
GitHub after the tests. Evidence is not supplied by an updating worker.
The connector returned exact fixture bytes rather than the native
GitHub blob response envelope; the tests reconstruct only that envelope
and independently verify its Git object hash. This is a replay of actual
host readback, not a second hosted workflow. A trusted provider read
transport is still needed for a consumer on a live host.

pilot-receipt.mjs has fixed repo/DB/commit/run/job/fixture expectations.
It checks both complete actual writer proof records, validates synthetic
package identity, direct parent, exact inventory, SHA-1 blob identity and
SHA-256 package digest, and prepares two sequence-zero receipts (synthetic
revision 1). The actual receipt refs still point to the empty root.
No receipt is yet accepted. Locally simulated new receipt objects and
pins prove the positive and negative consumer path but are not hosted
receipts. The separate operator must hold the expected bootstrap pin
outside BOTH writer apps and their selected repo. The protected remote
receipt ref must independently agree with that pin before consumption.
This sample is a fixed bootstrap demonstration, not an unattended pin
service, future-update consumer or app cache integration.

The connector denied creating a Git tree in the synthetic repository
(HTTP 403 Resource not accessible by integration). No staged remote
receipt commit resulted. Do not retry with expanded connector scope,
change installation permissions or weaken rules to work around that
denial. Owner-side synthetic receipt authoring is the designated
authority, and needs its own controlled approval/test. Keep the two
writer Apps suspended and their issuance fence in place. If proceeding
with a supervised test, verify all eight rulesets and five refs before
the isolated receipt-only change, retain independent exact receipt
pins, test each approved receipt independently, restore hard stop and
verify closure and every head. Do not open the stop while unattended.

Test with:
node --test scripts/i19-security/hosted-publication/pilot-receipt.test.mjs

15/15 targeted controls passed. Earlier verified tests retained.
No production writes, production validator, cursor/cache installation,
unattended receipt/anchor authority or paid service added.
