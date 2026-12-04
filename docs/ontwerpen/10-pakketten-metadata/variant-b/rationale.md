# Variant B (stap 10): "File › Info, zoals in Word"

Prototype: [index.html](index.html). Kaart van elk element: [kaart.md](kaart.md). Bron en tests:
[bron/](bron/).

## Het idee in één zin

Een pakket gedraagt zich zoals een Word-document met bijlagen. Je beheert het via de **File-tab**:
- **Info** toont de eigenschappen, de compatibiliteitsmodus en de koppelingen.
- **Open** en **Save as** werken zoals in Word.
- Bij het opslaan kijkt een controle mee, zoals de *Compatibility Checker* van Word.

Het manifest bestaat voor de docent niet. De editor houdt het bij.

## Voor wie

De docent die een pakket van een collega of een ander programma krijgt, er iets aan verandert en het
weer doorgeeft. Die docent kent uit Word:
- **File › Info** met *Properties* (titel, tags, auteur);
- **[Compatibility Mode]** in de titelbalk bij een oud bestand, en *Convert* bij het opslaan;
- **Edit Links to Files** voor gekoppelde bestanden die zijn verplaatst;
- **Check for Issues** vóór het delen.

Elk van die vier heeft hier dezelfde plek en dezelfde naam. Wat de docent niet hoeft te kennen: CP,
LOM, resource-typen, dependencies, qtiMetadata, `cpext:variant`. Die namen staan klein en grijs achter
een veld (*QTI names*, zoals in eerdere stappen), en het manifest is alleen te zien via *View ›
Package structure*.

## Waarom zo

1. **Niets valt stil weg en niets wordt stil ingevuld.**
   - Een 3.0.0-pakket opent zonder vragen. Het verslag zegt in gewone woorden wat er bij het opslaan
     verandert (*Updated when you save*), wat wegvalt (*Left out when you save*: de AfA-variant van
     q2, met de reden), wat bewaard blijft (*Kept as it is*: LOM-classificatie, eigen velden) en wat
     niet klopt (*Problems*).
   - Een item zonder taal krijgt geen taal. Het zegt "Not set" met de knop *Set to English*, en het
     pakket heeft één *Content language* waar die knop vandaan komt (ADR 0038).
2. **Metadata is eigenschappen, geen formulier.**
   - Per vraag staan vier velden vooraan: *Title*, *Language*, *Keywords*, *Learning goals*. De rest
     zit achter *Show all properties*, zoals de *Advanced Properties* van Word.
   - Alles wat uit de vraag volgt (soort vraag, tijdgebonden, feedback, scoring, formaat, identifier)
     staat onder *Automatic* en is niet te bewerken. Zo kan het niet meer afwijken van de vraag
     (ADR 0015).
   - Een andere taal is een extra string in hetzelfde veld (*In other languages*), geen tweede record
     (ADR 0041).
3. **Bestanden zijn koppelingen.**
   - *Links to files* toont per bestand wie het gebruikt, wat ontbreekt en wat ongebruikt is.
   - Hernoemen of verplaatsen neemt alle links mee en zegt welke vragen dat raakt.
   - Een ontbrekend bestand krijgt *Point to another file…*, met eerst de naam die alleen in hoofdletters
     verschilt. Dat is in de praktijk de meest voorkomende oorzaak.
   - Toevoegen kan los (*Add files…*, "not used yet", geen fout) of in de vraag (*Insert picture…*,
     met een verplichte beschrijving).
4. **Opslaan is het moment van controle, niet van weigeren.**
   - *Save as* toont het aantal fouten met *Fix it first* (naar de eerste fout, met de oplossing in
     Problems) of *Save anyway*.
   - Opslaan gaat altijd door, ook met fouten (ADR 0022). Het opgeslagen pakket is XSD-geldig; de
     fouten zijn inhoudelijk (een lege keuze, een ontbrekend plaatje).
5. **Een los item is een document, en een pakket is wat je ervan maakt.** Een los .xml opent als
   *[Single question]*. *Save as › QTI package* maakt er een pakket van met manifest, QTI-metadata en
   LOM.

## Wat het opoffert

- **Geen manifest-editor.** Resource-typen, identifiers en dependencies zijn niet met de hand te
  zetten. Wie een vreemde structuur nodig heeft (meerdere bestanden per resource met een eigen
  indeling, `xml:base`), ziet die alleen in *Package structure* en houdt hem zolang de editor hem niet
  hoeft te wijzigen.
- **De meeste LOM-velden zijn niet in de UI.** Classificatie, relaties, annotaties, technische eisen
  en educational, behalve het ontwerp voor het soort resource, worden gelezen en bewaard, maar niet
  bewerkt. Het profiel raadt ze af. Een instelling die er wel mee werkt, moet een ander programma
  gebruiken of om een veld vragen.
- **AfA-varianten verdwijnen bij het opslaan.** Dat is de spec (3.0.1), maar voor een school met
  gesproken varianten is het verlies groot. Het verslag zegt het vóór het opslaan en het bestand blijft,
  zodat het als catalogus kan terugkomen (stap 7).
- **De File-tab vult het hele venster.** Wie tijdens het bewerken een pakketeigenschap wil zien, gaat
  even weg van de vraag. Word doet hetzelfde. Het pakketpaneel links houdt de bestanden wel in beeld.
- **Leerdoelen alleen als CASE-link.** Een GUID en een URI zijn voor een docent abstract. Het
  prototype haalt de GUID uit de URI, maar zoeken in een CASE-catalogus zit er niet in.

## Bevindingen

1. **Model, hernoemen.** `packages/qti-model` heeft geen `renameFile` of `repoint`. Het prototype
   doet het zelf: alle `documentReferences` herschrijven, dan `finalizePackage`. Dit hoort in het model
   (voorstel voor model-dev).
2. **Model, schemaLocation.** `writePackage` zet het manifest op 3.0.1, maar de items houden hun
   `schemaLocation` van 3.0.0. Ze zijn ook tegen ASI 3.0.1 geldig (getest), dus geen fout, wel
   onverwacht.
3. **Teksten.** Er zijn geen Engelse teksten voor de `cp.*`-meldingscodes uit `readPackage` en
   `upgradeManifest`. Het prototype heeft een eigen `CP_TEXT`; dit hoort in i18n.
4. **PKG-04.** `params.document` is bij PKG-04 een titel, terwijl het bij PKG-01 een pad is. Bij de
   koppeling naar een document liep dat mis; het prototype gebruikt nu `params.resource`.
5. **PKG-01** vangt niet "staat in het manifest, maar niets gebruikt het". De UI toont dat als *Not
   used*, zonder regel. Dat is bewust: een ongebruikt bestand is geen fout. Wel een vraag voor de
   validatieregels: wil men er een info-melding van?
6. **ADR 0038, open punt.** De inhoudstaal van het pakket zit hier in *File › Info › Content language*
   en wordt opgeslagen als `general/language` van de LOM van het manifest. Dat geeft de taal een
   bestemming in de spec in plaats van een app-instelling. Voorstel voor de spec-analist.
7. **AfA (ADR 0009 tegenover "lezen en bewaren").** Lezen kan, bewaren niet in 3.0.1. Het verslag maakt
   dat zichtbaar. De vraag is of de app de variant naar een catalogus moet omzetten (zie stap 7).

## QTI-paragrafen

- QTI 3.0 Implementation Guide §6 (Content Packaging), §6.4 (CSM/CASE).
- QTI 3.0 Metadata §2.3 (qtiMetadata), §2.7 (LOM-profiel).
- IMS CP 3.0.1 (manifest, resource, file, dependency); `upgradeManifest` 3.0.0 → 3.0.1.
- AfA DRD 3.0 in `cpext:variant` (alleen 3.0.0).
- ADR 0006 (3.0.1 schrijven), 0009 (AfA), 0015 (afgeleide metadata), 0022 (opslaan met fouten),
  0038 (geen stille taal), 0041 (één LOM-record, string per taal).

## Hoe getest

- **Paden:** `bron/paths.mjs`, 73 controles, 0 fouten in Chromium en WebKit (Playwright 1.65.1).
  - p1: het 3.0.0-pakket openen; het verslag en de compatibiliteitsmodus.
  - p2: `bee.png` hernoemen, dat q1, q3 en q5 gebruiken.
  - p3: een ongebruikt en een ontbrekend bestand (hoofdletter, *Point to*); toevoegen en invoegen.
  - p4: titel, taal en leerdoel voor q8; titel per taal; wat automatisch is.
  - p5: opslaan met één fout (*Save anyway*), daarna repareren en opnieuw opslaan.
  - p6: een los item als pakket opslaan.
  - Daarnaast: schaal (200 vragen), ongedaan maken, weergaven.
- **Toegankelijkheid:** `bron/axe.mjs`, 22 toestanden, licht en donker, beide engines. axe schoon
  (WCAG 2.2 AA).
- **XML:** alle uitgepakte bestanden van de drie opgeslagen pakketten zijn XSD-geldig in libxml2
  (`spec/tools/validate.mjs`) en Xerces (`validate-xerces.mjs`): 44 bestanden (manifests, items,
  stimuli). De geïmporteerde items ook tegen `--schema asi-3.0.1`.
- **Problemen** komen uit `validatePackage` van het model: PKG-01, PKG-04, AUTH-02, AUTH-16.
