# Variant B (stap 3b) — rationale: "Plaat met legenda"

Prototype: [index.html](index.html), binnen de schil (ADR 0012), het vel (ADR 0019) en het
patroon uit 3a (ADR 0023). Waar elk attribuut zit: [kaart.md](kaart.md).

## De richting

Een docent kent de **plaat met een legenda** uit elk biologie- of aardrijkskundeboek: genummerde
plekken op de afbeelding, en eronder "1 = long, 2 = hart, 3 = lever". Precies dat bouwt deze
variant.

- Op de afbeelding teken je de gebieden; elk krijgt een nummer.
- Naast de afbeelding staat de **legenda**: één rij per gebied. Dat zijn de rijen uit 3a, met
  goot (nummer en vorm), tekst (de beschrijving) en sleutel (*Mark correct*, *Position n*, of het
  parenraster eronder).
- Wat je in de legenda schrijft, is de `hotspot-label`: wat een blinde leerling hoort. De docent
  vult zo de toegankelijkheid in zonder dat te weten.
- De volgorde van de legenda is de volgorde waarin een toetsenbordleerling de gebieden bereikt. Dat
  staat erboven, in één zin.

Het tekenen gebeurt in een **picture editor** naast het vel, niet in de tekst. Dat volgt
schermlezermodel C uit `vlak.md` §5.1, dat voor grafische interacties al was gekozen: op het vel
één object met een samenvattingsknop, Enter opent een paneel buiten de bewerkbare tekst, Esc of
*Done* zet de focus terug. Het Word-equivalent is *Edit picture* of de grafiek-editor: je stapt even
in een werkvlak voor dat ene object, met een duidelijke weg terug.

## Voor wie

- **De docent zonder QTI-kennis.** Kiest een afbeelding die al in het item staat en zegt *Make it
  a question › Click areas*, zoals hij in 3a een woord selecteert en *Make gap* kiest. Sleept drie
  rechthoeken, typt "Left lung", "Heart", "Liver" in de legenda en klikt *Mark correct* bij Heart.
  Ziet nergens "hotspot-choice", "coords" of "cardinality".
- **De docent die alleen het toetsenbord gebruikt** (of niet nauwkeurig kan slepen). Tekent met een
  dradenkruis: pijlen per 10 px, Shift per 1 px, Enter per punt, Shift+Enter sluit de veelhoek.
  F2 beschrijft het gebied, Ctrl+Enter markeert het. Alles wat de afbeelding doet, doet de legenda
  ook (WCAG 2.5.7).
- **De toetsconstructeur.** Vindt exacte coördinaten per vorm in *This area*, een puntentabel voor
  veelhoeken, pixels of procenten, `match-max`/`match-group`, identifiers, `object-label`, `top`/`left`
  en `center-point`, met *QTI names* aan.

## Waarom zo

1. **Het 3a-patroon blijft, de rijen worden een legenda.** Tabje, rijen met goot en sleutel,
   voetregel met samenvatting en *Try it*, Properties in vier secties. De jury van 3a voorspelde
   dit al: "een gebiedenlijst als rijen met *Mark correct* … die lijst is ook de toetsenbordweg".
   Een docent die 3a kent, leert hier één ding bij: tekenen.

2. **Waar ik bewust afwijk van 3a, en waarom.**

   | Afwijking | Waarom |
   |---|---|
   | Bewerken in een paneel naast het vel, niet in de tekst | Schermlezermodel C (vlak.md §5.1). Een tekenvlak met grepen, sneltoetsen en een dradenkruis in een `contenteditable` is precies wat de spike afraadt. |
   | Een extra sectie **Picture** in Properties | De achtergrond heeft eigen keuzes: beschrijving, img/picture/object, maat, pixels of procenten, en of de gebieden meeschalen. Die horen nergens anders. |
   | **Graphic order: de sleutel is niet de rijvolgorde** | Bij order in 3a is "volgorde op het vel = sleutel" veilig, omdat shuffle de volgorde voor de leerling verbergt. Een grafische interactie heeft geen shuffle, en de volgorde van de gebieden ís de tabvolgorde. Was de rijvolgorde de sleutel, dan bereikte een toetsenbordleerling de gebieden in de juiste volgorde: het antwoord voorgezegd. Daarom krijgt elk gebied een *Position n* (Ctrl+Enter in de juiste volgorde), en als tabvolgorde en antwoord toch gelijk zijn, verschijnt een waarschuwing met *Use reading order*. |
   | Prompt in een veld bovenaan de editor | Het object is een atoom (model C); de prompt is daar een eigen kleine editor met dezelfde opmaak. |

3. **Het juiste antwoord staat bij het gebied, per soort de snelste weg.**

   | Soort | Snelste weg |
   |---|---|
   | Hotspot | *Mark correct* op de legendarij, of Ctrl+Enter op het gekozen gebied. Een tweede bij *One area* vraagt "pick up to 2 / replace" (3a). |
   | Select point | *Correct point* (T): klik of dradenkruis + Enter. Er komt meteen een geaccepteerd gebied omheen (cirkel r 12), dat je met dezelfde gereedschappen groter maakt of als veelhoek tekent. Dat is `qti-correct-response` + `qti-area-mapping`. Het raakt stap 4, en de editor zegt dat. |
   | Graphic order | Ctrl+Enter op de gebieden in de juiste volgorde → 1, 2, 3, 4. |
   | Graphic associate | Het parenraster uit 3a, als driehoek (A–B = B–A). |
   | Graphic gap match | Labels toevoegen (meerdere afbeeldingen in één dialoog, elk met beschrijving), daarna het raster *Correct placements*; de focus staat er meteen in. |
   | Position object | Als select point; het object valt met zijn *point that counts* in het gebied. |

4. **Fouten die de UI voorkomt in plaats van meldt.**
   - De afbeelding moet een beschrijving hebben voordat ze wordt ingevoegd (ALT-01). De hint zegt
     "describe what the picture shows, **not the answer**": een alt als "Kaart met de hoofdstad
     bij de riviermonding" verraadt de vraag.
   - *Whole picture* (`default`) is altijd de laatste rij en kan niet omhoog; bij graphic gap match
     is hij uitgeschakeld met reden (HOT-01). De coördinaten zijn `0,0,100%,100%` (ADR 0011).
   - Coördinaten komen uit tekenen of uit velden per vorm. Een veelhoek heeft minstens 3 punten en
     wordt bij het schrijven gesloten (COORDS-01).
   - **Select point begint op één punt.** De spec-default `max-choices=0` maakt de declaratie
     `multiple` ("onbeperkt"), terwijl vrijwel elke docent één punt bedoelt. Properties legt het uit.
   - **Graphic gap match: `max-associations` volgt het aantal gebieden**, naar analogie van ADR 0020
     §2. Met de default 1 kan de leerling maar één label plaatsen.
   - **Formaat veranderen schaalt de gebieden mee** (standaard aan). QTI doet dat zelf niet; zonder
     deze keuze staan alle gebieden na een andere breedte verkeerd.
   - Wat overblijft (geen sleutel, ontbrekende beschrijving, overlap, ellips, gebied buiten de
     afbeelding) staat in Problems met *Go to it*, en als vlag op het object.

5. **Toegankelijkheid voor de kandidaat is zichtbaar werk, geen verborgen veld.**
   - Een lege legendarij heeft een gele rand en een waarschuwing. *Accessibility* telt "3 of 3
     areas described".
   - Voor select point en position object bestaat in QTI geen tekstroute. De editor zegt dat
     eerlijk en biedt twee wegen: een lange beschrijving (`aria-describedby`), en *Make a
     click-areas version…* als alternatieve versie via catalog/PNP (stap 7).

6. **Try it op de echte afbeelding.** *Fill in the correct answer* controleert de sleutel ("Score
   1 of 1 · correct"). Bij punten zegt het waar het punt viel: "276, 226 is inside accepted area 1".
   De geaccepteerde gebieden worden pas na *Check answer* getoond, zoals een leerling ze nooit
   ziet. In *Try it* zijn de gebieden tabstops in legendavolgorde, en een punt zet je met het
   dradenkruis.

## Wat het opoffert

- **Een extra stap tussen vel en tekenen.** Je ziet de afbeelding op het vel, maar je tekent er
  niet direct op: eerst Enter of dubbelklik. In ruil daarvoor is er een groot, rustig tekenvlak, en
  een schermlezermodel dat in de spike werkte.
- **Het vel is tijdens het tekenen weg.** De editor neemt de plaats van het vel in. Wie de
  omringende tekst wil zien, sluit hem even (Esc). Een zij-aan-zij-weergave kan later, maar de
  breedte gaat dan naar het vel in plaats van naar de afbeelding.
- **Graphic order wijkt af van order.** Bij order zet je de rijen in volgorde, hier geef je
  posities. Dat moet een docent zien; de reden staat in de editor (de waarschuwing over de
  tabvolgorde). Ik vind het voorzeggen van het antwoord zwaarder wegen dan de consistentie.
- **De legenda vraagt tekst.** Een docent die alleen wil klikken, krijgt waarschuwingen tot elk
  gebied een beschrijving heeft. Dat is bewust: zonder labels is de vraag ontoegankelijk.
- **Geen vrij tekenen of "toverstaf".** Alleen rechthoek, cirkel, veelhoek (en de oude ellips). Een
  orgaan precies volgen kost een veelhoek met veel punten. Snap to step en de puntentabel helpen;
  automatische contouren zijn niet ontworpen.
- **Schetsen en niet gebouwd.** Graphic associate is een schets met een werkend raster. Meerdere
  objecten op één stage (position object), *Change picture* en *From this computer* zijn alleen
  beschreven. Choice → hotspot staat in de wisseltabel maar is niet uitgevoerd.

## Grens met stap 4

Hier staat alleen *wat* juist is: de juiste gebieden, de volgorde, de paren, het juiste punt met
het gebied waarbinnen het telt. **Hoeveel punten per gebied, deelscores en eigen regels** horen bij
stap 4 (*Correct answer › Points: Scoring…*). Het tekengereedschap voor de geaccepteerde gebieden
is hetzelfde als voor de hotspots: stap 4 kan het voor area mapping hergebruiken (open punt 4 uit
de spec-brief).

De standaard die het prototype schrijft:
- 1 punt per interactie bij een volledig juist antwoord (`qti-match` met `qti-correct`);
- bij punten: `qti-map-response-point` met `mapped-value` 1 per geaccepteerd gebied en
  `default-value` 0.

Omdat er meerdere interacties in één item staan, zijn dit eigen RP-regels die SCORE optellen (zoals
de 3a-winnaar).

## Voorstellen voor de regelcatalogus

- **AREA-LABEL** (warning): een `qti-hotspot-choice` of `qti-associable-hotspot` zonder
  `hotspot-label`.
- **ORDER-TAB** (warning): bij graphic order is de documentvolgorde van de gebieden gelijk aan de
  juiste volgorde.

Beide zijn voor de spec-analist om te beoordelen; ze zitten nu alleen in het prototype.

## Hoe getest

Headless **Chromium en WebKit** (Playwright 1.65, 1300 × 1000). Het script
([`bron/paths.mjs`](bron/paths.mjs); bouwen met `bron/build.sh`, a11y met `bron/axe.mjs`) loopt alle zes paden door via de echte UI: muis
waar de brief dat toelaat, alleen het toetsenbord bij pad 2 en 6. Na elke stap controleert het dat
de focus niet op `body` staat. Resultaat: **56 van 56 controles geslaagd in beide engines**, zonder
consolefouten.

1. **Hotspot**
   - Afbeelding op het vel kiezen → *Make it a question › Click areas*.
   - Rechthoek, cirkel, rechthoek gesleept, F2 + beschrijving, Ctrl+Enter op Heart.
   - Tweede *Mark correct* → keuze "pick up to 2 / replace"; *Replace*; Ctrl+Z zet het terug.
   - Esc → focus op het object.
2. **Select point, alleen toetsenbord**
   - *Insert question* (Enter, ↓, Enter).
   - *Insert* zonder beschrijving wordt geweigerd, met de focus op het veld.
   - Dradenkruis naar 276, 226 met pijlen, Enter. Daarna Alt+→ vergroot het geaccepteerde gebied.
   - Shift+Tab naar de prompt, typen, Enter terug naar de afbeelding.
   - *Try it*: buiten het gebied "Score 0 of 1 · outside", met de sleutel "Score 1 of 1 · inside".
3. **Graphic order**
   - 4 gebieden getekend en beschreven; Ctrl+Enter in volgorde geeft 1–4.
   - De waarschuwing over de tabvolgorde verschijnt; *Use reading order* sorteert de legenda en de
     sleutel blijft gelijk.
   - Wisseldialoog naar graphic associate: "Correct order (4): not kept". Esc zet de focus terug op
     de knop.
4. **Graphic gap match**
   - 3 rechthoeken; *Whole picture* is uitgeschakeld (HOT-01).
   - *Add picture labels…* met 3 afbeeldingen en beschrijvingen; de focus staat daarna in het raster.
   - Drie plaatsingen met pijlen en Spatie; `max-associations` volgt en wordt 3.
   - *Try it* → *Fill in the correct answer* geeft "Score 1 of 1".
5. **Position object**
   - Kust + vuurtoren in één dialoog; *Correct point* met een klik op de kaap.
   - *Try it*: verkeerde plek 0 van 1, sleutel 1 van 1.
6. **Veelhoek, alleen toetsenbord** (in de hotspotvraag)
   - Enter op het object, P, zes punten met pijlen + Enter.
   - Een fout zevende punt, Backspace, Shift+Enter: veelhoek met precies de zes punten.
   - → verschuift 10 px, Shift+← tien keer 1 px terug.
   - Enter = punten bewerken; ] + Insert voegt een punt toe, Delete haalt het weg; Esc stopt alleen
     het puntbewerken.
   - F2 "Stomach", Alt+Shift+↑ (tabvolgorde), Esc → het object.
   - Try it met Ctrl+Shift+F2: de focus staat op het eerste gebied, Tab + Spatie kiest Heart,
     "Score 1 of 1".

**XML:** de XML van het hele item na de paden (zes interacties, declaraties met
`qti-correct-response` en `qti-area-mapping`, eigen RP) is **XSD-geldig** in libxml2
(`spec/tools/validate.mjs`) en Xerces (`validate-xerces.mjs`), uit beide engines. Een tweede
variant is ook geldig in beide: procentcoördinaten (ook cirkel en veelhoek), `picture` met
`source`, en `object` als achtergrond.

**axe-core** (4.14, Chromium en WebKit) is schoon in 9 toestanden:
- het begin en het gevulde vel;
- de editor bij hotspot, graphic order, gap match en position object;
- Try it;
- de galerij en de afbeeldingsdialoog.

**Niet getest:**
- een echte schermlezer (NVDA, JAWS, VoiceOver) en Firefox;
- de toegankelijkheidsboom via CDP;
- de echte renderer in *Try it*;
- schermgrootte onder 1300 px en zoom;
- wisselen naar choice (alleen de tabel).
