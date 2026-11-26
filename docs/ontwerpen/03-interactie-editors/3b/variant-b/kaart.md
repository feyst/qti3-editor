# Variant B (stap 3b) — kaart: waar zit elk attribuut en kind-element

Prototype: [index.html](index.html). Rationale: [rationale.md](rationale.md). Volledigheid volgt
[spec-brief.md](../../spec-brief.md), familie 3, en de gemeenschappelijke onderdelen daarboven.

## Leeswijzer: de 3a-anatomie, in een fotobewerker naast het vel

Een grafische vraag is op het vel **één object** (schermlezermodel C uit
[vlak.md §5.1](../../../02-item-documentvlak/definitief/vlak.md)): tabje, prompt, de afbeelding met
genummerde gebieden, een korte legenda, en een voetregel met de samenvatting en één knop.
**Enter** (of dubbelklik, of *Edit picture and areas*) opent de **picture editor**. Die staat
buiten de bewerkbare tekst, op de plek van het vel, en Esc of *Done* zet de focus terug op het
object.

| Deel (3a) | Waar in 3b | Wat erin zit |
|---|---|---|
| **Tabje** | boven het object op het vel; kop van de picture editor | soort ("Hotspot question"), vlag bij problemen |
| **Rijen** | de **legenda** rechts van de afbeelding: één rij per gebied | **goot** = nummer + vormicoon; **tekst** = beschrijving (`hotspot-label`); **sleutel** = *Mark correct* / *Position n* / aantal paren; menu `⋯` (Shift+F10) |
| **Voetregel** | onder de picture editor en onder het object op het vel | samenvatting in één zin, de logische volgende stap, *Try it* (in de kop) |
| **Properties** | rechts, vaste volgorde | 1 *How students answer* · 2 *Correct answer* · 3 *Look* · **Picture** · *This area* / *This label* (als er één gekozen is) · 4 *Answer variable and more*; tab *Accessibility* |
| **Menu's** | Shift+F10 op een rij; *More shapes*; galerij | rij: Mark correct, Move up/down, Coordinates…, Delete |

Nieuw ten opzichte van 3a: de sectie **Picture** (achtergrond, beschrijving, formaat, eenheden) en
de **tekengereedschappen** boven de afbeelding. Beide zijn er omdat een grafische interactie dat
echt vraagt (zie rationale).

*QTI names* (werkbalk) zet onder elk veld de attribuutnaam; Alt+Q vindt elk veld op gewone en
QTI-naam (zoals in 3a, niet opnieuw gebouwd). "Stap 4" betekent: de plek ligt vast (*Scoring…*),
het scherm wordt daar ontworpen.

## Gemeenschappelijk (alle interacties van familie 3)

| Spec | Waar |
|---|---|
| Invoegen | *Insert question › On a picture* (zes soorten met één regel uitleg), of: **selecteer een afbeelding op het vel › Make it a question ▾** (contextgroep, Enter op de afbeelding, of Properties). De afbeelding en haar beschrijving gaan dan mee de interactie in. |
| `response-identifier` (BIND-01) | *Answer variable and more › Answer name*; automatisch `RESPONSE_n`, uniek gecontroleerd |
| `qti-response-declaration` base-type/cardinality (BIND-02/03) | **Afgeleid.** *Stored as* zegt het in gewone taal ("RESPONSE_3: a set of placements, label → area"), met *QTI names* de termen. Graphic gap match altijd `multiple`; graphic order altijd `ordered`. |
| `qti-prompt` | Veld *Question* bovenaan de picture editor (eigen kleine editor, zelfde opmaak en formules als het vel; geen interacties erin, NEST-01). Op het vel staat hij als eerste regel van het object. Niet bij position object (bestaat daar niet). |
| `id`, `class`, `lang`, `dir`, `label`, `xml:base`, `data-catalog-idref`, `data-*` | *Answer variable and more › ID, Data attributes*; *Look › Other classes*; taal zoals in stap 2 |
| `role`, `aria-*`, `data-qti-suppress-tts`, `data-ssml` | Tab *Accessibility* (met *All ARIA attributes (46)…*) |
| `aria-keyshorts` op `qti-hotspot-choice`/`qti-associable-hotspot` | Niet aangeboden, wel bewaard (ADR 0011) |
| `data-min-selections-message`, `data-max-selections-message` | *Answer variable and more › Message: too few / too many*. Bij hotspot en graphic gap match XSD-attributen; bij de andere soorten staat erbij dat het een vrij `data-` attribuut wordt. |
| Juiste antwoord, punten | *Correct answer* (zie per soort) met *Points: Scoring… (step 4)*. Standaard 1 punt bij volledig juist; bij punten 1 per geaccepteerd gebied. |
| Probeer dit object | *Try it* (kop van de picture editor, contextgroep, Ctrl+Shift+F2 op het object of in de editor): *Check answer*, *Fill in the correct answer*, *Reset*, *Back to editing* / Esc |
| Soort wisselen | *Change question type…* (Properties-kop, contextgroep). Dialoog *What / After the change / Why*; Ctrl+Z draait terug. Werkend tussen hotspot, graphic order en graphic associate; choice is een schets; de overige met "not possible" en reden. |

### De achtergrond (afbeelding)

| Spec | Waar |
|---|---|
| `img` / `picture` / `object` (achtergrond, direct na de prompt) | Kiezen bij invoegen: dialoog *Picture for the question* met de **Media** uit het pakket en *From this computer…* (wordt naar Media gekopieerd). Later *Properties › Picture › File: Change…*. *Embed as*: **Picture (img, recommended)** / *Picture with alternatives (picture)* / *Object (old)*. |
| `alt` (ALT-01) | **Verplicht in de dialoog**: *Insert* weigert zonder beschrijving en zet de focus op het veld. Een vraagafbeelding is nooit decoratief, dus die keuze ontbreekt hier. Hint: "Describe what the picture shows, not the answer." Later in *Picture › Description* en in de tab *Accessibility*. Komt de afbeelding zonder beschrijving binnen (plakken, import), dan `alt=""` + `data-qte-needs-description` en een error die export blokkeert (ADR 0013, vlak §12). Bij `object` wordt de beschrijving de terugvalinhoud. |
| `src` / `data`, `type` | *Picture › File* (pakketpad `images/…`) |
| `width`, `height` (formaat en schaal) | *Picture › Size* W/H; bij invoegen met *Keep proportions* en "Original size". **When resizing: Areas move and scale with the picture** (standaard aan): de editor rekent de coördinaten om, omdat QTI dat zelf niet doet (spec-brief: "gebieden verschuiven niet mee"). Uit = de gebieden blijven staan, met melding. |
| `picture › source` (`srcset`, `type`) | *Embed as › Picture with alternatives*; de bronnen in Structure |

### Gebieden (`qti-hotspot-choice`, `qti-associable-hotspot`)

| Spec | Waar |
|---|---|
| Gebied tekenen | Gereedschap boven de afbeelding: *Select* (V), *Rectangle* (R), *Circle* (C), *Polygon* (P), *More shapes ›* *Ellipse* / *Whole picture*. Muis: slepen (rechthoek, cirkel); klikken per punt, klik op het eerste punt of dubbelklik sluit (veelhoek). Na het tekenen terug naar *Select*, zoals Word. |
| Tekenen **met het toetsenbord** (WCAG 2.5.7, 2.1.1) | Focus op de afbeelding (`role=application`, beschrijving van de toetsen). In een tekengereedschap verschijnt een **dradenkruis**: pijlen verplaatsen met de stap (standaard 10 px), Shift+pijl 1 px. **Enter** zet een punt (rechthoek: hoek 1 en 2; cirkel: middelpunt en rand; veelhoek: elk punt), **Shift+Enter** sluit de veelhoek (≥ 3 punten), **Backspace** haalt het laatste punt weg, Esc breekt af. De coördinaten staan live rechts in de gereedschapsbalk; elk punt meldt zich via `role=status`. |
| Gebied kiezen | Klik; **1–9** op de afbeelding; of de rij in de legenda (focus in de rij kiest het gebied) |
| Verplaatsen / nudge | Slepen; **pijlen** (stap), **Shift+pijlen** (1 px) |
| Formaat | Grepen (rechthoek hoek, cirkel straal); **Alt+pijlen** |
| Punten toevoegen/verwijderen (veelhoek) | **Enter** op een gekozen veelhoek = punten bewerken: **[ ]** vorig/volgend punt, pijlen verplaatsen het, **Insert** (of +) voegt een punt toe na het huidige, **Delete** haalt het weg (minimaal 3), Esc stopt. In Properties: de **puntentabel** met + en × per punt. Slepen van een hoekpunt met de muis. |
| `shape` | *This area › Shape* (Rectangle, Circle, Polygon, Ellipse (old), Whole picture). Wisselen past de nieuwe vorm in hetzelfde kader. Vormicoon in de goot. |
| `coords` (COORDS-01) | **Exacte velden** in *This area*: Left/Top/Right/Bottom; Centre x/y + Radius; Centre + twee stralen; puntentabel. Met *QTI names* ook de letterlijke `coords`. De editor schrijft het juiste aantal waarden, sluit een veelhoek door het eerste punt te herhalen, en rondt af op gehele getallen. |
| Percentages vs pixels | *Picture › Store positions in: Pixels / Percent of the picture*. Intern altijd pixels; bij schrijven omgerekend (cirkelstraal op de kleinste zijde, zoals de spec zegt). De uitlezing in de gereedschapsbalk toont beide. |
| `shape="default"` (ADR 0011, HOT-01) | *More shapes › Whole picture* of *Whole picture* onder de legenda. Altijd de **laatste** rij; *Move up* is uitgeschakeld met reden. Geschreven als `0,0,100%,100%`. Bij graphic gap match uitgeschakeld met de reden (HOT-01). |
| Ellipse (verouderd) | *More shapes › Ellipse*, met "Old shape; some players ignore it" en een waarschuwing (COORDS-01) in Problems. Bij lezen bewaard. |
| Volgorde van de gebieden (tabvolgorde, overlap) | **De volgorde van de legenda** = documentvolgorde = de volgorde waarin toetsenbordleerlingen de gebieden bereiken; bij overlap wint de eerste. Uitgelegd boven de legenda. Verplaatsen met **Alt+Shift+↑/↓** of het rijmenu. Overlap verschijnt als *Note* in Problems ("where they overlap, area 1 wins"). |
| `hotspot-label` | **De tekst van de legendarij** ("Describe area 2"), gespiegeld in *This area › Description* en *Accessibility*. Ontbreekt hij, dan een gele rand en een waarschuwing (voorstel AREA-LABEL). **F2** op een gekozen gebied springt naar het veld (zoals hernoemen in Verkenner). |
| Hover-label | QTI heeft geen apart attribuut. De legenda zegt eerlijk: de beschrijving is wat een schermlezer zegt "and what many players show on hover". |
| `identifier` (ID-01) | Verborgen; *This area › Identifier* (uniek, geldig, hernoemen werkt door in sleutel en paren). Met *QTI names* zichtbaar. Nieuw: `AREA_n`. |
| `template-identifier`, `show-hide` (SHOW-01) | *This area › Show only when* (stap 6) |
| `match-max` (verplicht), `match-min` | *This area › Can be used … times* (0 = no limit) en *At least*; nieuw `match-max="1"`. Min en max bewegen samen (MINMAX-03). |
| `match-group` | *This area › Only with* |
| Toevoegen/verwijderen | Tekenen; *Add area* (start de rechthoek); Delete op de afbeelding; rijmenu *Delete area*. Ctrl+Z draait alles terug. |

## Per interactie

### Hotspot (`qti-hotspot-interaction`)

| Spec | Waar |
|---|---|
| `qti-hotspot-choice+` | Legendarijen |
| Juist antwoord | **Mark correct** op de rij (`aria-pressed`, naam "Mark correct, area 2"); **Ctrl+Enter (⌘↩)** in de rij én op de afbeelding met een gekozen gebied; vinkjes in *Correct answer* ("Same as Mark correct in the legend"). Een tweede juist gebied bij *One area* vraagt: *Let students pick up to 2* / *Replace the correct area* (3a). |
| `max-choices` (1), cardinality | *How students answer › Students pick: One area / Up to… / Any number* (BIND-03) |
| `min-choices` | Bereik *at least / at most* bij *Up to…* (MINMAX-01, gekoppeld) |
| `qti-selections-dark|light` | *Look › Chosen areas look: Player default / Dark / Light* |
| `qti-unselected-hidden` | *Look › Outlines: Hide areas until a student chooses one* |

### Select point (`qti-select-point-interaction`)

| Spec | Waar |
|---|---|
| Juist antwoord (`point`, `x y`) | Gereedschap **Correct point** (T): klik, of dradenkruis + Enter. Elk punt krijgt direct een **geaccepteerd gebied** (cirkel r 12) eromheen. *Correct answer › Point n: x, y* voor exacte waarden. |
| Tolerantiegebied = `qti-area-mapping` / `qti-area-map-entry` (`shape`, `coords`, `mapped-value`), `default-value` | Het geaccepteerde gebied is een gewone rij in de legenda (*Where the answer counts*), met dezelfde vormen, grepen, Alt+pijlen en puntentabel; *Accepted area as polygon* tekent een eigen vorm. `mapped-value` 1 per gebied, `default-value` 0; de waarden zelf in *Scoring… (step 4)* (open punt 4 van de spec-brief: één tekenfunctie voor 3b en stap 4). |
| De gebieden niet aan de kandidaat tonen | Gestippeld groen in de editor; in *Try it* pas zichtbaar na *Check answer*; label "the areas are never shown to students". |
| `max-choices` (default 0!) | *Students mark: One point / Up to… / Any number*. **Start op One point** (`max-choices="1"`, single), met de uitleg dat QTI's eigen default "any number" is. Een tweede correct punt bij *One point* vraagt: *Let students mark up to 2* / *Keep one: any of these areas counts*. |
| `min-choices` | Bereik bij *Up to…* |
| Response processing | Eigen regel met `qti-map-response-point` (meerdere interacties in één item); bij één interactie kan `map_response_point` (stap 4). |

### Graphic order (`qti-graphic-order-interaction`)

| Spec | Waar |
|---|---|
| Juist antwoord (ordered) | **Position n** op de rij: Ctrl+Enter (of de knop) op de gebieden **in de juiste volgorde** geeft 1, 2, 3, 4; nogmaals haalt de positie weg en de rest schuift op. *Correct answer* toont de lijst. **Bewust niet** "volgorde van de rijen = sleutel" zoals bij order in 3a: hier is de rijvolgorde de tabvolgorde, en die zou het antwoord verraden. |
| Tabvolgorde ≠ antwoord | Waarschuwing in de legenda én Problems (voorstel ORDER-TAB) als ze gelijk zijn, met de knop **Use reading order (top to bottom)**: sorteert de legenda, de sleutel blijft. |
| `min-choices`, `max-choices` (ORDER-01) | *Students order: All areas / Some of them*; bij *Some* een bereik begrensd op 1…aantal gebieden |
| < 2 gebieden | Waarschuwing AUTH-03 |
| `qti-selections-*` | *Look* |

### Graphic associate (`qti-graphic-associate-interaction`) — schets

| Spec | Waar |
|---|---|
| `qti-associable-hotspot+` | Legendarijen (de goot toont het aantal paren) |
| Juist antwoord (`pair`, ongericht) | **Parenraster onder de legenda**: gebieden × gebieden, alleen de bovenste driehoek (A–B = B–A); native checkboxen, pijltjes + Spatie, één tabstop (3a). |
| `max-associations` (1), `min-associations` | *Students make up to N pairs* (volgt het aantal juiste paren tot de auteur het zelf instelt) en *At least* |
| `match-max` (verplicht), `match-min`, `match-group` | *This area* |
| Demo | *Demo › Sketch: connect areas* |

### Graphic gap match (`qti-graphic-gap-match-interaction`)

| Spec | Waar |
|---|---|
| `qti-gap-img` (één `img`/`picture`/`object`) | **Labels students place** onder de legenda: *Add picture labels…* opent de mediadialoog met **meervoudige keuze** en per afbeelding een verplichte beschrijving (`alt`). Rij: letter, miniatuur, beschrijving. |
| `qti-gap-text` | *Add a text label* (rij met tekstveld) |
| `match-max` (verplicht), `match-min`, `match-group`, `identifier`, `template-identifier`, `show-hide` | *This label* (via `⋯` op de labelrij) |
| `object-label`, `top`, `left` | *This label › Player label* en *Start position: top / left* |
| `qti-associable-hotspot+` | Legendarijen; **geen** *Whole picture* (HOT-01, uitgeschakeld met reden) |
| Juist antwoord (`directedPair` label → gebied, altijd multiple) | **Raster Correct placements** (labels × gebieden), pijltjes + Spatie; na *Add labels* staat de focus in het raster. |
| `max-associations` (default 1) | *Students place up to N labels*: **volgt het aantal gebieden** tot de auteur het zelf instelt (analoog aan ADR 0020 §2, want de default 1 laat maar één label plaatsen). Zakt het onder het aantal sleutelparen: error VAL-01. |
| `min-associations` | *At least* |
| `qti-choices-top|bottom|left|right` | *Look › Labels: Default / Above / Below / Left / Right* |
| `data-choices-container-width` | *Look › Label tray width* |
| `qti-selections-*`, `qti-unselected-hidden` | *Look* |

### Position object (`qti-position-object-stage` + `qti-position-object-interaction`)

| Spec | Waar |
|---|---|
| Stage + achtergrond | Invoegen vraagt in één dialoog de **achtergrond** én het **object students move** (met beschrijving). Op het vel: de afbeelding, daaronder "Object students place: [miniatuur] Lighthouse". De stage is een blok (nooit in een `p`), zoals elk object op het vel. |
| Het te verplaatsen `img` | *Object students place* in de legenda (miniatuur + beschrijving); bestand en maat in *Picture › Object* |
| `center-point` | *Picture › Point that counts: Middle / Bottom middle / Custom (x, y)*. Standaard **Bottom middle** voor een voorwerp dat ergens "staat" (vuurtoren, boom); *Middle* schrijft geen attribuut (spec-default). |
| Juist antwoord (`point`) + area mapping | Als select point: *Correct point* (T) + geaccepteerd gebied; het object moet met zijn *point that counts* erin vallen. |
| `max-choices` (1), `min-choices` (POS-01) | *Students place it: Once / Up to… / Any number of times*; *At least* leeg of ≥ 1 (lager wordt geweigerd met reden). |
| Meerdere interacties op één stage | **Schets/niet gebouwd**: *Add another object* op dezelfde stage, elk met eigen antwoordnaam; de legenda krijgt dan een rij per object. |

## Toegankelijkheid van het resultaat (kandidaat)

| Onderwerp | Waar |
|---|---|
| Label per gebied | Legendarij = `hotspot-label`; teller "3 of 3 areas described" in *Accessibility*; waarschuwing per ontbrekend label |
| Beschrijving van de achtergrond | Verplicht bij invoegen (ALT-01), "not the answer" |
| Labels verraden het antwoord niet | Hint in *Accessibility* bij graphic order ("grey cloud with rain", niet "step 3"); ORDER-TAB voor de tabvolgorde |
| Niet-visuele weg | Hotspot/order/associate/gap match: de beschrijvingen in legendavolgorde. **Select point en position object** hebben in QTI geen tekstroute; *Accessibility* zegt dat, en biedt *Add a long description…* (`aria-describedby`) en *Make a click-areas version…* (alternatieve versie via catalog/PNP, stap 7). |

## Toegankelijke bediening voor de auteur

| Taak | Muis | Toetsenbord |
|---|---|---|
| Object openen | dubbelklik, *Edit picture and areas* | Tab of Esc naar het object, Enter |
| Gebied tekenen | slepen / klikken | R/C/P, pijlen, Enter, Shift+Enter |
| Gebied kiezen, beschrijven | klik, rij | 1–9, F2, of Tab naar de legenda |
| Verplaatsen, formaat, punten | slepen, grepen | pijlen, Alt+pijlen, Enter + [ ] Insert Delete; velden in Properties |
| Juist antwoord | *Mark correct*, *Position*, raster | Ctrl+Enter (⌘↩), raster met pijlen + Spatie |
| Tabvolgorde | rijmenu | Alt+Shift+↑/↓ |
| Proberen | *Try it* | Ctrl+Shift+F2; gebieden zijn tabstops; punten met dradenkruis + Enter |
| Terug | *Done* | Esc (eerst tekenen/punten afbreken, dan de editor sluiten) |

## Validatieregels: voorkomen of tonen

| Regel | Hoe |
|---|---|
| COORDS-01 | Voorkomen: coördinaten komen uit tekenen of getypte velden per vorm; veelhoek ≥ 3 punten en gesloten bij schrijven; `default` = `0,0,100%,100%`. Getoond: ellips (waarschuwing), gebied buiten de afbeelding. |
| HOT-01 | Voorkomen: *Whole picture* altijd laatste en niet verplaatsbaar; bij graphic gap match niet aangeboden. |
| BIND-02/03 | Voorkomen: base-type/cardinality afgeleid; select point start op 1 punt; gap match altijd multiple. |
| MINMAX-01/02/03, ORDER-01, POS-01 | Voorkomen: gekoppelde bereiken, begrensd op het aantal gebieden, POS-01 weigert < 1. |
| ID-01 | Voorkomen: identifier-veld valideert uniek en geldig. |
| ALT-01 | Voorkomen bij invoegen; getoond als error na plakken/import. |
| AUTH-01, AUTH-03 | Getoond in Problems en de voetregel. |
| VAL-01 | Getoond: meer sleutelparen dan *Students place up to*; meer geaccepteerde gebieden dan punten die de leerling mag zetten. |
| Voorstellen (nieuw) | **AREA-LABEL** (gebied zonder `hotspot-label`, warning) en **ORDER-TAB** (tabvolgorde = juiste volgorde bij graphic order, warning). Ter beoordeling door de spec-analist. |
