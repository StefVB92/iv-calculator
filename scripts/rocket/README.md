# Rocket Intelligence – phase A (private testing only)

No actual Rocket payload belongs in this public repository, its logs, artifacts or preview deployments. No app, service worker, IV/XP update protocol, Pages or existing workflow modifications. This prototype does not publish or activate a scheduler. Upstream data rights remain a release gate under the revised 10 December 2026 agreement.

## Source and schema

- Source adapter: Leak Duck API, https://pokelitee.github.io/leak-duck/ (source: https://leekduck.com/rocket-lineups/). Public JSON, no key, API code MIT; underlying data rights not explicitly licensed by the API docs. Do not copy artwork, asset URLs or website editorial text.
- Read manifest.json, rocket_lineups.json, manifest.json again. Verify exact UTF-8 byte length and SHA-256, reject manifest races, HTTP errors, redirects, oversized responses, unknown schemas, missing bosses or types, slot gaps, duplicate entries and unresolved/ambiguous forms. Explicit regional name mapping and standard form names only; known IV form IDs required; encounter slots must be shadow-enabled in compatible IV DB. Review removed members rather than silently accepting missing coverage.
- Normalized schema 1 in rocket-schema.json; core.mjs provides stronger semantic checks. Member ID, kind, gender/type or null, 3 slots, encounter boolean, Pokémon IDs with shiny true only for confirmed available encounter or null (not confirmed). No quotes in the upstream API contract; separate verified source/mapping required for phase C utterance search. Source encounter flags are slot-level; confirm their semantics against original before public encounter logic. CP calculation and weather mechanics are phase D.
- Private state.json contains current approved revision, pending review, previous immutable revision values, source check metadata and emergency control. Approved revisions retain source SHA-256, upstream content-change date, IV DB revision and recovery origin. Content canonicalization ignores order and asset metadata; no revision for unchanged content. All retained revisions must validate against supplied IV catalog. Offline state is written atomically with owner-only permissions; no public app offline integration yet.

## Run locally (Node 22+ on a trusted Unix-like machine)

Use the actual IV database JSON downloaded separately from the pokemon-data branch. Do not put Rocket state in any repository, cloud-synced or public directory. The private runner restricts storage to a real owner-only subdirectory of the OS temp directory outside its checkout. OS temporary storage may be cleaned: preserve private state separately in a secure non-synced local backup if required; do not treat it as durable production storage. Example from repo root:

```sh
node scripts/rocket/private-check.mjs init /tmp/iv-rocket-private /private/path/iv-db.json
node scripts/rocket/private-check.mjs enable /tmp/iv-rocket-private /private/path/iv-db.json
node scripts/rocket/private-check.mjs check /tmp/iv-rocket-private /private/path/iv-db.json
node scripts/rocket/private-check.mjs status /tmp/iv-rocket-private /private/path/iv-db.json
# inspect pending data privately in state.json before explicit approval
node scripts/rocket/private-check.mjs approve /tmp/iv-rocket-private /private/path/iv-db.json REV HASH
# check-now is an intentional manual override of the daily guard
node scripts/rocket/private-check.mjs pause /tmp/iv-rocket-private /private/path/iv-db.json
node scripts/rocket/private-check.mjs recover /tmp/iv-rocket-private /private/path/iv-db.json OLD_REV
```

Use the canonical OS temp path (on macOS obtain it with `node -p "require('fs').realpathSync(require('os').tmpdir())"`). Exclusive mkdir lock prevents concurrent operations; if a process crashes and leaves the lock, verify no active runner before manually removing only the empty .lock directory. Errors retain last valid data. Failure exit code 2 means source rejected; 1 means operation/configuration failure. Logs contain only status and metadata, not payloads. Initial state paused. All approvals are explicit even after 3 reviewed source lineup changes. Baseline, shiny-only changes and recovery do not count towards the inloop period. Recovery advances revision number, retains provenance and requires paused state.

## Scheduling and eventual public architecture (not active)

The check command allows at most one scheduled network attempt per rolling 24 hours, including failed attempts. A private scheduler may invoke it on an hourly internal timer so scheduling drift does not skip an entire day; no HTTP until the 24-hour gate opens. No private always-on host is configured; enable/cron/launchd/production Actions not activated. Manual check-now is separate. Report persistent failures only (proposed threshold 3 consecutive attempts; no notification system enabled).

lastAttemptAt = attempted check; lastApiCheck = verified API payload; sourceChangedAt = upstream file content-change timestamp. Upstream workflow can publish successful files even when another scraper fails. Neither updated_at nor successful retrieval proves Rocket was freshly scraped. For production Source last verified, require Rocket-specific success evidence (e.g. documented per-Rocket heartbeat or verified successful scraper execution), otherwise freshness is unknown. Do not call a stable old snapshot outdated merely because it has not changed. Define 7-day warning from actual verification evidence; API connectivity alone must not reset it. Client Last checked remains separate in phase B/C. No automated upstream heartbeat adapter is wired yet. One real Rocket-specific check is verified: upstream Update Data run 48568677681, generate job 149230383355 explicitly logged a successful RocketLineupScraper at 2026-12-10T14:30:57.6253866Z; publish job and subsequent Pages deployment run 48568856667 succeeded. Use this evidence pattern in the private freshness adapter; fail closed if the log/heartbeat is absent or inconclusive. The API manifest's unchanged 2026-10-12 content date must not be used as freshness evidence.

Future production requires separate approval and rights resolution, Rocket-specific source verification, isolated tests, a dedicated Rocket-only publication target and manifest/hash binding (schema, revision, content digest, minimum compatible IV schema). Candidate validation + compare-and-swap expected head + single concurrency group; no force pushes, no appcode/IV/XP changes, allowlist paths only, least privilege read job and separately gated write job. Publish content and metadata atomically or content-addressed first then update the revision pointer. Confirm exact Pages delivery path and integrity before release. Emergency pause must prevent publishing, retain previous data, and recovery must be forward revision; no automatic appbuild or B15 increment. Keep history and user choice; client offline packaging/cache and updater integration are separate phases.

## Test evidence

Exact GitHub code verified by Git blob hashes and run under Node v22.16.0:
- node scripts/test-rocket-phase-a.mjs — 73/73 synthetic assertions (source normalization, schema, integrity, daily guard, approvals, provenance, simulated 3 changes, recovery).
- python3 scripts/test-rocket-private-cli.py — 67/67 assertions (native CLI with synthetic HTTP responses, actual local storage, permissions, lock, offline data retention and recovery). Python is a test-only dependency.
- Real upstream GitHub data branch snapshot inspected in memory against actual IV DB rev 4: 26 members, 78 slots, 214/214 options resolved; raw 58,818-byte SHA-256 matched manifest. No source payload committed. Actual HTTP access to API host failed due runtime DNS; native end-to-end live API / persistent real baseline not yet confirmed. One upstream freshness check was independently confirmed from Rocket-specific logs as above, not automated.
- N31 accepted repair is inherited from its isolated commit; original 95/95 adapted V8 checks, native full HTML entrypoint still pending.

No approval, publication, workflow activation or phase B release implied by these tests. Actual review count 0/3. 

## Automatic upstream verification (private candidate)

The private runner also queries the public GitHub Actions REST API for the latest successful Update Data run, matching attempt jobs and explicit RocketLineupScraper success in its generate log. Requires successful publish job; no credentials; missing/expired logs, failed checks or evidence older than 7 days block a new candidate and preserve the previous approved revision and prior verified timestamp. API checks do not reset upstream freshness. This is evidence of upstream scrape success, not cryptographic proof that a Pages deployment served a specific run's snapshot; the actual payload is separately bound to its double-read manifest and hash. Anonymous REST/log HTTP access still requires native online verification. No scheduled task or publication is activated.

## E2 isolated publication contract (not activated)

`publication.mjs` defines a proposed dedicated `rocket-data` target with a schema-1 manifest and immutable content-addressed `revisions/<revision>-<SHA256>.json` files. The payload retains the E1 envelope and normalized schema; the manifest binds UTF-8 size, SHA-256, IV minimum schema/revision, approved snapshot provenance and separately recorded upstream verification. The planner is pure: it refuses unauthorized operations, wrong targets, mismatched expected heads, pending/unapproved revisions and sequence or integrity violations. Unchanged payloads update only the manifest when fresh verification advances; recovery uses a higher revision, requires pause and explicit recovery approval, may proceed during source outage and must not claim fresh verification. Every data publication still requires explicit revision approval, even after the initial three reviewed changes. The test target name and paths are implementation choices, not an actual deployed endpoint.

`node scripts/test-rocket-publication.mjs` is the native test entrypoint. The final candidate passed 74 isolated V8 assertions using the inherited engine/core and a SHA-256 test shim checked against the abc reference vector. Native Node execution, durable state, authenticated atomic head lease/write implementation, actual scheduler/host, deployment/HTTP delivery, browser manifest reader/cache integration and installed PWA validation remain open. No target branch, job, endpoint, schedule, live updates or app release has been created. The existing E1 snapshot and attributions are unchanged. The earlier phase-A prohibition on public real data was superseded only for E1 by the documented Leek Duck permission and user approval, subject to third-party/API conditions; all other gates remain in force.
