# I02 · Wanneer wisselt Pokémon GO?

Onderzoeksnotitie van 16 december 2026 voor de Pokémon GO Agenda. Alle voorbeelden gelden voor België. De agenda volgt de plaatselijke tijd van de speler, tenzij de bron een wereldwijd tijdstip vermeldt. Een aangekondigd tijdstip is een aanleiding om de inhoud te controleren. Het bewijst op zichzelf geen wijziging in een van onze databases.

## Eén week, drie verschillende wissels

| Wanneer in België | Wat verandert | Gevolg voor de agenda |
|---|---|---|
| Ma 14 december om 20.00 | Einde [Pokémon Champions Celebration](https://www.pokemongo.com/news/pokemon-champions-celebration-event-2026) | Eventbonussen en bijzondere achtergronden vervallen. De vijfsterrenrotatie loopt door. |
| Di 15 december om 06.00 | [Andere één- en driesterrenraids](https://www.reddit.com/r/TheSilphRoad/comments/1yl85fm/raid_boss_rotation_following_the_end_of_the/) gemeld door spelers | Toon het tijdelijke aanbod. Een nieuwe eventlijst kan dit enkele uren later alweer vervangen. |
| Di 15 december om 10.00 | Start [Choose Your Path](https://pokemongo.com/news/choose-your-path-daydream-destinations-2026?hl=en) | Onderzoek toevoegen zonder automatisch de raidbosses te vervangen. |
| Wo 16 december om 06.00 | [Ho-Oh](https://leekduck.com/events/ho-oh-in-5-star-raid-battles-december-2026/) en [Mega Skarmory](https://leekduck.com/events/mega-skarmory-in-mega-raids-december-2026/) | De vijfsterren- en Mega-reeks wisselen apart van de lagere tiers. |
| Wo 16 december van 18.00 tot 19.00 | [Raid Hour met Ho-Oh](https://leekduck.com/events/raidhour20261216/) | Meer raids met dezelfde baas. Geen nieuwe basisrotatie. |
| Do 17 december om 01.00 | Reguliere [nestmigratie](https://pogonest.com/what-are-nests/) | Wereldwijd tijdstip. De soort per park moet opnieuw worden vastgesteld. |
| Za 19 december | [Clone Special Raid Day](https://pokemongo.com/en/news/clone-special-raid-day-2026) | Circa 06.00–14.00 en 17.00–21.00 Clone-raids. Van 14.00 tot 17.00 Armored Mewtwo. De gebruikelijke Mega-, vijfsterren- en Shadow-raids zijn voor deze speciale dag uitgesloten. |
| Di 22 december om 10.00 | [Winter Holiday](https://pokemongo.com/news/winter-holiday-2026) | Nieuw tijdelijk aanbod voor één en drie sterren. Het event loopt tot maandag 28 december om 20.00. |

## Patronen en uitzonderingen

| Onderdeel | Wat we kunnen voorspellen | Wat we moeten verifiëren |
|---|---|---|
| Weekevents | Vaak dinsdag 10.00 tot maandag 20.00 lokale tijd. Voorbeelden zijn [Tropical Paradise](https://pokemongo.com/en/news/tropical-paradise-2026) en Winter Holiday. | Werkelijke begin- en eindtijd, wilde Pokémon, onderzoek, eieren en bonussen per event. Er bestaan ook weken zonder regulier event. |
| Eén en drie sterren | Let op het begin en einde van events en op de eerste raidperiode rond 06.00 de volgende dag. | Alleen de getroffen tiers wijzigen. Geen vaste wekelijkse vervanging van alle bosses. |
| Vijf sterren en Mega | In december meestal woensdag rond 06.00. De algemene [maandpagina](https://pokemongohub.net/post/event/pokemon-go-december-2026-events/) noemt ook 10.00. Voor 16 december wijzen beide specifieke Leek Duck-fiches op 06.00. | Neem de gedateerde wissel per tier over en controleer de waarnemingen. Bewaar uitzonderingen zoals Raid Days afzonderlijk. |
| Vijfsterren-Shadow | Langere reeksen. [Shadow Dialga](https://leekduck.com/events/shadow-dialga-in-shadow-raids-december-2026/) loopt van 2 december tot 5 januari. | Gebruik expliciete begin- en einddata. Geen automatische reset op de eerste dag van de maand. |
| Team GO Rocket | [30 april](https://pokemongo.com/news/steeled-resolve-taken-over-2026), [25 juni](https://pokemongo.com/news/flying-taxi-taken-over-2026?hl=eng) en [2 oktober](https://pokemongo.com/en/news/harvest-festival-tgr-2026) waren Takeovers met start om 00.00 lokale tijd. De weekdag verschilt. | Controleer gemelde wijzigingen aan Grunts, leaders en Giovanni per onderdeel. De aankondiging garandeert geen volledig bevestigde bron om middernacht. Geen automatische terugkeer naar de vorige line-ups op de einddatum. |
| Nesten | Iedere 14 dagen donderdag 00.00 UTC. In België 01.00 wintertijd en 02.00 zomertijd. Anker 17 december 2026, daarna 31 december en 14 januari. | [Eventverschuivingen](https://bulbapedia.bulbagarden.net/wiki/Nest) kunnen zich tussendoor voordoen. Schuif daarvoor de reguliere cyclus niet op. |
| GO Battle League | [Daydream Destinations](https://www.pokemongo.com/news/go-battle-league-daydream-destinations) wisselt op de opgegeven data om 13.00 PST, deze winter 22.00 in België. | Bewaar de aangegeven tijdzone en data. Geen koppeling aan de lokale ochtendreset. |
| Seizoenen | [Het huidige seizoen](https://www.pokemongo.com/en/seasons/daydream-destinations) loopt van 1 december 2026 om 10.00 tot 1 maart 2027 om 10.00 lokaal. | Herbekijk op elke seizoensgrens de terugkerende activiteiten, bonussen, eieren en regionale spawns. |
| Weekactiviteiten | In december o.a. [Max Monday](https://leekduck.com/events/max-mondays-2026-12-21/) 06.00–21.00, Raid Hour woensdag 18.00–19.00, [Spotlight Hour](https://leekduck.com/events/pokemonspotlighthour2026-12-17/) donderdag 18.00–19.00. | Controleer de [maandkalender](https://pokemongohub.net/post/event/pokemon-go-december-2026-events/) opnieuw bij elke seizoenswissel. Toon bonusuren los van blijvende wijzigingen. |

## Spel, databron en publicatie

De IV-import gebruikt PvPoke. Een steekproef van de twaalf laatste wijzigingen aan `src/data/gamemaster.min.json` tot 16 december levert uiteenlopende tijdstippen op. In België kwam de [Pyukumuku-commit](https://github.com/pvpoke/pvpoke/commit/88e0e38ab5461d2316fc6b42d4d6b368338cc4f2) op 1 december om 03.30, vóór de lokale eventstart om 10.00. De [Super Mega Slowbro-commit](https://github.com/pvpoke/pvpoke/commit/25cfce538f253dd0acbd01499be9782363546fbf) kwam donderdag 3 december om 17.12 en de [Holiday Cup-commit](https://github.com/pvpoke/pvpoke/commit/e19c05632673bfa9b5f4ea6e4516fb76e1c5297e) zondag 13 december om 23.17. Deze tijden meten publicaties van de externe bron. Het interne publicatieschema van Scopely valt daar niet uit af te leiden.

- **IV** — controle bij een nieuw debuut, nieuwe vorm, gewijzigde basisstats, CPM of nieuwe Shadow-beschikbaarheid. Een andere raidboss die al correct in de database staat, vereist alleen een agendawijziging.
- **XP** — behandel een tijdelijke XP-multiplier als eventbonus met eindtijd. Controleer de vaste XP-tabel bij aangekondigde wijzigingen aan levels of vaste beloningen.
- **Rocket** — GitHub behoudt zijn eigen broncontroles. De persoonlijke weekcontrole omvat Rocket samen met IV en XP. Na de agendakoppeling verdient een aangekondigde line-upwissel een extra gerichte beoordeling.
- **Nesten** — de agenda kan de migratiedatum zonder netwerkverzoek berekenen. Lokale soorten vereisen waarnemingen.

## Persoonlijke opvolging

De drie eerste echte inhoudswijzigingen per database blijven afzonderlijk na te kijken. De [gezamenlijke wekelijkse ChatGPT-controle](I02-WEEKSCHEMA.md) blijft daarna bestaan. Alleen de extra inloopbeoordeling loopt af. De gerichte koppeling aan agendamomenten is nog te bouwen. Voorstel voor onderzoek bij I19 is om een GitHub-melding alleen bij een nieuwe publicatie of relevante fout te laten ontstaan. Een [abonnement op GitHub Releases](https://docs.github.com/en/subscriptions-and-notifications/get-started/configuring-notifications) vergt een daadwerkelijke release per te melden publicatie. [Alleen mislukte workflows melden](https://docs.github.com/en/subscriptions-and-notifications/how-tos/managing-github-actions-notifications) werkt voor technische fouten. Een afgekeurde bron in een technisch geslaagde workflow vraagt een afzonderlijk signaal. Nog geen nieuw meldkanaal of productiewijziging geactiveerd.
