# D9.2 — keyless GitHub federation pilot (inactive template)

**Decision / no deployment:** 18 December 2026 GitHub launched workload
federation in public preview. Organization-owned private Apps on any plan can
trust one top-level Actions workflow file, repository, branch and selected
trigger event per policy, with optional additional claims. No static App
private key is needed. It is not currently offered for personally owned Apps.
The existing personal repo, Pages URL, live databases and Rocket must not be
transferred, edited, re-pointed or activated by this pilot. All old sandbox
writers remain permanently denied unless a separately approved future design
proves real safe re-admission. Pilot files are **not** installed as workflows
in the personal repository or previous security sandbox.

Official references (reviewed 23 Dec 2026):
- https://blog.github.com/changelog/2026-12-18-github-apps-now-trust-actions-workflows-as-credentials/
- https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/creating-a-workload-federation-policy-for-a-github-app
- https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/workload-federation-in-github-apps
- https://docs.github.com/en/get-started/learning-about-github/githubs-plans
- https://docs.github.com/en/actions/concepts/billing-and-usage
- https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets

## Scope and preflight

With owner's separate consent, create or use a fresh GitHub Free organization
owned by Stef. One empty public pilot repository, synthetic data only, standard
GitHub-hosted Ubuntu runner. No paid runners, packages, storage, billing plan,
external services, new access to personal repo, or actual game data. One new
private org-owned App installed on **only** the pilot repo; metadata read and
contents read only; no administration, Actions, workflows, secrets, issues,
or any write permission. No App private key generated or retained. Do not
reuse earlier test Apps/keys; if keyless registration is not available, stop.
Keep all production endpoints as they are. Before running, confirm exact
org/repo identity, unique App ID/installation/client ID, selected-repo
installation only, read-only permissions, protected default branch, controls
against unauthorized workflow edits, no legacy App access, no private keys,
no nonterminal runs, no public secrets. Deny creating/deleting/force-pushing
unapproved refs; only owner can change main. No ruleset bypass for the pilot
App. Production/publication is out of scope.

## Exact pilot setup after explicit approval

1. Copy `probe.mjs` into the new repo at `scripts/probe.mjs`. Copy the two
   provided inactive YAML templates to `.github/workflows/federation-allow.yml`
   and `.github/workflows/federation-deny.yml`. Do not copy mocks or this repo's
   game source/evidence. Verify exact bytes and pinned checkout; protect main.
2. Set nonsecret repository variables `PILOT_REPOSITORY` (canonical org/repo),
   `PILOT_REPOSITORY_ID`, `PILOT_OWNER_ID`, `PILOT_ACTOR_ID`,
   `PILOT_APP_ID`, `PILOT_INSTALLATION_ID`, `PILOT_CLIENT_ID`. Verify all numeric
   identities from GitHub admin/readback. No secret values in vars.
3. Create **one** workload federation policy for the new App with default
   Actions issuer/audience, exact pilot repo, main branch, top-level workflow
   `.github/workflows/federation-allow.yml`, selected `workflow_dispatch`
   event only, optional exact repository/owner ID, actor ID and `run_attempt`
   claims where supported. No wildcard, other trusted workflow or branch.
   No policy for `federation-deny.yml`. Trust no user PR, comment or fork job.
4. Dispatch positive once: obtain OIDC token for `https://github.com/login/oauth`,
   authenticate exact App/installation, request repo + contents-read scoped
   installation token, independently verify exact one repo + permission scope,
   read exact current synthetic main, revoke token best effort with required
   204 success, confirm refs unchanged. No token copied, emitted, persisted or
   included in a result. Only safe boolean/status results. Failed/uncertain
   run holds; do not loop. Negative workflow attempts only App self-read (no
   token mint), exact documented 401 with federation denial required.
5. With owner consent remove only the pilot's policy (not existing Apps/keys).
   Dispatch the same former positive workflow with `expect_denied=true`; it
   attempts only App self-read, not token mint, without changing code or policy
   scope; acceptance after policy removal = HOLD. Independently confirm no
   policy/alternate issuer/private key. This shows issuance denial for sampled
   trusted workflow after removal, **not** irreversible expiry of old tokens
   or continuous closure. If performing a timed real natural-expiry experiment,
   use separate explicit approval and closed read-only pilot; do not repeat
   old natural-expiry witness merely to obtain familiar output.

## Future production design (not authorized)

If pilot passes, prefer new distinct organization-owned private Apps with no
static keys and precise protected workflow policies, IV and XP separate,
workers read-only and trusted publisher independently revalidating evidence.
Keep old principal excluded at server rules permanently; do not merely trust
revocation or workflow concurrency. Existing app stays personal; new org data
endpoints are prospective and require verified consumer update / explicit
release approval. Old app/legacy endpoint behavior and migration strategy must
be decided before cutover. No automatic fallback to a revoked old writer or
stale data branch after cutover. Rocket remains unaffected. A read-only pilot
proves neither branch write/stop/resume enforcement nor durable independent
receipt custody; those tests and separate authority staging plus public
consumer acceptance of settled verified receipts are still required.

GitHub protected refs can prevent force-push/delete and restrict updates, but
REST non-force single-ref fast-forward is not an atomic multi-ref gate/data/
receipt transaction. Design candidate: one exact per-DB package ref and an
independently protected journal/receipt authority, explicit pending and settled
states; verified consumer accepts only settled exact commit/receipt; retain last
known good on interruption or mismatch. GitHub-only separation of credentials
and repos is logical trust separation, not independent survival of GitHub or
owner compromise. If a truly external durable trust anchor is required, the
zero-cost design needs an explicit extra decision. No policy relaxation or
production activation without separate approval and actual end-to-end proofs.
