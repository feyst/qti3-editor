# 0063 — QTI 2.x importeren: omzetten naar QTI 3.0.1 zonder verlies, en melden wat niet kan

Datum: 2026-12-19 · Status: aangenomen (lead, 2026-12-19) met de besluiten hieronder; gebouwd in `packages/qti-import` (sinds 73e28a99)

Audit 2026-12-26 (66da0455): geldt en is gebouwd. Zie `docs/team/adr-audit-2026-12-26.md`.

## Besluit van de lead
1. **Versies:** 2.1 en 2.2, niets anders.
2. **Onomzetbaar deel:** het item wordt geopend met een melding. Het onomzetbare deel wordt een
   zichtbare markering op het vel, en het item krijgt de status `draft`, zodat het niet
   ongemerkt in een export belandt.
3. **Waar:** een eigen package, `qti-import`.
4. **Praktijkcorpus:** de lead vraagt de gebruiker; tot dan wordt zonder gebouwd.
5. **2.x-voorbeelden:** worden opgehaald zoals `spec/fetch.sh` dat doet, niet in de repo.
6. **Volgorde:** stap 2 (de itemomzetter, model-dev) begint zodra de spec-analist stap 1
   (inventaris en mapping) af heeft; die opdracht volgt na H4.

Het voorstel hieronder is de onderbouwing; waar de punten hierboven afwijken (met name 2: markering
op het vel en status `draft` in plaats van alleen een melding), gaan de punten voor.

## Context
- ADR 0001 (aanvulling 2026-11-26): QTI 2.1/2.2-importeren is gewenst, "maar pas later; het model
  mag het niet onmogelijk maken". ADR 0015 punt 10: de 2.x-inventaris en de mappingtabel 2.2 → 3.0
  komen "als de import aan de beurt is". Dat is nu.
- Veel bestaand materiaal van docenten is QTI 2.1 of 2.2 (open vraag 3 in
  `docs/specs/07-open-vragen.md`). De editor schrijft alleen QTI 3.0.1 (ADR 0006) en leest
  alleen dat: een 2.x-bestand wordt nu geweigerd (`qti.unexpected-root`, andere namespace).
- Wat al klaar ligt en hergebruikt wordt: het model met verliesvrij bewaren (ADR 0013), de
  XSD-validatie van elke uitvoer, het pakketmodel (`cp`), de RP-engine en de verschiltest met de
  Citolab-player (`packages/preview-citolab/src/engine-diff`), en de dekkingsmatrix per categorie.
- Wat er **niet** ligt: de XSD's van 2.1 en 2.2 (ze staan nog niet in `spec/sources.json`), een
  inventaris van 2.x en een mapping. **Wat 2.x precies anders doet dan 3.0 is hier dus niet uit het
  hoofd opgeschreven maar een eerste stap van het werk (zie Stappen):** de spec en de XSD zijn de
  bron van waarheid, niet geheugen (CLAUDE.md).

## Voorstel

### 1. Welke versies
- **QTI 2.1 en QTI 2.2** (alle 2.2.x-uitgaven), herkend aan de namespace van de root en de
  `xsi:schemaLocation` (`http://www.imsglobal.org/xsd/imsqti_v2p1`, `…/imsqti_v2p2`; de exacte
  waarden uit de XSD's). Eén omzetter met een profiel per versie, omdat 2.2 grotendeels 2.1 plus
  uitbreidingen is; de verschillen komen uit de gegenereerde inventaris, niet uit deze tekst.
- **Niet**: QTI 2.0 en 1.x (zeldzaam; wel een duidelijke melding "versie niet ondersteund").
- **APIP** (aangevuld 2026-12-25): de `apipAccessibility` van een item of stimulus wordt omgezet
  volgens de officiële migratiegids (`spec/docs/migr.html` §2 tot en met §6) naar `qti-catalog-info`
  met `data-catalog-idref`, de klasse `qti-keyword-emphasis` en `qti-companion-materials-info`. Wat
  QTI 3.0 niet kent, wordt per onderdeel gemeld; APIP-tekst zonder eigen support blijft in een
  `ext:apip-…`-kaart. Tekenpositie-koppelingen (`characterStringLink`) worden niet geraden.
- De uitvoer is altijd **ASI 3.0.1 en CP 3.0.1** (ADR 0006).

### 2. Waar de omzetting woont
- Een eigen functie in een eigen package, `packages/qti-import` (MIT): `convertQti2(input) →
  { output, report }`. Het model (`qti-model`) blijft puur 3.0 en leest nooit 2.x; de omzetter
  schrijft 3.0-tekst en laat die door de gewone parser gaan. Zo blijft "het model is altijd
  XSD-geldig" waar.
- Geen UI-code in het package; de app roept het aan (web en Tauri dezelfde code, ADR 0004).
- Een item, een toets, een sectie, een stimulus of een heel pakket als invoer; een pakket gaat
  bestand voor bestand, met één rapport.

### 3. Omzetten zonder verlies: wat dat betekent
"Zonder verlies" is hier een toetsbare eis, geen belofte:

1. **Elke 2.x-constructie met een 3.0-equivalent wordt omgezet naar dat equivalent.** De mapping
   is een tabel (zie 4), niet verspreide code.
2. **Elke uitvoer is XSD-geldig** (ASI 3.0.1 of CP 3.0.1), gecontroleerd met dezelfde validatie als
   elke andere uitvoer van de editor.
3. **Gedrag blijft gelijk**: dezelfde antwoorden geven dezelfde uitkomsten. Dat is toetsbaar met de
   scenariotest van de verschiltest (goed, fout, leeg, randgevallen) tegen de officiële
   3.0-versie van hetzelfde item (zie 6).
4. **Wat 2.x had en 3.0 niet kent, gaat niet stilzwijgend verloren**: het staat in het rapport (5).
   De omzetter verzint niets en gokt niet.
5. **De invoer wordt nooit overschreven.** De uitkomst is een nieuw pakket of nieuwe bestanden;
   het origineel blijft ongemoeid.

Soorten omzetting, elk met een eigen rij in de mapping en een eigen meldingscode:

| Soort | Voorbeeld (te bevestigen met de 2.x-XSD) | Rapport |
|---|---|---|
| **A mechanisch** | elementnamen en attributen van camelCase naar kebab-case met het `qti-`-voorvoegsel; namespace; schemaLocation; resourcetypes in het manifest; URI's van RP-templates | geen melding |
| **B vorm gewijzigd, betekenis gelijk** | een element of attribuut dat in 3.0 een andere plaats of waardevorm heeft; metadata die naar het 3.0-metadatamodel verhuist | melding "omgezet" (info) |
| **C niet omzetbaar** | iets zonder 3.0-equivalent, of dat alleen kan met een keuze van de auteur | melding "niet omgezet" (waarschuwing of fout) |

### 4. De mapping is data en wordt gegenereerd
- Stap 1 haalt de 2.1- en 2.2-XSD's binnen (`spec/sources.json`, `spec/fetch.sh`) en maakt daar
  dezelfde inventaris van als van 3.0 (`spec/tools/generate-inventory.mjs`): elk element en elk
  attribuut een rij.
- De rijen worden gekoppeld aan de 3.0-inventaris. Waar de naamregel (A) klopt en beide schema's
  het element kennen, volgt de mapping automatisch; **alle afwijkingen en alle rijen zonder
  3.0-tegenhanger worden met de hand geclassificeerd (B of C)** door de spec-analist en staan als
  tabel in `spec/mapping/qti2-to-qti3.json`.
- De importmatrix staat in `spec/mapping/qti2-to-qti3.json`, met een eigen dekkingstest
  (`packages/conformance/src/import-coverage.test.ts`); er komt geen categorie in `spec/coverage`.
  Elke rij heeft een klasse en een status (`getest`, `niet-omzetbaar`, `open`) en testlinks; de
  test faalt als een rij geen klasse heeft, als een C-rij niet `niet-omzetbaar` is of geen
  `import.*`-code noemt, als een link naar een niet bestaande test wijst of als een geteste rij
  geen test heeft. Het aantal `open`-rijen en rijen met `review` staat in een baseline die alleen
  mag krimpen. Daarmee kan geen 2.x-element ongemerkt ontbreken.

### 5. Wat we melden als iets niet kan
- Eén **rapport** per import: per bestand de lijst van meldingen, elk met `code` (`import.*`, in
  de berichtencatalogus zoals de bestaande `rp.*` en `qti.*`), de plaats (padexpressie in het
  2.x-bestand en regel), wat er stond en wat er mee gebeurd is, en wat de auteur kan doen.
- **Drie niveaus**: info (omgezet met een vormwijziging), waarschuwing (omgezet, maar gedrag of
  weergave kan verschillen; bijvoorbeeld een custom operator zonder 3.0-equivalent of een
  weergave-eigenschap), fout (niet omgezet; de constructie ontbreekt in de uitvoer).
- **Bij een fout** blijft de rest van het item gewoon staan en wordt het item in het pakket
  gemarkeerd. De fout komt als probleem in het Problems-paneel (met sprong naar de plek) en in een
  samenvatting vóór het openen ("14 vragen omgezet, 3 met opmerking, 1 met onomzetbare inhoud").
  De auteur kiest: openen, of het item overslaan. Er wordt niets weggegooid zonder dat het in het
  rapport staat.
- Tekst voor docenten in gewone woorden, in de i18n-bestanden (geen QTI-jargon zonder uitleg).
- Het rapport is ook bruikbaar als bestand (JSON en leesbare tekst), zodat een organisatie kan
  zien welk deel van haar bank zonder verlies overkomt.

### 6. Een corpus om tegen te testen
Vier lagen, van zeker naar breed:

1. **Officiële 3.0-voorbeelden die van 2.2 zijn afgeleid** (veel staan al in
   `spec/examples/qti-examples/qtiv3-examples`; sommige vermelden hun 2.2-herkomst) als
   **gouden uitvoer**. De 2.2-originelen zijn nodig als invoer: stap 1 zoekt de bijbehorende
   officiële 2.2-voorbeelden en 2.1-voorbeelden van 1EdTech en legt de herkomst en de licentie
   vast (alleen wat opgenomen mag worden gaat in de repo; de rest wordt bij `spec/fetch.sh`
   opgehaald zoals de 3.0-voorbeelden).
2. **Gegenereerde minimale gevallen**: per rij van de mapping één klein 2.x-item dat de
   constructie gebruikt (uit de inventaris), met de verwachte 3.0-uitkomst. Dat maakt "elke rij
   getest" haalbaar zonder dat er een grote verzameling echte items nodig is.
3. **Gedragstest**: de scenario's van de verschiltest (goed, fout, leeg, randgevallen) op elk
   omgezet item, vergeleken met de 3.0-uitvoer en met de Citolab-player. Verschillen krijgen een
   oordeel in dezelfde lijst als de bestaande bekende verschillen.
4. **Echte materiaal uit de praktijk** (anoniem, met toestemming, uit de omgeving van de
   opdrachtgever): alleen als lokale controle op robuustheid en prestaties; niet in de repo en niet
   in CI. De eerste vraag aan de opdrachtgever is welk 2.x-materiaal er in omloop is (welke
   versie, welke bron, hoeveel).

### 7. Stappen en omvang (niet bouwen vóór het besluit)
| Stap | Wat | Grootte |
|---|---|---|
| 1 | 2.1- en 2.2-XSD's binnenhalen, inventaris genereren, mapping A automatisch, rest klassificeren (spec-analist), categorie `import` in de matrix | M |
| 2 | Omzetter voor een **item** (versies 2.1 en 2.2), rapport, meldingen, gegenereerde testgevallen, gouden voorbeelden | L |
| 3 | Toets, sectie, stimulus en **pakket** (manifest, resourcetypes, metadata, bestandsverwijzingen) | L |
| 4 | UI: File › Import QTI 2.x…, openen van een 2.x-bestand biedt omzetten aan, samenvatting en rapport, Problems-paneel | M |
| 5 | Randen: custom en portable custom interaction, MathML en SSML, stylesheets, APIP-onderdelen; gedragstest op het hele corpus | M |

Stap 2 levert al nut (één vraag omzetten en openen); stappen 3 tot en met 5 maken het bruikbaar voor
een bank.

## Open punten voor de lead
1. **Welke versies** echt in omloop zijn (alleen 2.1? ook 2.2?), en of 2.0 en APIP buiten beeld mogen
   blijven. Aanbeveling: 2.1 en 2.2, niets anders in de eerste ronde.
2. **Bij een onomzetbaar onderdeel**: aanbeveling is "openen met melding, de rest blijft staan"
   (punt 5). Alternatief: het hele item overslaan. Het eerste voorkomt dat één detail een hele bank
   blokkeert; het tweede voorkomt een half item.
3. **Waar de omzetter woont**: aanbeveling een eigen package (`qti-import`) om `qti-model` puur 3.0
   te houden. Alternatief: een map in `qti-model`; eenvoudiger, maar het model krijgt kennis van
   twee talen.
4. **Corpus uit de praktijk**: wie levert het, en onder welke voorwaarden mag het (niet in de repo)?
5. **Licentie** van de 2.x-voorbeelden van 1EdTech: mag een deel in de repo (zoals de 3.0-set in
   `spec/examples`, die per `spec/fetch.sh` wordt opgehaald) of alleen worden opgehaald?

## Gevolgen
- Geen wijziging aan `qti-model`, de editor of de matrix tot het besluit. Alleen dit document.
- Bij een "ja": spec-analist start stap 1 (inventaris en mapping), model-dev stap 2 (item), daarna
  de rest in de volgorde hierboven. Elke stap volgt de gewone regels: XSD-geldige uitvoer, een
  spec-verwijzing per gedragstest, en de dekkingsmatrix als maat.
