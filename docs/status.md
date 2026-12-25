# Stand van het team — 2026-12-23 (7a33916)

Deze stand geldt voor **7a33916**: batch 26 op main (3bdb489), met batch 27 (71237db) en de ronde van
23 december erop. Main zelf staat nog op 3bdb489 tot de lead 7a33916 landt. De controle van de lead op
7a33916 (15:40) is groen voor alle unit-suites, met deze aantallen tests:

| Suite | Tests |
|---|---:|
| qti-model | 4056 |
| editor | 8863 |
| web | 1276 |
| qti-import | 249 |
| platform | 161 |
| ui | 88 |
| preview-citolab | 73 |

De e2e-run op 7a33916 liep nog toen dit werd geschreven.

Werkwijze ongewijzigd:
- Alleen de lead commit.
- Teamleden leveren patches vanuit een eigen worktree en houden `docs/team/<naam>.md` bij.
- Na een herstart geldt `.git/lead-patches/HERSTART.md`.

## Dekkingsmatrix (`spec/coverage/report.md` op 7a33916)

Twee cijfers, lees ze allebei (ADR 0008).

| | Met gedeelde dekking | Per rij, alleen eigen dekking |
|---|---:|---:|
| UI | **100,0%** (7355 van 7356) | **12,8%** (943 van 7356) |
| Tests | **100,0%** (7705 van 7705) | **100,0%** (7705 van 7705) |

Op 44e1c1f was het met gedeelde dekking UI 95,0% en tests 98,6%; het per-rij-cijfer bestond toen nog
niet. De ene rij zonder UI is `track/@data-*` (status ontwerp, stap 2).

- **Status:** 8178 rijen zijn getest en 1 rij is in ontwerp. Op 44e1c1f waren dat er 7771 getest,
  121 gebouwd en 274 in ontwerp.
- **Regelcatalogus:** 127 regels (111 op 44e1c1f).
- **Uitzonderingen:** 7 ADR's dekken samen 349 rijen. Het gaat om ADR 0011, 0014, 0015, 0016, 0043,
  0051 en 0055.
- **Spec-gebonden tests:** 17788 testverwijzingen naar de spec, waarvan 17230 aan een rij gekoppeld.
  29 verwijzingen vinden geen rij. Bijna allemaal zijn het `import:*`-sleutels of titels met een
  `${…}`-sjabloon.
- **Import QTI 2.x** (ADR 0063, `spec/mapping/`): 2869 rijen:
  - 2675 getest;
  - 156 niet omzetbaar (gemeld);
  - 38 open, alle in resourceTypes, metadata en constructs;
  - 144 nog na te lopen.

Per categorie. De kolommen tellen attributen per rij met alleen eigen dekking. Elementen hebben
overal 100% UI en tests, en ook de constraints en het vocabulaire staan op 100%.

| Categorie | UI per rij | Tests per rij | Alleen round trip | Round trip: model | Round trip: via de editor |
|---|---:|---:|---:|---:|---:|
| Item | 100,0% (56/56) | 100,0% | 0 | 100,0% | 83,1% (49/59) |
| Interacties | 9,1% (183/2012) | 100,0% | 1687 | 100,0% | 100,0% |
| Response processing | 100,0% (72/72) | 100,0% | 0 | 100,0% | 94,4% (68/72) |
| Inhoud (HTML5, MathML, …) | 2,4% (101/4174) | 100,0% | 3601 | 100,0% | 100,0% |
| Feedback | 10,5% (20/191) | 100,0% | 144 | 100,0% | 100,0% |
| Templates | 8,4% (21/249) | 100,0% | 192 | 100,0% | 100,0% |
| Toets | 50,9% (59/116) | 100,0% | 48 | 100,0% | 100,0% |
| Stimulus | 16,7% (11/66) | 100,0% | 50 | 100,0% | 100,0% |
| Catalog, SSML, toegankelijkheid | 100,0% (21/21) | 100,0% | 0 | 100,0% | 100,0% |
| Packaging en metadata | 100,0% (12/12) | 100,0% | 0 | 97,5% (79/81) | 97,5% (79/81) |

Toelichting bij de kolommen:
- **Alleen round trip:** de enige eigen test van de rij is de gegenereerde attribuut-round-trip. Die
  bewijst dat er niets verloren gaat, maar niet het gedrag dat de spec beschrijft.
- **Round trip: via de editor:** het attribuut komt terug nadat de editor het item, de toets of de
  sectie heeft geopend en opgeslagen.

## Sinds 11 december (44e1c1f..7a33916, 87 commits)

- **Behoud bij lezen en schrijven:**
  - elke attribuutrij heeft een round-trip-case uit de XSD, door het model en door de editor;
  - `xml:lang` en vreemde attributen blijven overal bewaard;
  - XML lezen is gehard;
  - UTF-16 en andere encodings worden gelezen en als UTF-8 opgeslagen;
  - bij opslaan blijven elk antwoord, elke afbeelding en elk bestand met zijn dependencies behouden.
- **Pakket:**
  - de paklijst en het etiket (LOM, CSM, vereiste software);
  - een geldig manifest en includes in de dependencies;
  - grote pakketten openen snel;
  - tabs per pakket en recente bestanden;
  - een los item opent als tab, zoals in Word;
  - exporteren naar een eigen bestand, met een controle van het hele pakket vooraf.
- **Editor:**
  - Properties is per soort opgebouwd, met More, eigen attributen en `data-*`;
  - meer opmaak: collapsible text, ruby, lijsten en afbeeldingen in hottext;
  - SSML op de pagina, geschreven als `data-ssml`;
  - tabellen (spans, lijnen, toetsenbord, cellen kopiëren);
  - XML bewerken met herstel (ADR 0059);
  - zoeken en vervangen in de pagina, het pakket, Structure en over open tabs (ADR 0061);
  - undo over bestanden en pagina's, één actie per stap (ADR 0062);
  - herstel van elke tab na een crash;
  - Ctrl+S slaat alleen de actieve tab op.
- **Scoring en templates:**
  - responsbetekenissen, mappingtotalen en punten per paar;
  - templateplak 2: trekkingen, de sleutel als formule, zichtbaarheid op elk antwoordsoort,
    templateregels;
  - custom operators en template-locaties;
  - de XML van de scoring is te bewerken;
  - de scoring is vergeleken met die van Citolab.
- **Toets en gedeelde tekst:**
  - attributen van item en toets (ADR 0056) en eigenschappen van een gedeelde tekst (ADR 0057);
  - includes in secties (ADR 0058, 0060);
  - een sectie naar een eigen bestand;
  - een toetspreview met leerlingbehoeften en een bevestiging aan het eind;
  - waarschuwingen voor sprongen die nooit gebeuren.
- **Validatie:**
  - 16 regels erbij;
  - de normatieve audit is volledig gecontroleerd;
  - problemen staan in docentwoorden;
  - waarschuwingen voor lege kopcellen (AUTH-23) en spans kleiner dan 1 (ADR 0066);
  - klassen worden alleen aangeboden waar de spec ze noemt (ADR 0064).
- **Import QTI 2.x** (ADR 0063):
  - items en pakketten worden omgezet, in de app;
  - de importbalk meldt in docentwoorden;
  - het origineel van een omgezet deel is te bekijken;
  - een match table wordt een interpolation table (ADR 0065).
- **Toegankelijkheid:**
  - reflow bij 400% zoom;
  - focusdoelen;
  - alle dialogen gecontroleerd met axe;
  - meldingen pas als ze af zijn;
  - de focus keert na een dialoog alleen terug als de auteur niet verder is gegaan.
- **Desktop:** Tauri wordt gebouwd op Windows, macOS en Linux; herstelbestanden; opslaan naast het
  origineel.
- **Besluiten:**
  - ADR 0055–0058, 0060 en 0064–0066 zijn besloten of aanvaard;
  - ADR 0063 is aangenomen;
  - ADR 0002, 0004, 0059, 0061, 0062 en 0069 zijn aanvaard (25 december; ze waren al gebouwd).

## Open per eigenaar

Bron: de teamdocs (stand 23 december) en `HERSTART.md`.

| Eigenaar | Open |
|---|---|
| lead | e2e op 7a33916 afmaken (Chromium en WebKit), daarna 7a33916 landen op main. |
| conformance-tester | Koude CI-looptijd meten na landing (limiet < 2 min); `KNOWN_UNCHANGED` in de import-round-trip laten krimpen. |
| frontend-properties | Stap 4 van de Properties-opbouw: de overige soorten naar `SECTION_PANELS`. Feedback-blok kiezen in plaats van identifiers typen. K9 uit de zoekdoorloop: het beschrijvingsveld aanwijzen. |
| model-dev | Nagaan of de frontend de docentzinnen (`plain`) toont. Varianten per situatie in `plain.ts`: usagedata, unsupported-root, wrong-root, not-xml. selectPoint-maxChoices en mapEntry 2.1. |
| model-validatie | Fixes voor meer regels. Corpusbaseline verversen met conformance-tester (AUTH-09). |
| ontwerper-a | Bij een nieuwe Citolab-versie `repro.test.ts` draaien. Faalt `view-list.json`, dan kan `narrowViews` weg. Doorloopscripts opnieuw draaien na de landing. |
| ontwerper-b | Na de landing nagaan of `pluralTexts.test` slaagt. |
| spec-analist | 29 testverwijzingen zonder rij en 4 anchors zonder rij nalopen. Bij een upgrade naar next.106 de verdicts 17–21 en `repro.test.ts` bijwerken; het label van geval 7 in `not-boolean-false.json` klopt niet. |
| architect, frontend-editor, frontend-overig, model-pakket, ontwerper-c, ontwerper-d | Niets open; de laatste patches zitten in 7a33916. |

## Externe stand

- **Citolab qti-components:** `latest` is 9.6.2, waarop wij vastzitten. `next` is 10.0.0-next.106
  (22 december). De verschiltest over 236 items vindt 102 verschillen op 9.6.2 en 18 op next.106,
  elk met een verdict. In next.106 zijn issues 14–21 opgelost. Open zijn nog:
  - 13: CC2-templates worden genegeerd;
  - 22: een rubric block met een `view`-lijst blijft verborgen. Wij werken eromheen met `applyView`
    en `narrowViews`.
- **1EdTech:** er is geen nieuwer XSD dan 3.0.1. Op purl is het schema byte-gelijk aan het onze
  (19 november 2024), en er is geen errata-pagina. De match-table-fout (ADR 0014, 0065) is niet
  verbeterd en niet openbaar gemeld.
- **Bron:** vanaf 23 december is het **ASI Information Model 3.0.1** (1 september 2024) leidend, in
  `spec/docs/info-3.0.1.html`; zie `docs/bronnen.md`. De `specRef`-anchors komen nog uit 3.0. De
  nummering is gelijk, en de 24 anchors die in 3.0.1 vervallen zijn worden nergens gebruikt.
- **Meldingen:** de teksten liggen klaar in `.git/lead-patches/externe-meldingen.md`. Er zijn er drie:
  1EdTech match-table, Citolab 13 en Citolab 22. Wij dienen niets in (vraag 16 in
  `docs/specs/07-open-vragen.md`).

## Openstaand bij de opdrachtgever

- De drie externe meldingen indienen.
- Pushen naar een (privé) GitHub-repo voor CI.
- Een echte schermlezertest en echte Word/Google Docs-klembordopnames.
- Vraag 15 in `docs/specs/07-open-vragen.md`: de licentie van 1EdTech-afgeleid materiaal.
