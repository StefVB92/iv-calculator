# I21 Phase C — C1 source intake (26 December 2026 CET)

Review-only candidate based on main `668a20bc39dbe84394d2a72c3b0cce19de51df7b`, design docs `9ce1c75a0442c30200e2c5a894e25892b6a47ea7`, IV Rev 5 from pokemon-data `c4d72d24c47044712bd234d231af7d2fc3eabfa4`. No app build, DB publication, activation, schema migration, workflow or production Timeline change. B15 7/10; I19 inloop 0/3.

## Source and reproducibility

PvPoke master pinned at `2b9adddd7822643eb81a606d2669f2cdca561c84` (game master timestamp 2026-12-24 17:14:30). MIT LICENSE exact Git blob verified. Each source file and the two baseline DB/availability files were read from its pinned Git tree and its raw bytes independently verified using Git blob hashing. The fixture reader expects these exact raw files (not normalized JSON):

| Local file | Git path |
|---|---|
| db.json | pokemon-data commit: pokemon-database-v1.json |
| availability.json | pokemon-data commit: availability.json |
| LICENSE | PvPoke: LICENSE |
| gm.json | PvPoke: src/data/gamemaster.min.json |
| 500.json | PvPoke: src/data/rankings/little/overall/rankings-500.json |
| 1500.json | PvPoke: src/data/rankings/all/overall/rankings-1500.json |
| 2500.json | PvPoke: src/data/rankings/all/overall/rankings-2500.json |
| 10000.json | PvPoke: src/data/rankings/all/overall/rankings-10000.json |

Run `node scripts/i21-data/test-source-projection.mjs SNAPSHOT_DIR`. The two modules pass Node syntax checks, and 26/26 targeted assertions pass locally against exact snapshots. No GitHub Actions run claimed.

The Little format is PvPoke Little Cup (evolution filter 1, exclusions shuckle/smeargle/meltan, level cap 50), not the separate all/500 list (168 rows). No temporary cups added. Rankings retain source positions and scores as-is; exact normal/Shadow IDs checked against existing canonical form IDs, Shadow admission, released flag, dex, stats, types and optional announced availability. Missing scores remain genuinely absent; no invented zero or automatic name mapping. Master source cap 10000 is only its upstream file identifier, not a new game cap.

| Format | Rows | Shadow rows |
|---|---:|---:|
| 500 | 528 | 177 |
| 1500 | 1157 | 374 |
| 2500 | 853 | 252 |
| 10000 | 410 | 118 |


2,948 ranking rows, including 921 Shadow rows. 738 reciprocal source-consistent forward edges (not an independently confirmed complete game evolution graph). 63 audit rows require review: forward duplicates, conflicting or missing parents, unavailable/missing targets and reverse-only claims. Do not treat reverse-only assertions as confirmed. Some entries may represent the same underlying source defect.

- Rockruff: official evidence confirms Dusk-compatible specimens differ from normal Midday/Midnight specimens: https://pokemongo.com/news/lustrous-odyssey-2024. Source only has one exact Rockruff identity and misspells the Dusk target. Do not combine routes.
- Hisuian Sliggoo: official evidence supports Hisuian Goodra, not the normal target: https://www.pokemongo.com/gowildarea/sendai/gameplay. Verify full route and parameters before admission.
- Tandemaus: official source confirms species debut and evolution https://pokemongo.com/news/ultra-unlock-better-together; PvPoke provides one released Maushold identity and two unreleased-marked form-specific rows with equal source stats, types and moves. Independently confirm both real forms before using explicit form aliases; no released-status rewrite here.
- C2: reconcile these exceptions and special conditions (Tyrogue, gender, random routes, regional/Shadow, absent-but-released forms and duplicate source rows). Verify exact mapping, then produce validated extension of the **same** schema-1 IV payload. Preserve legacy fields and source provenance; add semantic comparison and compatible existing I19 build/update/failure retention, validate against old reader and preserve production data. No app UI or build in C1. No public activation until explicit approval.

## Review queue

- `rattata` → `raticate`: parent-mismatch
- `rattata_shadow` → `raticate_shadow`: parent-mismatch
- `scyther_shadow` → `kleavor_shadow`: missing-source-target
- `girafarig` → `farigiraf`: unavailable-or-unmapped-target
- `girafarig_shadow` → `farigiraf_shadow`: missing-source-target
- `stantler_shadow` → `wyrdeer_shadow`: missing-source-target
- `burmy_plant` → `mothim`: parent-mismatch
- `burmy_sandy` → `mothim`: parent-mismatch
- `shellos` → `gastrodon`: family-mismatch, parent-mismatch
- `basculin` → `basculegion_female`: unavailable-or-unmapped-target
- `basculin` → `basculegion_male`: unavailable-or-unmapped-target
- `darumaka_galarian` → `darmanitan_galarian_standard`: parent-mismatch
- `zorua_hisuian` → `zoroark_hisuian`: parent-mismatch
- `scatterbug` → `spewpa`: unavailable-or-unmapped-target
- `litleo` → `pyroar`: duplicate
- `espurr` → `meowstic`: duplicate
- `sliggoo_hisuian` → `goodra`: parent-mismatch
- `rockruff` → `lycranroc_dusk`: missing-source-target
- `rolycoly` → `carkol`: parent-mismatch
- `carkol` → `coalossal`: parent-mismatch
- `toxel` → `toxtricity_amped`: unavailable-or-unmapped-target
- `toxel` → `toxtricity_low_key`: unavailable-or-unmapped-target
- `duraludon` → `archaludon`: unavailable-or-unmapped-target
- `lechonk` → `oinkologne`: duplicate
- `tandemaus` → `maushold`: duplicate
- `rattata_alolan` → `raticate`: reverse-only-parent
- `rattata_alolan_shadow` → `raticate_shadow`: reverse-only-parent
- `pikachu` → `raichu_alolan`: reverse-only-parent
- `exeggcute` → `exeggutor_alolan`: reverse-only-parent
- `exeggcute_shadow` → `exeggutor_alolan_shadow`: reverse-only-parent
- `tyrogue` → `hitmonlee_shadow`: reverse-only-parent
- `tyrogue` → `hitmonchan_shadow`: reverse-only-parent
- `koffing` → `weezing_galarian`: reverse-only-parent
- `koffing_shadow` → `weezing_galarian_shadow`: reverse-only-parent
- `mime_jr` → `mr_mime_galarian`: reverse-only-parent
- `elekid` → `electabuzz_shadow`: reverse-only-parent
- `magby` → `magmar_shadow`: reverse-only-parent
- `munchlax` → `snorlax_shadow`: reverse-only-parent
- `quilava` → `typhlosion_hisuian`: reverse-only-parent
- `bonsly` → `sudowoodo_shadow`: reverse-only-parent
- `wynaut` → `wobbuffet_shadow`: reverse-only-parent
- `tyrogue` → `hitmontop_shadow`: reverse-only-parent
- `gulpin` → `swalotm`: reverse-only-parent
- `dewott` → `samurott_hisuian`: reverse-only-parent
- `petilil` → `lilligant_hisuian`: reverse-only-parent
- `darumaka` → `darmanitan_galarian_standard`: reverse-only-parent
- `zorua` → `zoroark_hisuian`: reverse-only-parent
- `rufflet` → `braviary_hisuian`: reverse-only-parent
- `spewpa` → `vivillon`: reverse-only-parent
- `espurr` → `meowstic_female`: reverse-only-parent
- `goomy` → `sliggoo_hisuian`: reverse-only-parent
- `sliggoo` → `goodra_hisuian`: reverse-only-parent
- `bergmite` → `avalugg_hisuian`: reverse-only-parent
- `dartrix` → `decidueye_hisuian`: reverse-only-parent
- `rockruff` → `lycanroc_dusk`: reverse-only-parent
- `morelull` → `shiinotic_shadow`: reverse-only-parent
- `cosmoem` → `solgaleo`: reverse-only-parent
- `cosmoem` → `lunala`: reverse-only-parent
- `boltund` → `carkol`: reverse-only-parent
- `rolycoly` → `coalossal`: reverse-only-parent
- `toxel` → `toxtricity`: reverse-only-parent
- `corsola` → `cursola`: reverse-only-parent
- `lechonk` → `oinkologne_female`: reverse-only-parent
