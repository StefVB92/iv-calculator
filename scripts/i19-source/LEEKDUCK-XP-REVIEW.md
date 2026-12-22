# D9.1 Leek Duck XP read-only verification

Owner confirmed the recorded Leek Duck permission interpretation: scoped retrieval
of factual trainer-level data from the reference page and attribution. No image,
item, reward artwork, account information or event page retrieval is required.
Attribution: [Data provided by Leek Duck](https://leekduck.com/references/trainer-levels/).

This isolated adapter compares the exact pinned published XP Rev3 baseline with
the 80 cumulative thresholds, 80 increments and 40 task conditions. Task wording
is recognized using explicit condition patterns, not fuzzy matches; order alone
does not count as a change. New levels, task count changes, malformed HTML,
unknown tasks, inconsistent values, or any mismatch hold for review. XP action
rewards, including individual research reward XP, are outside this increment.

This is not an authenticated source registry or an admitted observation. It
does not create a candidate DB, schedule, publish, request write credentials,
or modify the existing source trust policy. A second independent corroboration
and D9.2 gate remain required for production. The review-only output supplies a
source URL, SHA-256 and exact numeric or semantic change details; neither the
digest nor a matching baseline proves independent origin or future freshness.
The existing Rocket, IV and XP production branches are unaffected.

Local synthetic tests:
```sh
python3 scripts/i19-source/test-leekduck-levels.py
```
One read-only hosted check (exact branch and source URL):
```sh
python3 scripts/i19-source/leekduck-levels.py --live
```
