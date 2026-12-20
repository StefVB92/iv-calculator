# I19 D9.1 — source review, 2026-12-20
This is an inventory of sources and limitations, not a live authorization registry.
All additional intake remains disabled. No source snapshots, private correspondence,
personal details, credentials, or automatically extracted game content are included.

| Source | Intended role | Rights and reliability review | Automatic intake |
|---|---|---|---|
| PvPoke | IV numeric source, exact pinned Game Master + CPM | [Repository](https://github.com/pvpoke/pvpoke), [MIT notice](https://github.com/pvpoke/pvpoke/blob/master/LICENSE). MIT covers licensed materials with notice; not proof of rights in all underlying third-party data or of exact released forms. Existing Rev4 and prior verified source provenance preserved. Independent exact release/CPM corroboration still required. | Disabled for new I19 path pending scoped rights and authenticated remote intake. |
| Official Pokémon GO news/help | Exact form release and permanent XP | [Official leveling announcement](https://pokemongo.com/news/pgo-leveling-update-details-2025); [current Explore terms](https://explore.scopely.com/terms?hl=en), §§4–6, restrict content extraction/automated access absent authorization or applicable statutory rights. Reliable primary publication, but an announcement alone is not proof of actual launch; milestone list not a complete 80-level table. | No automated extraction; human review only. |
| Leek Duck | Availability and XP corroboration | [About](https://leekduck.com/about/), [levels](https://leekduck.com/references/trainer-levels/). Owner's recorded Dec 13 permission covers factual data retrieval, processing, distribution, offline and historical use within Leek Duck's own rights, with attribution; sender independently unverified. Underlying third-party lineage and exact scope must be reviewed per dataset. | Pending validated permitted endpoint, exact scope and independent origin. No new direct scraping. |
| Leak Duck API | Possible transport for Leek Duck event context | [API docs](https://pokelitee.github.io/leak-duck/): free JSON, derived from Leek Duck, hash/size/change time manifest, explicit MIT source-code license. Not independent; no complete release history or full permanent XP/level feed declared. Manifest change time is not last successful scrape. | Disabled for IV/XP; existing Rocket integration unaffected. |
| Serebii | Supplemental levels/research/XP | [Trainer](https://www.serebii.net/pokemongo/trainer.shtml). Exact permanent conditions and independent provenance require review; no blanket automated use/redistribution authorization established. Earlier C1 conflicting battle figures remain unresolved. | Manual evidence only pending specific approval. |
| Bulbapedia | Supplemental | [Copyright policy](https://bulbapedia.bulbagarden.net/wiki/Bulbapedia:Copyrights). Original content is BY-NC-SA, with version exceptions and third-party rights; attribution, compatible downstream license and scope cannot be presumed. | Manual evidence only; no automatic ingestion. |
| GO Hub | Supplemental | [Leveling report](https://pokemongohub.net/post/news/get-ready-for-the-new-leveling-up-journey-level-80-is-here/), [contact](https://pokemongohub.net/contact-us/). No blanket rights or independent lineage demonstrated by this review. | Manual evidence only. |
| PoGoAPI | Reserve | [Legal notes](https://pogoapi.net/Legal/), [documentation](https://pogoapi.net/documentation/). Fair-use assertion is not a blanket grant; coverage and freshness not established; species-level release flag cannot prove form/Shadow/Mega status. | Disabled. |

## Real-source factual spot check
The official leveling announcement lists eight cumulative milestone values. All eight
match the already-published XP schema 2 Rev3 baseline exactly. The corresponding
[Leek Duck news post](https://leekduck.com/posts/pokemon-go-level-80-update-details/)
and GO Hub leveling report repeat the same announcement and milestone values: treat as
one origin, not three independent confirmations. This is a spot check only, not a
review of all 80 thresholds, all 73 actions, or all research tasks. Seven previously
unconfirmed XP fields remain unchanged. No real change has been admitted or published.

## Blockers that must remain explicit
- No real-source transport, source parser or full upstream rights/coverage proof completed
  in this synthetic increment. No general permission to scrape inferred.
- Need a validated authorized machine-readable endpoint or reviewed source records
  for exact releases, condition-complete XP and independent CPM evidence.
- Production rights, source signatures/current trusted head, private review storage,
  authenticated registry revocation and rollback floor must be proven in D9.1 follow-up /
  D9.2 before activation. Actual operator identity and current trust digest cannot
  come from the provider. No live credentials, new paid service, or production workflow.
- Where permission or independent evidence cannot be proven, retain last-valid data;
  do not replace the source with a derivative mirror. Do not disturb current Rocket.
