# D9.1 XP action manual-review comparison

The checked-in manual observations transcribe the 22 December 2026 review on
project-docs, commit 4b5a758b30b35af247a567c7833125a3e149750a. The input is pinned
by SHA-256; the Rev3 baseline is byte-pinned by the approved C9 Git blob.
No live source retrieval is implemented in this increment. The evidence has
NOT been admitted under the source registry and does not establish authorization,
independent origins, future freshness, or production-ready evidence. The existing
Leek Duck trainer-level adapter is separate and unchanged.

The read-only comparator enumerates exactly the fixed 73 action keys, calculates
reviewed component sums, distinguishes units, excludes known event/ticket/Lucky Egg/
optional doubling and mode-specific incompatible observations, preserves unknown
conditions rather than assuming them false, distinguishes historically superseded
observations, and reports original and observed amount/units/Lucky Egg eligibility
with source information. An amount correspondence is not a trusted observation;
even a complete condition set cannot cause admission through this module.
A missing/invalid/duplicate/extra key, invalid condition or unpinned artifact
fails closed. The Super Mega row has review context but no newly substantiated
numeric observation. No arbitrary web text is parsed or fetched.

All 73 remain HOLD for automatic admission; 58 have multiple amount-matching
publications, 9 insufficient amount evidence, 6 unresolved discrepancies in
amount or unit. Several mode/bonus conditions remain unknown even for matching
amounts. Preserve all seven existing provisional flags and every database byte.
No candidate database, writer, new schedule, trust registry update, or publication
path exists. The existing C9 coupled reward/group rules and D9.2 security gates
are unchanged. To review newly obtained authorized data, explicitly version and
re-pin the reviewed input with independent evidence, rather than automatically
trusting an arbitrary file or replacing the pinned digest.

Local targeted commands:

    node --test scripts/i19-source/test-xp-action-compare.mjs
    node scripts/i19-source/xp-action-compare.mjs

The second command may optionally take the exact pinned XP Rev3 JSON file as its
only argument. Exit 0 means the diagnostic ran, NOT that the evidence was admitted;
the output remains status HOLD. Malformed/unpinned inputs exit 2 with HOLD.
The isolated hosted workflow checks the exact pinned production XP commit with
read-only checkout credentials not persisted. No scheduled or production job.
