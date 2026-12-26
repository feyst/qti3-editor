# Spec-balans voor de oplevering, 25 december 2026 (main afbfe5b2)

Opgesteld door spec-analist in opdracht van de lead. Ik heb alleen gelezen en niets gebouwd.

> **Momentopname van 25-12.** Opgenomen in de repo op 26-12 omdat ADR 0074 en `docs/bekende-beperkingen.md` ernaar
> verwijzen. Wat sindsdien is gebouwd of besloten (tabel G, de catalog op keuzes, de conf-features), staat in ADR 0074,
> `spec/coverage/report.md` en `docs/status.md`. De tekst hieronder is niet bijgewerkt.

**Bronnen**:

- `spec/coverage/report.md` en `spec/coverage/*.json` op `afbfe5b2`, gelezen met `git show`;
- de koppeling tussen tests en rijen, door de dekkingscode zelf uitgerekend (`linkTests` en `discoverSpecTests` uit `packages/conformance/src/coverage.ts`). Dat gebeurde met een tijdelijk harnas in mijn worktree; het is niet geleverd;
- de spec-documenten in `spec/docs/`: `info-3.0.1.html`, `conf.html` en `impl.html`;
- de ADR's 0008, 0011, 0014, 0015, 0016, 0043, 0051 en 0055;
- `docs/specs/01-visie-en-uitgangspunten.md` en `04-qti3-scope.md`;
- de i18n-sleutels en keymaps van de editor, om na te gaan of een element een invoegpad heeft.

**Indeling**:

- **(a)**: moet vóór de oplevering;
- **(b)**: mag erna, met een reden;
- **(c)**: hoeft niet, met een reden.

Een kanttekening: in `open-punten-2026-12-25.md` staat de afspraak met de gebruiker dat het werk pas af is als ook de "later"-punten weg zijn. Dan is (b) geen "nooit", maar een kwestie van volgorde. De lead beslist of (b) vóór de oplevering moet.

## Wat het rapport zegt en wat het verbergt

Het rapport geeft voor UI en tests allebei 100%, en alle 8179 rijen staan op "getest". Dat klopt volgens de rekenregels, maar drie dingen vallen weg:

1. **UI per rij is 12,9% (946 van 7356).** De andere rijen tellen alleen mee via een gedeelde dekking (ADR 0008).
   - ADR 0008 §1 zegt dat één generiek control een attribuut dekt "voor alle elementen die het via dat type krijgen".
   - De `scope`-teksten in `index.json` sluiten echter met "NOT …" elementen uit die het attribuut wél erven.
   - Het gaat om ongeveer **2.550 attribuutrijen op ongeveer 50 elementen** die nergens in de UI in te stellen zijn. Toch tellen ze mee als UI-gedekt. Dit is een bovengrens: voor `span` lopen `lang`, `data-ssml` en `data-catalog-idref` via de woordmenu's.
   - Tabel G hieronder geeft de verdeling.
2. **Bij 5712 attribuutrijen is de enige eigen test de gegenereerde round trip** (`runAttributeRoundTrip`). Die toont dat er bij lezen en schrijven niets verloren gaat. Het gedrag uit de spec wordt daarmee niet getest.
   - Het zijn precies de rijen zonder eigen `uiLocation`.
   - Elke rij met een eigen `uiLocation` heeft een eigen gedragstest. Daar zit dus geen gat.
3. **Bij 20 elementen zijn de enige tests de synthetische corpustests** (`synthetic.test.ts`, `synthetic-order.test.ts`). Er is dan geen gedragstest die het element bij naam noemt.

**Geen gaten** vond ik bij:

- de Schematron-regels (52/52);
- de vocabulaire (422, op de 18 twijfelrijen na);
- de XSD-pariteit: `KNOWN_GAPS` in `xsd-parity.test.ts` is leeg;
- de interacties, response processing, templates en de toets: elk attribuut met een eigen betekenis heeft een eigen control en een eigen test.

### Tabel G: rijen buiten de scope van hun gedeelde dekking

| Groep | Elementen | ARIA/role-rijen | Andere rijen | Andere attributen |
|---|---|---:|---:|---|
| G1 inline-opmaak | a, abbr, acronym, b, big, cite, code, dfn, em, i, kbd, q, samp, small, span, strong, sub, sup, tt, var | 940 | 200 | id, class, lang, dir, label, data-*, data-catalog-idref, data-qti-suppress-tts, data-ssml, xml:base |
| G2 delen van een vraag | qti-prompt, qti-simple-choice, qti-simple-associable-choice, qti-inline-choice, qti-gap-text, qti-gap-img, qti-gap, qti-hottext, qti-label, qti-hotspot-choice, qti-associable-hotspot | 514 | 93 | idem (de catalog op qti-prompt en qti-simple-choice is wél gedekt) |
| G3 ruby, bidi, label | rb, rp, rt, rtc, bdi, bdo, label | 329 | 56 | idem |
| G4 lege elementen | br, source, track (ARIA; de eigen attributen van source/track hebben wél UI) | 138 | 9 | idem |
| G5 media en stimulus | audio/video binnen een mediavraag, qti-stimulus-body, qti-position-object-interaction (alleen ARIA), object (ARIA) | 235 | 24 | idem |
| G6 losse rijen | div, pre, hr, qti-feedback-inline, qti-template-inline (data-catalog-idref, data-ssml, xml:base) | 0 | 9 | |

De telling is gedaan per element, op basis van de "NOT"-delen van de scope-teksten. Voor audio en video geldt de uitsluiting alleen binnen een mediavraag; daarbuiten zijn ze wel gedekt.

## Top 10 van (a)

| # | Punt | Reden | Voorgestelde eigenaar |
|---|---|---|---|
| 1 | **Vraag 15: licentie van de afgeleide XSD-tabel** (`packages/qti-model/src/generated/schema.ts`, nu ook `generated/mathml.ts`) en van de matrix in de verspreide app | Zonder antwoord is de app niet te verspreiden. Het is geen spec-eis, maar een voorwaarde voor de oplevering (ADR 0003). Het punt staat al in open punten B | lead (de opdrachtgever beslist); spec-analist levert de feiten |
| 2 | **Het rapport eerlijk maken over tabel G** | ADR 0008 §1 belooft dekking op "alle elementen" die het attribuut erven; de scope-teksten zeggen iets anders. Het cijfer "UI 100%" is daardoor te mooi. Voorstel: maak de uitsluitingen machineleesbaar (bijv. `excludes: [...]` per shared-dekking) en tel die rijen niet mee, tenzij ze een ADR-uitzondering hebben. Leg per groep in één ADR vast of het (b) of (c) is: zie de indeling van G1–G6 hieronder | conformance-tester (coverage.ts), matrix-bijhouder (index.json), spec-analist (ADR) |
| 3 | **Catalog (`data-catalog-idref`) op de overige keuzes**: qti-simple-associable-choice, qti-inline-choice, qti-gap-text, qti-gap-img, qti-hottext, qti-hotspot-choice, qti-associable-hotspot, plus qti-stimulus-body | Volgens de teamopdracht moeten de toegankelijkheidsonderdelen van QTI 3 (catalog, ARIA, SSML, PNP) volledig instelbaar zijn (`02-team.md`, rol toegankelijkheid). Catalog Resources is feature I-14 van Elevated Accessibility (conf§3.3). Het mechanisme (Shift+F10) bestaat al voor qti-prompt en qti-simple-choice. De 1EdTech-voorbeelden tonen catalog alleen op prompt en simple-choice (`packaging/sharedStimulus/exemplar04-06.xml`); voor de andere keuzes zegt de spec niets specifieks | frontend-a11y-catalog |
| 4 | **Regeleinde (`br`) maken.** Er is geen Shift+Enter: `createPageEditor.ts` gebruikt alleen `baseKeymap`, en `hard_break` wordt alleen door plakken en mapping aangemaakt | Visie-principe 2: elk element is via de UI te maken; "kan alleen via de XML-weergave telt niet". br is het meest gebruikte element zonder invoegpad (adressen, gedichten, formules in tekst) | frontend-editor |
| 5 | **Blokvormen zonder invoegpad**: blockquote, pre (code_block), hr, dl/dt/dd | Dezelfde reden als punt 4. In het Insert- en Format-menu en in de keymap heb ik geen commando gevonden; de matrix noemt alleen "Paste". Mogelijk ligt er een pad dat ik niet zag. Laat frontend-editor dat eerst bevestigen | frontend-editor (keuze in het menu Paragraph style met een ontwerper) |
| 6 | **De `uiLocation` van elementen bijwerken** | Bij table, ul/ol/li, a, caption, blockquote, td/th/tr/thead staat alleen "Paste (HTML/Word clipboard, parse rule)". De app heeft wel Insert › Table, Insert › Link, lijsten, het bijschrift in Properties › Table, enzovoort. De matrix is het bewijs bij de oplevering (principe 4) en moet dus kloppen | matrix-bijhouder |
| 7 | **De featurelijst uit conf bijlage A koppelen aan de matrix** | `04-qti3-scope.md` noemt Conformance and Certification als bron, maar de matrix heeft geen enkele conf-rij. Er is maar één test met `[conf§4.2]`. Een korte tabel per feature-ID (A.1–A.7), met de niveaus Basic/Advanced en Elevated (conf§3.1–3.3), laat zien welke capability we halen ("Authoring – Items", "Authoring – Tests", "EXPORT – Item Only / Tests with Item Packages", conf§2.2). Dit is lees- en schrijfwerk zonder code | spec-analist |
| 8 | **"Bekende beperkingen" in de opleveringsdocumentatie** | Zet de bewuste uitzonderingen op één plek: ADR 0011, 0014, 0015, 0016, 0043, 0051 en 0055 (349 rijen), de 18 twijfelrijen in de vocabulaire, de 67 niet-omzetbare QTI 2.x-rijen (klasse C) en het anyURI-verschil tussen libxml2 en Xerces (ADR 0015, aanvulling). Zonder die lijst belooft de visie ("geen subset") meer dan we leveren | lead met architect; spec-analist schrijft de tekst |
| 9 | **Dekkingsherstel na het snoeien van de e2e**: H1–H5, M1–M3 en frozen-prototype (lijst in `docs/team/spec-analist.md`) | Het gaat om gedrag dat vóór batch 46 getest werd en nu niet meer: de toegankelijke naam, WebKit, de rubric-view en de hotspotplaatsing. Dit punt is al verdeeld en loopt | ontwerper-a (H2–H5, M3, frozen-prototype), ontwerper-c (H1, M1, M2); nakijken door spec-analist |
| 10 | **Eigen gedragstests voor elementen die de UI wél maakt maar die alleen synthetisch getest zijn**: h4, h5, h6 (Heading 3 wordt h4, plakken verschuift één niveau), qti-simple-match-set (Insert › Match maakt twee sets), tbody/tfoot (tabel) | Principe 4: de editor maakt deze elementen zelf, maar geen test noemt ze. Vaak bestaat de test al en ontbreekt alleen de tag. Draai daarna `src/coverage` | conformance-tester |

## Alle punten met indeling

### Niet in de UI in te stellen (tabel G en de uitzonderingen)

| Punt | Indeling | Reden |
|---|---|---|
| G2 catalog op keuzes en stimulus-body | **a** (top 3) | Zie hierboven |
| G2 ARIA-subset (aria-label, aria-labelledby, aria-describedby, aria-hidden, aria-live, role) op qti-prompt en keuzes | **b** | Feature A-2a geldt voor "IMPORT and Delivery" (conf§3.3, A.5). Voor de editor volstaat verliesvrij bewaren, en dat is getest. Eigen inschatting, geen spec-tekst: een `role` van de auteur op een keuze kan botsen met de rol die de speler zelf zet. Een ADR moet zeggen welke attributen wél zinvol zijn |
| G2 overige ARIA (40 attributen per element) | **c** | De speler bepaalt de semantiek van keuzes. Lezen en bewaren is genoeg; vastleggen in de ADR van top 2 |
| G2 id, class, label, lang, dir, data-* op keuzes en prompt | **b** | lang en dir zijn te zetten op een woordselectie (span; WCAG 3.1.2 wordt zo gehaald). class op een keuze heeft geen shared-vocabulary-klassen in vocab§. Het verlies is nul (round trip) |
| G1 inline-opmaak: ARIA, id, class, label | **b** | "Properties never gets a mark" is een bewuste ontwerpkeuze, maar zonder ADR. Voor ARIA op inline-elementen geldt dezelfde A-2a-redenering. Leg het vast in de ADR van top 2 |
| G1 lang, dir, data-ssml, data-catalog-idref op inline-opmaak | **c** | Een span om de woorden (Shift+F10) of bdi/bdo dekt hetzelfde. Dubbele wegen zijn niet nodig |
| G3 ruby-delen, bdi, bdo, label: globale attributen | **c** | Het element zelf is te maken (Format › More formatting); globale attributen op de delen hebben geen functie volgens de spec. Lezen en bewaren |
| G4 br, source, track: ARIA | **c** | br heeft in HTML geen ARIA-rol die zinvol is; bij source en track neemt het mediaelement de semantiek over. Lezen en bewaren |
| G5 qti-stimulus-body: lang, dir, class, ARIA | **b** | De taal en richting staan op `qti-assessment-stimulus` en zijn daar in te stellen (Properties van de gedeelde tekst, ADR 0057). Op de body is het een tweede plek |
| G5 audio/video binnen een mediavraag: ARIA, id, class | **c** | De mediavraag zelf heeft ARIA via de interactie. Het mediaelement erin is van de speler |
| G6 data-catalog-idref op div, pre, qti-feedback-inline, qti-template-inline, hr | **b** | Klein. Andere blokken hebben het wel. Neem het mee met top 3 als het goedkoop is |
| ADR 0055: attributen van col/colgroup (108 rijen) | **b** | Gelezen en bewaard; TABLE-01 controleert ze. Kolombreedte en span zijn wel in te stellen, de rest is zeldzaam |
| ADR 0011: aria-keyshorts (11) | **c** | Een typfout in de XSD. Melden bij 1EdTech kan later (b) |
| ADR 0014: qti-match-table, target-value (5) | **c** | Met de spec is geen zinvolle tabel geldig te schrijven. De melding bij 1EdTech ligt klaar (open punten B) |
| ADR 0015: AfA DRD in CP 3.0.1 (24) | **c** | CP 3.0.1 verbiedt varianten (ADR 0009). Het verlies staat in het opslagverslag |
| ADR 0016: xml:lang naast lang (117) | **c** | info§5.20.4 noemt xml:lang "deprecated". Lezen, bewaren en waarschuwen (LANG-01) |
| ADR 0043: SSML-elementen zonder formulier (7) | **c** | Gelezen, getoond en te verwijderen. data-ssml is de aangeboden vorm (info§2.13.2) |
| ADR 0051: xml:base en andere attributen in de manifest (77) | **c** | Gelezen en gebruikt voor paden; de editor schrijft ze zelf niet |

### Invoegpad alleen via plakken

| Punt | Indeling | Reden |
|---|---|---|
| br | **a** (top 4) | |
| blockquote, pre, hr, dl/dt/dd | **a** (top 5) | |
| figure/figcaption (zonder tabel of afbeelding), address | **b** | Zeldzaam in toetsmateriaal. Na plakken zijn ze wel te bewerken |
| section, article, aside, header, footer, nav, div (blok "section") | **c** | Ze hebben geen eigen betekenis in een item. Ze worden gelezen, getoond en bewaard, en de rijen Advanced/Look/Language blijven |
| h5, h6 rechtstreeks | **c** | Een bewuste keuze: de koppenschaal begint bij h2 (of h1 met Top heading level), en een h5 of h6 ontstaat door de keuze van het hoogste niveau of door plakken |

### Zonder eigen test

| Punt | Indeling | Reden |
|---|---|---|
| h4–h6, qti-simple-match-set, tbody/tfoot | **a** (top 10) | De editor maakt ze zelf |
| address, article, aside, br, dd, div, dl, dt, figure, footer, header, hr, nav, section | **b** | Alleen synthetisch getest. Komt er een invoegpad (top 4/5), dan krijgt het element vanzelf een test |
| 5712 attribuutrijen die alleen via de round trip getest zijn | **c** | Zo bedoeld (ADR 0008): één representatieve test per basistype in `sharedAttributes.test.ts`. Voor de rijen in tabel G is het wel de enige dekking; zie top 2 |

### Spec-documenten en -onderdelen buiten de matrix

| Punt | Indeling | Reden |
|---|---|---|
| Conformance and Certification (conf§2.2, §3, bijlage A) | **a** (top 7) | |
| Results Reporting-XSD (`imsqti_resultv3p0_v1p0.xsd`) | **c** | Alleen voor de speler en voor scoring (conf§2.2: "IMPORT/EXPORT – QTI Results" is een toekomstige capability). De editor maakt geen resultaten |
| Usage Data-XSD | **c** | De editor verwijst alleen naar een bestand (qti-metadata-ref, adaptive selection). Inhoud lezen of schrijven is een toekomstige capability (conf§2.2) |
| AfA PNP 3.0-XSD | **c** | PNP hoort bij de levering (conf§3.4: "for reference purposes only"). De preview simuleert hulpmiddelen (SittingSupports); dat is genoeg |
| data-ssml-document (JSON-vocabulaire) | geen gat | Gecontroleerd door SSML-01 (`structure.ts`, JSON-schema). Kanttekening: de tests gebruiken geen `data-ssml§`-tag. Het toevoegen van tags is (b), voor conformance-tester |

### Spec-interpretatie en externe punten

| Punt | Indeling | Reden |
|---|---|---|
| 18 twijfelrijen in de vocabulaire (writing-mode horizontal-tb/vertical-tb, list-style-types die maar in één lijst staan, de patroonnotatie qti-layout-col-*) | **c** voor de oplevering, **b** voor een melding | Ze tellen niet mee (04-qti3-scope.md). In de lijst van bekende beperkingen (top 8). De melding bij 1EdTech dient de gebruiker in |
| SCORE/MAXSCORE als float | geen gat | Normatief in info§4.5 (tabel 4.5, zonder RFC 2119-woord); info§2.2.2.3 is niet normatief. OUT-01 verwijst er al naar (antwoord aan model-validatie, 25-12) |
| anyURI: verschil tussen libxml2 (RFC 3986) en Xerces (RFC 2396) | **c** | De app volgt libxml2, zoals xmllint in CI. Vastgelegd in ADR 0015, aanvulling van 2026-12-25 |
| CJK Extension A in `\i` en `\c` (XML 1.0 bijlage B) | **b** | Komt alleen voor bij identifiers met zeldzame CJK-tekens. Vastgelegd in ADR 0015, aanvulling |
| QTI 2.x-import, klasse C (67 rijen niet omzetbaar) | **c** | Met de spec niet om te zetten. Ze staan in het importverslag (ADR 0063) en horen in de lijst van bekende beperkingen |
| Citolab-gaten (C1–C11, omwegen 1–32) | **c** | Alleen voor de speler. Ze wachten op Citolab 10.0.0, dat nog niet stabiel is (latest 9.6.2, next 10.0.0-next.106) |

## Wat ik bewust niet deed

- Ik heb niets gebouwd of gerepareerd en geen ADR geschreven. Het ADR-voorstel uit top 2 wacht op het besluit van de lead.
- Ik heb niet in de draaiende app gecontroleerd of blockquote, pre, hr en dl echt geen invoegpad hebben. Ik heb alleen de i18n-sleutels en keymaps gelezen; daarom vraagt top 5 eerst om een bevestiging.
- Ik heb niet per test nagekeken of tests met alleen een sectieverwijzing (206 in het rapport) inhoudelijk kloppen.
