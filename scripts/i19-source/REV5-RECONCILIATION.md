# D9.1 — Revision 5 production baseline reconciliation

23 December 2026 CET. The owner confirmed in the live IV Calculator that
Revision 5 displays Mega Froslass. This is a practical UI verification, NOT
an observation of the Pokémon being available in Pokémon GO.

The pre-existing production updater, run 51252846094 / job 158316150375,
published Revision 5 at 06:05:43 CET (commit 1bef0c169c935f18c9e1327cba71aaf469fba66b).
This was not an I19 deployment. Compare exact Rev4/Rev5 Git blobs and the two
reviewed upstream commits, pinned in rev5-reconciliation.mjs. Current
PvPoke head observed by connector on 23 December: 0af1aa7832c1ac5b26343037ade2a4fbe7194fbb,
one commit ahead of 175bbf4794ca925842c0f65d02f71ffd24e22a1d, no divergence.
Both relevant GM and Pokemon.js blob hashes changed; license blob unchanged.
No independent publisher-signature inference and no current trust admission.

Actual byte-exact reproduction from the existing generator and exact new
source, both old/new database validation and complete semantic comparison:
955 groups, 1069 ordinary forms, 99 app CPMs, unchanged ordinary rank index;
64 -> 65 Mega/Primal entries, only froslass_mega added, Ice/Ghost, dex 478,
ordinary catchId froslass. No ordinary/removal/Shadow/stat/CPM delta. Both
full upstream CPM arrays have 109 identical values; Pokemon.js changed
outside that literal. PvPoke GM added one species row, changed 20 existing
rows (Mega Manectric/Glalie tags/extra charged moves; 18 Silvally forms'
fast/charged moves), moves list changed; no Shadow list change. These
additional raw move/tag differences are not changes to the app database.

## Inherited unadmitted content is a real migration gate

PvPoke has released:true for froslass_mega already, whereas the official
Pokémon GO [announcement](https://pokemongo.com/news/froslass-super-mega-raid-day-2027?hl=en)
places its debut on 9 January 2027, 14:00 local time. At the 23 Dec review
it is announced, not yet effective; the announcement alone remains
insufficient after the date. Belgium's local time is used for the example,
not a globally simultaneous release instant. Owner's app observation is not
in-game release proof. Retain the current production bytes; do not silently
remove, roll back, mark released or auto-refresh a trusted registry.

A targeted synthetic-policy, in-memory core probe verifies that from Rev4
the B9 candidate rejects the addition with Unverified release:
mega:froslass_mega. From Rev5 the same source returns unchanged without a
release call, so simply switching a baseline would conceal the inherited
unadmitted record. The original migration core explicitly refuses Rev5
even with a matching expected blob and simulated activation approval.
Never alter the migration revision to 5 as a one-line bypass. These probes
grant no policy rights and do not write files or refs. They are synthetic
policy controls applied to actual pinned data, not a production authority
test.

Before integration: record the inherited content explicitly as unresolved,
obtain actual release evidence or agree a separately scoped treatment for
already-live provisional content, retain independent attribution, trust and
release gates, bind migration authorization to exact then-current production
revision/blob/head and validate the migration package/current historical
immutable revision semantics. If production advances, re-review the new
delta instead of treating this historical checkpoint as fresh. Existing
Rev4-based D9.1/B9/C9 checks remain historical or independently valid for
their scoped assertions; no silent repin; no replay of prior tests without
technical cause. XP and Rocket independent, no changes. D9.2 remains HOLD
CLOSED despite 2/2 successful natural expiry witnesses. No production
credential, workflow activation, release, or paid service.

## Tests

Run only the targeted test suite using the seven exact input byte objects
(two data versions, both upstream GM and Pokemon.js snapshots, license).
The dedicated GitHub workflow checks out each exact commit without persisted
credentials, executes the targeted tests and outputs the diagnostic. Exit 0
means reconciliation completed; status remains HOLD. No candidate package,
release admission, output data file or publication instructions are emitted.
