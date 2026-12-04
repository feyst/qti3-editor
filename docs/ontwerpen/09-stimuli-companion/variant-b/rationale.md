# Variant B (stap 9) — rationale: "Gedeelde tekst als koptekst in Word"

Prototype: [index.html](index.html). Waar elk element zit: [kaart.md](kaart.md). Bouwen en testen:
[bron/](bron/) (zie `bron/README.md`).

## De richting

Een gedeelde tekst (stimulus) is voor de docent wat een **koptekst** in Word is: tekst die op elke
pagina staat, maar één keer bestaat.
- Hij staat **grijs op het vel van de vraag**, op de plek waar de kandidaat hem ziet: boven de
  vraag, links of rechts ervan, of bovenaan met "Where the player decides". Een label erboven zegt
  hoe hij heet en hoeveel vragen hem gebruiken.
- Je **stapt erin** om hem te bewerken (Enter of dubbelklik, zoals een dubbelklik op een koptekst).
  De vraag wordt grijs en inactief en een balk noemt de vragen die hem gebruiken: "used by q1 q2 q3
  q4". Esc of een klik in de vraag brengt je terug.
- De **eerste toetsaanslag** wordt tegengehouden met een waarschuwing: "It is used by 4 questions:
  q1, q2, q3, q4. The change appears in all of them." Daarna typ je door. Word waarschuwt niet, en
  dat is hier het verschil: een koptekst raakt één document, een stimulus raakt andere vragen.
- Je **maakt** een gedeelde tekst door blokken te selecteren en *Make shared text* te kiezen (zoals
  Snelonderdelen in Word, maar gekoppeld). De tekst blijft op zijn plek staan, nu grijs. Het
  glossarium en de stylesheet gaan mee, en de dialoog zegt dat.
- **Materialen** stel je in zoals opmaak op een selectie: kies vragen in het pakket, open
  *Materials…*. Waar ze verschillen staat "Different — keep each", zoals Word "lettertype" leeg
  laat bij gemengde tekst. De tabel eronder wijst de afwijkende vraag aan met *Make the same*.

## Voor wie

- **De docent die een leestekst bij vier vragen heeft.** Selecteert in q1 de kop, twee alinea's en
  de afbeelding (Shift+↓) en drukt Ctrl+Alt+S. De titel staat er al ("The life of a bee"). Opent de
  tekst in het pakket en kiest *Use in other questions…* › q2, q3, q4. Ziet in elke vraag dezelfde
  grijze tekst en in het pakket "used by 4 questions". Hoeft niet te weten dat er een
  `qti-assessment-stimulus`, vier refs en vier dependencies zijn ontstaan.
- **De docent die een tikfout ziet.** Ziet hem in q2 en drukt Enter op de grijze tekst. Krijgt bij
  de eerste letter de vraag of het in alle vier mag, en kan dan verder. Ziet in q4 de verbetering.
- **De sectievoorzitter die materialen gelijk trekt.** Selecteert q1–q5, ziet "Different" bij
  *Calculator*, ziet in de tabel dat q4 een basisrekenmachine heeft en klikt *Make the same*.
- **De toetsconstructeur die een pakket binnenkrijgt.** Ziet in Problems dat q6 naar een stimulus
  wijst die niet bestaat, en op het vel een rood blok "Missing shared text" op de plek van de
  tekst. Klikt *Point to “The life of a bee”*. Daarna meldt PKG-03 dat de dependency ontbreekt, en
  *Add the dependency* lost dat op.

## Waarom zo

1. **De stimulus hoort op het vel.** De docent denkt in "de vraag met de tekst erbij", niet in twee
   bestanden. Daarom toont het vel van elke vraag de stimulus zoals de kandidaat hem ziet (brief
   punt 3), naast of boven de vraag. Het eigen document (tab) bestaat ook, voor wie de tekst los wil
   bewerken, maar het gewone pad heeft hem niet nodig.
2. **Grijs = niet van deze vraag.** Dat is de afspraak uit Word voor kop- en voettekst, en die kent
   elke docent. Grijs zegt "dit staat hier, maar je bewerkt het niet per ongeluk". Het grijs is een
   kleurmenging zonder doorzichtigheid, zodat de tekst 4.5:1 houdt (axe in licht en donker).
3. **Waarschuwen bij de eerste wijziging, niet bij het openen.** Een melding bij het openen leert
   mensen om "OK" te klikken. De melding komt op het moment dat er iets verandert en noemt de vragen
   bij naam. Na één keer bevestigen blijft hij stil voor die tekst in deze sessie.
4. **"Used by" staat overal.** Op het label van de grijze tekst, in de bewerkbalk, in het pakket en
   in Properties, met een knop per vraag. Brief punt 3 vraagt dat het altijd zichtbaar is.
5. **Plaatsen is een keuze met woorden.** *Left of the question*, *Right of the question*, *Above the
   question*, *Where the player decides*. De editor schrijft `data-stimulus-idref` met
   `qti-shared-stimulus` (`impl` §3.7, ADR 0015 punt 2) en voor links/rechts de layoutklassen. De
   docent ziet het resultaat meteen op het vel.
6. **Wat bij de tekst hoort, gaat mee.** Bij *Make shared text* verhuist het glossarium naar de
   stimulus (anders breekt CAT-01) en wordt de stylesheet gekopieerd (die geldt alleen voor de
   stimulus, `impl` §3.7). De docent hoeft niet te weten dat dat een regel is, en leest in de
   dialoog dat het gebeurt, en in *Look* dat de stijl alleen voor de tekst geldt.
7. **Materialen als opmaak op een selectie.** QTI kent geen materialen op toetsniveau. De editor
   schrijft ze per vraag (ADR 0015 punt 3), maar de docent werkt op een selectie, zoals in Word
   een lettertype op vijf alinea's zet. "Different" is het eerlijke antwoord op "welke rekenmachine
   hebben deze vijf?".
8. **Problemen met een oplossing, uit de echte regels.** De lijst komt uit `validatePackage` van
   het model, met het manifest als context. Waar de oplossing duidelijk is staat een knop. Twee
   meldingen over één oorzaak (CAT-01 en IDREF-01 op hetzelfde glossariumwoord) staan op één
   regel.

## Wat het opoffert

- **De stimulus als eigen ding is minder zichtbaar.** Wie in bestanden denkt (een stimulusbank met
  tientallen teksten), heeft meer aan een bibliotheekweergave. Hier staan de teksten in het
  pakketpaneel als een tweede lijst, zonder zoeken op inhoud of voorbeeld.
- **Een extra stap bij de eerste wijziging.** Wie vaak gedeelde teksten verbetert, krijgt per tekst
  per sessie één bevestiging. Een optie om dat uit te zetten is er niet.
- **"Bewerk alleen voor deze vraag" bestaat niet.** Word kent "Koppelen aan vorige" uitzetten. Hier
  zou dat een kopie van de stimulus maken. Dat staat niet in het prototype: het is de bron van
  uiteenlopende versies van dezelfde tekst.
- **Materialen met bestanden blijven per vraag.** Een formuleblad (`qti-digital-material`) of een
  rekenmachine uit een bestand zet je per vraag. De selectie-dialoog doet de keuzes zonder
  bestand, de tabel toont de bestanden wel.
- **Het menu *Insert* in een stimulus is niet uitgewerkt.** MathML, audio en video zitten in
  hetzelfde menu als in een item (stap 2). Het prototype toont alleen tekst, een kop, een afbeelding
  en een tabel.
- **TEST-07 zie je hier niet.** Het pakket heeft geen toets. Dezelfde melding en knoppen gelden
  voor een stimulus-ref in een toets (stap 8).

## Bevindingen voor anderen

1. **Model-validatie: CAT-01 en IDREF-01 melden dezelfde oorzaak.** Een `data-catalog-idref` zonder
   catalog geeft CAT-01 ("no catalog with the id") en IDREF-01 ("does not refer to an element in
   this file"). Dat is hetzelfde geval als STIM-01/TEST-07 eerder ("één oorzaak, één melding"). Het
   prototype voegt ze samen op één regel; voorstel: IDREF-01 slaat `data-catalog-idref` over als
   CAT-01 hem al meldt.
2. **Model-validatie: PKG-03 staat op `imsmanifest.xml`.** Een ontbrekende dependency van q6 komt
   binnen onder het pad van het manifest, met `params.resource = "RES-q6"`. Het prototype zoekt het
   document bij de resource. Voorstel: `validatePackage` geeft bij resource-problemen ook het
   documentpad, zodat elke UI de melding bij de vraag kan zetten. De tekst ("The resource “RES-q6”
   uses …") is voor een docent technisch; een sleutel met de titel van het item zou helpen.
3. **Stap 7.** De materialen per vraag (stap 7) en de materialen voor een selectie (hier) moeten
   dezelfde velden en woorden hebben. Hier: *Calculator*, *Ruler*, *Protractor*, *On the table*.

## Hoe getest

- `node bron/paths.mjs chromium` en `webkit`: 63 controles, 0 fouten, geen consolefouten. De zes
  paden lopen grotendeels met het toetsenbord. Daarna volgen de reparaties voor CAT-03 en CAT-01,
  taal en label van een stimulus, en Ctrl+Z.
- `node bron/axe.mjs chromium` en `webkit`: schoon in 15 toestanden, licht en donker. Dat geldt
  ook voor de bewerkstand (de vraag is dan `inert`) en de waarschuwing.
- XML van de eindstand (6 items, 2 stimuli, manifest; beide engines): 18 bestanden geldig in libxml2
  (`spec/tools/validate.mjs`) en Xerces (`validate-xerces.mjs`). Daarin zitten twee stimulus-refs
  in één item, de plaatsing links met layoutklassen, alle soorten linialen en gradenbogen, digitaal
  en fysiek materiaal, en een stimulus met `label`, `xml:lang` en `tool-name`.
- De problemen komen uit `validatePackage` van `packages/qti-model`, gebundeld in `engine.js`:
  beginstand STIM-01, CAT-03, CAT-01 (+IDREF-01); na de reparaties niets.
- Spec-paragrafen: `info§4.3`, `info§5.137`, `info§7.6`, `info§5.33` (§5.24.1 calculator-type),
  `impl` §3.7; regels STIM-01, PKG-03, CAT-01, CAT-03, IDREF-01, EXT-01 (TEST-07: zie boven).
