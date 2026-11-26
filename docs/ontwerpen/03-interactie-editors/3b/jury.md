# Jury — ontwerpstap 3b: grafische interacties

Datum: 2026-11-26 · Jury: ux-jury, met advies van de spec-analist; de a11y-check heeft de jury zelf
gedaan (geen apart teamlid actief) · Beoordeeld: geanonimiseerde kopieën Ontwerp 1, 2 en 3
(`index.html`, `kaart.md`, `rationale.md`). Niet gekeken in `variant-*`.

## Werkwijze

- **De zes paden uit de brief, zelf, met het toetsenbord**, in headless **Chromium en WebKit**
  (Playwright 1.65.1). Na elke toets zijn de focus en de `role=status`-melding gelogd, en is
  geteld hoeveel toetsen het kostte. Alleen *Check answer* in Try it en het invoegen van de tweede
  tot en met vijfde vraag in de gecombineerde run gingen met de muis. De paden:
  1. hotspot met drie gebieden;
  2. select point;
  3. graphic order met vier gebieden;
  4. graphic gap match met drie afbeeldingen;
  5. position object;
  6. een zeshoek alleen met het toetsenbord.
- **Veelhoek met het toetsenbord**: in elk ontwerp dezelfde zeshoek (hoekpunten 40 px uit het
  midden, stap 10 px), inclusief het kiezen van de vorm en het sluiten. Daarna punten bewerken:
  toevoegen, verschuiven, verwijderen.
- **XML**: van het hele item na alle zes paden in één sessie, per ontwerp en per engine,
  gevalideerd met `spec/tools/validate.mjs` (libxml2) en `validate-xerces.mjs`. Daarnaast is de
  **tussenstand** gevalideerd: alle zes soorten ingevoegd, nog niets getekend (ADR 0013: het model
  is altijd XSD-geldig).
- **Toegankelijkheid**: axe-core 4.14 op het begin, de dialoog, elke editor, Try it en de tab
  Accessibility. Toegankelijkheidsboom via Playwright `ariaSnapshot` van het object, de rijen,
  de rasters en Properties. Focus op `body` na elke stap, ook na muisklikken op het tekenvlak.
- **Muis**: rechthoek, cirkel en veelhoek met de muis, en de afbeelding verkleinen.
- Getoetst aan ADR 0011, 0013, 0019, 0020, 0022, 0023 en 0026, aan `vlak.md` §5 en aan ALT-01,
  AUTH-09/10/11, HOT-01, COORDS-01 en POS-01.

Schermafbeeldingen: [jury-screenshots/](jury-screenshots/).

## De drie richtingen

| | Ontwerp 1 "Plaat met legenda" | Ontwerp 2 "Eén pen, geen gereedschap" | Ontwerp 3 "Het plaatje met een gebiedenlijst" |
|---|---|---|---|
| Waar je tekent | Een **picture editor** die de plaats van het vel inneemt (model C, strikt) | **Op het vel**, in het object | **Op het vel**, in het object |
| Hoe je tekent | Gereedschapsbalk: Select (V), Rectangle (R), Circle (C), Polygon (P), Correct point (T); dradenkruis + Enter, Shift+Enter sluit | Geen gereedschap: het **aantal punten** bepaalt de vorm (1 = cirkel, 2 = rechthoek, 3+ = vrije vorm); slepen = rechthoek | Knoppen *Add an area*; het gebied **verschijnt in het midden**, daarna verschuif en vergroot je het; veelhoek met kruisje + Spatie |
| Rijen | Legenda rechts, één rij per gebied | Rijen onder de afbeelding; Enter in de naam = nieuw gebied | Rijen onder de afbeelding, **gesorteerd op positie** |
| Graphic order | *Position n* per gebied (Ctrl+Enter in volgorde) | **Rijvolgorde = sleutel**; XML in leesvolgorde | Aparte lijst *Correct order*; rijen in leesvolgorde |
| Select point | Juist punt + automatisch acceptatiegebied (cirkel r 12) | Eén punt + Enter = cirkel als juist gebied | Juist gebied tekenen; middelpunt = sleutel |
| Position object | Juist punt op de stage | **Het object zelf** op zijn plek zetten, met tolerantiering | Juist gebied op de stage |

## Wat ik tegenkwam

### Geldigheid: wat ik zelf in de XML vond

| Toets | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Hele item na zes paden, Chromium en WebKit (libxml2 + Xerces) | geldig | geldig | geldig |
| Tussenstand: zes soorten ingevoegd, niets getekend | **ongeldig**: lege `qti-hotspot-interaction`, `qti-graphic-order-interaction`, `qti-graphic-associate-interaction` en `qti-graphic-gap-match-interaction` (zonder keuzes/gebieden) | geldig (één nog-niet-getekend gebied als plaatshouder) | geldig (één gebied in het midden, één leeg label) |
| AUTH-10: sleutel = documentvolgorde | Waarschuwing + knop *Use reading order*; werkt | **Niet gemeld.** Ik zette de rijen in dezelfde volgorde als de geschreven XML (`A1 A2 A4 A3` = sleutel); Problems bleef "No problems". De "leesvolgorde" werd bovendien niet opnieuw berekend na het tekenen | Gemeld **op het moment zelf** ("Warning: the reading order now gives the answer away") en in Problems met regel-id |
| HOT-01 | *Whole picture* altijd laatste; uit bij gap match | idem | idem, uitgeschakeld met reden |
| ALT-01 achtergrond | Verplicht, geen "decoratief" | Verplicht, **maar *Decorative only* kan**, ook voor sleepafbeeldingen en het object | Verplicht, geen "decoratief" |
| `max-associations` gap match | volgt aantal gebieden (3) | volgt aantal gebieden (3) | volgt aantal gebieden (3) |
| Select point | `max-choices="1"`, single, area mapping r 32 | idem, r 30 | idem, plus `upper-bound="1"` |
| Position object | `center-point="12 40"` (standaard "bottom middle", afwijkend van de spec-default) | geen `center-point` (spec-default) | geen `center-point` |

Ontwerp 1 schendt dus ADR 0013 ("het model is altijd XSD-geldig") en ADR 0023 punt 3 ("nooit leeg").
Dat is te herstellen, maar het patroon "begint leeg" zit in de hele variant.

### Tekenen met het toetsenbord (zeshoek, stap 10 px)

| | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Vorm kiezen | `P` (1) | `F2` vanuit de naam (1) | Shift+Tab ×3 + Enter naar *Polygon* (4) |
| Punten | 30 pijltjes + 6× Enter | 30 pijltjes + 6× Spatie | 30× Shift+pijl + 6× Spatie |
| Sluiten | Shift+Enter | Enter | Enter |
| **Totaal** | **38** | **38** | **41** |
| Punt toevoegen/verwijderen | Enter, `]`, Insert, Delete, Esc | F2, Page Down, Insert, Delete, Home | `P`, `]`, Insert, Delete, Esc |

Alle drie melden elk punt met coördinaten via `role=status`. Het verschil zit niet in de
veelhoek maar in de rest:
- In **ontwerp 1** kies je elk gereedschap met één letter op het tekenvlak, en `1`–`9` kiest een gebied.
- In **ontwerp 2** ga je in één beweging van naam naar tekenen: `Enter` maakt een nieuwe rij, je
  typt de naam, `F2` gaat naar de afbeelding, en `Enter` brengt je terug naar de naam.
- In **ontwerp 3** zitten de vormknoppen buiten de afbeelding. Het aantal Shift+Tabs ernaartoe
  verschilt per aantal rijen (ik heb er drie keer naast gezeten).

Hele paden, alleen toetsen (zonder getypte tekst): hotspot 86 / 95 / 90 (2 en 3 met prompt),
select point 29 / 23 / 22, graphic order 120 / 100 / 84, gap match 132 / 142 / 142, position object
41 / 36 / 43. De drie liggen dicht bij elkaar.

### Leerbaarheid (de docent)

- **Ontwerp 1**: de gereedschapsbalk kent iedereen uit Word/PowerPoint, en *Edit picture* als aparte
  werkplek is herkenbaar. Wel een extra stap (Enter of dubbelklik) en het vel verdwijnt tijdens het
  tekenen. *Position n* bij graphic order ontdekt een docent niet vanzelf: de knop heet pas zo
  nadat je hem gebruikt.
- **Ontwerp 2**: met de muis is het het vlotst. Slepen tekent direct een rechthoek, zonder eerst een
  gereedschap te kiezen. De penregel zegt steeds wat Enter nu oplevert ("2 points. Enter now makes a
  rectangle"). "Eén punt is een cirkel" moet je één keer lezen. Position object is het meest direct:
  je zet het object zelf op zijn plek, de stippelring is de marge. Graphic order is precies 3a: de
  volgorde van de rijen is de sleutel. Eén verrassing: de eerste sleep op de afbeelding pakte de
  plaatshouder in het midden en verschoof die, in plaats van een nieuw gebied te tekenen.
- **Ontwerp 3**: het lijkt het meest op 3a: alles op het vel, de knoppen *Rectangle · Circle ·
  Polygon · Whole picture* zichtbaar. Maar een nieuw gebied verschijnt in het midden en moet daarna
  verschoven worden, en door het sorteren op positie **verspringen de nummers** ("Circle added as
  area 1"; Roots werd ongemerkt area 3). In een lijst met *Mark correct* per nummer verwart dat.

### Volledigheid (spec-brief familie 3)

| Optie | 1 | 2 | 3 |
|---|---|---|---|
| `img` / `picture` / `object` als achtergrond | alle drie (*Embed as*) | alle drie (*Stored as*) | `img`; `picture` alleen in de kaart; **`object` niet aan te maken** (alleen bewaard bij lezen) |
| shapes rect/circle/poly/ellipse/default | alle | alle (ovaal "outdated") | ellipse **niet aan te maken** (alleen bij lezen, met omzetaanbod) |
| Pixels / procenten | per vraag | per gebied + standaard | per vraag |
| `match-max`/`match-min`/`match-group` | *This area* / *This label* | snelkeuze + per gebied/stuk | snelkeuze + per gebied |
| `object-label`, `top`, `left` op `qti-gap-img` | *This label* | *This picture* | alleen in de kaart ("niet in het prototype") |
| `center-point` | *Point that counts* | *Holding point* | *Anchor point* |
| Meerdere objecten op één stage | **schets, niet gebouwd** | gebouwd, geldig (2 declaraties) | gebouwd, geldig (2 declaraties) |
| Graphic associate | schets met werkend raster | gebouwd | gebouwd |
| Berichten, `data-choices-container-width`, vocab-klassen, `template-identifier`/`show-hide` | aanwezig | aanwezig | aanwezig |

Ontwerp 3 mist `object` als achtergrond en het maken van een ellips. Ellipse is verouderd, en
alleen bewaren is te verdedigen (de kaart zegt het eerlijk). `object` staat echter met naam in de
brief ("img/picture/object volgens de spec"). Dat is een ontbrekende QTI-optie: zware aftrek.

### Toegankelijkheid (editor zelf)

| | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| axe (6–9 toestanden, beide engines) | **2× critical**: *label* op de coördinaatvelden van *This area* (Left/Top/Right/Bottom, Centre x/y, Radius: precies de 2.5.7-uitweg), *select-name* op show/hide | 1× serious: *label-content-name-mismatch* in Try it (gap match) | schoon |
| Focus op `body` | **Ja: elke muisklik op het tekenvlak** (beide engines, R8); dubbelklik sluit de veelhoek niet (kaart zegt van wel) | nooit | nooit (één keer, toen ik invoegde terwijl de XML-weergave openstond; geen ontwerpfout) |
| `role=status` | één (goed, R6) | **twee** (statusbalk + live): dubbel voorgelezen | **twee**: dubbel voorgelezen |
| Namen | "Mark correct, area 2" + `aria-pressed`; meldingen met naam | "Mark correct, “Roots”" + `aria-pressed`; meldingen met naam | "Mark correct, area 3" + `aria-pressed`; meldingen met naam |
| Menu's | geen Home/End | *Insert question* is een 2D-raster in `role=menu`: ↓ springt **twee** items (↓ vanaf de eerste slaat *Click a point* over); geen Home/End | geen Home/End |
| Overig | tekenvlak `role=application` met toestand in de naam; Esc in een legendaveld sluit de hele editor | radiogroep in de dialoog legt de focus op de eerste radio terwijl een andere gekozen is (tabvolgorde verschilt per engine) | lijst van juiste gebieden (select point) en de *Correct order*-namen worden pas later bijgewerkt (verouderde naam na verschuiven) |

### Bouwbaarheid als ProseMirror-object (model C, `vlak.md` §5.1)

- **Ontwerp 1** is model C letterlijk: een atoom op het vel en een paneel buiten de editable, met
  Esc/Done terug naar het object. Dat is het veiligst. Het nadeel staat hierboven: de focus valt
  naar `body` na een muisklik op het tekenvlak. Dat is precies R8.
- **Ontwerp 2 en 3** tekenen op het vel. Beide gedragen zich als een atoom: Esc zet de focus op het
  object, Enter gaat erin, en de focus kwam nooit op `body`. Maar ze hebben echte velden en een
  `role=application` binnen het kader. Ontwerp 2 zegt expliciet dat dit in de bouw het paneel van
  model C is, "verankerd op het kader". Dat kan: een node-view met `contenteditable=false`,
  `stopEvent → true` voor alles binnen het kader, en `update()` die de DOM houdt (R1, R4). Het is
  wel meer werk en meer risico dan ontwerp 1. Het hoort in de schermlezer-spike (vlak.md §5.4)
  als apart objecttype getest te worden.

### Spec-analist (samengevat)

De spec-analist las de serializer in elke `index.html`, niet alleen de kaarten.

- **Ontwerp 1**: volledig in de XML.
  - Het schrijft img/picture/object, alle vormen, `default` als `0,0,100%,100%`, `hotspot-label`,
    `match-max`/`-min`/`-group`, `template-identifier`/`show-hide`, `center-point`,
    `object-label`/`top`/`left`, de berichten, `data-choices-container-width` en de vocab-klassen.
  - Meerdere objecten op één stage is alleen geschetst.
  - Kanttekening: graphic associate wordt single bij max 1. Dat mag, maar ADR 0026 §1 zegt: altijd
    multiple.
- **Ontwerp 2**: twee fouten.
  1. `match-group` staat in de UI (*Only pairs with*), maar wordt niet geschreven. Hetzelfde geldt
     voor `template-identifier`/`show-hide`; die zijn wel verwezen naar stap 6.
  2. `label` op de interactie wordt geschreven zonder `tool-name`/`tool-version` op het item. Dat is
     een LABEL-01-fout (info §5.15.5).
- **Ontwerp 3**: het meest onvolledig in de XML.
  - Alleen `img`; `picture` en `object` worden gelezen en bewaard, maar zijn niet te maken.
  - Bij graphic gap match ontbreken de berichten en `data-choices-container-width`.
  - Bij `qti-gap-img` ontbreken `object-label`/`top`/`left` en `match-min`/`-group`.
  - `template-identifier`/`show-hide` ontbreken.
  - `scaleAreas` schaalt geen ellipsen, terwijl die via ingelezen materiaal wel binnenkomen.
- **Graphic order**: alle drie geldig. Voorkeur voor ontwerp 3, met ontwerp 2 als gelijkwaardig
  alternatief; die twee schrijven dezelfde XML: documentvolgorde = leesvolgorde, sleutel apart
  (WCAG 1.3.2/2.4.3). Ontwerp 1 schrijft standaard de tekenvolgorde, en die valt vaak samen met de
  sleutel.
- **Graphic gap match**: AUTH-11 en ADR 0026 §3 hadden het mis. Info §5.60 zegt "each gap can have
  several choices … the same choice may be associated … multiple times". De spec-analist heeft de
  catalogus en ADR 0026 (sectie "Correctie") aangepast. De grens volgt uit `match-max` van gebied
  en keuze.
- **Select point / position object**: area mapping + `map-response-point` + een punt als
  `qti-correct-response` is in orde (info §5.128, §5.107, §5.5). AUTH-01 is al tevreden met alleen de
  area mapping.
  - Eis: het punt ligt binnen een gebied met de hoogste `mapped-value`.
  - Het gemiddelde van de hoekpunten (ontwerp 1 en 2) en het midden van de bounding box (ontwerp 3)
    kunnen buiten een concave veelhoek vallen.
  - Bij overlap wint de eerste entry (info §7.4).
  - Ontwerp 1 en 2 schrijven één punt per gebied. Bij multiple met `max-choices` kleiner dan het
    aantal gebieden geeft dat AUTH-11.
- **Meeschalen**: akkoord.
  - Area-map-entries en correct-response-punten schalen mee; ontwerp 1 doet dat, bij ontwerp 2 is
    het voor position object nog te controleren.
  - Procent-coords blijven ongewijzigd.
  - Bij niet-proportioneel schalen blijft een cirkel geen cirkel.

## Scores

Schaal 1–5, gewicht tussen haakjes, maximaal 75.

| Criterium | Ontwerp 1 | Ontwerp 2 | Ontwerp 3 |
|---|---|---|---|
| Leerbaarheid (3×) | 4 | 4 | 4 |
| Efficiëntie (2×) | 4 | 4 | 3 |
| Volledigheid (3×) | 5 | 4 | 2 |
| Consistentie (2×) | 3 | 5 | 4 |
| Foutpreventie (2×) | 2 | 3 | 4 |
| Toegankelijkheid (2×) | 3 | 3 | 4 |
| Uitstraling (1×) | 4 | 4 | 4 |
| **Gewogen totaal** | **55** | **58** | **52** |

Na het spec-oordeel is volledigheid bijgesteld:
- Ontwerp 1 van 4 naar 5: de serializer schrijft alles.
- Ontwerp 2 van 5 naar 4: `match-group` en `template-identifier`/`show-hide` staan in de UI, maar
  komen niet in de XML.
- Ontwerp 3 van 3 naar 2: `picture`, `object` en vijf gap-match-attributen ontbreken in de XML.

Per criterium één zin bewijs:

- **Leerbaarheid.**
  - 1: de gereedschapsbalk is bekend, maar *Position n* en de aparte editor kosten uitleg.
  - 2: slepen tekent direct, de penregel zegt wat Enter doet, en het object zet je zelf neer; maar
    "1 punt = cirkel" moet je leren, en de plaatshouder onderschept de eerste sleep.
  - 3: zichtbare vormknoppen op het vel, maar gebieden verschijnen in het midden en de nummers
    verspringen bij elke verschuiving.
- **Efficiëntie.**
  - 1: letters per gereedschap, `1`–`9` per gebied, 38 toetsen voor de zeshoek.
  - 2: 38 toetsen, en naam → F2 → tekenen → Enter zonder te zoeken.
  - 3: 41 toetsen, en elke nieuwe vorm vraagt een wisselend aantal Shift+Tabs naar de knoppen.
- **Volledigheid.**
  - 1: elke optie staat in de UI en in de XML (spec-analist); alleen meerdere objecten op een stage
    is een schets.
  - 2: alles is te bereiken, ook een tweede object, maar `match-group` en
    `template-identifier`/`show-hide` worden niet geschreven.
  - 3: `picture` en `object` als achtergrond zijn niet te maken, en de XML van gap match mist
    berichten, `data-choices-container-width`, `object-label`/`top`/`left` en `match-min`/`-group`.
- **Consistentie.**
  - 1: de anatomie van 3a zit in de legenda, maar tekenen gebeurt buiten het vel en de volgorde wijkt af van order in 3a.
  - 2: rijvolgorde = sleutel, *Mark correct* op de rij en Enter = nieuwe rij, precies zoals 3a.
  - 3: de anatomie van 3a op het vel, met een aparte sleutellijst als bewuste afwijking.
- **Foutpreventie.**
  - 1: ongeldige QTI direct na het invoegen.
  - 2: altijd geldig, maar AUTH-10 niet gemeld en *Decorative only* voor afbeeldingen waarop de leerling antwoordt.
  - 3: altijd geldig, en AUTH-10 live gemeld.
- **Toegankelijkheid.**
  - 1: twee axe-criticals op juist de coördinaatvelden, en focus op `body` na een muisklik.
  - 2: dubbele status, menu met ↓ = +2 en een axe-serious.
  - 3: axe schoon, focus nooit op `body`; alleen de dubbele status.
- **Uitstraling.** Alle drie rustig, in de tokens van stap 0. Ontwerp 3 laadt Google Fonts van buiten
  (in de bouw de lokale fonts uit `tokens.css`).

## Advies

**Winnaar: Ontwerp 2** ("Eén pen"), 58. **Nummer twee: Ontwerp 1** ("Plaat met legenda"), 55.
Ontwerp 3 volgt met 52.

Ontwerp 2 volgt ADR 0023 het trouwst. Het juiste antwoord staat op de rij, de volgorde van de rijen
is bij graphic order de sleutel (zoals order in 3a), en Enter maakt een nieuwe rij. Het tekenen
heeft geen standen: dezelfde handeling werkt met muis en toetsenbord. Het is het enige ontwerp dat
elke optie uit de brief in de UI heeft, en de XML is in elke tussenstand geldig. De zwakke plekken
zijn uitvoeringsfouten, geen modelkeuzes:
- AUTH-10 wordt niet gemeld;
- `match-group` en `template-identifier`/`show-hide` worden niet geschreven;
- er is een LABEL-01-fout;
- er is een dubbele status;
- het menu springt met ↓ twee items;
- *Decorative only* staat waar het niet hoort.

Ontwerp 1 is nummer twee. Het is het zuiverste model C, de serializer is het volledigst en
spec-correct, en het heeft de beste select-point-flow (de auteur zet het juiste punt). Toch kan het
geen winnaar zijn:
- het schrijft ongeldige QTI zodra je een vraag invoegt (ADR 0013, 0023 §3);
- het verliest de focus bij elke klik op het tekenvlak (R8);
- de coördinaatvelden hebben geen label;
- de graphic order wijkt af van 3a.

Ontwerp 3 wint op foutpreventie en toegankelijkheid. Het verliest punten op volledigheid (`picture`,
`object` en de gap-match-attributen ontbreken in de XML) en op het tekenen zelf: gebieden
verschijnen in het midden en de nummers verspringen.

### Overnemen in Ontwerp 2

Uit **Ontwerp 3**:
1. **AUTH-10 live**: melding in `role=status` op het moment dat sleutel en schrijfvolgorde gelijk
   worden, plus de Problems-regel met regel-id.
2. **Plaatjesdialoog vóór invoegen zonder "decoratief"**: een afbeelding waarop de leerling
   antwoordt, is nooit decoratief. Dat geldt ook voor een sleepafbeelding en een object (ALT-01). De
   tekst: "Students answer on it, so it is never only decoration."
3. **`upper-bound`** op de area mapping zolang de standaardscore 1 is.
4. **Leesvolgorde als instelling in de tab Accessibility** (*By position / As listed*), en
   Alt+Shift+↑/↓ zet hem op *As listed*. Ontwerp 2 heeft dit als *Keyboard order* in "How students
   answer". Verplaats het naar Accessibility, want het gaat over de kandidaat met toetsenbord of
   schermlezer.
5. De axe-schone opbouw van rasters (`table` met kopcellen en `caption`).

Uit **Ontwerp 1**:
1. **Select point en position object: het juiste punt is iets wat de auteur zet** (*Correct point*,
   T), en het acceptatiegebied is standaard een cirkel eromheen. Ander gebied: zie beslispunt 4. Zo
   ligt `qti-correct-response` altijd binnen het gebied, ook bij een veelhoek.
2. **Picture editor als bouwcontract**: in de bouw is het tekenvlak het paneel van model C. Neem van
   ontwerp 1 de regels over: Enter opent, Esc of *Done* zet de focus terug, en Esc breekt eerst
   tekenen of puntbewerken af. Het uiterlijk van ontwerp 2 blijft (op het kader verankerd).
3. **Letters op het tekenvlak** als versnelling naast de pen: `1`–`9` kiest gebied n, en `T` zet
   het juiste punt bij select point en position object.
4. **Snap to step en Zoom** (150/200 %). Ontwerp 2 heeft zoomen bewust niet gedaan, maar voor kleine
   gebieden is het nodig.
5. **Teller "3 of 3 areas described"** in Accessibility, en de hint "Describe what the picture shows,
   not the answer".
6. Bij select point en position object: *Make a click-areas version…* als verwijzing naar een
   alternatieve versie (stap 7), naast ontwerp 2's *Alternative for this question…*.

### Herstellen in Ontwerp 2

1. **AUTH-10**: de leesvolgorde opnieuw berekenen na elke teken- of verschuifactie, en de
   waarschuwing ook geven als de rijvolgorde (sleutel) gelijk is aan de geschreven volgorde. De
   herstelactie staat bij beslispunt 1.
2. **Eén `role=status`** (R6); de statusbalk is geen live region.
3. **Menu *Insert question***: ↓/↑ = volgend/vorig item, ook al ziet het eruit als een raster;
   Home/End toevoegen.
4. **Radiogroep in dialogen**: de focus op de gekozen radio, één tabstop.
5. **Eerste sleep op een lege plek tekent**, ook als er een plaatshouder ligt. De plaatshouder
   neemt de vorm aan en wordt niet verschoven.
6. *label-content-name-mismatch* in Try it (gap match): de zichtbare tekst moet in de naam staan.
7. **Niet-gesorteerde "picture order"**: de geschreven volgorde van de gebieden was `A1 A2 A4 A3`,
   terwijl de posities iets anders gaven. De sortering moet deterministisch zijn: rijen van boven
   naar beneden, met een tolerantie, daarbinnen van links naar rechts. Leg die regel vast.
8. **Serializer** (spec-analist):
   - `match-group`, `template-identifier` en `show-hide` schrijven;
   - `label` op een interactie alleen met `tool-name`/`tool-version` op het item (LABEL-01);
   - graphic associate altijd multiple (ADR 0026 §1);
   - bij herschalen ook de correct-response-punten van position object meenemen.

## Beslispunten

### 1. Graphic order: hoe voorkom je dat de volgorde het antwoord verraadt?

**Besluit (advies): sleutel en schrijfvolgorde zijn twee dingen, zoals in ontwerp 2 en 3.**
- **Sleutel = de volgorde van de rijen op het vel** (ontwerp 2). Dat is ADR 0023 ("volgorde op het
  vel is de sleutel"); de docent leert niets nieuws. *Position n* (ontwerp 1) en een tweede lijst
  (ontwerp 3) vragen allebei een extra begrip.
- **Schrijfvolgorde = leesvolgorde** (op positie, deterministisch, *Whole picture* altijd laatst).
  Het is een instelling in Accessibility (*By position / As listed*), en standaard *By position*.
- **Zijn sleutel en schrijfvolgorde gelijk, dan AUTH-10 live** (ontwerp 3), met als herstel
  ***Mix the order***. Dat schrijft een vaste, gemengde volgorde die niet gelijk is aan de sleutel en
  zet de instelling op *As listed*. "Use reading order" (ontwerp 1) is geen goed herstel: bij
  stappen die links-naar-rechts op de plaat staan, is de leesvolgorde juist de sleutel.
- De waarschuwing blijft een warning (ADR 0022). Als de plaat de volgorde zelf al toont, is dat de
  vraag van de auteur; de knop *Keep it* sluit de melding voor dit item.

### 2. Graphic gap match: `match-max` op de drop areas, 1 of 0?

**Besluit (advies): `match-max="1"` op elk gebied en op elke afbeelding; `max-associations`
altijd expliciet, gelijk aan de som van de `match-max` van de gebieden (= aantal gebieden zolang
alle op 1 staan), of 0 als een gebied op 0 staat; respons altijd multiple.**

Spec: een gebied mag bij graphic gap match meerdere keuzes krijgen (info §5.60). De spec-analist
heeft AUTH-11 en ADR 0026 §3 daarop gecorrigeerd. De grens komt dus alleen uit `match-max`, en de
standaard 1 is een ontwerpkeuze, geen spec-eis.
- Een getekend vakje op een plaat suggereert één stuk. Dat is de gewone vraag "zet elk plaatje op
  zijn plek". In ADR 0020 kregen de kolommen van match `0`, omdat een kolom daar een categorie is
  ("bij welke groep hoort dit"). Hier is een gebied een plek.
- De snelkeuze *Each drop area: takes one picture / any number* (ontwerp 2) blijft. Kiest de auteur
  *any number*, dan zet de editor `match-max="0"` op de gebieden en stopt `max-associations` met
  meelopen. AUTH-11 bewaakt dan dat de sleutel haalbaar blijft.
- `max-associations` loopt mee met de som zolang de auteur hem niet zelf heeft gezet (zoals ADR 0026 §1).

### 3. Tekenen: gereedschapsbalk, punten tellen, of gebied in het midden?

**Besluit (advies): de pen van ontwerp 2, aangevuld.**
- **Geen standen.** Slepen op een lege plek = rechthoek. Klik-klik-…-dubbelklik = vrije vorm.
  Dubbelklik = cirkel. Met het toetsenbord: pijltjes + Spatie per punt, Enter maakt de vorm (1 =
  cirkel, 2 = rechthoek, 3+ = vrije vorm). Eén model voor muis en toetsenbord, en één om te bouwen
  en te testen.
- **De vormknop in de goot** (rechthoek ↔ cirkel ↔ vrije vorm ↔ hele afbeelding) is de vindbare weg
  voor wie een gereedschapsbalk verwacht. Daarnaast de letters van ontwerp 1 als versneller: `1`–`9`
  en `T`.
- **Geen gebied dat in het midden verschijnt** (ontwerp 3), behalve als plaatshouder bij een nieuwe
  vraag (nooit leeg). Daarna moet de auteur in twee stappen werken (eerst plaatsen, dan
  verschuiven), en verspringen de nummers.
- Penregel en `role=status`-melding blijven verplicht. Zoom komt uit ontwerp 1.

### 4. Select point en position object: getekend gebied als sleutel, met area mapping

**Besluit (advies): ja, en het raakt stap 4 bewust.**
- De sleutel is een **juist punt dat de auteur zet** (uit ontwerp 1). Dat wordt
  `qti-correct-response`. Het **acceptatiegebied** is standaard een cirkel eromheen
  (`qti-area-mapping`, `mapped-value` 1, `default-value` 0, `upper-bound` 1). Zo valt AUTH-01 weg,
  en het getoonde antwoord ligt gegarandeerd in het gebied.
- Tekent de auteur een ander gebied (rechthoek of veelhoek), dan blijft het punt staan.
  - Eis van de spec-analist: het punt ligt binnen een gebied met de hoogste `mapped-value`
    (point-in-polygon). Is dat niet zo, dan volgt een warning en een aanbod om het punt naar binnen
    te zetten.
  - Ontwerp 2 en 3 leiden het punt af als "midden van het gebied". Bij een concave veelhoek valt dat
    midden erbuiten.
- Bij multiple: schrijf hoogstens `max-choices` punten in `qti-correct-response`, anders AUTH-11.
- Bij overlap wint de eerste area-map-entry (info §7.4); de rijvolgorde is die volgorde.
- **Stap 4** voegt alleen waarden toe aan dezelfde rijen (punten per gebied, `default-value`,
  grenzen, meerdere gebieden met verschillende scores). Stap 4 gebruikt **dezelfde tekencomponent**
  (open punt 4 van de spec-brief). Leg nu vast dat het tekenvlak een gedeeld component is in
  `packages/editor`, met dezelfde toetsen, en dat area-map-entries in de UI "rijen zonder naam"
  zijn (`qti-area-map-entry` heeft geen label).
- Position object: het object zelf op zijn plek zetten (ontwerp 2) is de weergave van datzelfde
  punt. De ring is het acceptatiegebied. `center-point` blijft standaard leeg (spec-default
  midden). De "bottom middle"-standaard van ontwerp 1 is een aanbod in Properties, geen default.

### 5. Gebieden schalen als de afbeelding een andere maat krijgt

**Besluit (advies): standaard meeschalen, uit te zetten, met melding.**
- QTI schaalt niet mee (spec-brief). Zonder ingreep staan alle gebieden na een andere `width` of
  `height` verkeerd. De editor rekent pixelcoördinaten om. Een cirkelstraal schaalt met de
  kleinste factor. Daarna rondt hij af op gehele getallen en meldt het.
- Een vinkje *Areas move and scale with the picture* (ontwerp 1 en 3), standaard aan. Ontwerp 2
  schaalt altijd mee, zonder vinkje. Met het vinkje uit blijven de coördinaten staan, met een
  waarschuwing als een gebied buiten de afbeelding valt.
- **Procentcoördinaten** hoeven niet omgerekend te worden. *Change picture…* met een andere
  verhouding vraagt: "Scale the areas to the new picture / Keep them where they are".
- Area-map-entries en de correct-response-punten van select point en position object schalen op
  dezelfde manier mee. Ook een ingelezen ellips schaalt mee (ontwerp 3 vergat dat).
- **Proporties staan standaard vast.** Schaalt de auteur vrij, dan blijft een cirkel geen cirkel. De
  editor waarschuwt en biedt aan hem om te zetten naar een veelhoek, nooit naar een ellips (die is
  verouderd).

## Bewust niet gedaan

- Geen echte schermlezer (NVDA, JAWS, VoiceOver) en geen Firefox; de toegankelijkheidsboom is via
  Playwright `ariaSnapshot` bekeken, niet via CDP `getFullAXTree` zoals `vlak.md` §5.5 voor de bouw eist.
- Geen test met docenten.
- Wisselen van soort en graphic associate alleen kort bekeken, niet als volledig pad.
- De demo-knoppen van de prototypes ("Fill in all six", "Do it for me") niet gebruikt voor het oordeel.

## Schermafbeeldingen

In [jury-screenshots/](jury-screenshots/), per ontwerp: hotspot getekend, graphic order (met de
AUTH-10-melding waar die er is), gap match met raster, position object en Try it. Ontwerp 1
`mouse`: de veelhoek die na muisklikken open blijft, met de focus op `body`. `*-webkit-all`: de
eindstand van de gecombineerde run in WebKit.
