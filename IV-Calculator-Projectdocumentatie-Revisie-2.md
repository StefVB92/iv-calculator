# IV Calculator – Projectdocumentatie – Revisie 2

Status: leidende projectdocumentatie; Revisie 2 en onderstaande documentatiecorrecties goedgekeurd op 2 december 2026 in N15/N16. De volledige v1.9.0-audit is op 4 december 2026 definitief goedgekeurd op Build 22; de publieke v1.9.0 Build 24 is op 5 december 2026 expliciet goedgekeurd en gepubliceerd; GitHub Pages-deployment geslaagd. Zie PROJECT_STATUS.md voor de actuele publicatiestatus, resterende praktijktest en archiefbewijzen. B15 is op dezelfde datum aangepast zonder nieuwe nummering. De lijst telt **97 genummerde afspraken** (A09 + B19 + C14 + D08 + E14 + F09 + G14 + H10). De oorspronkelijke documentatie van vóór de reconstructie is niet volledig teruggevonden: 93 was een eerdere onbevestigde telling, 86 de goedgekeurde reconstructie, 87 na E13 en 92 na B11–B15. B16–B19 en E14 brengen het totaal op 97; D07 is verduidelijkt zonder extra nummer. [Historische Revisie 1](IV-Calculator-Projectdocumentatie-Revisie-1.md).

## 1. Algemene afspraken

- **A01** – De app heet IV Calculator, met de branding *by StefVB*.
- **A02** – De app blijft gratis te gebruiken.
- **A03** – Geen advertenties.
- **A04** – Geen tracking van gebruikers.
- **A05** – De app is niet officieel verbonden aan Pokémon GO, Niantic of The Pokémon Company.
- **A06** – De voertaal van de app is Engels.
- **A07** – De app moet eenvoudig en intuïtief blijven, ook wanneer er nieuwe functionaliteiten bijkomen.
- **A08** – Bestaande functionaliteiten mogen niet onbedoeld veranderen bij het toevoegen van nieuwe functies.
- **A09** – Geen onnodige wijzigingen aan onderdelen die al goed werken.

## 2. Samenwerking en ontwikkeling

- **B01** – Nieuwe functionaliteiten bespreken we eerst.
- **B02** – Pas na jouw goedkeuring gaan we over tot implementatie.
- **B03** – Wanneer ik een probleem of een betere oplossing zie, bespreek ik dat eerst met jou.
- **B04** – Geen ongevraagde wijzigingen aan de app.
- **B05** – Wijzigingen zoveel mogelijk groeperen per onderwerp.
- **B06** – De bestaande broncode gebruiken als uitgangspunt, niet zomaar onderdelen opnieuw schrijven.
- **B07** – Eerst een testversie, daarna pas een publieke release.
- **B08** – Nooit zonder jouw toestemming een publieke update publiceren.
- **B09** – Voor publicatie controleren of alle besproken wijzigingen daadwerkelijk aanwezig zijn.
- **B10** – TinyFish alleen gebruiken wanneer het aantoonbare meerwaarde heeft boven rechtstreeks GitHub-gebruik, bronanalyse, lokale tests of andere reeds beschikbare middelen. Vóór iedere TinyFish-sessie (ook bij resterend gratis tegoed) expliciet met de gebruiker bespreken: doel, waarom TinyFish nodig is, afgebakende handelingen, verwacht resultaat, acceptatie- en stopcriteria, beschikbare kosteninformatie en maximaal aanvaardbare inzet. Geen sessie starten zonder afzonderlijk uitdrukkelijk akkoord. Wanneer kosten of een harde kredietlimiet niet betrouwbaar vooraf bekend of technisch afdwingbaar zijn, dat vooraf melden en geen budgetgarantie geven. Bij een blokkade, herhaling zonder vooruitgang, overschrijding van de afgesproken scope of onvoldoende resultaat stoppen zodra technisch mogelijk; geen nieuwe poging, uitbreiding of herstart zonder nieuw akkoord. Na afloop werkelijk uitgevoerde handelingen, resultaten, beperkingen en beschikbaar verbruik rapporteren. De gebruiker beslist zelf of en wanneer hij krediet bijkoopt; geen automatische aankoop of opwaardering. Geen TinyFish gebruiken uitsluitend om reeds afdoende gecontroleerde resultaten te herhalen.
- **B11** – Gericht broncode analyseren en onnodige herhaling vermijden.
- **B12** – Efficiëntie mag nooit ten koste gaan van kwaliteit, betrouwbaarheid of noodzakelijke controles.
- **B13** – Help, uitlegteksten en rondleiding bij relevante wijzigingen actueel houden.
- **B14** – Een permanent ideeënbord bijhouden en na iedere goed bevonden update een overdracht maken.
- **B15** – Richtwaarde: na ongeveer tien functionele updates een grondige cumulatieve appcontrole in Work uitvoeren. De frequentie is flexibel: in onderling overleg vroeger of later naargelang complexiteit, omvang, risico, stabiliteit en logische mijlpalen. Bij grote architectuurwijzigingen, veiligheidsproblemen of ernstige bugs tussentijds gericht controleren en indien nodig een volledige audit uitvoeren. Per testbuild blijven gerichte praktijktests en noodzakelijke regressiecontroles gelden; kleine kwaliteitsproblemen en hertests mogen verantwoord worden gebundeld. ChatGPT schrijft de overdrachtsprompt naar Work; Work schrijft na afronding de prompt voor het volgende reguliere gesprek. Testbuilds en kleine hotfixes tellen niet mee.
- **B16** – Voor iedere update of logisch gegroepeerde ontwikkelfase gebruiken we een afzonderlijk gesprek. De gesprekstitel bevat de beoogde appversie en het specifieke onderwerp. Bij auditcorrecties worden ook de betreffende N-nummers vermeld.
- **B17** – Aan het einde van het huidige gesprek bespreken we de volgende update op hoofdlijnen. Na iedere goedgekeurde ontwikkelfase voorziet ChatGPT een volledige, zelfstandig bruikbare startprompt met de gesprekstitel, benodigde bestanden, actuele links, commits, beslissingen en openstaande controles.
- **B18** – Openstaande auditbevindingen (N-nummers) hebben altijd voorrang op functionele uitbreidingen (I-nummers). Auditbevindingen worden logisch gegroepeerd en systematisch behandeld. Tijdens een auditrelease worden geen I-nummers geïmplementeerd.
- **B19** – Na afronding van de audit en publicatie van de goedgekeurde auditrelease presenteert ChatGPT een interactief keuzemenu met alle openstaande I-nummers, inclusief een korte omschrijving, verwachte omvang en eventuele afhankelijkheden. De gebruiker bepaalt welke update in het volgende gesprek wordt voorbereid.

## 3. Vormgeving en gebruikservaring

- **C01** – De bestaande huisstijl behouden.
- **C02** – Nieuwe knoppen, schakelaars en menu's baseren op bestaande elementen.
- **C03** – Zowel Light, Dark als System Appearance ondersteunen.
- **C04** – Zowel portrait als landscape ondersteunen.
- **C05** – De app moet bruikbaar blijven op kleine en grote schermen.
- **C06** – De iPhone 13 mini en iPhone 18 Pro gebruiken we als belangrijke praktijktesttoestellen.
- **C07** – Android-compatibiliteit behouden.
- **C08** – Het hoofdscherm van de IV Calculator mag niet onnodig scrollen.
- **C09** – Nieuwe labels en meldingen mogen bestaande vakken niet onnodig groter maken.
- **C10** – Simple/Extended-schakelaars moeten dezelfde vormgeving gebruiken.
- **C11** – Belangrijke actieknoppen moeten logisch en gemakkelijk bereikbaar zijn.
- **C12** – Tijdelijke succesmeldingen verdwijnen na vijf seconden.
- **C13** – Foutmeldingen blijven zichtbaar zodat de gebruiker ze kan lezen.
- **C14** – Geen officiële Pokémon-artwork gebruiken; waar nodig werken met silhouetten.

## 4. Testversies en builds

- **D01** – Testversies mogen de publieke app niet beïnvloeden.
- **D02** – Iedere nieuwe testbuild krijgt een opvolgend buildnummer.
- **D03** – Een nieuwe build vertrekt vanuit de laatste goedgekeurde build.
- **D04** – Testlinks via Githack moeten verwijzen naar een specifieke commit, niet naar een veranderlijke branch.
- **D05** – Bij een testbuild duidelijk aangeven wat er gewijzigd is en wat er getest moet worden.
- **D06** – Goedgekeurde testbuilds archiveren.
- **D07** – Bij een publieke release alle tijdelijke testinstellingen, testmeldingen, gesimuleerde scenario's, testendpoints en overige tijdelijke testvoorzieningen verwijderen. Controleer vóór publicatie dat deze niet meer actief of bereikbaar zijn in de productieversie. Publieke tests vormen uitsluitend een uitzondering na afzonderlijke, expliciete toestemming van de gebruiker en vereisen een gecontroleerde opschoning achteraf.
- **D08** – De goedgekeurde vormgeving van een testbuild mag bij de omzetting naar een publieke release niet meer veranderen.

## 5. Versienummers en GitHub

- **E01** – Versienummers gebruiken volgens het formaat `v1.8.3`.
- **E02** – Revisies binnen dezelfde versie onderscheiden met buildnummers.
- **E03** – Commit messages zijn altijd Engelstalig.
- **E04** – Commit messages bevatten maximaal 50 tekens.
- **E05** – Het versienummer staat vooraan in de commit message.
- **E06** – Het woord "Release" niet gebruiken in commit messages.
- **E07** – Commit messages moeten de belangrijkste wijziging beschrijven.
- **E08** – Bij ieder updateoverzicht ook de voorgestelde commit message vermelden.
- **E09** – De GitHub-geschiedenis niet herschrijven.
- **E10** – De versies in `index.html` en `sw.js` moeten altijd overeenkomen.
- **E11** – Een publieke release zoveel mogelijk in één duidelijke commit publiceren.
- **E12** – ZIP-back-ups van belangrijke versies bewaren.
- **E13** – Nieuwe ZIP-back-ups krijgen een herkenbare bestandsnaam met appnaam, versie en buildnummer: `IV-Calculator-v1.8.5-Build-1.zip`. Voor een testbuild voegen we `-Test` toe vóór de extensie.
- **E14** – Van iedere goedgekeurde testbuild en publieke release wordt een commitgebonden ZIP-archief bewaard volgens E12 en E13. De integriteit en overeenkomst met de betreffende Git-bron worden gecontroleerd. De commit, bestandsnaam, controlewaarde, opslaglocatie en bezorgstatus worden geregistreerd. Een beschikbare archieflink geldt niet als bewijs dat een afzonderlijk ZIP-bestand daadwerkelijk is gecontroleerd, opgeslagen of bezorgd. Niet-uitgevoerde archiveringsstappen blijven uitdrukkelijk openstaan. Praktische verduidelijking (5 december 2026): bezorg de gecontroleerde ZIP één keer per goedgekeurde versie; verzorg verificatie en administratie zonder herhaalde downloads of opslagbevestigingen voor hetzelfde bestand. Vraag alleen tussenkomst wanneer technisch noodzakelijk. Een reeds door de gebruiker aangeleverd en volledig geverifieerd archief hoeft niet opnieuw te worden gedownload uitsluitend wegens een aangepaste bestandsnaam. Registreer feitelijke opslag- en bezorgstatus zonder een niet-bevestigde lokale kopie als bevestigd te beschouwen.

Voorbeeld: `v1.8.4 - Improve XP Calculator`

## 6. Update Log en What's New

- **F01** – Iedere significante publieke update krijgt een vermelding in het Update Log.
- **F02** – De meest recente update wordt groen gemarkeerd.
- **F03** – De datum en het tijdstip moeten overeenkomen met het werkelijke build- of releasemoment.
- **F04** – Tijdzone CET of CEST gebruiken, afhankelijk van zomer- of wintertijd.
- **F05** – What's New bevat een kort, begrijpelijk overzicht voor gebruikers.
- **F06** – Het Update Log mag uitgebreider zijn dan What's New.
- **F07** – Enige humor in de updateberichten mag, zolang de informatie duidelijk blijft.
- **F08** – Interne testupdates hoeven niet in het definitieve publieke Update Log te blijven staan.
- **F09** – Revisiedatum en revisienummer correct bijhouden.

## 7. Updatemechanisme

- **G01** – Gebruikers kunnen automatische updatecontroles in- of uitschakelen.
- **G02** – Gebruikers kunnen kiezen om updates zonder voorafgaande melding te installeren.
- **G03** – De instelling Do not prompt is alleen beschikbaar wanneer automatische updatecontroles ingeschakeld zijn.
- **G04** – Bij het uitschakelen van automatische updatecontroles wordt Do not prompt eveneens uitgeschakeld.
- **G05** – Bij het opnieuw inschakelen blijft Do not prompt standaard uitgeschakeld.
- **G06** – Gebruikers moeten updates ook handmatig kunnen controleren.
- **G07** – Een overgeslagen update mag niet voortdurend opnieuw voorgesteld worden.
- **G08** – Een nieuwere update moet wel opnieuw voorgesteld kunnen worden.
- **G09** – Gebruikers moeten gemiste wijzigingen kunnen bekijken via What have you missed?
- **G10** – Geforceerde updates alleen gebruiken wanneer dat noodzakelijk en goedgekeurd is.
- **G11** – Bestaande instellingen en geschiedenis behouden tijdens updates.
- **G12** – Gebruikers die eerder een instelling bewust gekozen hebben, mogen niet opnieuw dezelfde instellingsvraag krijgen.
- **G13** – Updates moeten correct werken bij een geïnstalleerde PWA, niet alleen bij gebruik in de browser.
- **G14** – Offlinefunctionaliteit moet behouden blijven.

## 8. Gegevens en berekeningen

- **H01** – IV-percentages berekenen op basis van de som van Attack, Defence en HP gedeeld door 45.
- **H02** – IV-percentages afronden naar het dichtstbijzijnde gehele getal.
- **H03** – Outputformaat behouden, bijvoorbeeld `98⑮⑭⑮`.
- **H04** – Resultaten gemakkelijk kopieerbaar maken.
- **H05** – Opeenvolgende identieke resultaten in History groeperen met een teller.
- **H06** – History moet uitschakelbaar zijn.
- **H07** – Bij het uitschakelen van History vragen of de bestaande geschiedenis behouden of verwijderd moet worden.
- **H08** – Onbevestigde XP-waarden duidelijk aanduiden.
- **H09** – Het Unconfirmed-label direct naast de betreffende XP-waarde plaatsen.
- **H10** – Instellingen voor automatische resets moeten onafhankelijk van andere functionaliteiten blijven werken.

## 9. Standaard releaseprocedure

De oorspronkelijke releasechecklist uit Revisie 1, in dezelfde volgorde (D07 en E14 zijn aanvullende toepasselijke eisen):

- [ ] Laatste goedgekeurde testbuild identificeren
- [ ] Alle afgesproken wijzigingen controleren
- [ ] Goedgekeurde build archiveren (D06, E12–E14)
- [ ] Versie- en buildnummer aanpassen
- [ ] Update Log bijwerken
- [ ] What's New bijwerken
- [ ] Werkelijke buildtijd instellen
- [ ] Testinstellingen en alle tijdelijke testvoorzieningen verwijderen en controleren (D07)
- [ ] index.html en sw.js synchroniseren
- [ ] Syntaxcontrole uitvoeren
- [ ] Berekeningen controleren
- [ ] Regressiecontrole uitvoeren
  - [ ] Bronconsistentiecontrole uitvoeren: `node scripts/test-source-consistency.mjs` (SC01–SC11; zie `SOURCE-STRUCTURE.md` op de kandidaatbranch; afwijkingen onderzoeken vóór technische goedkeuring).
- [ ] Instellingen en History controleren
- [ ] Offlinefunctionaliteit controleren
- [ ] PWA-updatemechanisme controleren
- [ ] Voorgestelde commit message vermelden
- [ ] Definitieve toestemming vragen
- [ ] Publiceren op GitHub
- [ ] Deployment controleren
- [ ] Praktijktest uitvoeren op telefoon

## 10. Verplicht releaseoverzicht

Voor iedere update, inclusief hotfixes, vóór publicatie een definitief overzicht maken. Onderstaande structuur is de later in hetzelfde gesprek goedgekeurde releaseoverzichtafspraak.

### Release overview (Awaiting approval)

| Parameter | Waarde |
|---|---|
| Version | vX.Y.Z |
| Build | Buildnummer |
| Release date | DD/MM/YYYY |
| Release time | HH:MM CET/CEST |
| Update type | Regular / Hotfix |
| Forced update | Yes / No |
| Approved test build | Laatste goedgekeurde build, commitreferentie |

### 1. What's New
De exacte Engelstalige tekst die gebruikers in de What's New-pop-up te zien krijgen. Een aantrekkelijke titel met maximaal twee à drie korte zinnen. Geen lange technische opsomming.

### 2. Update Log
De exacte Engelstalige tekst voor het publieke Update Log. Volledig overzicht van de wijzigingen; nieuwste versie bovenaan; datum en tijd in 24-uursnotatie; nieuwste datum en tijd in het groen; oudere datums en tijden in het grijs.

### 3. Gedetailleerd wijzigingsoverzicht
Een genummerd overzicht van alle wijzigingen, waaronder nieuwe functionaliteiten, interfacewijzigingen, bugfixes en technische verbeteringen.

### 4. Revision & database
Indien relevant: revisienummer, revisiedatum en wijzigingen aan de Pokémon-database.

### 5. Releasecontroles
Vermeld de werkelijk uitgevoerde en nog openstaande controles: JavaScript-syntax, versienummers, berekeningen, regressies, portrait en landscape, Light/Dark/System, Settings en History, offlinefunctionaliteit, updatemechanisme en archivering van de goedgekeurde testbuild. Claim geen uitgevoerde tests die niet werkelijk zijn uitgevoerd.

### 6. Gewijzigde bestanden
Een overzicht van alle gewijzigde, toegevoegde en eventueel verwijderde bestanden.

### 7. GitHub commit message
Altijd Engelstalig, inhoudelijk beschrijvend, maximaal 50 tekens, versienummer vooraan, geen woord Release en in een afzonderlijk kopieerbaar codeblok.

### 8. Back-ups en publicatie
Vermeld de back-up van de vorige release, back-up van de nieuwe release, releasebranch (main), commitstatus, deploymentstatus en live URL. Pas na uitdrukkelijke goedkeuring publiceren. Na publicatie de definitieve commit, deploymentstatus en ZIP-back-uplinks bevestigen. Registreer voor de vorige release, goedgekeurde testbuild en nieuwe release de feitelijke E14-status in [ARCHIVE-REGISTER.md](ARCHIVE-REGISTER.md); benoem niet-uitgevoerde controles expliciet.

## 11. Aanvullende context bij overdracht (29 november 2026)

Dit is een momentopname, geen uitbreiding van de genummerde afspraken. Controleer bij hervatting de actuele repository.

- Repository: https://github.com/StefVB92/iv-calculator
- Publieke app: https://stefvb92.github.io/iv-calculator/
- Laatst door gebruiker bevestigde publieke versie: v1.8.4 Build 1, gepubliceerd op 29 november 2026 om 23:07 CET.
- Commit: `b55d485b926619af2c4916bdc4e71ab3ee29e89e`
- Commit message: `v1.8.4 - Refine app text and expand Help`
- ZIP: https://github.com/StefVB92/iv-calculator/archive/b55d485b926619af2c4916bdc4e71ab3ee29e89e.zip
- Goedgekeurde testbuild: `480d7fc1db8b68b16e4e78a223fd7c1adb1942a5`
- Testversies 1.8.4–1.8.7 zijn eerder uitgefaseerd; behoud en controleer de release-generation-, cache- en migratielogica bij hergebruik van deze nummers.
- Maak testbuilds op een afzonderlijke branch en geef een commitgebonden Githack-testlink.
- Volgende geplande reguliere versie: v1.8.5.
- Werkpunt 1: Restore to default, met bevestiging, wissen van gebruikersgegevens en opnieuw tonen van eerste-gebruiksvragen, zonder onbedoelde versie- of offlineproblemen. Eerst exacte werking en plaatsing bespreken.
- Werkpunt 2: Android-layout op OnePlus Nord 5; screenshot van v1.8.1 toont afgesneden Menu-knop en onzichtbare footer. Eerst nagaan of het probleem in de actuele versie nog aanwezig is; bestaande iOS-layout beschermen.

## Publicatie v1.8.5 Build 2

- Reguliere update, buildtijd 30 november 2026 om 13:21 CET.
- Publieke commit: https://github.com/StefVB92/iv-calculator/commit/dc0879883fa012f4f03aa6dc1f921cfa358d3d53
- Goedgekeurde testcommit: ec877291ade77ca583aefe0fd3e25d757025a846.
- ZIP: https://github.com/StefVB92/iv-calculator/archive/dc0879883fa012f4f03aa6dc1f921cfa358d3d53.zip
- Historische telling op dit moment: 87 genummerde afspraken inclusief E13.

## Historische planning na v1.8.5 (30 november 2026)

- Bespreken: korte rondleiding bij de eerste opening en na Reset app, met Skip. Bespreek hoe What have you missed? daarin past. Bij de update die de rondleiding introduceert, vraagt What’s New bestaande gebruikers meteen of ze de korte rondleiding willen starten. Wie die appversie overslaat en later naar een nieuwere versie gaat, krijgt het aanbod via What have you missed?. Het doel is bestaande gebruikers ook vertrouwd te maken met functies die ze nog niet kennen.
- Servicemeldingen vormen een afzonderlijke functie, los van de rondleiding. Bij belangrijk nieuws kunnen we zonder apprelease een bericht publiceren dat in de app in een eigen venster verschijnt, zoals What’s New. Alle versies vanaf de introductie van deze functie moeten berichten kunnen ontvangen, ook als automatische updatecontroles uitstaan of iemand updates overslaat. Een bericht kan een update aanraden. De gebruiker behoudt de eigen updatekeuze. Voorgestelde acties: bij een updateadvies rechtstreeks vanuit de melding updaten of het advies negeren; bij andere meldingen OK en, indien toepasselijk, Ignore. Reset app wist ook welke servicemeldingen zijn genegeerd. Na de reset verschijnt een eerder genegeerde melding opnieuw als die nog actief is en op de geïnstalleerde versie van toepassing is. Bespreek vóór implementatie met Stef welke acties per melding passen en wat negeren precies doet. Aanleiding: gebruikers van de geïnstalleerde v1.8.1 kunnen de blauwe updateknop onder de footer missen. Op Lottes OnePlus Nord 5 is de layout in v1.8.4 goed en werkte de handmatige update via Settings. Voor v1.8.5 is geen gerichte upgrade vanaf v1.8.1 gevraagd.

## Publicatie v1.8.6 Build 9

- Reguliere update zonder dwang. Buildtijd 30 november 2026 om 20:22 CET. GitHub Pages bevestigde de deployment om 20:27 CET. De publieke index.html en sw.js komen byte voor byte overeen met de goedgekeurde kandidaat.
- Publieke commit: https://github.com/StefVB92/iv-calculator/commit/c842ace8b1342fa2ebe35e5a45fba040c44bcfb0
- Goedgekeurde testcommit: 1473430d0aca6d199db576a5f83dd1bbfd169537. ZIP: https://github.com/StefVB92/iv-calculator/archive/c842ace8b1342fa2ebe35e5a45fba040c44bcfb0.zip
- De overslaanbare rondleiding is beschikbaar bij eerste gebruik, na reset en vanuit Help. What’s New biedt ze aan bij deze update. What have you missed? biedt ze aan wie v1.8.6 overslaat. De PvP-stap biedt Rank 1 Detection aan. Mobiele browsers krijgen installatiehulp per platform. De geïnstalleerde app en desktop eindigen bij History and settings.
- De resetbevestiging toont Cancel groen en Reset app rood. Aanraakfocus en toetsenbordfocus hebben elk hun eigen weergave.
- Upgrade vanaf v1.8.5, behoud van instellingen en geschiedenis, berekening en offline heropenen zijn lokaal getest. De volledige controle op de fysieke toestellen blijft open. Servicemeldingen staan apart op de planning.

## Publicatie v1.8.6 Build 10

- Hotfix voor de knopstijlen in What’s New. Start tour is groen, Skip tour heeft een neutrale rand en de afzonderlijke Let’s go!-knop is groen. Stef bevestigde via een screenshot dat de touruitnodiging bij de publieke update naar v1.8.6 verscheen.
- Buildtijd 30 november 2026 om 20:39 CET, deployment geslaagd om 20:40 CET. Publieke HTML en service worker zijn gecontroleerd. Zelfde versienummer, FORCED=true voor oudere builds van v1.8.6. Databases ongewijzigd.
- Commit: https://github.com/StefVB92/iv-calculator/commit/a5e24f203451b70cb310afccd5badeadc451f2f9
- ZIP: https://github.com/StefVB92/iv-calculator/archive/a5e24f203451b70cb310afccd5badeadc451f2f9.zip
- Licht en donker, de drie knoppen en de lokale PWA-upgrade vanaf Build 9 gecontroleerd, met behoud van geschiedenis, updatevoorkeur en IV-output.

## Publicatie v1.8.6 Build 11

- Hotfix gebouwd op 30 november 2026 om 20:46 CET. In What’s New staan de actieknoppen vast onderaan terwijl de releaseberichten scrollen. Dit geldt ook voor Let’s go! zonder touruitnodiging.
- De sprong vanaf v1.8.3 is in Chromium gesimuleerd op het schermformaat van de iPhone 13 mini. De acties waren meteen bereikbaar in portrait en landscape, in lichte en donkere modus. Build 11 is niet fysiek getest.
- Commit: https://github.com/StefVB92/iv-calculator/commit/08487cb62952abb5eba3b876f2d75bfb4a2a5f11
- ZIP: https://github.com/StefVB92/iv-calculator/archive/08487cb62952abb5eba3b876f2d75bfb4a2a5f11.zip

## Servicemeldingen – goedgekeurde functionele afspraken (30 november 2026)

- Servicemeldingen zijn een afzonderlijke functie vanaf v1.8.7. Publicatie, wijziging en intrekking gebeuren via `service-announcements.json`, zonder versie- of buildverhoging van de app. Eerdere appversies ondersteunen dit niet.
- Meldingen worden onafhankelijk van automatische updatecontroles of overgeslagen appupdates gecontroleerd bij openen, terugkeren, reconnect en ongeveer elke minuut tijdens actief gebruik. Bij een netwerkfout blijft de calculator werken. Geen pushnotificaties en geen tracking.
- Een melding krijgt een uniek ID, type (Information, Warning of Update recommendation), titel, tekst, publicatiedatum en -tijd (CET/CEST), actieve status, optionele vervaldatum en optionele versiegrenzen. Platformselectie (iOS, Android en/of desktop) en versiecontrole gebeuren lokaal.
- De pop-up is afzonderlijk van What’s New en de rondleiding. Geen stapeling van pop-ups: relevante nieuwe meldingen worden in één scrollbaar venster gebundeld. Gebruik de bestaande maximale vensterhoogte, vaste bovenpositie, huisstijl en vaste actieknoppen. Toon geen pop-up boven een bestaand dialoogvenster.
- Gewone informatie en waarschuwingen krijgen OK, of Dismiss all bij meerdere meldingen. Bevestigde gewone meldingen worden permanent onthouden.
- Relevante updateadviezen worden samengevoegd tot één overzicht van de redenen met Update app en Ignore. Update app gebruikt het bestaande handmatige updatemechanisme. Status- en foutmeldingen blijven in de servicepop-up en veranderen de IV-output of de status daarvan niet.
- Ignore stelt de getoonde updateredenen 30 dagen uit; Dismiss all doet hetzelfde voor daarin opgenomen updateadviezen. Na de termijn verschijnt een reden opnieuw uitsluitend als deze nog actief en relevant is. Een nieuwe reden met een nieuw ID kan tussentijds meteen worden aangeboden.
- Updateadviezen zijn alleen bedoeld voor belangrijke functionele problemen, bijvoorbeeld een onbereikbare knop of foutieve berekeningen, niet voor normale nieuwe features of cosmetische updates. Een advies mag geen update afdwingen of updatevoorkeuren wijzigen.
- Help bevat een alleen-lezen Service Announcement Log, nieuwste eerst, met alle gepubliceerde meldingen voor alle platformen en versies, ook verlopen of ingetrokken meldingen. Toon datum, tijd, status, platform en versiegrenzen. Geen Update app- of Ignore-knoppen; lezen verandert geen meldingskeuzes.
- Reset app verwijdert de lokale bevestigingen en uitsteltermijnen, waardoor nog actieve en toepasselijke meldingen opnieuw kunnen verschijnen.
- Testmeldingen blijven uitsluitend op testbranches en worden vóór publieke uitrol verwijderd, behoudens een afzonderlijk expliciet goedgekeurde publieke test en gecontroleerde opschoning volgens D07. Behoud de eerdere goedgekeurde build als archief volgens E12–E14.

Status: functionele afspraken vastgelegd en publicatie door de gebruiker goedgekeurd.

## Publicatie v1.8.7 Build 4

- Reguliere update zonder dwang. Buildtijd 30 november 2026 om 22:24 CET. Publicatiecommit op main om 22:33 CET. GitHub Pages-deployment: nog niet bevestigd bij oorspronkelijke registratie; opnieuw gecontroleerd op 2 december 2026: geslaagd (run 46518071681, bijgewerkt 30 november om 22:34:41 CET).
- Publieke commit: https://github.com/StefVB92/iv-calculator/commit/9022cb4681b03e8f1c813e83cd965292b66a28e6
- Deployment: https://github.com/StefVB92/iv-calculator/actions/runs/46518071681
- ZIP: https://github.com/StefVB92/iv-calculator/archive/9022cb4681b03e8f1c813e83cd965292b66a28e6.zip
- Goedgekeurde functionele testbuild: 65a7ee709cbfccbe383387d6c0fab4c77422a694. Schone releasekandidaat: 7171232a83950aa88ae92744ca9b52e256adf64a. Het gepubliceerde bestand service-announcements.json bevat geen testmeldingen.
- JavaScript-syntax, versie/buildsynchronisatie en 25 gesimuleerde controles van de servicemeldingscode geslaagd; de statusisolatie is afzonderlijk gecontroleerd. Fysieke Android-test, landscape en Light Mode, volledige PWA-upgrade en offlinepraktijktest staan nog open.

## Publicatie v1.8.7 Build 5

- Hotfix: de pop-up gebruikt Service announcement bij één zichtbaar bericht (ook bij één gebundeld updateadvies) en Service announcements bij meerdere. De titel wordt bij iedere weergave opnieuw bepaald, ook na reset, update en Ignore.
- Buildtijd 30 november 2026 om 23:03 CET; commit op main om 23:04 CET. FORCED=true uitsluitend voor eerdere builds van dezelfde versie volgens de bestaande hotfixlogica. Geen nieuwe What's New-pop-up; Update Log aangevuld.
- Publieke commit: https://github.com/StefVB92/iv-calculator/commit/85bbde317154e9ef3026281230bdac85a24c0659
- Deployment: https://github.com/StefVB92/iv-calculator/actions/runs/46523367289
- ZIP: https://github.com/StefVB92/iv-calculator/archive/85bbde317154e9ef3026281230bdac85a24c0659.zip
- Testcommit: a990bab377b754c23a5338c379c94ab5fc47a4ae. De vijf titelscenario's en syntax zijn gecontroleerd. De gebruiker bevestigde de drie live bananentests afzonderlijk en de gezamenlijke pop-up op een tweede telefoon na update naar Build 4. Alle fictieve testmeldingen zijn verwijderd uit het publieke bestand. De gebruiker bevestigde op 30 november 2026 dat de afzonderlijke testmelding op Build 5 de juiste enkelvoudige titel heeft; Build 5 is goed bevonden. GitHub Pages-deployment geslaagd om 23:05 CET. De laatste fictieve testmelding is uit de publieke lijst verwijderd (commit 654e2b7b2c2371fde521578df4445cfca27454bd). De deployment van deze opschoning was bij oorspronkelijke registratie nog niet bevestigd. Nulmeting en GitHub-hercontrole op 2 december bevestigen geslaagde [Pages-run 46525015333](https://github.com/StefVB92/iv-calculator/actions/runs/46525015333) (bijgewerkt 30 november 2026 om 23:14:55 CET). De vergelijking met publicatiecommit 85bbde3 bevat nul bestandsverschillen; de nulmeting vergeleek live HTML, service worker en feed byte voor byte met main.

## Periodieke appcontrole (B15)

- Historische nulmeting: v1.8.7 Build 5, Work op 1 december 2026.
- Definitief aanvaarde auditbaseline: **v1.9.0 Build 22**, 4 december 2026, commit `229d29290d55031f26322ad1a4e442e5a857c827`, tree `ac737ad50fccb7cd4b818bc45c93097fb716d461`.
- Teller: **0/10 functionele updates (flexibele richtwaarde)**. De bijbehorende auditrelease en de D07-productievoorbereiding tellen niet als nieuwe functionele updates.
- Verhoog de teller eenmaal per goed bevonden functionele publieke update; testbuilds en kleine hotfixes tellen niet mee. Bepaal de volgende volledige audit in onderling overleg volgens B15, niet op een harde grens.
- De aanvaarde audit omvat de gerichte B22-hertest (4/4 criteria, 1.828/1.828 Node-controles), het historische cumulatieve bewijs en de afgesloten fysieke ronde met expliciete beperkingen. N16: B22 en publieke B5 geverifieerd en lokaal opgeslagen; overige historische archieven met toestemming uitgesteld. Geen nieuwe volledige audit vereist voor D07. D07 en beide afzonderlijke publicatieakkoorden blijven vereist.

## Ideeënbord – toekomstige updates

Bijgewerkt: 5 december 2026. I13 toegevoegd; I06 en I09 samen goedgekeurd voor ontwikkeling als functionele update v1.9.1 – History Alteration; Build 1: 18/18 fysieke tests geslaagd; Build 2: 9/11 fysieke tests geslaagd; Build 3: 10/10 fysieke tests geslaagd en definitief goedgekeurd; Build 10 definitief goedgekeurd (7/7 fysieke tests); Build 11 productiekandidaat, E14-test- en kandidaatarchieven gecontroleerd en bezorgd; lokale opslag bevestigd en publicatie goedgekeurd; publieke commit aangemaakt, Pages-uitrol geslaagd. Productiepraktijktest 4/4 geslaagd; publieke ZIP gecontroleerd en bezorgd, administratief afgesloten op verzoek van de gebruiker; geen nieuwe download of afzonderlijke opslagbevestiging vereist voor hetzelfde archief. B18–B19 bepalen de volgorde en selectie. Dit is een backlog van ideeën, geen goedgekeurde versieplanning. Geen implementatie zonder voorafgaande bespreking en akkoord.

| ID | Idee | Gewenste inhoud / eerste scope | Status |
|---|---|---|---|
| I01 | Type Effectiveness Tester | Twee dropdownachtige typevelden met raster van 18 types; optioneel tweede type. Daaronder Defending (links, standaard) en Attacking (rechts); gecombineerde verdediging, afzonderlijke aanvalstypes, factoren, bestaande typechips, offline. | Ontwerp goedgekeurd voor v1.9.4; nog niet geïmplementeerd |
| I02 | Pokémon GO Agenda | Een eenvoudig overzicht van raidbosses van alle tiers, events, geplande Community Days en andere relevante Pokémon GO-activiteiten. Databronnen, tijdzones, actualiteit en beheer nog bespreken. | Idee |
| I03 | Team GO Rocket boss line-up | Actuele line-ups van Arlo, Cliff, Sierra en Giovanni. Databronnen, actualisering en eventuele counters nog bespreken. | Idee |
| I04 | Raid Assistant – Recommended counters | Eerder uitgesteld idee: aanbevolen Pokémon en movesets tegen raidbosses. Berekeningsmethode, benodigde gegevens en exacte scope nog bespreken. | Uitgesteld / idee |
| I05 | Kort splash screen | Kort tonen bij heropenen na force close of na langere tijd zonder gebruik. Duur, vormgeving en inactiviteitsgrens nog bespreken. | Idee |
| I06 | History direct op het hoofdscherm | History uit het Menu halen en rechtstreeks bereikbaar maken naast Menu. Portrait: History links en Menu rechts op dezelfde rij. Landscape: History naast Menu, links van het Output-vak. Schetsen van de gebruiker (1 december 2026) zijn richtinggevend voor de plaatsing; kleur, iconen, afmetingen, exacte layout en gedrag bij uitgeschakelde History nog bespreken. Geen implementatie in de lopende v1.9.0-audit. Eerder aangegeven eerste voorkeur na afsluiting van de audit en publicatie van de goedgekeurde kwaliteitsupdate; de gebruiker kan deze via het keuzemenu van B19 wijzigen. | v1.9.1 B11 PUBLIC |

| I07 | Service Announcement Log – statuslabel | Active groen en Ended grijs rechtsboven; blauw ongelezen bolletje bij titel, leesstatus onafhankelijk van meldingsbeslissingen, geen persoonlijke tekstlabels. | Ontwerp goedgekeurd voor v1.9.4; nog niet geïmplementeerd |

| I08 | Easter eggs | Verborgen speelse animaties. Eerste idee: na tien opeenvolgende berekeningen met 15/15/15 verschijnt een 8-bit bom die ontploft. Tweede idee: het oorspronkelijke app-logo als verborgen fallback tonen wanneer het huidige logo niet geladen kan worden; eventueel lichtgewicht rechtstreeks in HTML opnemen. Exacte animatie, tellergedrag, herhaling, toegankelijkheid, logo-ontwerp en fallbackgedrag later bespreken. Geen implementatie tijdens de audit. | Idee |

| I09 | Instelbare History-capaciteit | Gebruiker kan het maximale aantal History-items instellen op 20, 50, 100 of 150. Standaardwaarde, gedrag bij verlagen van de limiet, groepering, back-up/import en reset later bespreken. | v1.9.1 B11 PUBLIC |
| I10 | Favorites – Raid & PvP Assistant | Twee onafhankelijke favorietenlijsten; ster naast zoekveld en op zoekkaart, fiche en Rank 1 Detection (PvP-lijst), opslag per specifieke vorm-ID en per PvP-league (meervoudige keuze, gekleurde symbolen en filters; Rank 1 en fiche gebruiken de betreffende league), alfabetisch, vormkeuze bij algemene kaart met meerdere vormen. Beschermde opslag, back-up/import en appreset; oudere back-ups behouden bestaande favorieten. | v1.9.2 B6 PUBLIC – afgerond |
| I11 | Best moveset database | Database met aanbevolen movesets per Pokémon. Criteria voor beste moveset, PvE/PvP, vormen, beschikbare aanvallen, databronnen, actualisering en integratie met bestaande assistants later bespreken. Geen implementatie tijdens de audit. | Idee |
| I12 | Lokale appversies synchroniseren | Een oudere draaiende appversie biedt aan over te schakelen naar de nieuwste aantoonbaar lokaal beschikbare, volledig gevalideerde versie, onafhankelijk van de nieuwste online release. Voorbeeld: browser 1.8.1, PWA 1.8.5, online 1.9.0; aangeboden doel 1.8.5 waar gedeelde opslag dit mogelijk maakt. Respecteer updatevoorkeuren, actieve handelingen en expliciete keuze; geen automatische downgrade of gedwongen online update. Oude clients zonder nieuwe detectiecode en geïsoleerde browser/PWA-opslag kunnen niet rechtstreeks meedoen. Veilige opruiming van oude databaseopslag uitsluitend na succesvolle migratie en aantoonbare afwezigheid van afhankelijke clients, anders behouden. Platformmogelijkheden, protocol, melding, exacte versie/build/generatie en opruimvoorwaarden later bespreken. Geen implementatie tijdens de audit. | Idee |

| I13 | Development Timeline | Afzonderlijke Engelstalige visuele webpagina in apphuisstijl (Light/Dark/System), via link bovenaan Update Log en rechtstreeks via URL. Zowel chronologisch overzicht zoals het besproken voorbeeld als grafische horizontaal scrollbare tijdlijn, met instelbare schaal/zoom uitsluitend in de breedte zodat dicht opeenvolgende kleine updates meer ruimte krijgen; betekenisvolle mijlpalen visueel onderscheiden. Filters voor releases, features, fixes, databases, testbuilds, audits en projectbeslissingen; details per item. Reconstrueer geschiedenis met GitHub-commits en documentatie, label onbekende datums en bewijsgrenzen. Niet opnemen in de offline app-cache; netwerk-only voor tijdlijn en bijbehorende data, duidelijke offline-melding, onafhankelijk actualiseerbaar zonder appbuild. Exacte zoom/bediening, hosting, cachegrenzen en onderhoudsworkflow nog bespreken. Voorgestelde B20-onderhoudsafspraak pas formeel vastleggen bij implementatie/goedkeuring. | Idee |
| I14 | Pokémon Card Consistency | Appbreed compacte uniforme kaartbasis (64px minimum), ster rechts, 76×24 type-labels, één type verticaal gecentreerd; vormnaam op aparte cursieve regel zonder haakjes, Mega/Primal als volledige naam; lange namen leesbaar. | v1.9.2 B6 PUBLIC – afgerond |
| I15 | Pokémon Window Consistency | Dynamische zoek- en favorietenvensters tot dezelfde beschikbare maximumhoogte als Rank 1 Detection; scrollen, toetsenbord, oriëntatie en bestaande vormnavigatie behouden. | v1.9.2 B6 PUBLIC – afgerond |
| I16 | Max Battle Assistant | Idee voor aparte uitleg/assistant voor Dynamax, Gigantamax en Max Battles; mechanics, Max Moves en mogelijke aanbevelingen later bespreken. Buiten v1.9.2. | Idee |
| I17 | iOS Keyboard Navigation Bar | Opvolgen of Apple/WebKit een ondersteunde betrouwbare webmethode biedt om de native navigatiebalk boven het toetsenbord te verbergen met behoud van normale invoer en Done-toets. W3C editing issue #545; maandelijkse controle, melding uitsluitend bij relevante wijziging. Geen workaround of releaseblokkade. | Wachten op ondersteuning door Apple |

### Geselecteerde volgende update – History Alteration

I06 en I09 zijn samen goedgekeurd voor ontwikkeling als één functionele update v1.9.1. Goedgekeurd: History links en Menu rechts in portrait; History naast Menu links van Output in landscape; History niet meer in Menu; knop beschikbaar wanneer History uitstaat; 20/50/100/150 met 100 als standaard; bevestiging bij daadwerkelijke verwijdering bij capaciteitsverlaging; gegroepeerde resultaten tellen als één item; capaciteitsindicator; back-up, import, reset en beschermde opslag. Aanvullende goedgekeurde UX-bugfix zonder I-nummer: tekstselectie standaard uit, met behoud in zoek- en invoervelden, kopieerfuncties en scrollen. Implementatie uitdrukkelijk toegestaan; geen publieke publicatie toegestaan. Build 1 op `test-v1.9.1-history-alteration`, commit `765053a43a16470ab3f9322e9820e4b53ec84c81`, [testlink](https://raw.githack.com/StefVB92/iv-calculator/765053a43a16470ab3f9322e9820e4b53ec84c81/index.html). Geautomatiseerde controles 114/114 geslaagd; gebruiker bevestigde 18/18 praktijktests op iPhone 18 Pro zonder onbevestigde punten. Goedgekeurde Build 2-scope: compacte rechthoekige blauwe Rank 1-badge rechtsboven in de header met beker en twee tekstregels, subtiel PvP-watermerk, visuele hoogte 38 px binnen een 44 px aanraakzone, alleen zichtbaar bij matches, bestaand overzicht behouden, geen herschikking; landscape-resultaat horizontaal centreren tussen Output en reset; History capacity-titel 15 px, compactere segmentknoppen 32 px i.p.v. 42 px, scheidingslijn naar boven PvP Assistant. Geen ander functioneel werk, geen nieuw I-nummer. Build 2 commit `22ded2aabcd2054e6f57eb5bd4fe88dc289b72f4`, [testlink](https://raw.githack.com/StefVB92/iv-calculator/22ded2aabcd2054e6f57eb5bd4fe88dc289b72f4/index.html), 136/136 gerichte geautomatiseerde controles. Gebruiker bevestigde 9/11 praktijktests op iPhone 18 Pro; badge zelf goedgekeurd maar 5 px lager gewenst, outputcentrering nog niet goedgekeurd. Build 3 expliciet goedgekeurde scope: badge 5 px lager; horizontaal Output-vak in beide oriëntaties met vaste label-, resultaat- en resetposities, geen lege statusrij; oorspronkelijke kopieerteksten op twee gecentreerde regels, vijf seconden; foutmeldingen volledig leesbaar met uitzonderlijke extra ruimte. Build 3 commit `34f89aaa6f8ff544d827efc901e29c93d53d128d`, [testlink](https://raw.githack.com/StefVB92/iv-calculator/34f89aaa6f8ff544d827efc901e29c93d53d128d/index.html), 170/170 gerichte geautomatiseerde controles; gebruiker bevestigde 10/10 praktijktests op iPhone 18 Pro, geen onbevestigde punten of opmerkingen. De twee afwijkingen van Build 2 zijn fysiek bevestigd als verholpen. Gebruiker gaf expliciet definitief akkoord voor Build 3 en start releasevoorbereiding, zonder publieke publicatie. Build 4-productiekandidaat op `release-v1.9.1`, commit `a178ebefa28f8bc9c489fcb65dd629d6084081df`, tree `c79eb038f642cd9efbf3845c0ccff2b4ae6443c0`. D07-testvoorzieningen verwijderd, D08 goedgekeurde CSS en hoofdscherm-DOM exact behouden; uitsluitend productie-instellingen, buildmetadata, releaseberichten en zelfstandige testcontrole gewijzigd. Gerichte controles: 170/170, 4096/4096 IV-berekeningen, 67/67 updates/announcements, 102/102 cache met gesimuleerde web-API's plus 102/102 variant met werkelijke HTML van v1.9.0 B24 en v1.9.1 B4; geen fysieke upgrade of offlinebrowsercontrole uitgevoerd. E14-ZIP-download door omgevingsbeperking geblokkeerd; daadwerkelijke archiefbytes, CRC, boomvergelijking, SHA-256, bezorging en lokale opslag nog open. Op verzoek van de gebruiker is de titel van What's New en Update Log gewijzigd naar ‘Altering History’ in Build 5 (commit `b4d7a31d2f6c81e32cf5f815e6705c762673b23f`, tree `ac8102462ca472b3f1f90a7680f7afeac7dafcdd`, 5 december 2026 17:45 CET). Uitsluitend titel, buildtijd en gesynchroniseerde buildnummers gewijzigd; syntax en SC01–SC11 11/11 geslaagd, exacte vergelijking bevestigt geen overige verschillen. Build 4 vervangen als productiekandidaat, Git-commit behouden. Op verzoek van de gebruiker komt de interactieve History capacity-balk (20/50/100/150, standaard 100) in What's New en latere feature discovery/What have you missed?, met uitleg in Quick tour. Build 6 TEST `328253e01c2f6b3af5c8352b28b563548ea4032c` op `test-v1.9.1-history-alteration`; parent B5. Onmiddellijke veilige opslag met dezelfde vergrendelde verwijderbevestiging als Settings; gekozen waarden behouden, bij uitschakeling gedimd; uitstel bij afsluiten zonder keuze, heraanbod in latere versie. 170/170 eerdere en 32/32 aanvullende bron/gesimuleerde DOM- en opslagcontroles geslaagd, totaal 202/202. Test-only afzonderlijke opslag en scenario's update/missed/confirm/disabled/first, noindex, geen worker/rapportverzending; D07 opnieuw vereist. Build 6 is zonder definitief akkoord opgevolgd door Build 7 op verzoek van de gebruiker: keuzebalk niet in What's New, wel in bestaande tourstap History and settings analoog aan Rank 1 Detection; feature discovery blijft beschikbaar indien nog niet gekozen, gekozen capaciteit nooit overschreven. Bevestiging bij verwijderen en opslag onder vergrendeling ongewijzigd. Build 7 TEST `c0fedc882e93172aeda5b0e082fc9d8606932082` (parent B6 `328253e01c2f6b3af5c8352b28b563548ea4032c`), 170/170 eerdere controles plus 52/52 aangepaste/uitgebreide aanbod- en tourcontroles, totaal 222/222; syntax geslaagd. Test-only opslag en scenario's v7, D07 opnieuw vereist. Gebruiker verduidelijkte daarna dat de balk op alle drie de plaatsen beschikbaar moet zijn, afhankelijk van het traject: tour indien aangeboden/gevolgd, anders What's New bij rechtstreekse update naar v1.9.1, What have you missed? bij overgeslagen update of tour. Eén gezamenlijke bevestigingsstatus, geen heraanbod na keuze; standaard 100 en beveiligde opslag/verwijderbevestiging behouden. Build 8 TEST `1320ff4f5b345bb01b5046e9a4434e93c5d24a0c` (parent B7 `c0fedc882e93172aeda5b0e082fc9d8606932082`), 170/170 eerdere controles + 85/85 aangepaste traject- en capaciteitscontroles + 67/67 update/announcementregressies, totaal 322/322; syntax geslaagd. Build 7 zonder fysieke acceptatie opgevolgd; test-only opslag en scenario's v8, D07 opnieuw vereist. Gebruiker bevestigde dat een nog nooit aangeboden tour wel aan bestaande gebruikers aangeboden mag worden; een bewust overgeslagen of voltooide tour mag niet opnieuw automatisch worden aangeboden, wel handmatig via Help. Build 8 aanbodlogica behouden. Gebruiker meldde enkel nog de verticale uitlijning van de capaciteitsknoppen in de tour (browser en PWA). Build 9 TEST `4116efe0e11aaab14fbc8f2df54fe9ecb4341b54` (parent B8 `1320ff4f5b345bb01b5046e9a4434e93c5d24a0c`): uitsluitend gedeelde capaciteitsknoppen position:relative en margin:0 conform Settings, waardoor de generieke bovenmarge van 8px in de tour vervalt. Geen functionele wijzigingen; alleen buildmetadata en geïsoleerde v9-testsleutels aanvullend gewijzigd. Exacte omgekeerde bronvergelijking geslaagd; 322/322 eerdere + 3/3 broncontroles uitlijning = 325/325. Gebruiker meldde daarna dat de capaciteit opnieuw werd aangeboden na overslaan vanaf de tourstap History and settings. Build 10 TEST `2136a674bc6f076e110bf84f1ddef36cac530eda` (parent B9 `4116efe0e11aaab14fbc8f2df54fe9ecb4341b54`): overslaan voordat de capaciteitsbalk getoond is leidt tot What have you missed?; overslaan nadat de balk getoond is registreert de instelling als gezien/bevestigd zonder capaciteitswijziging, voorkomt dubbel aanbod en behoudt andere gemiste functies. Dit geldt ook na teruggaan naar een eerdere stap binnen dezelfde tour en bij uitgeschakelde History. Bij falende/onbeschikbare opslag wordt dezelfde sessie geen dubbel aanbod getoond; blijvende bevestiging is dan niet gegarandeerd. Bestaande CSS en hoofdscherm-DOM exact ongewijzigd. 336/336 controles geslaagd (96 capaciteits/trajectcontroles, 240 overige), syntax geslaagd. Build 9 vervangen. Gebruiker rapporteerde 7/7 geslaagde fysieke praktijktests voor B10, zonder onbevestigde punten of opmerkingen. Gebruiker gaf expliciet definitief akkoord voor B10 en hernieuwde releasevoorbereiding met titel Altering History, zonder publieke publicatie. Build 11-productiekandidaat `96944f73a7b47da19f2ca5218ebe66cf1a3aebd8` op `release-v1.9.1`, parent B10, tree `3d3c7b5336719467f492d1b9e1d7b1de44e5df3e`, 5 december 2026 19:24 CET. D07 tijdelijke scenario's, testsleutels, noindex en worker/rapportguards verwijderd; productieopslag hersteld met dezelfde sleutel en vergrendeling; D08 CSS en hoofdscherm-DOM exact behouden. 336/336 regressiecontroles, 4096/4096 IV-berekeningen, 102/102 cache en 102/102 cross-version cache/upgrade-simulatie met werkelijke HTML van v1.9.0 B24 en v1.9.1 B11 geslaagd, totaal 4636/4636; syntax geslaagd. Geen onafhankelijke fysieke upgrade, browser- of echte rapportverzendingstest. E14 B3/B10 en B11-kandidaatarchief: rechtstreekse ZIP-download was geblokkeerd door DNS/netwerk. Gebruiker leverde daarna alle drie de commitgebonden bronarchieven aan. CRC, commitcommentaar, volledige Git-tree-reconstructie met de door GitHub bevestigde bestandsmodi, versie/build van index.html en sw.js en SHA-256 gecontroleerd; 3/3 geslaagd. E13-bestandsnamen toegekend via byte-identieke kopieën en afzonderlijke ZIP-downloads in het gesprek bezorgd. Gebruiker bevestigde lokale opslag van alle drie de gecontroleerde ZIP-back-ups en gaf definitief publicatieakkoord voor v1.9.1 B11 Altering History. Publieke commit `8422be8a93d1975df72b1d0511827aae399d6829` met identieke tree `3d3c7b5336719467f492d1b9e1d7b1de44e5df3e`, directe parent v1.9.0 B24, geen herschrijving. GitHub Pages run 47558080473: completed/success per 2026-12-05T19:11:35Z (20:11:35 CET). B15 1/10; I06 en I09 samen één publieke functionele update. Gebruiker bevestigde 4/4 geslaagde productiepraktijktests op v1.9.1 B11: update geslaagd, What's New correct, bestaande History en instellingen behouden, Calculator en History correct. Geen onbevestigde punten. Gebruiker leverde de publieke commitgebonden ZIP aan; CRC, commitcommentaar, volledige Git-tree-reconstructie (GitHub-bevestigde 100644-modi), 33/33 bestanden, versie/build en SHA-256 gecontroleerd. Byte-identieke kopie IV-Calculator-v1.9.1-Build-11.zip bezorgd in het gesprek; administratief afgesloten op verzoek van de gebruiker; geen nieuwe download of afzonderlijke opslagbevestiging vereist voor hetzelfde archief. Zie ARCHIVE-REGISTER.md voor bewijs. Geen publieke publicatie vóór archiveringscontrole en afzonderlijk akkoord. Na goed bevonden publieke functionele update één verhoging van de B15-teller, niet twee. I13 blijft backlog.

### Technische opvolgpunten (geen nieuwe functies)

- Volledige fysieke PWA-upgrade en offlinepraktijktest.
- Android-compatibiliteit (OnePlus Nord 5) en resterende controles in landscape en Light Mode.
- Report an issue: feedbackverzending opnieuw controleren indien relevant.
- Level Up Calculator (Beta): resterende onbevestigde XP-waarden verifiëren.

Bij toekomstige modules met veranderlijke Pokémon GO-gegevens eerst bespreken of een afzonderlijk, valideerbaar databestand bruikbaar is, zodat inhoudelijke updates indien haalbaar zonder apprelease kunnen plaatsvinden. Dit is een ontwerpvoorstel, geen vastgelegde implementatiekeuze.

## Actuele auditcontext – 2 december 2026

- Publiek goedgekeurd: v1.8.7 Build 5; main 654e2b7b2c2371fde521578df4445cfca27454bd; publicatie 85bbde317154e9ef3026281230bdac85a24c0659.
- Voorlopig goedgekeurde testbasis: v1.9.0 Build 13, 4888c0071f2a2edcb549bf0a4d65c215668bac75; test-v1.9.0. Documentatiecorrecties veranderen de appbuild niet.
- Historische auditregistratie: https://github.com/StefVB92/iv-calculator/blob/229d29290d55031f26322ad1a4e442e5a857c827/AUDIT-PROGRESS-v1.9.0.md. De definitieve aanvaarding van Build 22 op 4 december 2026 is geregistreerd in PROJECT_STATUS.md. N15 aanvaard; N16-releasegate aanvaard met uitstel van overige historische ZIP's. Geen archief als geslaagd registreren zonder bewijs.
- Aanvaarde bewijsgrenzen: mobiele toetsenborden, schermlezers, bestandskiezer, delen en werkelijke mobiele upgrades beperkt gedekt; iPhone 18 Pro Safari 17/29, 12 niet uitgevoerd, N28 Safari/PWA 16/16; Nord 5 algemeen OK; 13 mini niet opnieuw getest. Fysieke ronde en technische audit afgesloten. Historische ZIP's blijven als afzonderlijke administratieve opvolging open.
- D07 voor v1.9.0: layout-test, announcement-test en tijdelijk XP-schema 2-testendpoint verwijderd en gericht geverifieerd. XP-schema 2 Rev. 3 afzonderlijk goedgekeurd en gepubliceerd; schema 1 behouden. Build 24 gepubliceerd op 5 december 2026, commit `67b91ac15e305bc7902eb908b122a5ff09bf3ebf`, Pages-run 47491735931 geslaagd. Geen I-nummers geïmplementeerd tijdens audit. B19-keuzemenu volgt; de postpublicatie-praktijktest en bevestiging lokale productie-ZIP blijven afzonderlijk open.
- Volg [ARCHIVE-REGISTER.md](ARCHIVE-REGISTER.md) voor de archiefbewijzen. Een commitgebonden bronlink is geen gecontroleerd of bezorgd ZIP-bestand.
- Praktische uitvoering E14 (goedgekeurd 2 december 2026): ChatGPT bezorgt het afzonderlijke, gecontroleerde ZIP-bestand met de E13-bestandsnaam als downloadbaar bestand in het gesprek; de gebruiker bewaart het lokaal. Geen aparte archiefbranch, aanvullende GitHub Actions-workflow of GitHub Releases voor archivering. Registreer de feitelijke bezorging en eventueel bevestigde lokale opslag. Als toegang tot de bronbytes of bestandsbezorging technisch niet lukt, meld dit en laat de ontbrekende stappen open; een GitHub-bronlink blijft uitsluitend een alternatief, geen voltooide archivering.


## v1.9.2 Build 1 – Pokémon List Alteration (6 December 2026)
User authorized implementation after design discussion of I10, I14, I15. Separate PvP and Raid favorites, list star beside search, star beside Pokédex number in search cards and selected form, form picker for ambiguous group cards; specific form IDs, alphabetical lists, unavailable IDs retained. Protected user state schema 4 (migration from 2/3 using the existing production key/lock design); backup schema 3, schema 1/2 backups preserve existing favorites, reset clears both lists. Test-only storage keys are namespaced, service worker registration/confirmation and issue submission disabled, noindex. Shared card minimum height 76px with 76×24 type labels in a 52px column; exceptional long names may expand rather than truncate. Removed fixed 230px result-list maximum; dialog body scrolls within existing shared viewport-safe modal cap. Existing PvP ranking, search scoring, Raid CP and damage functions compared byte-for-byte unchanged. No database changes. Test branch `test-v1.9.2-pokemon-list-alteration`; commit `2283261a547359594156330bda4552e405e625a1`, parent `8422be8a93d1975df72b1d0511827aae399d6829`, tree `9c78a87e8779ebf68cf67620cb8db475a44dfb70`. [Preview](https://raw.githack.com/StefVB92/iv-calculator/2283261a547359594156330bda4552e405e625a1/index.html). 18 preflight assertions + 20 additional scoped assertions passed, 3 executable JS syntax compilations passed; actual mobile visual/interaction tests, physical keyboard behavior, and real PWA upgrade not executed. Main unchanged. No Work or TinyFish. Android OnePlus Nord 5 update-related Add/Share footer regression reported separately: normal/manual/forced refresh causes footer offscreen; opening menu temporarily appears normal, closing menu reproduces, reopen restores. CSS update-row-dependent layout and shared reload paths identified, root cause not confirmed; no fix included without separate scope approval. I13 excluded; Max Battle Assistant noted as future I16 only. B15 remains 1/10; no test approval, ZIP delivery, or public release yet.

## Onderhoud

Revisie 2 blijft leidend. Ontbrekende afspraken worden gaandeweg toegevoegd. Nieuwe afspraken en wijzigingen worden verwerkt in de documentatie; bij tegenstrijdigheden eerst bespreken welke afspraak voorrang krijgt. Historische bestanden en commits worden niet herschreven; historische momentopnamen zijn geen actuele instructies. Controleer bij hervatting [PROJECT_STATUS.md](PROJECT_STATUS.md), de repository en het actuele auditvoortgangsdocument. De oorspronkelijke 86 gereconstrueerde afspraken en alle aanvullingen zijn opgenomen; actuele telling 97.


### v1.9.2 Build 2 – UI refinement (6 December 2026)
Build 1: iPhone 18 Pro functional tests 10/10 passed; iPhone 13 mini portrait width reported good, landscape keyboard clips the search field. User approved scoped Build 2: standard menu width for PvP/Raid/Favorite forms in landscape (460px cap); orientation-independent card font sizes, 6px gap before first card; compact Favorite forms picker without instruction line, equal-height rows based on two 76×24 type chips, type icon and right-side star retained; delayed scroll-to-top button (250ms, 8px hysteresis, smooth scroll unless reduced motion) in both assistants, no keyboard autofocus. Search keyboard: preserve native Done bar, disable correction/capitalization/spellcheck in text/search/email/numeric input where appropriate, including dynamic custom XP; report description unchanged; Enter closes search keyboard. One targeted landscape keyboard-fit attempt: temporarily hide header below 100px available height, restore on blur/close. Native suggestions cannot be guaranteed hidden; no extended workaround/test cycle. Same test storage namespace as B1. Favorites state, backup, search and star logic compared unchanged; 22 scoped assertions and 3 JS syntax compilations passed. No browser/physical verification performed. Commit `a15ddde8f84b868708166f6cc097d11b24324817` (parent `2283261a547359594156330bda4552e405e625a1`), [isolated preview](https://raw.githack.com/StefVB92/iv-calculator/a15ddde8f84b868708166f6cc097d11b24324817/index.html). Only index.html and sw.js changed, main unchanged; no TinyFish/Work, no public release. I16 idea remains separate, Report an issue free-text correction retained. Android update footer bug remains outside approved scope. Audit counter unchanged (1/10).


### 6 December 2026 – I17 / Build 2 praktijktest en Build 3 ontwerp
I17 goedgekeurd: iOS Keyboard Navigation Bar. Volg https://github.com/w3c/editing/issues/545 en officiële Apple/WebKit/Safari-documentatie maandelijks; alleen relevante wijzigingen melden. Automatische opvolging ingesteld, eerste controle 6 januari 2027, daarna maandelijks. Geen ontwikkeltijd besteden aan onbetrouwbare workarounds; geen releaseblokkade. Build 2 iPhone 18 Pro: gebruiker meldt 10/10 geslaagde praktijktests; suggestiebalk weg, Done-toets sluit toetsenbord, landscape zoekveld volledig zichtbaar. Kop met terugpijl/kruisje tijdelijk verborgen bij zeer beperkte toetsenbordhoogte zoals geïmplementeerd; gebruiker accepteert huidig gedrag. Android-suggestiebalk op OnePlus Nord 5 nog niet fysiek bevestigd. Build 3 ontwerp goedgekeurd: compacte uniforme Pokémon-kaarten appbreed, vormnaam op aparte cursieve regel zonder haakjes, Mega/Primal-namen als geheel; favorietenster rechts, ook in Rank 1 Detection (opslaan in bestaande PvP-lijst, geen derde lijst). Nog niet geïmplementeerd; geen publieke release of nieuwe audit. I16 blijft buiten scope.


### v1.9.2 Build 3 – Unified Pokémon cards (6 December 2026)
B2 physical iPhone 18 Pro: 10/10 passed; suggestions absent, blue Done key closes keyboard; compact landscape header intentionally temporarily hidden with very little available height. User accepts keyboard behavior and I17 monitoring; Android suggestions not yet verified. Approved B3 scope: apply compact card style app-wide to search results, favorites, form picker, selected Pokémon details and Rank 1 Detection. Base name bold, non-Mega/Primal form on separate italic line without parentheses; Mega/Primal full names retained on one name line where width permits, never truncate; Shadow shown as italic form (combined with regional suffix where present). 64px minimum card height, 76×24 type chips retained and centered for single type, right-side independent star. Grouped search cards retain form count and existing form picker; exact forms retain ID. Rank 1 stars directly use the existing PvP favorites, not separate storage; opening a match still performs original league/IV navigation. Visible error status for failed Rank 1 favorite saves. No storage, backup, search ranking, keyboard, calculation or database changes. 1,613 actual name cases and 14 other scoped assertions passed, 3 syntax compilations passed; 30 additional lightweight card-construction assertions passed (not a browser or physical UI test). Commit `f3dd4bf3214a32cec58dd5eabb384698191d1111` (parent `a15ddde8f84b868708166f6cc097d11b24324817`), [isolated preview](https://raw.githack.com/StefVB92/iv-calculator/f3dd4bf3214a32cec58dd5eabb384698191d1111/index.html). Only index.html/sw.js changed; main remains v1.9.1 B11. No TinyFish or Work; Android update footer issue remains outside scope. Await targeted physical tests incl. OnePlus Nord 5; no release or ZIP approval. B15 remains 1/10.


### v1.9.2 Build 4 – League favorites and Light Mode (6 December 2026)
B3 iPhone 18 Pro initial 10/10 revised to 9/10 after confirmed Light Mode card contents hidden on iOS and Android (PvP and Raid); OnePlus Nord 5 6/9, XP keyboard and Report an issue not confirmed; Android keyboard may push app upward and numeric keyboard differs from iOS. User approved league-specific PvP favorites: Rank 1 star toggles the row's league; full fiche star toggles selected league; search card star opens multi-league picker, grouped result first opens form picker. Cards show compact colored triangle symbols alongside dex number, group card shows union of saved leagues, same symbols in favorites filter, custom league selection and Rank 1 headings. Current league's star distinct from all saved league marks. All filter deduplicates forms; a filtered favorite opens in its selected league, All opens in current league if saved, otherwise first saved league. Existing unassigned favorites retained in All, small neutral dot indicates no league; picker allows explicit removal or assignment. User-state schema 5 extends protected favorites with validated league records; migration from schema 2/3/4 preserves history/settings/favorites, backup schema 4; backups schema 1/2 preserve current favorites, schema 3 replaces favorite IDs while preserving matching existing league assignments; app reset clears all. Raid remains separate. CSS Light Mode overlay corrected using more specific transparent style; browser/device confirmation pending. Existing keyboard behavior unchanged, Android keyboard displacement and XP layout deferred for evidence, Android update footer bug still separate. 46 preflight assertions and 396 additional checks passed, including all 16 league subsets and add/remove in each league, 3 JS syntax compilations passed. No actual browser/mobile verification. Commit `2ef78a684c926185f16523b2b7e413e220dd8c22` (parent `f3dd4bf3214a32cec58dd5eabb384698191d1111`), [isolated preview](https://raw.githack.com/StefVB92/iv-calculator/2ef78a684c926185f16523b2b7e413e220dd8c22/index.html). Only index.html and sw.js modified; no database changes, Work, TinyFish, release or ZIP approval. B15 remains 1/10.


### v1.9.2 Build 5 – Native league selector and Android keyboard (6 December 2026)
B4 iPhone 18 Pro 12/12 passed, iPhone 13 mini 7/7 passed with usability feedback: custom dropdown hard to tap and Light Mode league colors difficult to distinguish. OnePlus Nord 5 generally works, no formal 9/9 recorded; screenshot confirms numeric XP keyboard and browser autofill bar, viewport shifted upward with header out of view. User approved native select restored, selected league icon retained inside field (pointer-events none), Light Mode colors Little #16852c, Great #0059cc, Ultra #b87800, Master #a00089, unchanged Dark Mode palette and symbol shapes. Light Mode selected filter uses pale blue background and league-colored icon for distinction. Favorite marks on cards and Rank 1 headers remain; native option list plain text. Android-only visual viewport fit extends existing PvP/Raid search behavior to portrait and adds numeric XP input viewport fit (main and custom XP), with internal scrolling and cleanup on blur/close; no changes to iOS keyboard handling, input attributes, numeric validation, storage or backups. Chrome/Gboard autofill bar retained: existing autocomplete=off already present; no reliable supported webpage control established, avoid hacks. Chrome docs https://developer.chrome.com/blog/viewport-resize-behavior and MDN https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/autocomplete. 30 preflight assertions and 8 simulated viewport checks passed, 3 syntax compilations passed; actual mobile rendering not verified. Commit `d1b2f828a8f97b09f2be85cd249bbce32839b00c` (parent `2ef78a684c926185f16523b2b7e413e220dd8c22`), [isolated preview](https://raw.githack.com/StefVB92/iv-calculator/d1b2f828a8f97b09f2be85cd249bbce32839b00c/index.html). Only index.html/sw.js changed; main remains v1.9.1 B11. No TinyFish/Work/database changes or public release. Android update footer bug still separate. B15 remains 1/10. Await targeted physical validation.


### v1.9.2 production preparation – 6 December 2026
User explicitly approved the release overview and functional Build 5; preparation only, no public deployment until archives and release checks complete. B5 test commit `d1b2f828a8f97b09f2be85cd249bbce32839b00c` tree `c4492a5938a988fe2c5b4b56556cf3bae69be9e5`. Production candidate Build 6: `3eb55b7869616d14fd852dcb1e6eb5d88efbc91a`, tree `037efea2ebe5538b6e793d0c0814e7c854924ca0`, branch candidate-v1.9.2-production, direct parent current public v1.9.1 B11 `8422be8a93d1975df72b1d0511827aae399d6829`. Build time 06 Dec 2026 · 18:32 CET. Regular, FORCED=false. D07 removed test storage prefixes, restored production SEO and both service worker guards, re-enabled identical prior report handler (no real submission), replaced test notes with approved What's New and Update Log. Build 5 CSS, card rendering, favorite logic, keyboard handling, backup validation and databases unchanged. 31 preflight checks + 21 additional checks passed, 3 syntax compilations passed; checked all 33 tracked files, exactly index.html/sw.js changed. Migration from actual previous schema 3 tested across 20/50/100/150 capacities; all existing history/settings preserved in synthetic data. B4 iPhone 18 Pro 12/12, 13 mini 7/7; B5 generally positively assessed, minor Android scroll accepted, no formal full B5 device score. Native select and final colors accepted. No browser/device production, offline or actual update verification yet. ZIP download failed in runtime (DNS resolution, web binary retrieval unavailable); ZIP bytes, CRC, full archive tree, SHA-256, delivery and local storage unverified. Archive links recorded; user intervention needed only to supply two source ZIPs. No TinyFish/Work, no public deployment, no change to main, B15 stays 1/10 until publication. Public approval not yet granted. Do not open production candidate through Githack, as production service worker is active.


### v1.9.2 Build 6 – public publication (6 December 2026)
User explicitly confirmed receipt of verified B5/B6 ZIPs and authorized public publication. Main fast-forwarded without force to exact approved production candidate `3eb55b7869616d14fd852dcb1e6eb5d88efbc91a` (tree `037efea2ebe5538b6e793d0c0814e7c854924ca0`), directly following v1.9.1 B11. No new code or archive contents. Regular update; build time 18:32 CET; Pages run initiated 18:49:14 CET, [run 47681421250](https://github.com/StefVB92/iv-calculator/actions/runs/47681421250), status at check 2026-12-06T17:49:50Z: completed/success. Deployment confirmed successful. B15 cumulative audit counter 2/10. Public URL https://stefvb92.github.io/iv-calculator/. Production practical checks (update, existing settings/history, favorites, offline reopen) not yet performed. Public ZIP is the exact already verified B6 candidate commit archive, byte-identical copy renamed IV-Calculator-v1.9.2-Build-6.zip; no redundant download needed. No Work/TinyFish. Prior Android update footer issue remains open; small keyboard shift accepted.


### v1.9.2 Build 6 – production validation and closure (6 December 2026)
User confirmed 4/4 production practical tests passed, no unconfirmed points and no remarks: update to v1.9.2 B6 and What's New, retention of existing History/Settings, PvP/Raid favorites persist after closing/reopening, offline reopen/use. Pages deployment previously confirmed successful at 18:49:50 CET, exact approved candidate commit `3eb55b7869616d14fd852dcb1e6eb5d88efbc91a`. I10/I14/I15 implemented and publicly accepted; I06/I09 remain completed in v1.9.1 B11. B15 2/10. Small Android keyboard shift accepted; separate Android update footer issue remains open; I17 monthly monitoring remains active. All required release/archival steps complete: both prepublication ZIPs received and verified, public ZIP is same exact commit and delivered with public filename, no further download or separate local-storage confirmation required. Renamed public copy local storage not independently confirmed. v1.9.2 administratively closed. Next functional scope to be chosen under B17–B19. No app modifications, new deployment, TinyFish or Work.


### v1.9.3 – Android Update Fix (scope approved, 6 December 2026)
User confirms the previously reported Android update-related footer problem also occurs on Google Pixel 9, in addition to OnePlus Nord 5. On Nord 5, after an app update/refresh the Add/Share footer may be below the visible screen; opening Menu temporarily restores layout, closing reproduces it, reopening app restores normal layout. Exact Pixel 9 browser/PWA, OS version, update path and detailed symptoms not yet recorded; do not assume identical reproduction steps. Root cause not established. User agreed to prioritize a dedicated v1.9.3 Android Update Fix above new I-items. Start a new regular ChatGPT conversation under B17, read current project docs, investigate current v1.9.2 B6 and previous update/layout code, establish reproducible cause before choosing smallest safe fix. Protect iOS, existing user data, update preferences, service worker/offline protocol, approved UI and keyboard behavior. Distinguish this issue from accepted minor Android keyboard displacement and I17. Test isolated commit-pinned builds; actual service worker update testing requires separately agreed safe setup, never use production users as an unapproved test. Target Android Nord 5 and Pixel 9 plus iOS regression where devices available; avoid endless test cycles. No Work/TinyFish unless explicitly agreed beforehand, no code changes or public release yet. Open I-items deferred to v1.9.4 or later subject to selection. B15 remains 2/10; maintenance-only bugfix does not increment functional-update count. Baseline main `3eb55b7869616d14fd852dcb1e6eb5d88efbc91a` (v1.9.2 B6, 4/4 production tests passed); verified archive already delivered. No repeated ZIP download.

### v1.9.4 – Effective Changes (scope and design approved, 6 December 2026)

User selected I01 and I07 as one functional update and approved the final design direction. Baseline: public v1.9.3 Build 3, commit `7b0e10bae7b9eca930c9c6055ba569e14b04ef82`, tree `39fc1b6c9461ce3c7e7baf40dbee7664c2ffc7f3`; Pages deployment successful; production checks 5/5, Android footer fix confirmed on Nord 5 and Pixel 9; archive closed. B15 remains 2/10 until next accepted functional public update.

I01 Type Effectiveness Tester: standalone Menu function in existing dialog style; two compact dropdown-like type fields at the top, each opens a visual grid of all 18 types and closes after selection, second type optional (None). Reuse actual existing PvP/Raid type chips (76×24 px, 5px radius, existing pvpColors/pvpPaths and typography), not illustrative mockup icon/color substitutes. Below selection: two tabs, Defending left/default, Attacking right; retain selected types when switching. Defending shows combined single/dual-type weaknesses and resistances grouped by Pokémon GO damage multiplier; Attacking shows separate attack-type results per selected type, not a fictional combined dual-type attack. Group by actual multiplier, neutral ×1 hidden by default with optional expansion; reset, offline, Light/Dark/System, portrait and landscape. Reuse existing Raid Assistant type matrix and calculation logic, verify complete type chart and edge cases including Pokémon GO immunity-equivalent multipliers before implementation. Exact empty/reset behavior, neutral expansion and duplicate-type guard to be finalized in technical plan; no new external database.

I07 Service Announcement Log: compact rectangular Active (green) and Ended (gray) status at upper right of each log entry, derived from existing announcement lifecycle, not new lifecycle logic. Blue unread dot next to title, absent once read; reappear for content revision, retain on unread ended announcements until read. No separate Read/Unread/Ignored text badges. Personal read status independent of existing dismissal, ignore/snooze, platform/version targeting, revision and reoffer behavior. Log item tap to mark read is approved design direction; clarify popup acknowledgement and existing-log migration/initial read-state, durable storage/backup/reset behavior and accessible affordance in technical plan before code changes. No change to announcement delivery or update flow.

Only I01 and I07 in scope. User approved designs, not implementation yet (earlier explicit 'nog niet implementeren'). New normal ChatGPT development conversation under B17; first read current docs and propose bounded implementation/test plan, then request explicit implementation approval. Protect Android reload fix, iOS layout, keyboards, existing data, update preferences, offline functionality, existing PvP/Raid results. No TinyFish or Work without prior agreement, no public deployment without explicit approval, no repeat baseline ZIP download. No application changes in this planning step.


### v1.9.4 Build 1 – Effective Changes (6 December 2026)
User explicitly approved the technical plan for I01/I07 including the inverted favorable/unfavorable multiplier colors in Attacking. Isolated test branch `test-v1.9.4-effective-changes`, commit `f36a1e54fe643a645acd258e1a2a197d37b8eae9` (direct parent public v1.9.3 B3 `7b0e10bae7b9eca930c9c6055ba569e14b04ef82`, tree `7e6293121339bd4ef2f9b097a489525d301a9bbe`), [preview](https://raw.githack.com/StefVB92/iv-calculator/f36a1e54fe643a645acd258e1a2a197d37b8eae9/index.html). Commit message: v1.9.4 B1 - Effective Changes. GitHub comparison and ref verification: only index.html (205 additions, 43 deletions) and sw.js (version/build metadata only) changed; main remains v1.9.3 B3. No public release.
I01: new Menu dialog with two type pickers; second disabled until first selected; duplicate choice disabled; optional None; all 18 existing Raid chips reused, no database dependency. Defending left/default, Attacking right; retain selected types and tab across dialog reopen in the same page session; separate attack sections, neutral toggle shared and collapsed on selection/tab change, Reset clears types, picker, neutral and returns to Defending. Reset is fixed in dialog footer for availability while scrolling. Colors: high multipliers red when defending and green when attacking; low multipliers inverse; neutral uncolored. Existing Raid chart/damage/CP/chips unchanged. Help updated.
I07: existing annActive lifecycle determines green Active/gray Ended at upper right; blue dot by title, click entry or keyboard-activate title to mark read. New protected user-state schema 6 (same production key/lock design): migrate schemas 2–5, empty announcementReads on upgrade, preserve all existing fields/decisions. Identity stores exact revision, type, title and message per ID; lifecycle/targeting changes alone do not mark unread. Log read does not acknowledge, dismiss or snooze. Existing OK/Dismiss/Ignore transaction records reads for affected entries; Update records update-entry reads before original update action. Higher read revision protected against stale writes; same-revision content identity remains exact. Read state retained on app restart/backup restore, not exported (backup schema 4 unchanged), full app reset clears it. Cached feed supports read status offline. Privacy/help updated. Existing delivery, snooze, targeting and important revision logic preserved.
Test isolation: all local/session storage keys prefixed `effective-test-b1-`, both SW registration/confirmation paths disabled, issue submission disabled, noindex. Temporary deterministic fixture mode only by query string: [baseline](https://raw.githack.com/StefVB92/iv-calculator/f36a1e54fe643a645acd258e1a2a197d37b8eae9/index.html?ann-test=1), [minor same-revision edit](https://raw.githack.com/StefVB92/iv-calculator/f36a1e54fe643a645acd258e1a2a197d37b8eae9/index.html?ann-test=2), [important active revision](https://raw.githack.com/StefVB92/iv-calculator/f36a1e54fe643a645acd258e1a2a197d37b8eae9/index.html?ann-test=3). Three clearly marked fictional announcements, separate cached feed; do not use actual update actions, no live feed writes. Remove fixture code/cache suffix/cleanup before production D07. Normal preview uses the existing pinned feed. No repeat baseline ZIP download.
Technical checks: 4,019/4,019 source/simulated assertions (325 chart, 3,256 defending incl. all 171 combinations, 342 attacking, 23 storage, 8 read status, 7 selection, 54 source/safety, 4 syntax); 17/17 additional fixture/popup lifecycle assertions on committed source (4,036 total). Independent defender-oriented reference chart cross-checked against GO rules https://pokemondb.net/go/type and https://bulbapedia.bulbagarden.net/wiki/Type_chart. Two test harness errors corrected before respective successful runs (invalid absent-group assertion; missing extracted declaration), not app failures. Committed HTML scripts recompiled successfully; exact Android reload runtime unchanged, SW protocol unchanged. No actual browser/mobile tests, real PWA upgrade, offline cold reopen, storage contention in real browsers or Githack HTTP accessibility independently verified. Targeted practical tests pending (iPhone 18 Pro 12, iPhone 13 mini 4, Nord 5 6; Pixel 9 actual update in production after separate approval). B15 remains 2/10 until successful functional public release. No Work/TinyFish, no ZIP release gate yet, no other I-numbers.


### v1.9.4 Build 1 – iPhone 18 Pro practical validation (7 December 2026)
User reports 12/12 passed on exact Build 1 preview commit `f36a1e54fe643a645acd258e1a2a197d37b8eae9`: (1) Build/Menu, (2) empty initial selection/grid/chips, (3) optional second type/None/duplicate guard, (4) Dragon/Flying defending Ice ×2.56, (5) Bug/Poison separate attacking results and correct colors, (6) neutral expansion/collapse, (7) selection retention/reset, (8) Light/Dark portrait/landscape, (9) fixture status badges/dots/popup acknowledgement, (10) read persistence on reload, (11) fixture content edits/revision reoffer, (12) loaded-page offline operation and existing features. No failed checks. User notes: “De service announcements moeten we live testen, dat werkt beter. Op het eerste zicht ziet het er goed uit… dat ging vlot”. Live announcement feed and installed-production PWA behavior remain explicitly unverified; proposed separate live validation with prior agreement on audience, timing and safety, not a public test announcement now. iPhone 13 mini 4 checks and OnePlus Nord 5 6 checks remain pending; no additional build warranted by these results. No functional final approval or public deployment inferred. Main remains v1.9.3 B3; B15 remains 2/10. No app changes, TinyFish or Work.


### v1.9.4 – functional approval and release overview (7 December 2026)
User explicitly grants definitive functional approval of Build 1, exact commit `f36a1e54fe643a645acd258e1a2a197d37b8eae9`, and approves deferring remaining iPhone 13 mini, OnePlus Nord 5, Google Pixel 9 and live Service Announcement checks to production validation. User data retention and installed-PWA offline reopen remain production checks. 4,036/4,036 technical assertions and iPhone 18 Pro 12/12 practical checks passed. No outstanding reported functional deviations; other device checks and live feed are not claimed passed. No additional functional testbuild requested. Live announcement testing requires separate explicit agreement on targeting, content, timing and cleanup under D07; no public test message now.
Proposed clean production candidate: v1.9.4 Build 2, Effective Changes, regular, FORCED=false, generation 1, planned commit message `v1.9.4 - Effective Changes`. Date/time and candidate SHA not yet assigned; release overview and copy awaiting approval. Main verified unchanged at v1.9.3 B3 `7b0e10bae7b9eca930c9c6055ba569e14b04ef82`. No candidate created or public deployment authorized. D07 to remove all fixture modes/cache suffixes and test storage keys, restore production SEO, both service-worker guards and report handler, verify production metadata and unchanged approved UI/behavior under D08. Only index.html/sw.js expected; no database or backup-schema changes. Preserve schema 6 migration, existing data and Android reload fix. E14 approved B1 and candidate ZIP checks/delivery still pending; prior B3 archive closed, no repeat download. B15 remains 2/10.
Proposed What's New title: Make every hit count!
Proposed What's New summary: Discover your strengths and weaknesses with the new Type Effectiveness Tester, whether you're battling in PvP or taking on raids. Stay in the loop with clearer service announcements and unread indicators.
Existing Let's go! action retained.
Proposed Update Log title: Effective Changes
Proposed Update Log text: Added the Type Effectiveness Tester for PvP and raids. Select one or two Pokémon types to explore combined defensive weaknesses and resistances or individual attacking type effectiveness. Added color-coded damage multipliers, collapsible neutral results and offline support. Improved the Service Announcement Log with Active and Ended status labels and blue unread indicators. Read status is saved locally, independently of announcement preferences. Updated announcements are marked as unread again. Updated Help and privacy information to reflect the new features.
No code changes, new app build, public release, TinyFish or Work in this approval/overview step. Await approval of release overview and texts before clean candidate preparation.


### v1.9.4 Build 2 – production candidate (7 December 2026)
User explicitly approved the proposed Quick Tour and Help texts, release overview and What's New, direct inclusion in clean B2 without additional physical testbuild, technical verification and ZIP preparation, but no public deployment. Service Announcements explicitly excluded from the tour. Added one Type Effectiveness Tester step after Raid Assistant; PvP/Raid steps mention approved favorites text; Help pages contain exact approved Type Effectiveness Tester and PvP/Raid Favorites text. Tour has six steps, seven with installation guidance. Preserved original tour introduction version 1.8.6 and existing onboarding/missed-tour decisions; separate layout marker 2 and migration of saved legacy indices preserve current step when inserting the new page. Previously saved install step maps to History/settings when install guidance no longer applies. No change to navigation controls or capacity/rank choices. Added one factual sentence to approved Update Log to record the approved tour additions: “Updated the Quick Tour to introduce the Type Effectiveness Tester and explain PvP and Raid favorites.” What's New title/summary unchanged from approval.
Clean candidate commit `05ffad97def64a37a4242a182a9ed869d5e94673`, tree `6940a9e72ce9d1338744e10bd26ddf6ef0e6b624`, branch `candidate-v1.9.4-production`, direct parent main v1.9.3 B3 `7b0e10bae7b9eca930c9c6055ba569e14b04ef82`. Commit message `v1.9.4 - Effective Changes` (25 chars), build time 07 Dec 2026 · 13:16 CET, commit time 13:17:41 CET. Regular, FORCED=false, release generation 1. D07 removed all test keys, fixture feed and query modes, fake announcements and test reset cache keys, restored production SEO, identical real feed fetch, identical report handler and both SW guards; no real report submission or announcement publication. D08 approved UI, type tester, read-status logic, protected user-state schema 6 migration and Android reload runtime unchanged from B1 (apart from production storage-key restoration). Backup schema 4 unchanged. SW protocol identical to public B3 except VERSION/BUILD. 113/113 preparation checks (4 syntax, 20 cleanup, 70 tour/migration, 8 Help, 7 source regression, 4 release metadata); committed scripts recompiled successfully, source blobs confirmed, all 33 tracked files compared (only index.html/sw.js changed from B1 and B3). Previous 4,036/4,036 technical and 12/12 iPhone 18 Pro functional results retained; no additional physical testbuild per approval. Production PWA update, data retention, offline cold reopen, other devices and live announcements still pending. No TinyFish/Work. Do not open production candidate via Githack; service worker enabled. Main unchanged. B15 2/10.
E14: prior B3 archive closed; no repeat download. B1/B2 complete Git file lists and tree IDs verified, direct ZIP download failed DNS in runtime. Actual archive bytes, CRC, exact reconstructed tree, SHA-256, E13 delivery and local storage pending. Request only two new original ZIPs from user; no public publication until verified and separately explicitly approved. No live announcement testing without separate authorization and controlled cleanup under D07.


### v1.9.4 – E14 verification of Build 1 and Build 2 ZIPs (7 December 2026)
User supplied both original commit-bound GitHub ZIPs. Both CRC checks passed, commit comments match, archive paths safe and unique, full recursive Git tree reconstructed from every file with GitHub-confirmed mode 100644, exact tree match in both archives (33/33 files). index.html and sw.js blob hashes, version and build metadata confirmed. B1 test isolation present, B2 test keys/fixture modes/noindex/report guard removed, FORCED=false. Byte-identical copies created under E13 names.

| Build | Commit | Git tree | ZIP | Files | Bytes | SHA-256 | Status |
|---|---|---|---|---:|---:|---|---|
| B1 TEST | `f36a1e54fe643a645acd258e1a2a197d37b8eae9` | `7e6293121339bd4ef2f9b097a489525d301a9bbe` | IV-Calculator-v1.9.4-Build-1-Test.zip | 33 | 360539 | `ca4b7000902226436080cbbcade8b6531b4afd10b0c235274c86884d57a239f0` | CRC and complete tree OK; /mnt/data/IV-Calculator-v1.9.4-Build-1-Test.zip; supplied in chat; local storage of renamed copy not independently confirmed |
| B2 candidate | `05ffad97def64a37a4242a182a9ed869d5e94673` | `6940a9e72ce9d1338744e10bd26ddf6ef0e6b624` | IV-Calculator-v1.9.4-Build-2.zip | 33 | 360367 | `83cfb1653d8b22d76cfed66d10647c463eeb232c91ec3b17b1d0d4904a06f131` | CRC and complete tree OK; /mnt/data/IV-Calculator-v1.9.4-Build-2.zip; supplied in chat; local storage of renamed copy not independently confirmed |

Supersedes pending E14 verification status. Previous release already archived; no repeat download or separate storage confirmation required. If exact B2 later published, same ZIP is public archive. Main last verified unchanged at v1.9.3 B3 `7b0e10bae7b9eca930c9c6055ba569e14b04ef82`. No app changes or publication performed. Explicit public release authorization still pending; remaining production tests deferred by agreement. B15 remains 2/10.


### v1.9.4 Build 2 – public publication (7 December 2026)
User explicitly confirmed receipt of the verified ZIP backups and authorized public publication. Main fast-forwarded without force from v1.9.3 B3 `7b0e10bae7b9eca930c9c6055ba569e14b04ef82` to exact approved v1.9.4 B2 candidate `05ffad97def64a37a4242a182a9ed869d5e94673`, tree `6940a9e72ce9d1338744e10bd26ddf6ef0e6b624`. No new app changes or commit created. Main and both source blobs rechecked; HTML and SW both version 1.9.4 build 2. Regular update, FORCED=false, release generation 1. Build time 13:16 CET, Pages run initiated 13:22:57 CET; [GitHub Pages run 47819488624](https://github.com/StefVB92/iv-calculator/actions/runs/47819488624) completed/success at 13:23:35 CET. Public URL https://stefvb92.github.io/iv-calculator/. Deployment confirmed successful; direct device/browser operation not yet tested. I01/I07 publicly deployed; functional acceptance previously recorded, production validation remains pending. B15 cumulative audit counter now 3/10. Public archive is the exact already verified and delivered IV-Calculator-v1.9.4-Build-2.zip (360367 bytes, SHA-256 `83cfb1653d8b22d76cfed66d10647c463eeb232c91ec3b17b1d0d4904a06f131`); user confirms receipt, no repeat download. No live announcement publication or changes to announcement feed. No TinyFish/Work. Pending targeted production checks: update/What's New, existing settings/history/favorites, offline PWA restart, Quick Tour/Help content, iPhone 13 mini, OnePlus Nord 5 and Google Pixel 9 (footer after update), live service announcements subject to separate explicit approval of content, timing, audience and cleanup. No additional physical testbuild.
