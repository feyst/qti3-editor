# Variant C (stap 3b) — rationale: "Eén pen, geen gereedschap"

Prototype: [index.html](index.html), binnen de schil (ADR 0012) en het vlak (ADR 0019), met de
tokens uit stap 0. Het volgt het patroon van ADR 0023. Waar elk attribuut zit: [kaart.md](kaart.md).

## De richting

Gebieden teken je niet met gereedschappen, maar met **punten**. Er is één pen. Het aantal punten
dat je zet, bepaalt de vorm:

- 1 punt: een cirkel (een plek met een marge eromheen);
- 2 punten: een rechthoek;
- 3 of meer: een vrije vorm.

De vorm is daarna een eigenschap van de rij, geen keuze vooraf: je wisselt hem in de goot
(rechthoek ↔ cirkel ↔ vrije vorm ↔ hele afbeelding) en het gebied blijft op zijn plek.

Elk gebied is een **rij** met een naam, precies zoals een antwoord in 3a. De rijen zijn geen
hulplijst naast een tekenvlak: ze zijn de plek waar je een gebied benoemt, juist markeert,
verplaatst in de volgorde en verwijdert. `F2` wisselt tussen de naam en de vorm.

## Waarom niet de voor de hand liggende aanpak

De voor de hand liggende aanpak is een tekenvlak met een gereedschapsbalk (rechthoek, cirkel,
veelhoek, selectiepijl), grepen om te slepen en een lijst ernaast voor wie geen muis gebruikt.
Die heeft drie zwakke plekken, en deze variant kiest op alle drie anders.

1. **Een gereedschapsbalk is een stand.** Je moet weten in welk gereedschap je zit, en de klassieke
   fout is tekenen terwijl je wilde selecteren. Hier bestaat die stand niet: slepen op een lege
   plek is altijd een rechthoek, klikken zet altijd een punt, een gebied aanraken pakt altijd dat
   gebied. De penregel onder de afbeelding zegt op elk moment in één zin wat `Enter` nu oplevert
   ("2 points. Enter now makes a rectangle").
2. **Het toetsenbord is daar een tweede weg; hier is het dezelfde weg.** De pen met pijltjes en
   `Space` doet letterlijk wat de muis doet: punten zetten. Er is dus één model om te leren, te
   bouwen en te testen. Pad 6 (een vrije vorm, alleen met het toetsenbord) is geen uitzondering
   maar het gewone gebaar: pijltjes, `Space`, pijltjes, `Space`, pijltjes, `Space`, `Enter`.
3. **De lijst is daar bijzaak; hier draagt hij het patroon.** ADR 0023 legt het juiste antwoord op
   de rij. Als de rij ook de naam draagt (`hotspot-label`), is een gebied zonder naam meteen
   zichtbaar als een lege regel met een plaatshouder, en niet een instelling die je in een paneel
   vergeet. Wie de afbeelding niet kan gebruiken, maakt een gebied volledig vanuit de rij en typt
   de coördinaten in Properties.

"Eén punt is een cirkel" verbindt bovendien de zes interacties. Het juiste antwoord van *select
point* en *position object* is een punt met een tolerantie; dat is hetzelfde gebaar als de
kleinste hotspot. Een docent leert één ding.

## Voor wie

- **De docent.** Kiest een afbeelding, beschrijft haar, typt de vraag, drukt `Enter` en typt
  "Roots". Dan sleept hij een rechthoek om de wortels: dat wordt gebied 1. `Enter` voor het
  volgende gebied. *Mark correct* op de rij. Woorden als "shape", "coords" of "hotspot" ziet hij
  niet.
- **De toetsenbord- en schermlezergebruiker.** Dezelfde volgorde: naam, `F2`, pijltjes en `Space`,
  `Enter`. Elke stap wordt gemeld met de coördinaten. Voor precisie zijn er de velden in *This area*.
- **De toetsconstructeur.** Vindt exacte coördinaten, pixels of procenten, `match-max`, identifiers
  en de afgeleide declaratie in dezelfde vier secties als in 3a, met de QTI-naam onder elk veld.

## Hoe het patroon van ADR 0023 is gevolgd

| Patroon | In 3b |
|---|---|
| Tabje, rijen met goot en sleutel, voetregel, vier Properties-secties | Ongewijzigd. De goot toont nummer + vorm, de tekst is de naam, de sleutel is *Mark correct*. |
| *Mark correct* op de rij, `Ctrl+Enter` | Hotspot. Het gebied kleurt groen op de afbeelding. |
| Volgorde op het vel is de sleutel | Graphic order: de volgorde van de rijen; de nummers op de afbeelding volgen. |
| Parenraster met pijltjes, één tabstop, kopcellen, echte vinkjes | Graphic associate (driehoek) en graphic gap match (stukken × gebieden). |
| Nooit leeg (ADR 0023 punt 3) | Een nieuwe vraag heeft meteen één gebied dat nog getekend moet worden (geldige plaatshouder + waarschuwing); het laatste gebied, stuk of object kan niet weg. |
| Gekoppelde grenzen, geen stille vervanging | *Students pick: One / Up to… / Any number*; een tweede juist gebied bij *One* vraagt "pick up to 2" of "replace". |
| `max-associations` volgt (ADR 0020) | Volgt het aantal gebieden tot de auteur het zelf zet. |
| *Try it* in place met *Fill in the correct answer* | Ongewijzigd, met de uitleg "inside / outside" bij punten. |
| *Change question type* met What / After / Why | Hotspot ↔ order ↔ connect, en hotspot → click a point (juiste gebieden worden wat telt). De rest staat erin als "not possible" met de reden. |

## Waar het afwijkt, en waarom een grafische interactie dat vraagt

1. **Een afbeelding met een pen tussen prompt en rijen.** Dat is het enige nieuwe deel van de
   anatomie. Het is één tabstop (`role=application`) met een zichtbare hulpzin.
2. **Bij graphic order is de volgorde van de rijen de sleutel, maar niet de volgorde in het item.**
   In 3a lost `shuffle` dat op. Graphic order heeft geen shuffle, en de volgorde van de
   `qti-hotspot-choice`-elementen is de tabvolgorde van de kandidaat. Zou de editor de rijen
   schrijven zoals ze staan, dan loopt een toetsenbordgebruiker het antwoord af. Daarom schrijft de
   editor de gebieden standaard in **leesvolgorde van de afbeelding** (links → rechts, boven →
   onder). *Same as the list* kan, met een waarschuwing.
3. **Select point en position object hebben rijen zonder naam.** `qti-area-map-entry` kent geen
   label. De rij toont daarom een beschrijving van de vorm ("Circle around 520, 60 · radius 50").
4. **Het object is een atoom met echte velden** (schermlezermodel C, `vlak.md` §5.1). De rijen zijn
   `input`-velden en knoppen, geen bewerkbare documenttekst. `Enter` op het object gaat erin, `Esc`
   zet de focus terug op het object. In de bouw is dit het paneel van model C, verankerd op het
   kader zodat het eruitziet als de rest van het vel.
5. **Standaard `match-max` voor een drop area is 1** (één stuk per gebied), niet 0 zoals de
   kolommen van een match in ADR 0020. Een getekend vakje suggereert één stuk. *Each drop area:
   takes any number* zet het in één keer om. Dit is een beslispunt voor jury en spec-analist.

## Toegankelijkheid van het resultaat

- De naam is het eerste wat je bij een gebied invult, en hij ontbreekt zichtbaar.
- De tab *Accessibility* laat zien wat een leerling zonder beeld krijgt: de beschrijving en de
  namen, in de volgorde van het item. *Try it › As a screen reader hears it* laat de auteur de vraag
  zo beantwoorden. Dan valt op of de namen het antwoord verklappen of niets zeggen.
- Voor select point en position object bestaat geen niet-visuele weg in QTI. De editor zegt dat
  (tab *Accessibility* en een hint in Problems) en wijst naar een alternatieve vraag in stap 7.
  Hij doet niet alsof een label het oplost.

## Wat het opoffert

- **"Eén punt is een cirkel" moet je één keer lezen.** De penregel zegt het, maar wie een
  cirkelgereedschap verwacht, zoekt het eerst in een balk. De vormknop in de goot vangt dat op:
  elke vorm is ook achteraf te kiezen.
- **Een cirkel met de muis is een dubbelklik en dan vergroten**, niet één sleepbeweging vanuit het
  midden. Dat is een handeling meer dan in een tekenprogramma.
- **Tekenen met het toetsenbord kost veel aanslagen.** De zes paden kostten samen ruim 800
  toetsaanslagen bij een stap van 10 pixels. `Shift` (vijf stappen), een grotere *Step* en de
  coördinaatvelden beperken dat, maar het blijft langzamer dan de muis.
- **Een losse klik begint een vorm.** Wie per ongeluk klikt, ziet een punt met een elastiek. Dat
  verdwijnt bij `Esc` of bij het verlaten van de afbeelding, maar het kan even verwarren.
- **Het object is hoog**: afbeelding, penregel, rijen, raster en voetregel. Bij graphic gap match
  met veel stukken wordt dat een lang kader.
- **Hele procenten.** QTI staat alleen hele percentages toe. Een gebied in procenten verspringt
  daardoor tot een halve procent van de afbeelding. De editor meldt het; fijner kan niet.
- **`F2` vraagt op een Mac de `fn`-toets.** Daarom staat dezelfde stap ook als penknop in de rij en
  in het rijmenu.
- **Overlap wordt alleen grof gecontroleerd** (een gebied dat helemaal binnen de omhullende
  rechthoek van een hoger gebied ligt). Gedeeltelijke overlap ziet de auteur wel, maar hij krijgt
  geen melding.

## Grens met stap 4

Hier staat alleen *wat* juist is: het gebied, de volgorde, de paren, de plek met zijn marge.
Punten per gebied, `default-value`, onder- en bovengrens en eigen regels horen bij stap 4, achter
*Scoring…* en *Points per area…*. Stap 4 moet dezelfde pen gebruiken voor area mapping (open punt 4
van de spec-brief): de gebieden van *select point* zijn al area-map-entries.

Het prototype schrijft 1 punt per volledig juist antwoord, en bij punten 1 punt per geraakt gebied
(`qti-map-response-point`). Omdat er meerdere interacties in één item staan, zijn het eigen
RP-regels, zoals in 3a.

## Wat bewust niet gedaan is

- **Geen gereedschapsbalk, geen aparte tekenstand, geen stand "antwoord het zelf".** Dat is de
  keuze van deze variant en van ADR 0023.
- **Geen vrije-hand tekenen, geen bogen, geen magneet op randen van de afbeelding.** QTI kent alleen
  rechthoek, cirkel, ovaal en veelhoek.
- **Zoomen en pannen van de afbeelding** is niet uitgewerkt. Voor kleine gebieden op grote
  afbeeldingen is dat in de bouw nodig; de pen met `Ctrl` = 1 pixel en de coördinaatvelden zijn de
  terugval.
- **`picture` met meerdere bronnen** is alleen een keuze in *Stored as*; het bewerken van de bronnen
  hoort bij stap 2.
- **Scoring (stap 4), templates (stap 6), alternatieve inhoud en uitspraak (stap 7)**: alleen de
  deur is er.
- **De families uit 3a en 3c** staan niet in de galerij van dit prototype.
- **Echte bestandskiezer** (*From disk…*) en de echte renderer in *Try it* zijn niet gebouwd.

## QTI-spec-paragrafen die geraakt zijn

`info§5.68` hotspot · `info§5.128` select point · `info§5.61` graphic order · `info§5.59` graphic
associate · `info§5.60` graphic gap match · `info§5.107` / `info§5.108` position object en stage ·
`info§7.9` coords · `info§8.29` shape · `info§5.109` prompt · area mapping (`qti-area-mapping`,
`qti-area-map-entry`) · `vocab§1.2.5` en `§1.2.10`. Regels: COORDS-01, HOT-01, BIND-01/02/03,
MINMAX-01/02/03, ORDER-01, POS-01, ID-01, ALT-01. Besluiten: ADR 0011, 0013, 0019, 0020, 0023.

## Hoe getest

Playwright, headless **Chromium en WebKit**, 1320 × 1100.

1. **De zes paden, alleen met het toetsenbord** (geen muis, geen geprogrammeerde focus; ±830
   toetsaanslagen per engine): invoegen via werkbalk en galerij, beschrijving in de dialoog,
   gebieden met de pen, *Mark correct*, volgorde met `Alt+Shift+↑`, paren in het raster, object
   plaatsen, en *Try it* met score. Alle zes paden en *Try it* afgevinkt in beide engines, **0 keer
   focus op `body`**, geen consolefouten.
2. **Dezelfde paden met muis en toetsenbord gemengd**: slepen = rechthoek, dubbelklik = cirkel,
   gebied en punt slepen, `Page Down` + pijltjes op een punt, `Insert`/`Delete` op een punt,
   rijmenu, vorm omzetten, undo, exacte coördinaten, pixels ↔ procenten, de vraag bij een tweede
   juist gebied, soort wisselen (hotspot → order) en terug met Ctrl+Z, `F8`.
3. **Try it**: hotspot (fout en goed), select point binnen en buiten het gebied (muis en
   toetsenbord), graphic order, graphic gap match, position object ("331 px from the correct
   place" en "close enough").
4. **Zeldzame opties**: *Whole picture* (blijft onderaan, kan niet omhoog), ovaal, cirkel in
   procenten, `picture` en `object` als achtergrond, minimum boven maximum, naam `SCORE` geweigerd,
   afbeelding verkleinen (gebieden schalen mee), puntentabel, *Only some* bij order, tweede object,
   `object-label`, `top`/`left`, `center-point`.
5. **XSD**: de XML van het hele item na elk van deze runs (zeven bestanden, met declaraties,
   area mapping en RP) is geldig volgens `spec/tools/validate.mjs` (libxml2) **en**
   `validate-xerces.mjs`.
6. **axe-core 4.14** op 25 toestanden per engine (elk object geselecteerd, pen op een punt, menu,
   galerij, dialogen, alle Properties-secties met QTI-namen, tab Accessibility, elke *Try it* en de
   lijstweergave): geen overtredingen.

**Tijdens het testen gevonden en hersteld:** een CSS-klasse die het geselecteerde gebied
vervormde (waardoor een tweede sleepbeweging het eerste gebied verplaatste), en `role=menu` met
koppen als kinderen in de galerij.

**Niet getest:** een echte schermlezer, Firefox, aanraakbediening, donker thema en
contrastthema's, en echte docenten. De toegankelijkheidsboom is alleen via axe bekeken, niet met
CDP zoals `vlak.md` §5.5 voor de bouw eist.
