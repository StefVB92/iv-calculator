# D9.1 IV source comparison: isolated actual-source diagnostic

A read-only check of the public PvPoke Git repository at one exact previously
reviewed upstream commit. Attribution and license: [PvPoke](https://github.com/pvpoke/pvpoke),
[MIT notice at pinned commit](https://github.com/pvpoke/pvpoke/blob/175bbf4794ca925842c0f65d02f71ffd24e22a1d/LICENSE).
MIT covers licensed material, not proof of all underlying third-party rights.
No source artifact is checked into this test branch. Exact Git identity, bytes
and license notice verification do not constitute release evidence, independent
CPM verification, authenticated current trust, or production rights admission.

The public Rev4 baseline is pinned by Git blob and (on hosted test) exact data
branch commit. Source checkout origin, HEAD, Game Master, CPM and license Git
objects are pinned. The comparator uses the existing IV generator read-only;
no candidate object or DB is returned or written. Exact applicable form,
Shadow, Mega and level-specific CPM differences are reported where the existing
generator can construct a valid projection; malformed, removal or incompatible
mapping inputs rejected by the generator HOLD with its error. A CPM difference
requires independent confirmation; the projection uses baseline CPMs to avoid
an expensive unadmitted all-form rank rebuild. The B10 production candidate
rank validation remains separate. Only first 99 CPMs (levels 1–50 in half-levels)
are app scope; extra source values are not admitted. No production transport,
registry modification, release approval, credentials, or schedule.

Observed current source (22 Dec 2026): upstream master
175bbf4794ca925842c0f65d02f71ffd24e22a1d, GM timestamp 2026-12-13 21:54:36,
versus Rev4 source timestamp 2026-12-09 22:25:38. Manual read-only comparison
of old/new Game Master shows timestamp, cups and formats changed; Pokémon and
Shadow records unchanged. Existing source irregularities (also present in old
GM): duplicated Shadow IDs exeggutor_alolan, gardevoir_mega, meowth, persian,
salamence_mega; orphan Shadow ID morellul. Explicit diagnostic warnings only:
no new forms, removals or revisions inferred from duplicate/orphan records.
955 groups, 1069 ordinary forms, 64 Mega/Primal forms and 99/99 app CPMs match.
Status remains HOLD for admission even on a semantic match.

## Release/CPM corroboration boundary

[Leek Duck API documentation](https://pokelitee.github.io/leak-duck/) describes
active raids (including a Shadow flag), Rocket lineups, eggs, research, current/
upcoming events and event archives. These are contextual observations, not a
complete permanent form-specific availability ledger. A missing row is not a
removal; planned events or announced debuts are not proof of actual availability.
Boss capture form and Mega/Primal identity must be distinguished. No exact
independent complete CPM table with reviewed origin/rights established here.
Existing PvPoke CPM blob is unchanged, so no new CPM change needs confirmation.
Use separate exact, actually released form/Shadow/Mega facts and separate CPM
evidence if an applicable change appears. Do not equate derivative publications
with independent lineage, or treat current source release flags as verified
launch evidence. No new automated Leek Duck or official-site extraction enabled.

Local targeted tests (with verified Rev4 file):

    IV_BASELINE_PATH=/path/to/pokemon-database-v1.json node --test scripts/i19-source/test-iv-source-compare.mjs

Local pinned-byte diagnostic with exact verified source files:

    node scripts/i19-source/iv-source-compare.mjs --files baseline.json gamemaster.min.json Pokemon.js LICENSE

Hosted diagnostic uses the exact checkout instead:

    node scripts/i19-source/iv-source-compare.mjs --git baseline.json /path/to/pinned-pvpoke-checkout

Exit 0 means matching semantic projection, not permission to publish.
Exit 2 denotes a difference or invalid input requiring review; neither exit
status grants authority or produces a candidate. New upstream head must be
reviewed and explicitly pinned (no moving refs or unattended refresh).
