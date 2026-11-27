# Variant C (stap 9) — rationale: "Gedeelde tekst als koptekst"

Prototype: [index.html](index.html) · Kaart: [kaart.md](kaart.md) · Bron en tests:
[bron/](bron/README.md).

## De richting in drie zinnen

Een stimulus staat in elke vraag die hem gebruikt als een gedeeld gebied, zoals een koptekst in
Word op elke pagina staat: je ziet hem bij de vraag zoals de leerling hem ziet, je stapt erin om
hem te wijzigen, en zolang je erin staat zegt een band welke vragen meeveranderen. Maken is
alinea's selecteren en *Make shared text*; koppelen is vragen aanvinken; de plaats is een zin op
het gebied ("Shown to the left of what follows"). Hulpmiddelen over vragen heen zijn één tabel met
een rij per vraag en een kolom per hulpmiddel, waarin afwijkingen gemarkeerd zijn en met één knop
gelijk worden getrokken.

## Voor wie, en waarom zo

**De docent kent het gedrag al.** Een koptekst in Word is inhoud die op meer plekken tegelijk
staat: je dubbelklikt, de pagina dimt, een label zegt waar je bent, en wat je typt verandert
overal. Dat is precies wat een gedeelde brontekst is. Er hoeft geen nieuw begrip ("stimulus",
"verwijzing") geleerd te worden; het woord in de UI is *shared text*.

**Samen zien is de gewone toestand, niet een preview.** De vraag toont de tekst altijd. Apart
bewerken is een stap (Enter), geen ander scherm; wie de tekst toch los wil zien, opent hem uit het
pakketpaneel.

**De waarschuwing zit in de handeling.** De knop heet *Edit for all 4 questions*. Bij instappen
noemt de band de vier vragen bij naam, vóór er iets verandert; bij de eerste toetsaanslag zegt de
statusregel het nog één keer. Er is geen bevestigingsdialoog: die klik je weg. Welke vragen een
tekst gebruiken staat op vijf plekken (tabje, band, eigen document, pakketpaneel, Properties).

**Van bestaande tekst naar gedeelde tekst is één handeling.** De docent heeft de leestekst al in
vraag 1 staan. Shift+↓ neemt alinea's mee, *Make shared text* vraagt alleen een titel, en de vraag
blijft de tekst op dezelfde plek tonen. *Use in more questions…* is een vinklijst.

**Plaats als zin, met de lay-outklassen van QTI.** "Hier" is de `div` uit het Implementation
Guide. "Links" en "rechts" bestonden nog niet als besluit: ik schrijf ze met `qti-layout-row` en
`qti-layout-col6` uit de shared vocabulary, zodat het geldige, gedocumenteerde QTI blijft en een
player zonder die klassen de tekst gewoon boven de vraag toont.

**Hulpmiddelen: een tabel maakt "waar wijkt het af" zichtbaar.** Companion materials zitten per
item in het bestand; over items heen is het een vergelijking. Een rij per vraag en een kolom per
hulpmiddel laat de afwijking zien als één gemarkeerde cel. "Voor allemaal" overschrijft niets
stil: een vraag met een andere rekenmachine blijft staan, wordt gemarkeerd en krijgt *Make the
same*.

**Het pakket komt uit het model.** Bij elke wijziging bouwt het prototype het pakket met
`createPackage`, `addStimulus`, `addItem` en `finalizePackage` uit `packages/qti-model`, en
controleert het met `validatePackage` en `checkSerializable`. De meldingen, de resources en de
dependencies zijn die van het model; het manifest in de XML-weergave is `writeManifest`. Het
prototype heeft geen eigen controles. Zes paden in 74 toetsaanslagen.

## Bevindingen en voorstellen

1. **Links/rechts plaatsen (voorstel voor de ADR).** `div.qti-layout-row` met twee
   `div.qti-layout-col6`; de ene is ook `qti-shared-stimulus` met `data-stimulus-idref`, de andere
   bevat de rest van het item body. Bij openen herkent de editor deze vorm.
2. **Eén oorzaak, twee meldingen.** Een verwijzing naar een stimulus die niet in het pakket zit
   geeft STIM-01 ("is not a resource of its own") én TEST-07 ("is not in the package"). TEST-07
   is een toetsregel-id op een item. Eén melding zou genoeg zijn. (model-validatie)
3. **Een bestand dat niets gebruikt is PKG-01.** De editor mag een bestand dus pas in het pakket
   zetten als iets het gebruikt, of moet "ongebruikte bestanden" als eigen, zachtere melding
   tonen. (architect / stap 10)
4. **"Voor allemaal" overschrijft niet.** Dat is een ontwerpkeuze; de jury kan anders willen
   (direct overal gelijk, met Ctrl+Z).

## Wat het opoffert

- **Lange teksten maken de vraag lang.** Een brontekst van een pagina staat in elke vraag. Het
  gebied zou moeten kunnen inklappen tot zijn titel; niet uitgewerkt.
- **Links/rechts is half om half** en geldt voor alles wat na de tekst komt. Andere verhoudingen
  of alleen de vraag ernaast vragen de lay-outklassen met de hand.
- **De hulpmiddelentabel kent alleen aan/uit** per soort (en het type rekenmachine). Twee vragen
  met een verschillend soort liniaal lijken gelijk; de details blijven per vraag (stap 7).
- **Bij veel vragen is "used by 23 questions" een lange band.** Vanaf een aantal moet de lijst
  inkorten met "and 18 more".
- **Geen bevestiging vóór een wijziging.** Wie de band niet leest, wijzigt vier vragen. Ctrl+Z
  draait de wijziging in de gedeelde tekst terug.

## Bewust niet gedaan

- Het vel is geen echte teksteditor: een gedeelde tekst heeft alinea's en een vaste tabel;
  afbeeldingen, media en MathML staan in de kaart.
- Alternatieven in een stimulus: alleen een gebarentaalvideo voor de hele tekst als voorbeeld;
  de kantlijn van stap 7 (of de winnaar daarvan) hoort hier.
- Een stimulus kopiëren "alleen voor deze vraag" (loskoppelen) ontbreekt.
- De companion-kolommen zijn vast; eigen elementen en `qti-calculator-info` alleen per vraag.
- Eén undo-niveau.

## QTI-spec-paragrafen

`info§4.3` (assessment stimulus), `info§5.137` (stimulus body), `info§7.6` (stimulus ref),
`impl` §3.7 (shared stimulus, plaatsing, stylesheets), `vocab` §1.1.3 (`qti-layout-row`,
`qti-layout-col6`), `info§5.33`, `§5.24`, `§5.126`, `§5.110`, `§5.80` (companion materials),
`info§5.29` (catalog info). ADR 0015, 0019, 0031. Regels: STIM-01, TEST-07, PKG-01, PKG-03,
CAT-01, CAT-03.

## Hoe getest

- `bron/test-paths.mjs`: de zes paden met alleen het toetsenbord, in Chromium en WebKit; de focus
  valt nooit op `body`. Het model meldt aan het begin STIM-01 en TEST-07 voor vraag 6 en aan het
  eind niets meer; het manifest heeft na pad 1 vier dependencies op de stimulus en na pad 6 vijf.
- `bron/test-extra.mjs`: rechts plaatsen en "de player beslist", de stimulus als eigen document,
  stylesheet en catalog alleen in de stimulus (met de bestanden in het manifest), titel en
  identifier, undo van een wijziging in de gedeelde tekst, PKG-03 met herstel, verwijderen uit
  één vraag, hulpmiddelen voor alle vragen met afwijkingen en gelijktrekken. axe-core 4.14 op 11
  toestanden per engine: geen overtredingen.
- XML: 36 bestanden (items, stimuli en manifesten uit drie toestanden × 2 engines) geldig met
  `spec/tools/validate.mjs` en `spec/tools/validate-xerces.mjs`.
- Niet getest: een echte schermlezer; een pakket met honderden vragen.
