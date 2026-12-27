# I21 Phase C — C2 Evolution Mapping & Special Forms

26 December 2026 CET. Extends C1 commit `bf8253b53063e6acf1e39b42a979f30371152188` on isolated `test-i21-c1-source`. Production main and IV Rev5 data are unchanged by this work. No app build, workflow, secret, release, ZIP or Timeline update. B15 7/10.

## Decisions and boundaries

- Source intake reads the same exact pinned PvPoke and IV/availability blobs and exposes all source-consistent available normal/Shadow IDs, not just ranked IDs. Preserve the 2,948 original rankings.
- C2 output is **review-only**, not a new database or published database revision. It contains 756 distinct reachable edges (159 with explicit conditions) and five view identities reusing existing numeric IV keys. The primary evidence remains PvPoke; independent sources verify exceptional mappings. The 756 edges are not a claim of independent manual verification of every ordinary evolution.
- Exact ordinary regional routes only; event-only transformations are not admitted as always-available evolutions without event context. Released Kleavor and Wyrdeer remain selectable as their own forms, but no Scyther/Stantler evolution path is shown; the normal and Shadow regional Alolan Marowak event route is also excluded.
- Rockruff already has one canonical numeric form and three Lycanroc forms; I21 adds only one Dusk-eligible Rockruff view identity. Midday/Midnight and Dusk must never be shown as possibilities from the same exact Rockruff. Source aggregate score is explicitly reused, not a new rank row.
- Maushold Family of Three/Four both reuse canonical Maushold IV data and aggregate source score after identical stats, types and move-set checks. No independent new ranking rows. Toxtricity Amped/Low Key reuse the canonical IV stats, **not** the aggregate rank/score until the source variant move discrepancy (Swift missing) is resolved. Source scores remain in underlying ranking list.
- Tyrogue routes carry highest-IV condition codes (Attack/Defense/HP). The D-phase engine will evaluate ties and retain all highest-stat matching outcomes; no user gender/current CP/level input added. Gender-dependent outcomes and known random branches have explicit condition codes; other conditions are concise categories, not a comprehensive or time-sensitive item/task/candy guide. No promised outcome when conditions cannot be verified.
- Existing duplicate source identity Swalot (`swalotm`) is not added as a second evolution result; preserve legacy form IDs, favorites and rank index until integration decisions.
- Three actual, historically released species missing from Rev5: Spewpa (665, 48/89/128), Cosmog (789, 54/57/125), Cosmoem (790, 54/242/125). Independently corroborated numeric data and actual release evidence, but upstream marks them false. C2 carries proposed reviewed additions with exact data only, no rank (N/A). C3 must integrate these with existing IV release gates and generate all three legacy rank-1 index entries before activation. Never mark them announced.
- C3 also needs one compatible extension in the existing schema-1 IV payload; test legacy-reader behavior, content-only revision changes, reviewed corrections and automatic refresh/failure retention with existing I19 infrastructure. Source changes causing new unreviewed exceptions fail closed. No Phase D engine/UI work in C2.

## Evidence

- PvPoke commit 2b9adddd7822643eb81a606d2669f2cdca561c84, MIT license and all C1 source blobs verified against the pinned Git object IDs.
- The explicit corrections and condition rules carry source URLs in evolution-projection.mjs. Key independent evidence:
  - Rockruff: https://pokemongo.com/news/lustrous-odyssey-2024
  - Maushold: https://bulbapedia.bulbagarden.net/wiki/Maushold_(GO)
  - Toxtricity: https://bulbapedia.bulbagarden.net/wiki/Toxtricity_(GO)
  - Tyrogue: https://bulbapedia.bulbagarden.net/wiki/Tyrogue_(GO)
  - Gender-specific routes: https://pokemongohub.net/post/guide/go-hub-guide-to-special-evolutions/
  - Hisuian Sliggoo: https://pokemongo.com/gowildarea/sendai/gameplay
  - Galarian Corsola: https://bulbapedia.bulbagarden.net/wiki/Cursola_(GO)
  - Ordinary vs event routes: https://pokemongo.com/gotour/global?hl=en
  - Kleavor: https://bulbapedia.bulbagarden.net/wiki/Kleavor_(GO)
  - Wyrdeer: https://bulbapedia.bulbagarden.net/wiki/Wyrdeer_(GO)
  - Spewpa: https://pokemongo.com/news/vivillon-launch-postcard-feature and https://bulbapedia.bulbagarden.net/wiki/Spewpa_(GO)
  - Cosmog/Cosmoem: https://bulbapedia.bulbagarden.net/wiki/Cosmog_(GO) ; https://bulbapedia.bulbagarden.net/wiki/Cosmoem_(GO) ; https://pokemongo.com/news/astraleclipse
  - General independent exceptional family review: https://bulbapedia.bulbagarden.net/wiki/Evolution_family_(GO)

## Targeted local validation

`node scripts/i21-data/test-evolution-projection.mjs SNAPSHOT_DIR`: 56/56 assertions (exact special routes, blocked routes, gender/IV/random/time codes, aliases, missing forms, no duplicate edges, no Shadow crossing). All original C1 source assertions also rerun because intake now exposes identities and shares fixture loader: 26/26. No physical or GitHub Actions tests claimed. C2 review result:

- `rattata` → `raticate`: admitted
- `rattata_shadow` → `raticate_shadow`: admitted
- `scyther_shadow` → `kleavor_shadow`: replaced-or-blocked
- `girafarig` → `farigiraf`: unavailable-in-approved-source
- `girafarig_shadow` → `farigiraf_shadow`: unavailable-in-approved-source
- `stantler_shadow` → `wyrdeer_shadow`: replaced-or-blocked
- `burmy_plant` → `mothim`: admitted
- `burmy_sandy` → `mothim`: admitted
- `shellos` → `gastrodon`: admitted
- `basculin` → `basculegion_female`: unavailable-in-approved-source
- `basculin` → `basculegion_male`: unavailable-in-approved-source
- `darumaka_galarian` → `darmanitan_galarian_standard`: admitted
- `zorua_hisuian` → `zoroark_hisuian`: admitted
- `scatterbug` → `spewpa`: admitted
- `litleo` → `pyroar`: deduplicated
- `espurr` → `meowstic`: deduplicated
- `sliggoo_hisuian` → `goodra`: replaced-or-blocked
- `rockruff` → `lycranroc_dusk`: replaced-or-blocked
- `rolycoly` → `carkol`: admitted
- `carkol` → `coalossal`: admitted
- `toxel` → `toxtricity_amped`: admitted
- `toxel` → `toxtricity_low_key`: admitted
- `duraludon` → `archaludon`: unavailable-in-approved-source
- `lechonk` → `oinkologne`: deduplicated
- `tandemaus` → `maushold`: replaced-or-blocked
- `rattata_alolan` → `raticate`: wrong-form
- `rattata_alolan_shadow` → `raticate_shadow`: wrong-form
- `pikachu` → `raichu_alolan`: not-ordinary-route
- `exeggcute` → `exeggutor_alolan`: not-ordinary-route
- `exeggcute_shadow` → `exeggutor_alolan_shadow`: not-ordinary-route
- `tyrogue` → `hitmonlee_shadow`: blocked-shadow-crossing
- `tyrogue` → `hitmonchan_shadow`: blocked-shadow-crossing
- `koffing` → `weezing_galarian`: not-ordinary-route
- `koffing_shadow` → `weezing_galarian_shadow`: not-ordinary-route
- `mime_jr` → `mr_mime_galarian`: not-ordinary-route
- `elekid` → `electabuzz_shadow`: blocked-shadow-crossing
- `magby` → `magmar_shadow`: blocked-shadow-crossing
- `munchlax` → `snorlax_shadow`: blocked-shadow-crossing
- `quilava` → `typhlosion_hisuian`: not-confirmed-ordinary-route
- `bonsly` → `sudowoodo_shadow`: blocked-shadow-crossing
- `wynaut` → `wobbuffet_shadow`: blocked-shadow-crossing
- `tyrogue` → `hitmontop_shadow`: blocked-shadow-crossing
- `gulpin` → `swalotm`: duplicate-canonical-form
- `dewott` → `samurott_hisuian`: not-confirmed-ordinary-route
- `petilil` → `lilligant_hisuian`: not-confirmed-ordinary-route
- `darumaka` → `darmanitan_galarian_standard`: wrong-form
- `zorua` → `zoroark_hisuian`: wrong-form
- `rufflet` → `braviary_hisuian`: not-confirmed-ordinary-route
- `spewpa` → `vivillon`: admitted
- `espurr` → `meowstic_female`: admitted
- `goomy` → `sliggoo_hisuian`: not-confirmed-ordinary-route
- `sliggoo` → `goodra_hisuian`: wrong-form
- `bergmite` → `avalugg_hisuian`: not-confirmed-ordinary-route
- `dartrix` → `decidueye_hisuian`: not-confirmed-ordinary-route
- `rockruff` → `lycanroc_dusk`: replaced-or-blocked
- `morelull` → `shiinotic_shadow`: blocked-shadow-crossing
- `cosmoem` → `solgaleo`: admitted
- `cosmoem` → `lunala`: admitted
- `boltund` → `carkol`: wrong-family
- `rolycoly` → `coalossal`: skips-stage
- `toxel` → `toxtricity`: replaced-or-blocked
- `corsola` → `cursola`: wrong-form
- `lechonk` → `oinkologne_female`: admitted
