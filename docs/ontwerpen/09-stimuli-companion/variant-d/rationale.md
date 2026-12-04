# Rationale — stap 9, variant D "The sharing sheet"

## Het idee
Delen is een eigenschap van het **pakket**, niet van één item. Dus krijgt het pakket één blad waarop je
het delen ziet en regelt: een kruistabel met de items als rijen en alles wat gedeeld of per item
herhaald wordt als kolommen: de gedeelde teksten (stimuli) en de companion materials (Calculator,
Ruler, Protractor, Other material). Een vinkje koppelt een tekst aan een item. Een cel in een
materiaalkolom zegt wat dat item meegeeft. Het werkt als een rekenblad: pijlen, Shift+pijl voor meer
rijen, Spatie, Enter, Ctrl+D "gelijk aan de cel erboven", Delete.

In het item zelf is de gedeelde tekst een **gekoppeld object**: hij staat op het vel waar de student
hem ziet, in een kader met "Shared text · titel · used by 4 items". Je typt er niet in. Enter opent de
bron: de stimulus als eigen document, met hetzelfde vel als een item. Dat is het model dat docenten
kennen van een gekoppeld Excel-blad in Word: je ziet het op zijn plek, je bewerkt het in de bron.

## Voor wie
De docent die een leestekst met vier vragen maakt, en de toetsredacteur die van dertig items wil weten
of ze dezelfde rekenmachine meegeven. De eerste werkt vooral in het item en het kader; de tweede
vooral in het blad.

## Waarom zo
- **De vraag "wie gebruikt dit" heeft één antwoord op één plek.** Een kolom van het blad ís het
  antwoord; de voet telt "4 of 6". Dezelfde telling staat in het kader, in de balk boven de stimulus,
  in Properties en in het pakketpaneel, steeds uit dezelfde functie (`usedBy`).
- **Companion materials zijn in QTI per item, maar de docent denkt per toets.** ADR 0015 houdt ze per
  item; het blad zet ze naast elkaar zodat afwijkingen opvallen. Een cel die anders is dan de meeste
  krijgt het label *differs*; de voet telt "5 × Scientific, 1 × Basic". Gelijk trekken is één toets
  (Ctrl+D) of één knop (*Make it the same as most*). Er komt geen verborgen "groepsinstelling" bij:
  wat je ziet is wat in elk item staat.
- **Een wijziging die vier items raakt mag niet per ongeluk gebeuren.** Omdat het kader in het item
  niet bewerkbaar is, kan dat daar niet. In de bron houdt de eerste toets de wijziging tegen en vraagt:
  de tekst in alle vier, of alleen in dit ene item (dan maakt de editor een kopie en hangt dat item
  eraan). Eén keer per tekst per sessie; daarna staat het aantal in de balk.
- **De plaats is een keuze per item, in gewone woorden**: de player beslist / op een vaste plek in de
  tekst / links / rechts van de vraag, met de breedte. Dat is ADR 0015 en ADR 0040 letterlijk; het vel
  laat de keuze meteen zien.
- **Het manifest is nooit handwerk.** Koppelen schrijft de resource en de dependency. Ontbreekt er een
  (PKG-03) of is het bestand weg (STIM-01), dan staat het in Problems met een oplossing die het
  oplost, en in het blad als rode kolom zodat je ziet welke items het raakt.

## Wat anders is dan een koptekst of een header boven de vraag
Beide zetten de stimulus bij het item en maken delen tot iets wat je vanuit één item regelt. Hier is
het omgekeerd: het delen heeft een eigen blad op pakketniveau, en het item toont alleen het resultaat.
De stimulus heeft in het item geen vaste zone; hij staat waar de plaatskeuze hem zet.

## Wat het kost
- **Een extra plek om te leren.** Wie één tekst aan één item hangt, heeft het blad niet nodig; daarom
  werkt alles ook vanuit het item (Ctrl+Shift+M, Insert, Properties). Het blad is het eerste tabblad en
  heeft één sneltoets.
- **Niet in het kader kunnen typen** voelt een stap extra (Enter, dan typen). Dat is bewust: het is de
  prijs voor nooit per ongeluk vier items wijzigen. Voor een tikfout is het één toets meer.
- **Het blad wordt breed** bij veel gedeelde teksten. De eerste kolom staat vast, er is een filter op
  naam en "toon alleen items die tekst X gebruiken". Bij tientallen stimuli is een kolomfilter nodig;
  dat is niet gebouwd.
- **De vergelijking "anders dan de meeste" is een telling**, geen oordeel. Bij 3 tegen 3 is er geen
  meerderheid en krijgt niets het label; de voet toont dan nog wel de verdeling.

## Bevindingen bij het bouwen
- De docking-`div` binnen `qti-layout-col` (ADR 0040) is XSD-geldig in beide validators; herkennen bij
  openen werkt op de vorm (één rij, twee kolommen samen twaalf, één met alleen docking-elementen).
- Het manifest moet `schemaversion` 3.0.1 hebben, anders keurt de pakketvalidatie het af.
- Een stylesheet in een stimulus die niet in het pakket zit geeft PKG-01 op het manifest, niet op de
  stimulus. De melding wijst daardoor naar het verkeerde bestand; voor de docent zou "in *wadden-sea*"
  beter zijn. Vraag aan model-validatie.
- STIM-01 dekt vier gevallen; de reparatie is alleen voor "bestand ontbreekt" gebouwd.
- De dialoog bij de eerste toets hangt aan `beforeinput`; dat werkt in Chromium en WebKit gelijk.

## Niet gebouwd
Lege gedeelde tekst via het menu, "Make it this item's own text", `qti-digital-material` en
`qti-calculator-info` (bestand kiezen hoort bij stap 10), de catalogus-editor van de stimulus (stap 7),
rijen van één toets tonen en "bij elkaar houden" (stap 8), hernoemen van de identifier, Minute/Second
bij de gradenboog. De plek van elk staat in `kaart.md`; gelezen XML met deze onderdelen blijft bewaard.

## Getest
`node bron/test.mjs`: de zes paden van de brief met alleen het toetsenbord, in Chromium en WebKit; axe
(WCAG 2.2 AA) op elke toestand, ook donker en forced colors; alle geschreven bestanden (items,
stimuli, manifest) door libxml2 en Xerces; de controle is `validatePackage` uit `packages/qti-model`.
Aantallen staan in `bron/README.md`.
