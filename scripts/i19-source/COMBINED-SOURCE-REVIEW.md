# D9.1 combined diagnostic checkpoint

One read-only coordinator invokes the previously verified IV comparator, Leek Duck
level/task adapter and XP action comparator as separate bounded subprocesses.
The three adapters and source trust/authority gates are unchanged. GitHub Actions
checks out pinned public source and IV/XP production baselines separately with
Contents: read and no credential persistence. The only fresh source HTTP
request is the previously scoped Leek Duck trainer-level reference. The IV source
is the reviewed fixed PvPoke commit, not a moving or unattended source head.
XP action evidence is the pinned manual review, not live action retrieval.

- Each subprocess has an independent bounded input preflight, output limit and
  timeout (90/45/30 seconds). Launches run independently, no retry or shell.
  Child environments are reduced to operating-system essentials; no service
  secrets or write tokens are required. Stderr is not included in the report.
- Adapter reports must have the expected transport, pinned source/baseline
  identities, review artifact hashes and internally consistent coverage and
  outcome. Known IV/XP baseline metrics and exact action baseline row digest
  are checked. Candidate/DB/write payloads and authority assertions are rejected.
- A valid change report (exit 2 on IV or levels) remains a completed comparison
  requiring review, not a failed source. Missing, malformed, unsafe or failed
  results are independently classified as source-error; no false unchanged
  result. One failed source cannot suppress the other reports. If XP's common
  baseline is unavailable, both XP checks fail separately while IV can finish.
- Full output retains exact current differences, historical observations,
  warnings, manual action coverage and individual holds. The compact GitHub log
  omits only the full 73-row action matrix; exact discrepancies and receipts
  remain. IV and XP both have separate comparison state and admission HOLD.
  Exit 0 means all three diagnostic reports completed, not trust or release.
  Exit 2 means at least one diagnostic could not complete, or invalid CLI input.
  The hosted checkpoint additionally asserts expected comparison values and
  checkout success after printing all available comparison results.

No candidate or live database is generated; no approval/registry mutation,
notification dispatch, schedule, publication or write authority exists here.
The D9.2 authority/expiry gate is unchanged and remains closed. Review coverage
does not establish source freshness, scope/rights, independent original lineage
or complete condition evidence. Current source authorization/refresh and
production activation remain separately unresolved.

Actual pinned diagnostic (one permitted HTTPS reference retrieval):

    node scripts/i19-source/combined-source-review.mjs --live-pinned /path/to/iv-baseline.json /path/to/xp-baseline.json /path/to/pinned-pvpoke-checkout

Offline diagnostic (Leek Duck supplied local HTML fixture, pinned IV bytes):

    node scripts/i19-source/combined-source-review.mjs --fixture iv.json xp.json gamemaster.min.json Pokemon.js LICENSE level-fixture.html

Targeted coordinator tests:

    node --test scripts/i19-source/test-combined-source-review.mjs
