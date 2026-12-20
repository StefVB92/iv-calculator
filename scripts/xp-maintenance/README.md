# I19 C9 – XP maintenance (isolated candidate)
 
**Not activated.** No production writer, remote source fetch, live schedule,
real credentials, production DB/state/gate mutation, issue/mail sending, or
appbuild. The dedicated push-only test workflow uses read-only repository
permissions and no persisted checkout credentials. Its Git write tests use
temporary local bare repositories and an exact test ref only. Never merge this
test workflow into main; D07 cleanup is mandatory.
 
## Pinned design and inputs

- project-docs 6455a014bdb999b145cbb7e6e370ab26b2a24065 (C0–C8).
- Candidate base main 19c901f3b4aeaedaea421a8b572295be7d17e74c.
- IV B9/B10 reference 4fed41d9c352bfab11bd8d92a35916d3cacf13ec,
  unchanged; reuse the pure gate, AES-GCM state, persisted retry reservation,
  CAS/direct-successor/readback, notification planner/watchdog and ledger
  claim patterns independently. No runtime import/dependency on IV or Rocket.
- XP schema2 Rev3 exact baseline blob 90da60bac30a2485ddefdf4a8e5d3c42cb576c40;
  schema1 Rev2 frozen blob 3fea233f2748559e6de61661df09db47e4a415f2.
  Both fixture files are byte-identical public project data; all proposed test
  changes and evidence URLs are synthetic, not source claims.
 
## Components and constraints
 
- contract.mjs: exact fixed schema, 80 cumulative levels, 40 research tasks,
  73 fixed reward identities; installed-baseline and embedded-baseline evidence,
  task reorder/evidence-only no-op, semantic diff including derived incremental XP
  per level. Confirmation alone is content. Coupled totals: catch/evolution/spin
  groups require complete reviewed group evidence and coherent aggregate; no
  partial group changes or speculative derived values.
- evidence.mjs: independently trusted digest, exact synthetic registry JSON,
  source age 15m; official exact evidence OR two distinct reliable source owners
  and reviewed independent lineages matching permanent condition and exact value.
  Unreviewed rights, future claims, temporary rewards, ticket, optional doubling,
  applied Lucky Egg, local/remote-only reward mismatches, and conflicts cannot
  authorize affected values. Copy-derived sources count once. Preserve affected
  values and allow independent verified items; structural/aggregate errors
  fail closed. Registry trust is deliberately injected and synthetic-only:
  *no* actual source coverage, permission, authenticity or publisher trust is
  asserted. C9 does not add a real-source adapter.
- core.mjs: XP separate key/domain (XP_STATE_KEY not provisioned), exact migration
  rev3 bytes; separate schema1 frozen endpoint, authenticated history index
  including manifest and report digests; atomic revision, immutable exact
  before/after hashes and full rows, monotonic recovery and per-cell quarantine.
  Approval digest binds full recovery preview and exact historical/current/new
  revision; no automatic rollback. Each genuine content revision or recovery
  has one stable XP Timeline identity; migration and no-op produce no event.
- cycle.mjs, publication-gate.mjs, staging-git-store.mjs: persist reservation,
  rerun with exact ref lease, independent gate permit and per-execution latch.
  A stop or any gate identity change closes current run; reread immediately
  before local write, verify readback. Separate-ref race remains (no atomic
  cross-ref read/write claim); hard-stop isolation and scoped writer required D.
- Daily 11:37 Europe/Brussels including DST (09:37 UTC summer / 10:37 UTC winter);
  three additional temporary-failure retries, at least 30 min between attempts.
  Nominal local 12:07, 12:37, 13:07; catch-up and delayed execution use persisted
  day/attempt timestamps; no infinite retries for conflicts. Manual independent,
  event trigger reserved but disabled. No active schedule; actual GitHub
  schedule, deadline, catch-up and triggering implementation in D.
- notification-plan.mjs, report-notices.mjs, local-notice-ledger.mjs, watchdog.mjs:
  independent xp identities, stable review/publication dedup, local durable
  one-time claims, no repeat after uncertain delivery, report exact SHA binding,
  synthetic receipt readback. Full reports are immutable (not message-length
  limited), include per-row old/new (also Unconfirmed and Lucky Egg behavior),
  source references, exact observed values and reviewed-record digests, reviewed conditions, approval reason and before/after
  revision hashes; recovery records exact historical evidence, not a new
  source assertion. First three genuine XP content revisions independently
  counted; migration, recovery and no-op do not count. Inloop review is
  retrospective, never a gate on the next verified revision.
  Report payload is stored only in local test Git during tests.
  No real owner delivery or private report access claimed.
 
## Test 
   
Run from repository root with Node 24:
 
    node scripts/xp-maintenance/test-c9.mjs
 
Test extracts the actual unchanged Build46 XP validator/chooser directly from
index.html; tests both installed and embedded baselines, all generated revisions,
rollback rejection, exact v1 legacy bytes, synthetic source policy, full report
(83 rows), independent counter, recovery quarantine, schedule/DST, bounded
retry/replay, gate revocation, CAS/readback, durable local notice ledger restart
and no repeat after uncertain send. Original IV 459/459 not rerun. No live source
or physical device tests. C10 remains a separate targeted final validation.
 
## Mandatory Phase D gates (none waived)
 
Real authorized source intake/rights, exact independently reviewed conditions
and full coverage, authentic current gate/state/head and trusted registry
configuration, no-cost scoped server writer and old writer exclusion, actual
stop/revocation/cutover race controls, free private reports/projection and
authenticated owner delivery/monitor with scoped permissions, actual schedule
and retry catch-up/watchdog (deadline to be agreed), Timeline trigger/fallback
at 12:47 local plus exactly-once replay, offline/device/client legacy integration
and optional default-off toast. Implement and verify equivalent detailed IV
reporting including relevant derived CP/rank/CPM effects in D without changing
the original IV candidate in C. No paid plans/services; leave any unsafe
component disabled. Separate explicit production approval.
