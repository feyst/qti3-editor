# Grafische interacties — bouwspecificatie (stap 3b, definitief)

Datum: 2026-11-26 · Besluit: [ADR 0027](../../../besluiten/0027-grafische-interacties.md) · Jury:
[../jury.md](../jury.md) · Prototype: [index.html](index.html) · Kaart: [kaart.md](kaart.md) ·
Bron en tests: [bron/](bron/README.md).

Dit document is voor frontend-dev. Het bouwt voort op het patroon van 3a
([../../definitief/interacties.md](../../definitief/interacties.md), §1 en §4) en op het vlak
([vlak.md](../../../02-item-documentvlak/definitief/vlak.md), §3–§5). Wat daar staat, wordt hier
niet herhaald. Waar dit document en het prototype verschillen, wint dit document; het prototype
is statisch en neemt een paar bochten af (§9).

Interacties: hotspot · select point · graphic order · graphic associate · graphic gap match ·
position object (stage + interactions). UI-teksten zijn Engels en gaan via i18n-sleutels.

---

## 1. Het object: model C, op het kader verankerd

Grafische interacties zijn **model C** (vlak.md §5.1): een atoom op het vel met een paneel met
echte velden buiten de editable. Het paneel ligt **op de plaats van het kader**, zodat het vel
eruitziet zoals in het prototype.

| Deel | Bouw |
|---|---|
| **Atoom** | Block-node-view zonder `contentDOM`, `contenteditable=false`, `role="group"`, `aria-roledescription` = soort ("hotspot question"), berekende `aria-label`: soort + beschrijving van de afbeelding + aantal gebieden + samenvatting van de sleutel. `tabindex=0`. |
| **Paneel** | De inhoud van het kader: prompt, afbeelding met pen, penregel, rijen, raster, voetregel. Alles hierin is gewone DOM met echte `input`, `button`, `select` en `table`. `stopEvent → true` voor alles binnen het kader; `update()` houdt de DOM in stand (R1, R4). |
| **Openen en sluiten** | `Enter` op het atoom: focus naar de prompt (position object: de eerste rij). `Esc` gaat één niveau terug: tekenen afbreken → punt loslaten → van de afbeelding naar de rij → van elk veld naar het atoom. De knop **Done** in de voetregel zet de focus op het atoom. Daarna gelden de bloktoetsen van vlak.md §3. |
| **Prompt** | Een eigen kleine editor (`role="textbox"`, inline-inhoud zoals `qti_prompt` in 3a), geen deel van het hoofddocument. `Enter` gaat naar de eerste rij; zijn er geen rijen (select point), dan naar de afbeelding. |
| **Schermlezer-spike** | Dit objecttype moet apart in de spike (vlak.md §5.4): een `role="application"` en velden binnen één node-view. Faalt dat, dan wordt het paneel een losse laag buiten `view.dom` met dezelfde inhoud en dezelfde toetsen. |

Een grafisch object ontstaat **nooit leeg** (ADR 0013, ADR 0023 punt 3):

- Invoegen opent eerst de plaatjesdialoog. Zonder afbeelding en beschrijving bestaat het object niet.
- Een nieuwe hotspot, graphic order, graphic associate of graphic gap match heeft één gebied dat
  nog niet getekend is: de **plaatshouder**. Die is geldige QTI (`rect` rond het midden).
- Graphic gap match heeft daarnaast minstens één keuze: de aangevinkte afbeeldingen, of anders één
  tekstlabel "Label".
- Position object heeft één object. Select point heeft niets nodig.
- Het laatste gebied, de laatste keuze en het laatste object kunnen niet weg (uitgeschakeld, met reden).

### 1.1 Editorstaat die niet in QTI staat

| Attr | Op | Betekenis | Bij openen |
|---|---|---|---|
| `placed: boolean` | gebied | `false` = nog niet getekend | `true`. Uitzondering: het attribuut `data-qte-not-drawn="true"` op het gebied (zo overleeft de toestand opslaan; XSD-geldig als `data-*`). |
| `maxSource: 'auto' \| 'author'` | hotspot; graphic associate; graphic gap match | zoals 3a §1.3 | `auto` als de waarde gelijk is aan de afgeleide standaard (§4.2) |
| `order: 'position' \| 'listed' \| 'custom'` | alle met gebieden | de schrijfvolgorde (§5) | `position` als de documentvolgorde gelijk is aan de positiesortering, anders `listed`; graphic order: anders `custom` |
| `keepOrder: boolean` | graphic order | de auteur koos *Keep it* bij AUTH-10 | `data-qte-keep-order="true"` op de interactie |
| `scale: boolean`, `lock: boolean` | afbeelding | meeschalen; proporties vast | beide `true` |
| `unit: 'px' \| 'pct'` | gebied | hoe `coords` geschreven wordt | afgeleid: bevat `coords` een `%`, dan `pct` |

De geometrie leeft in het model als **pixels van de afbeelding zoals ze in het item staat**
(`width` × `height`), ook voor gebieden in procenten. Alleen de serializer rekent om.

---

## 2. De tekencomponent (`packages/editor`, gedeeld met stap 4)

Eén component `AreaCanvas`. Stap 4 (area mapping) gebruikt hem ongewijzigd: de rijen van select
point zijn al `qti-area-map-entry`'s (ADR 0027 punt 4).

### 2.1 Opbouw

- Een element met `role="application"`, `aria-roledescription="picture with a pen"`, één tabstop,
  `aria-label` "Picture: {alt}. Pen.", `aria-describedby` → de penregel.
- Daarin één `<svg viewBox="0 0 {w} {h}">`, `aria-hidden`. De SVG wordt op `w·zoom × h·zoom` getoond;
  alle coördinaten blijven afbeeldingspixels.
- Lagen, van onder naar boven: afbeelding → raster (*Grid*) → gebieden (in omgekeerde lijstvolgorde,
  zodat het eerste bovenop ligt: het eerste wint bij overlap) → paarlijnen / geplaatste stukken →
  nummers → juiste punten → grepen van het gekozen gebied → tekenelastiek → pen.
- Een gebied dat nog niet getekend is, staat **niet** op de afbeelding. Uitzondering: de plaatshouder
  van een nieuwe vraag (het enige gebied), gestippeld, met de tekst "not drawn yet: draw it
  anywhere". De plaatshouder vangt geen muis (`pointer-events: none`): de eerste sleep tekent.
- **Penregel** onder de afbeelding: penpositie · hulpzin · *Step* (20/10/5/1 px) · *Snap to step* ·
  *Grid* · *Zoom* (100/150/200 %). De hulpzin zegt altijd wat de volgende toets doet.

### 2.2 Toestanden van de pen

| Toestand | Wanneer | Zichtbaar |
|---|---|---|
| `free` | focus op de afbeelding, niets gekozen | dradenkruis |
| `draw` | er staat minstens één punt, of `F2` op een nog niet getekend gebied | dradenkruis + punten + elastiek (1 punt: rechthoek naar de pen; 2+: veelhoek) |
| `area` | een gebied is gekozen (`F2` vanuit de rij, klik, `1`–`9`) | dikke rand + grepen |
| `point` | één punt van het gekozen gebied is gekozen | die greep gevuld |

Er zijn geen gereedschappen. **Het aantal punten bepaalt de vorm** op het moment van afronden:
1 = `circle` (straal 30 px), 2 = `rect`, 3 of meer = `poly`.

### 2.3 Toetsen op de afbeelding

| Toets | `free` / `draw` | `area` | `point` |
|---|---|---|---|
| pijltjes | pen één stap (*Step*) | gebied één stap | punt één stap |
| `Shift`+pijltjes | pen vijf stappen | formaat: rechthoek (hoek rechtsonder), cirkel (straal), ovaal; position object: tolerantie. Vrije vorm: melding "resized point by point". | — |
| `Ctrl`/`⌘`+pijltjes | 1 pixel | 1 pixel | 1 pixel |
| `Space` | punt zetten | — | — |
| `Enter` | `draw`: vorm afronden, focus naar de naam van de rij. `free`: melding. | klaar: focus naar de rij | idem |
| `Backspace` | `draw`: laatste punt terug | — | punt verwijderen (alleen `poly`, min. 3) |
| `Esc` | `draw` met punten: tekenen afbreken. Anders: naar de rij als er een gekozen is, anders naar het atoom. | naar de rij | terug naar `area` |
| `Page Down` / `Page Up` | — | eerste / laatste punt → `point` | volgend / vorig punt |
| `Home` | — | — | terug naar `area` |
| `Insert` of `+` | — | — | punt halverwege naar het volgende (alleen `poly`) |
| `Delete` | — | gebied verwijderen (met Undo) | punt verwijderen (alleen `poly`, min. 3) |
| `1`–`9` | gebied n kiezen → `area` (niet getekend: `draw` voor dat gebied) | idem | idem |
| `T` | select point: juist punt hier. Ligt de pen in een gebied, dan krijgt dat gebied dit punt; anders komt er een nieuwe rij met een cirkel. Position object: het object hier. | select point: naar het juiste punt van dit gebied (`point`) | — |
| `Ctrl+Enter` / `⌘↩` | — | hotspot: *Mark correct* | idem |
| `Alt+Shift+↑/↓` | — | rij omhoog / omlaag | idem |
| `F2` | — | terug naar de rij | idem |
| `Shift+F10` | — | rijmenu | idem |

De punten van een gebied (voor `Page Down` en de grepen): `rect` 2 (eerste en tweede hoek) ·
`circle` 2 (midden, rand) · `ellipse` 3 (midden, breedte, hoogte) · `poly` n · bij select point
daarna **het juiste punt** als laatste.

`F2` vraagt op macOS de `fn`-toets. Daarom heeft elke rij ook een penknop, en staat dezelfde stap
in het rijmenu (vlak.md §5.3: geen actie die alleen van Tab of een F-toets afhangt).

Bij *Zoom* > 100 % schuift het beeld mee met de pen en met het verplaatste gebied (alleen bij
toetsenbordbediening; een muisklik verschuift het beeld nooit).

### 2.4 Muis

| Gebaar | Resultaat |
|---|---|
| slepen op een lege plek (> 5 px) | rechthoek |
| klik, klik, … en dubbelklik of klik op het eerste punt (≥ 3 punten, binnen 8 px) | vrije vorm |
| dubbelklik | cirkel. Select point: juist punt met cirkel. |
| twee klikken + `Enter` | rechthoek |
| gebied slepen | verplaatsen (binnen de afbeelding) |
| greep slepen | punt verplaatsen; de greep van het juiste punt is rond |
| klik op het gestippelde middenpunt van een zijde (`poly`) | punt invoegen |
| position object: object slepen, of klik op de stage | het gekozen object daar |

- Een klik die niet meer dan 4 px van het vorige punt ligt, telt niet (dat vangt de tweede klik van
  een dubbelklik).
- Eén los punt verdwijnt als de afbeelding de focus verliest.
- *Snap to step* zet punten die met de muis gezet worden op het stapraster.
- **Slepen is nergens de enige weg** (WCAG 2.5.7): alles kan met de pen en met de velden in §2.6.
- Na een muisklik op de afbeelding staat de focus op de afbeelding (R8), nooit op `body`.

### 2.5 Waar een getekende vorm terechtkomt

1. De gekozen rij, als die nog niet getekend is.
2. Anders de eerste rij die nog niet getekend is (ook de plaatshouder).
3. Anders een nieuwe rij (vóór *Whole picture*).

Daarna gaat de focus naar de naam van die rij (select point en position object: de penknop), met
de melding "Rectangle added as area 2. Type its name." De nummers van bestaande rijen veranderen
niet door tekenen of verschuiven.

### 2.6 Exacte coördinaten (Properties › *This area*)

| Vorm | Velden | `coords` |
|---|---|---|
| `rect` | Left, Top, Right, Bottom | `l,t,r,b` (min/max van de twee punten) |
| `circle` | Centre x, Centre y, Radius | `x,y,r` |
| `poly` | tabel: per punt x, y, `+` (punt erna), `−` | `x1,y1,…,xn,yn,x1,y1` (eerste punt herhaald) |
| `ellipse` | Centre x, Centre y, Half width, Half height | `x,y,rx,ry` (verouderd; waarschuwing COORDS-01) |
| `default` | geen | `0,0,100%,100%` (ADR 0011) |

*Measured in: Pixels / Percent* per gebied. Procenten zijn **hele** procenten (XSD-patroon
`[0-9]+%?`): x en r t.o.v. de breedte resp. de korte zijde, y t.o.v. de hoogte. Bij omzetten naar
procenten verspringt het gebied naar het dichtstbijzijnde procent, met melding. Scoringsgebieden
(select point) zijn altijd pixels.

Vorm omzetten behoudt de plek: → `rect` de omhullende rechthoek · → `circle` midden van de
omhullende, straal = halve korte zijde · `rect` → `poly` vier hoeken · `circle`/`ellipse` → `poly`
acht punten · → `default` gaat naar het einde van de lijst.

### 2.7 Point-in-polygon

Eén functie `hit(area, x, y)`, gedeeld door editor, Try it, validatie en stap 4:

- `rect`: `l ≤ x ≤ r` en `t ≤ y ≤ b` (randen tellen mee);
- `circle`: afstand tot het midden ≤ straal;
- `ellipse`: `((x−cx)/rx)² + ((y−cy)/ry)² ≤ 1`;
- `poly`: even-oneven-regel (ray casting) over de punten;
- `default`: altijd waar.

`interior(area)`: het midden als dat binnen ligt, anders het punt binnen het gebied dat het dichtst
bij het midden ligt (raster van 4 px over de omhullende rechthoek). Nodig voor concave veelhoeken.

Bij overlap wint het **eerste** gebied in documentvolgorde (hotspot) resp. de eerste
`qti-area-map-entry` (info §7.4): `first(areas, x, y)` = het eerste gebied waarvoor `hit` waar is.

### 2.8 Schalen (ADR 0027 punt 5)

`scaleAll(kx, ky)` bij een nieuwe `width`/`height` of een andere afbeelding:

- punten: `x·kx`, `y·ky`, afgerond op gehele pixels;
- cirkelstraal: `r·min(kx, ky)`; tolerantie van position object idem;
- ovaal: `rx·kx`, `ry·ky`;
- juiste punten (select point) en de plek van objecten (position object) schalen mee;
- is `kx ≠ ky` (proporties los), dan wordt een `circle` eerst een `poly` van 8 punten. Nooit een ovaal.
- Gebieden in procenten: het model schaalt mee, de geschreven `coords` blijven gelijk.

| Instelling | Standaard | Gedrag |
|---|---|---|
| *Keep the proportions of the picture* | aan | alleen *width*; hoogte volgt. Uit: ook *height*. |
| *Areas move and scale with the picture* | aan | uit: coördinaten blijven staan; melding "The areas were not changed. Check that they still lie on the right parts."; een gebied buiten de afbeelding geeft een waarschuwing |
| *Change picture…* | — | keuze in de dialoog: *Scale the areas to the new picture* / *Keep them where they are* |

Elke schaalactie meldt wat er gebeurd is, inclusief het aantal cirkels dat een vrije vorm werd.

---

## 3. Rijen, sleutel en raster

| Deel | Bouw |
|---|---|
| Lijst | `<ol>` met een zichtbare kop als naam (`aria-labelledby`). |
| Goot | nummer (`aria-hidden`) + **vormknop** (`aria-haspopup="menu"`; naam "Shape of “Roots”: rectangle. Change shape"). Menu: `menuitemradio` per vorm, dan *Shape it on the picture (F2)* en *Exact coordinates…*. |
| Naam | `<input>` met `hotspot-label`; plaatshouder "Name this area (read to students who cannot see it)"; naam "Name of area 2". |
| Sleutel | hotspot: knop **Mark correct** met `aria-pressed`, naam "Mark correct, “Roots”" (vaste naam, E1). Niet getekend: de tekst "not drawn yet". |
| Penknop | "Shape “Roots” on the picture (F2)". |
| Menuknop | rijmenu (`Shift+F10`): Mark correct · Shape/Draw it on the picture · Exact coordinates… · Make it a … · Move up/down · Duplicate · Delete. `↓`/`↑`/`Home`/`End`; uitgeschakelde regels noemen de reden. |
| Toetsen in de naam | `Enter` volgende rij, in de laatste een nieuwe (nog niet getekende) rij · `↑`/`↓` vorige/volgende rij · `F2` · `Ctrl+Enter` · `Alt+Shift+↑/↓` · `Shift+F10` · `Backspace` in een lege naam van een niet-getekend gebied verwijdert de rij · `Esc` naar het atoom. |
| Parenraster | Native `<table>` met `<caption>` "Correct pairs", `th scope=col` en `th scope=row`, in elke cel één native checkbox met naam "Sun goes on Leaf" / "Seed connects with Root". Eén tabstop (roving `tabindex`), pijltjes verplaatsen, `Space` wisselt. Geen `role=grid` (3a E3). Graphic associate: driehoek (alleen cellen boven de diagonaal). |
| Voetregel | samenvatting · *Points per area…* (select point, position object; stap 4) · **Try it** · **Done**. |

Select point en position object hebben rijen **zonder naam**: `qti-area-map-entry` heeft geen label.
De rij toont de beschrijving van de vorm ("Circle around 520, 60 · radius 30 · correct point 520, 60").

---

## 4. Per interactie

### 4.1 Overzicht

| | Rijen | Sleutel | Extra op de afbeelding |
|---|---|---|---|
| **Hotspot** "Click areas on a picture" (info §5.68) | gebieden (`qti-hotspot-choice`) | *Mark correct* op de rij | juiste gebieden groen |
| **Select point** "Click a point on a picture" (§5.128) | juiste punten met elk hun gebied (`qti-area-map-entry`) | het punt dat de auteur zet (`T`, dubbelklik) | gebied gestippeld groen, punt als kruisje |
| **Graphic order** "Put areas of a picture in order" (§5.61) | gebieden, **in de juiste volgorde** | de volgorde van de rijen | nummer = plaats in de sleutel |
| **Graphic associate** "Connect areas of a picture" (§5.59) | gebieden (`qti-associable-hotspot`) | driehoeksraster | lijnen tussen juiste paren |
| **Graphic gap match** "Drag pictures onto a picture" (§5.60) | *Pictures and labels students drag* + *Drop areas* | raster stukken × gebieden | elk stuk op zijn juiste gebied |
| **Position object** "Place an object on a picture" (§5.107, §5.108) | objecten (elk een interactie) | het object op zijn plek | tolerantiering, kruisje op het punt |

### 4.2 Afleiding van de declaratie

De declaratie wordt nooit getypt. Ze volgt uit de soort en uit *How students answer*
(BIND-01..03, ADR 0020, ADR 0026 met correctie, ADR 0027 punt 2 en 4).

| Soort | `base-type` | `cardinality` | Grenzen die de editor schrijft | `qti-correct-response` |
|---|---|---|---|---|
| hotspot | identifier | `single` bij *One*; anders `multiple` | `max-choices` altijd (1, n of 0); `min-choices` als > 0 | de gemarkeerde gebieden |
| select point | point | `single` bij *One*; anders `multiple` | `max-choices` **altijd** (een nieuwe vraag: 1; de spec-default 0 wordt nooit stil gebruikt); `min-choices` als > 0 | de juiste punten van de eerste *k* rijen, *k* = 1 bij single, anders `max-choices` (0 = alle) |
| graphic order | identifier | `ordered` | *All areas*: niets. *Only some*: `min-choices` en `max-choices` (1 ≤ min ≤ max ≤ n, ORDER-01) | de rijen in volgorde; bij *Only some* de eerste `max-choices` rijen |
| graphic associate | pair | **altijd `multiple`** (ADR 0026 §1) | `max-associations` altijd; `min-associations` als > 0; `match-max` op elk gebied | de paren uit het raster |
| graphic gap match | directedPair | **altijd `multiple`** | `max-associations` **altijd expliciet**; `match-max` op elk stuk en elk gebied | paren *stuk gebied* |
| position object (per interactie) | point | `single` bij *Once*; anders `multiple` | `max-choices` altijd; `min-choices` als ≥ 1 (POS-01) | de plek van het object |

**`max-associations` volgt** zolang `maxSource = auto`:

- graphic associate: ⌊n/2⌋ (minstens 1) zolang elk gebied `match-max="1"` heeft. Krijgt een gebied
  een andere `match-max`, dan stopt het volgen en blijft de waarde staan.
- graphic gap match: de **som van de `match-max` van de gebieden**; is er één 0, dan 0 (onbeperkt).
  Standaard is `match-max="1"` op elk gebied en elk stuk, dus de som is het aantal gebieden.
- Typt de auteur zelf een waarde, dan `maxSource = author`. *Let it follow the areas again* zet het terug.

**`match-max` volgt de sleutel.** Vinkt de auteur een paar aan waardoor een stuk of gebied vaker
voorkomt dan zijn `match-max`, dan gaat `match-max` mee omhoog, met melding ("Roots can now be
used 2 times"), en daarna `max-associations` als die volgt. Verlaagt de auteur `match-max` later
onder wat de sleutel nodig heeft, dan is dat AUTH-11 (§6).

**Select point en position object** (ADR 0027 punt 4):

- `qti-area-mapping default-value="0" upper-bound="{k}"`, met per rij een entry `mapped-value="1"`.
  *k* is het aantal punten in `qti-correct-response` (1 bij single).
- Position object: één `circle`-entry `x,y,tol` rond de plek, `upper-bound="1"`.
- Response processing: `qti-map-response-point`. Staat er meer dan één interactie in het item, dan
  eigen regels die optellen (zoals 3a); anders het template `map_response_point`.
- Stap 4 voegt alleen waarden toe (`mapped-value`, `default-value`, grenzen, extra gebieden) aan
  dezelfde rijen.

Eén gebaar is één transactie (3a E5): interactie én declaratie wijzigen samen, en Ctrl+Z zet beide terug.

### 4.3 Properties per soort

Altijd dezelfde vier secties, plus *This area / This correct area / This picture / This object*
als er een rij gekozen is, en de tab *Accessibility*. De volledige lijst per attribuut staat in
[kaart.md](kaart.md). Hier alleen wat gedrag heeft.

| Veld | Soorten | Gedrag |
|---|---|---|
| *Students pick / click / place it*: One · Up to… · Any number | hotspot, select point, position object | *One*: max 1, single; vinkje *An answer is required* = `min-choices="1"`. *Up to*: bereik *at least / at most*; min boven max verhoogt max, met melding. *Any number*: max 0. |
| Tweede juiste gebied bij *One* | hotspot | geen stille vervanging: aanbod *Let students pick up to 2* / *No, replace the correct area* (3a) |
| *Students order*: All areas · Only some… | graphic order | *Only some*: *from – to*, begrensd op 1 … n; de help zegt "The first 3 rows of the list are the correct order" |
| *Pairs students may make* | associate, gap match | *at least / at most*, 0 = no limit; help zegt of het volgt |
| *Each picture* · *Each drop area* | gap match | snelkeuze voor `match-max` 1 of 0 op alle stukken resp. gebieden |
| *Only pairs with* | associate, gap match | vinkjes per partner = `match-group`; niets aangevinkt = alles mag |
| *Show only when* | gebieden, stukken | `template-identifier` + `show-hide`; de lijst van variabelen komt uit stap 6 |
| *Correct point* x, y | select point | met *Move the point inside* als het punt buiten zijn gebied ligt |
| *Correct place* x, y · *Close enough: within … px* | position object | gelijk aan slepen en `Shift`+pijltjes |
| *Holding point* | position object | *the middle of the object* (standaard: `center-point` wordt niet geschreven) of x / y |
| *Author label* | alle | `label`; de editor schrijft dan ook `tool-name` en `tool-version` op het item (LABEL-01) |
| *Reading order* | alle met gebieden | tab Accessibility, zie §5 |

Focus na een Properties-actie: het veld zelf, of het veld dat de actie noemt. Verdwijnt de knop
(*Mix the order*, *Move the point inside*), dan gaat de focus naar het bijbehorende veld, nooit naar `body`.

### 4.4 Try it

In place, zoals 3a §1.5: het object toont de kandidaatweergave, met *Check answer*, *Fill in the
correct answer*, *Start again* en *Back to editing* (`Esc`). In de bouw rendert de player; het
gedrag hieronder is het contract voor de schil eromheen.

| Soort | Antwoorden | Uitleg bij de score |
|---|---|---|
| hotspot | gebieden zijn knoppen (`aria-pressed`), in documentvolgorde | "Score 1 of 1 · correct." |
| select point | klik; of pijltjes + `Space` op de afbeelding | per punt "Point (515, 64) is inside correct area 1." / "…outside every correct area."; vinkje *Show what counts as correct* |
| graphic order | gebieden in volgorde aanklikken; nog eens = eruit | volgorde gelijk aan de sleutel |
| graphic associate | twee gebieden na elkaar | paren gelijk (ongericht) |
| graphic gap match | stuk kiezen, dan gebied; geen slepen nodig | paren gelijk |
| position object | klik; of pijltjes + `Space` | "… is 331 px from the correct place (allowed: 60)." |

- *As a screen reader hears it* (soorten met gebieden): de afbeelding maakt plaats voor de
  beschrijving en de lijst met namen in documentvolgorde.
- De score staat als tekst in het object en gaat één keer door de ene `role=status` (R6).
- Is er geen sleutel, dan zegt Try it dat ("No correct area is marked yet, so there is no score").

### 4.5 Wisselen van soort

Dialoog *What / After the change / Why* (ADR 0023 punt 4). Na de wissel gaat de focus naar de
eerste rij. Ctrl+Z zet alles terug.

| Van → naar | Gebieden | Sleutel | Grenzen, declaratie, volgorde |
|---|---|---|---|
| hotspot → graphic order | blijven | vervalt; de rijvolgorde wordt de sleutel ("check it") | min/max vervallen; ordered; `order = position` |
| hotspot → graphic associate | blijven, elk `match-max="1"` | vervalt | pair, multiple; `max-associations` ⌊n/2⌋ |
| hotspot → select point | **juiste** gebieden worden scoringsgebieden met `interior()` als juist punt; de rest vervalt met zijn namen | — | *Students pick* blijft als *Students click*; point |
| graphic order → hotspot / graphic associate | blijven | vervalt | hotspot: One, single |
| graphic associate → hotspot / graphic order | blijven; `match-*` vervalt | vervalt | — |
| van of naar graphic gap match, position object; select point → iets | niet mogelijk, met reden in de dialoog | — | — |

---

## 5. Schrijfvolgorde en AUTH-10 (ADR 0027 punt 1)

De volgorde van `qti-hotspot-choice` / `qti-associable-hotspot` in het item is de tabvolgorde van
de kandidaat en bepaalt wie wint bij overlap (HOT-01). De instelling staat op de tab
**Accessibility › Reading order**.

| Waarde | Schrijfvolgorde | Standaard voor |
|---|---|---|
| *As listed* | de rijen op het vel | hotspot, graphic associate, graphic gap match |
| *By position* | positiesortering (hieronder) | graphic order |
| *Own order* | een vaste lijst; alleen zichtbaar na *Mix the order*; met `↑`-knoppen per regel | — |

*Whole picture* (`default`) wordt in elke stand als laatste geschreven (HOT-01).

**Positiesortering** (vast en herhaalbaar):

1. Neem van elk gebied het midden (omhullende rechthoek; vrije vorm: gemiddelde van de punten).
2. Sorteer op y, dan x, dan rijnummer.
3. Loop de lijst af en maak rijen van de afbeelding: een gebied hoort bij de lopende rij als zijn y
   hoogstens *tol* groter is dan de y van het eerste gebied van die rij. *tol* = de helft van de
   gemiddelde hoogte van de gebieden, minstens 10 px.
4. Binnen een rij: op x, dan rijnummer.

De sortering wordt bij elke schrijf- en controleactie opnieuw berekend; er is geen opgeslagen kopie.

Bij hotspot, graphic associate en graphic gap match zet `Alt+Shift+↑/↓` de instelling op *As
listed* (met melding), want daar ís de rijvolgorde de leesvolgorde. Bij **graphic order** is de
rijvolgorde de sleutel en verandert `Alt+Shift+↑/↓` de instelling niet.

**AUTH-10** (graphic order): de sleutel is gelijk aan het begin van de schrijfvolgorde, bij een
sleutel van minstens twee gebieden.

- **Live**: op het moment dat het waar wordt, hangt de melding achter de lopende statusmelding:
  "Warning: students who use the keyboard or a screen reader now meet the areas in the correct
  order. Open Accessibility and choose Mix the order." Eén keer per keer dat het waar wordt.
- **Voetregel**: "the keyboard order gives the answer away". **Problems**: waarschuwing met `AUTH-10`;
  `F8` gaat naar *Mix the order* op de tab Accessibility.
- **Mix the order**: schrijft een vaste gemengde volgorde (rijen 2, 4, 6, … en dan 1, 3, 5, …) en
  zet de instelling op *Own order*. Die volgorde begint nooit met het eerste gebied van de sleutel.
- **Keep it**: de auteur wil het zo (de plaat toont de volgorde zelf). De waarschuwing verdwijnt
  voor dit item; *Warn me again* zet haar terug. Het blijft een waarschuwing (ADR 0022).

Afwijking van de jurytekst: daar zet *Mix the order* de instelling op *As listed*. Bij graphic order
is "as listed" de sleutel zelf. Daarom is er de derde stand *Own order*.

---

## 6. Regels en hoe de UI ze toont

Voorkomen gaat voor tonen. Wat overblijft, staat in Problems met de regel-id, als vlag op het kader
en in de voetregel; `F8` zet de focus op het veld dat het oplost.

| Regel | Ernst | Voorkomen | Tonen |
|---|---|---|---|
| **ALT-01** afbeelding niet beschreven | error | De plaatjesdialoog, *Add picture…* en *Add object…* sluiten niet zonder beschrijving. Er is **geen "decoratief"**: "Students answer on it, so it is never only decoration." *Look › Description* weigert leegmaken. | Stukken en het object die je in de invoegdialoog aanvinkt, beginnen zonder beschrijving: plaatshouder "Describe this picture" in de rij + error tot ze beschreven zijn. Schrijft `alt=""` + `data-qte-needs-description="true"`. Blokkeert export, niet opslaan (ADR 0013). |
| **AUTH-09** gebied zonder naam | warning | De naam is het eerste veld van de rij, met een plaatshouder in waarschuwingskleur. | Per gebied een regel; teller in de voetregel ("2 without a name") en op Accessibility ("2 of 3 areas described"). `F8` → de naam. |
| **AUTH-10** volgorde verraadt het antwoord | warning | Standaard *By position*. | §5: live, voetregel, Problems, *Mix the order* / *Keep it*. |
| **AUTH-11** sleutel niet haalbaar | error | Gekoppelde grenzen; `match-max` en `max-associations` volgen de sleutel; bij *One* het aanbod in plaats van een tweede juist gebied; select point schrijft hoogstens `max-choices` punten. | Alleen als de auteur een grens zelf lager zet dan de sleutel: "… has 3 correct pairs, but students may make only 2. No student can give the correct answer." `F8` → het grensveld. |
| **HOT-01** `default` alleen als laatste, niet bij gap match | error | *Whole picture* gaat vanzelf naar het einde, kan niet omhoog (melding met reden) en wordt in elke leesvolgorde als laatste geschreven. Bij graphic gap match staat de keuze uit, met reden. Een tweede *Whole picture* wordt geweigerd. | Kan niet ontstaan. Bij openen van een bestand met een fout: error + *Move it to the end*. |
| **COORDS-01** `coords` past bij `shape` | error | De vorm bepaalt de velden; `poly` houdt ≥ 3 punten en sluit zichzelf; `default` schrijft vast `0,0,100%,100%`; alleen gehele getallen of hele procenten. | Kan niet ontstaan. Ovaal: waarschuwing "outdated" in *This area*, met de vormkeuze ernaast. |
| **POS-01** `min-choices` ≥ 1 als het er staat | error | *An answer is required* / *at least*: 0 wordt niet geschreven, anders ≥ 1. | Kan niet ontstaan. |
| AUTH-01 geen sleutel · AUTH-03 order met één gebied · AUTH-04 één gebied (hint) · AUTH-02 leeg tekstlabel | warning / hint | — | Problems en voetregel |
| Niet getekend (editorregel) | error | Tekenen vult eerst de niet-getekende rij. | "… is not drawn yet. It is saved as a placeholder in the middle of the picture; export is blocked until you draw it." Voor model-validatie: zie §8 punt 1. |
| Juist punt buiten zijn gebied (editorregel) | warning | Het punt beweegt mee met het gebied; bij een nieuwe vorm is het `interior()`. | Melding tijdens het verplaatsen; Problems; *Move the point inside*. |
| Gebied onbereikbaar onder een hoger gebied · gebied buiten de afbeelding (editorregels) | warning | Slepen en pijltjes blijven binnen de afbeelding. | Problems. |
| LABEL-01 | error | `label` schrijft altijd `tool-name` + `tool-version` mee. | Kan niet ontstaan. |
| BIND-01..03, MINMAX-01..03, ORDER-01, ID-01 | error | Afgeleide declaratie; gekoppelde bereiken; identifier- en naamvelden weigeren dubbele of ongeldige namen (ook `SCORE`). | Kan niet ontstaan. |

---

## 7. Per instelling de XML

Notatie: alleen wat de instelling toevoegt of verandert. Attributen met hun standaardwaarde worden
niet geschreven, behalve waar hieronder "altijd" staat.

### 7.1 Afbeelding en gebieden (alle soorten)

| Instelling | XML |
|---|---|
| *Stored as: Picture* | `<img src="images/plant.png" alt="…" width="600" height="380"/>` direct na de prompt |
| *Stored as: Picture with versions per screen* | `<picture><source srcset="…" type="…"/><img …/></picture>` |
| *Stored as: Object (outdated)* | `<object data="…" type="…" width="600" height="380">beschrijving</object>` |
| Beschrijving ontbreekt (alleen stukken/object na invoegen, of import) | `alt="" data-qte-needs-description="true"` |
| Rechthoek 190,140 – 412,216 | `shape="rect" coords="190,140,412,216"` |
| Cirkel om 300,104, straal 34 | `shape="circle" coords="300,104,34"` |
| Vrije vorm met 3 punten | `shape="poly" coords="530,260,600,260,600,320,530,260"` |
| *Whole picture* | `shape="default" coords="0,0,100%,100%"`, laatste gebied |
| *Measured in: Percent* | `coords="32%,37%,69%,57%"`; cirkel `coords="51%,47%,10%"` |
| Naam "Roots" | `hotspot-label="Roots"`; leeg: attribuut weg |
| *Show only when: shown only when SHOW_EXTRA names it* | `template-identifier="SHOW_EXTRA" show-hide="show"` (+ de templatedeclaratie uit stap 6) |
| *…hidden when…* | `template-identifier="SHOW_EXTRA" show-hide="hide"` |
| Nog niet getekend | `shape="rect"` met de plaatshouder-coördinaten + `data-qte-not-drawn="true"` |
| *Author label* | `label="…"` op de interactie + `tool-name="QTI Editor" tool-version="…"` op `qti-assessment-item` |
| *Look*: selected areas dark/light · hide until selected · pictures to drag above/below/left/right | `class="qti-selections-dark"` · `qti-unselected-hidden` · `qti-choices-top` (enz.) |

### 7.2 Hotspot

```xml
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier">
  <qti-correct-response><qti-value>A3</qti-value></qti-correct-response>
</qti-response-declaration>
…
<qti-hotspot-interaction response-identifier="RESPONSE" max-choices="1">
  <qti-prompt>Click the part of the plant that takes in water.</qti-prompt>
  <img src="images/plant.svg" alt="…" width="600" height="380"/>
  <qti-hotspot-choice identifier="A1" shape="circle" coords="300,104,34" hotspot-label="Flower"/>
  <qti-hotspot-choice identifier="A2" shape="rect" coords="190,140,412,216" hotspot-label="Leaves"/>
  <qti-hotspot-choice identifier="A3" shape="rect" coords="236,266,366,356" hotspot-label="Roots"/>
</qti-hotspot-interaction>
```

| Instelling | XML |
|---|---|
| *One* | `max-choices="1"`, declaratie single |
| *One* + *An answer is required* | `min-choices="1"` |
| *Up to 3, at least 1* | `max-choices="3" min-choices="1"`, multiple |
| *Any number* | `max-choices="0"`, multiple |
| *Message: too few / too many* | `data-min-selections-message` / `data-max-selections-message` |

### 7.3 Select point

```xml
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="point">
  <qti-correct-response><qti-value>520 60</qti-value></qti-correct-response>
  <qti-area-mapping default-value="0" upper-bound="1">
    <qti-area-map-entry shape="circle" coords="520,60,30" mapped-value="1"/>
  </qti-area-mapping>
</qti-response-declaration>
…
<qti-select-point-interaction response-identifier="RESPONSE" max-choices="1">
  <qti-prompt>Click where the light comes from.</qti-prompt>
  <img …/>
</qti-select-point-interaction>
```

| Instelling | XML |
|---|---|
| *Up to 2*, twee rijen | `max-choices="2"`, multiple, twee `qti-value`, `upper-bound="2"` |
| *Up to 2*, drie rijen | drie entries, maar **twee** `qti-value` (de eerste twee rijen) |
| *Any number* | `max-choices="0"`, alle punten, `upper-bound` = aantal rijen |
| Nog geen rij | geen `qti-correct-response`, geen `qti-area-mapping`, geen RP-regel |

### 7.4 Graphic order

Rijen op het vel: Seed (A2), Seed with a root (A4), Seedling (A1), Plant (A3). Op de afbeelding
staan ze van links naar rechts als A1, A2, A3, A4.

```xml
<qti-response-declaration identifier="RESPONSE" cardinality="ordered" base-type="identifier">
  <qti-correct-response><qti-value>A2</qti-value><qti-value>A4</qti-value><qti-value>A1</qti-value><qti-value>A3</qti-value></qti-correct-response>
</qti-response-declaration>
…
<qti-graphic-order-interaction response-identifier="RESPONSE">
  <qti-prompt>…</qti-prompt><img …/>
  <qti-hotspot-choice identifier="A1" …/>  <!-- By position: leesvolgorde, niet de sleutel -->
  <qti-hotspot-choice identifier="A2" …/>
  <qti-hotspot-choice identifier="A3" …/>
  <qti-hotspot-choice identifier="A4" …/>
</qti-graphic-order-interaction>
```

| Instelling | XML |
|---|---|
| *All areas* | geen `min-choices`/`max-choices` |
| *Only some: from 2 to 3* | `min-choices="2" max-choices="3"`; sleutel = de eerste 3 rijen |
| *Reading order: As listed* | gebieden in rijvolgorde (= sleutel → AUTH-10) |
| *Mix the order* | gebieden als A4, A3, A2, A1-achtige vaste menging (rijen 2, 4, 1, 3) |
| *Keep it* | `data-qte-keep-order="true"` op de interactie |

### 7.5 Graphic associate

```xml
<qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="pair">
  <qti-correct-response><qti-value>A2 A4</qti-value></qti-correct-response>
</qti-response-declaration>
…
<qti-graphic-associate-interaction response-identifier="RESPONSE" max-associations="2">
  <qti-prompt>…</qti-prompt><img …/>
  <qti-associable-hotspot identifier="A1" match-max="1" shape="rect" coords="…" hotspot-label="…"/>
  …
</qti-graphic-associate-interaction>
```

| Instelling | XML |
|---|---|
| 4 gebieden, niets gezet | `max-associations="2"` (⌊4/2⌋), elk `match-max="1"`, multiple |
| *at least 1* | `min-associations="1"` |
| *This area › Can be used: at most 2, at least 1* | `match-max="2" match-min="1"` op dat gebied; `max-associations` volgt niet meer |
| *Only pairs with* A3, A4 | `match-group="A3 A4"` |

### 7.6 Graphic gap match

```xml
<qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="directedPair">
  <qti-correct-response><qti-value>P1 A1</qti-value><qti-value>P2 A2</qti-value><qti-value>P3 A3</qti-value></qti-correct-response>
</qti-response-declaration>
…
<qti-graphic-gap-match-interaction response-identifier="RESPONSE" max-associations="3">
  <qti-prompt>…</qti-prompt><img …/>
  <qti-gap-img identifier="P1" match-max="1"><img src="images/sun.svg" alt="Sun" width="48" height="48"/></qti-gap-img>
  <qti-gap-img identifier="P2" match-max="1">…</qti-gap-img>
  <qti-gap-text identifier="P3" match-max="1">CO₂</qti-gap-text>
  <qti-associable-hotspot identifier="A1" match-max="1" shape="rect" coords="…" hotspot-label="Top of the leaf"/>
  …
</qti-graphic-gap-match-interaction>
```

| Instelling | XML |
|---|---|
| 3 gebieden, niets gezet | `max-associations="3"`; elk gebied en elk stuk `match-max="1"` |
| één gebied *at most 2* | `match-max="2"` op dat gebied; `max-associations="4"` (som) |
| *Each drop area: takes any number* | `match-max="0"` op elk gebied; `max-associations="0"` |
| *Each picture: can be used any number of times* | `match-max="0"` op elk stuk |
| *This picture › Spoken label* · *Starts at top 10, left 20* | `object-label="Sun" top="10" left="20"` op `qti-gap-img` |
| *Only pairs with* | `match-group="…"` op het stuk of het gebied |
| *Width of the pictures box* | `data-choices-container-width="200"` |
| Berichten | `data-min-selections-message` / `data-max-selections-message` |

### 7.7 Position object

```xml
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="point">
  <qti-correct-response><qti-value>146 152</qti-value></qti-correct-response>
  <qti-area-mapping default-value="0" upper-bound="1">
    <qti-area-map-entry shape="circle" coords="146,152,60" mapped-value="1"/>
  </qti-area-mapping>
</qti-response-declaration>
…
<qti-position-object-stage>
  <img src="images/room.svg" alt="…" width="600" height="340"/>
  <qti-position-object-interaction response-identifier="RESPONSE" max-choices="1">
    <img src="images/potplant.svg" alt="Plant in a pot" width="60" height="80"/>
  </qti-position-object-interaction>
</qti-position-object-stage>
```

| Instelling | XML |
|---|---|
| *Once* | `max-choices="1"`, single |
| *Up to 2, at least 1* | `max-choices="2" min-choices="1"`, multiple |
| *Holding point: the middle* | geen `center-point` |
| *Holding point: x 30, y 80* | `center-point="30 80"` |
| *Close enough: within 40 px* | `coords="146,152,40"` |
| Tweede object (*Add object…*) | een tweede `qti-position-object-interaction` in dezelfde stage, met een eigen declaratie |
| Object nog niet geplaatst | declaratie zonder `qti-correct-response` en zonder `qti-area-mapping` |

---

## 8. Open punten voor andere teamleden

1. **model-validatie**: "nog niet getekend" en "juist punt buiten zijn gebied" zijn editorregels
   zonder id in de catalogus. Voorstel: twee AUTH-regels (error resp. warning), en
   `data-qte-not-drawn` / `data-qte-keep-order` opnemen bij de editor-eigen `data-qte-*`-attributen.
2. **spec-analist**: `upper-bound` bij `multiple` staat hier op het aantal geschreven juiste punten.
   Zo is de standaardscore bij select point 1 per geraakt gebied, terwijl de andere soorten 1 per
   interactie geven. Stap 4 moet kiezen.
3. **spec-analist**: scoringsgebieden van select point zijn altijd pixels. De XSD staat procenten
   toe; de respons is in pixels.
4. **stap 6**: de lijst onder *Show only when* toont nu één voorbeeldvariabele (`SHOW_EXTRA`).
5. **toegankelijkheid**: het objecttype in de schermlezer-spike (§1); de pen is alleen met axe en
   toetsenbordscripts getest.

## 9. Waar het prototype afwijkt van deze spec

- Het object is een `div` met velden, geen ProseMirror-node-view.
- `placed` en `keepOrder` leven alleen in het geheugen; `data-qte-not-drawn` en
  `data-qte-keep-order` worden nog niet geschreven.
- Undo is één stap diep.
- *Try it* is nagebouwd, niet de echte renderer.
- Er is één voorbeeld-templatevariabele; *From disk…* en de menu's van de schil zijn niet gebouwd.
- De afbeeldingen zijn in het prototype getekende SVG's; de XML verwijst naar `images/*.svg`.

## 10. Hoe getest (prototype)

Scripts in [bron/](bron/README.md), Playwright, headless Chromium en WebKit, 1320 × 1100.

| Script | Wat | Uitkomst (beide engines) |
|---|---|---|
| `test-adr0027.mjs` | 61 controles op de punten van ADR 0027 en jury.md: één `role=status`, menu-toetsen, radio-focus, geen "decoratief", tussenstand zonder tekeningen, eerste sleep tekent, AUTH-10 live / Mix / Keep, positiesortering, *Only some*, `T`, punt buiten gebied, concave vorm, `1`–`9`, Snap, Zoom, schalen (aan, uit, vrije proporties), `max-associations` als som, `match-group`, `template-identifier`/`show-hide`, `label` + `tool-name`, AUTH-11, tellers, model-C-toetsen (Enter, Esc ×3, Done) | alles goed, 0× focus op `body` |
| `test-paths-keyboard.mjs` | de zes paden van de brief + Try it, alleen toetsenbord (863 aanslagen) | alle paden afgevinkt, 0× `body` |
| `test-paths-mixed.mjs` | dezelfde paden met muis en toetsenbord, undo, soort wisselen, `F8` | goed, 0× `body` |
| `test-mouse.mjs` | dubbelklik, hoek voor hoek, sluiten op het eerste punt, gebied en punt slepen, middenpunt | goed |
| `test-rare-options.mjs` | *Whole picture*, ovaal, procenten, `picture`/`object`, grenzen, puntentabel, tweede object, `object-label`, `top`/`left`, `center-point` | goed |
| `test-axe.mjs` | axe-core 4.14 op 25 toestanden | geen overtredingen |

De XML van elf eindtoestanden (waaronder "zes soorten ingevoegd, niets getekend") is geldig volgens
`spec/tools/validate.mjs` (libxml2) en `validate-xerces.mjs`.

**Niet getest:** echte schermlezer, Firefox, aanraakbediening, donker thema en contrastthema's, en
docenten. De toegankelijkheidsboom is niet via CDP bekeken (vlak.md §5.5).

### 10.1 Eisen aan de tests in de bouw (CI)

- De controles van `test-adr0027.mjs` en de zes paden als Playwright-tests in Chromium en WebKit,
  met "focus nooit op `body`" na elke toets en na elke muisklik op de afbeelding.
- Eenheidstests voor `hit`, `interior`, `scaleAll`, de positiesortering en de coords-serialisatie
  per vorm en eenheid (inclusief afronden op hele procenten).
- UI-tot-XML: elke rij van §7 als testgeval (instelling → verwachte XML), plus XSD-validatie in
  beide validators, ook van de tussenstand direct na invoegen.
- Round-trip: de officiële voorbeelden met grafische interacties openen en opslaan zonder verschil,
  inclusief `object` als achtergrond, `ellipse` en ontbrekende `max-associations` (ADR 0026).
- Toegankelijkheidsboom (CDP) van het atoom, de rijen, het raster en de afbeelding; axe op alle toestanden.
