# D9.1 — isolated content transactions and semantic recovery

Extends the previous isolated draft 9a4e5942981a032900762d95fb3de0ea325cafa3,
not a new production migration. Schema-2 draft format now includes content
history from the initial migration; no earlier schema-2 package went live.

- The exact Rev5 legacy bytes remain the root of immutable content history.
  Review the current verified package, exact receipt, pinned source bytes,
  independent source/availability evidence and numeric/rank validation.
  New content increments the legacy revision by one and writes the new
  schema-1 legacy pointer, immutable DB and matching availability snapshot
  atomically. Metadata independently increments to bind each new DB,
  even where status does not change. Metadata-only changes can continue
  after content revisions. No-op/timestamp churn does not create metadata
  revisions. Existing B9 default behavior is unchanged.
- Complete content change reports include exact old/new form values, delta,
  CPM comparison and independent rank check count. Metadata reports include
  old/new reviewed identities. Content and metadata history are cross-bound
  to the encrypted state/manifest, with exact file bytes and monotonic
  history checks. No real publication time or active updater in this draft.
- Test case: two deliberately fictional reviewed Announced identities
  (ordinary and Mega) produce Rev6. Independent ordinary numeric stat
  correction also works while unchanged availability is rebound without
  a false status change. All synthetic source/evidence tests remain isolated.
- Semantic recovery uses the same B9 rank, mapping, Rocket manifest,
  payload, normalized IV-reference and favorites-impact checks. The
  pinned actual Rocket Revision 1 test snapshot is from rocket-data commit
  eb9d74455d409043f91559eb1a6ad31896f16546, manifest Git blob
  920ae1e647bd687d691d2104a0b3ebf0e31a7565, payload Git blob
  7cd0d6cbd8abb96a2b248d3b89aa1d3dff0ac3ed, sha256
  9b336421c8c255c6f03ee758994bfd897dd6953fdfc67529387de9bc6cced554.
  This is a fixed read-only actual snapshot, not an authenticated
  production-current reader.
- Preview identifies exact current receipt, historical bytes, proposed
  new revision, source compatibility, full status/form changes and
  potential unavailable favorites. Exact approval must bind preview;
  signed/authenticated operator approval remains pending. In the
  synthetic trial, restoring Rev5 content creates Rev7 (never force/reset).
  Existing Froslass Available status from separately reviewed **synthetic**
  evidence is retained if its form data is identical. Removed Announced
  synthetic identities are explicitly reported; dropping Available,
  changing a reviewed retained row without new review, or reintroducing
  removed tracked identities is held. Semantic hash of superseded content
  quarantined to prevent automatic replay. Retain all history and store
  the exact approved recovery preview, including favorite impact.
- Local Git only, same fixed test ref; exact receipt and final lease,
  gate-stop, snapshot source freshness/bytes/digests and Rocket-reader
  equality rechecked at final write gate. If any change, no ref advance.
  Corruption repair remains distinct exact-current restore. Source review
  and approval inputs remain synthetic; future production trust root,
  external authenticated head/receipt floor, D9.2 writer fence, actual
  notification/timeline consumers, and fenced cutover remain mandatory.
- Preparation path still conservatively holds Shadow/CPM/removal cases
  outside explicit recovery. Manual content origin/anti-overwrite remains
  to implement; broader global/actual-only policy and XP source admission
  remain pending. No production modification; no app build released.
