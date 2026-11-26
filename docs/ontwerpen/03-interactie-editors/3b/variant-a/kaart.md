# Variant A (stap 3b) — kaart: waar zit elk attribuut en kind-element

Prototype: [index.html](index.html). Rationale: [rationale.md](rationale.md).
Patroon: ADR 0023 en `../../definitief/` (3a). Spec-kant: `../../spec-brief.md`, familie 3.
UI-teksten staan hier in het Engels zoals in het prototype; in de bouw worden het i18n-sleutels.

## Leeswijzer: de 3a-anatomie op een plaatje

| Deel | Waar | Wat erin zit |
|---|---|---|
| **Tabje** | boven het kader | soort in gewone taal ("Click areas on a picture"); vlag bij een probleem |
| **Prompt** | eerste regel | als in 3a. Position object heeft geen prompt (spec): daar staat "write the instruction in the text above" |
| **Gereedschapsregel** | boven het plaatje | *Add an area: Rectangle · Circle · Polygon · Whole picture* · *Change picture…* (bij select point: *Add a correct area*; bij position object: *Object to place…*) |
| **Plaatje** | op het vel | de achtergrond met de gebieden erover; één tabstop (`role=application`); eronder één regel met wat er geselecteerd is en welke toetsen werken |
| **Rijen** | onder het plaatje | **de gebiedenlijst**: goot (vorm + nummer) · **naam** (`hotspot-label`, direct bewerkbaar) · sleutel (*Mark correct*) en de coördinaten in het klein |
| **Sleutel-extra** | onder de rijen | graphic order: lijst *Correct order*; graphic associate en graphic gap match: het raster uit 3a |
| **Voetregel** | onder | samenvatting, toevoegknoppen, *Try it* |
| **Properties** | rechts | *How students answer* · *Correct answer* · *Look* (met het plaatje) · *This area / This correct area / This object* · *Answer variable and more*; tab *Accessibility* |

## Gemeenschappelijk (alle grafische interacties)

| Spec | Waar |
|---|---|
| Achtergrond `img` (`src`, `alt`, `width`, `height`) | Bij invoegen eerst de dialoog **Choose the picture students answer on**: uit het pakket of *From disk*, **Description** (verplicht; de dialoog sluit niet zonder, ALT-01), *Size on the page* (proporties blijven). Later: *Change picture…* (gereedschapsregel, contextgroep, objectmenu, *Look*), *Look › Description*, *Look › Size*. |
| `picture` (met `source`s) | *Change picture… › Picture with alternatives…* (bronnen per schermbreedte; niet in het prototype). Bij lezen getoond en bewaard. |
| `object` (verouderd) | Niet aangeboden. Bij lezen getoond en bewaard, met *Convert to picture* in *Look* (niet in het prototype). |
| ALT-01 (nog niet beschreven) | Fout met vlag; ontstaat alleen bij plakken/import, want de dialoog eist een beschrijving. Schrijft `alt=""` + `data-qte-needs-description="true"`. |
| Schaal | *Look › Size*; **Areas move and scale with the picture** (standaard aan; uit = coördinaten blijven staan). Ook in *Change picture…*. |
| Pixels of procenten (`coords`, COORDS-01) | *Look › Coordinates in: Pixels / Percent*. Intern altijd pixels; *Percent* schrijft hele procenten. |
| `qti-prompt` | Prompt op het vel (niet bij position object) |
| `response-identifier`, declaratie (BIND-01..03) | *Answer variable and more › Answer name*, *Answer storage* in gewone taal ("RESPONSE keeps one point on the picture (x y)") |
| `id`, `class`, `lang`, `data-*`, `aria-*` | Als in 3a: *Answer variable and more*, *Look › Other classes*, tab *Accessibility* |
| Leesvolgorde = documentvolgorde van de gebieden | Tab *Accessibility › Reading order: By position / As listed*. *By position* (standaard): van boven naar beneden, van links naar rechts. Alt+Shift+↑/↓ op een rij zet hem op *As listed*. Een gebied *Whole picture* staat altijd onderaan (HOT-01). |
| Try it | *Try it* (voetregel, Ctrl+Shift+F2): de leerlingweergave van alleen dit object, met *Check answer*, *Fill in the correct answer* en de score |
| Soort wisselen | *Change question type…*: hotspot ↔ graphic order ↔ graphic associate ↔ graphic gap match, select point → hotspot; tabel *What / After the change / Why* |

## Gebieden (`qti-hotspot-choice`, `qti-associable-hotspot`)

| Spec | Waar |
|---|---|
| `shape` rect / circle / poly | *Add an area* (rechthoek en cirkel verschijnen midden op het plaatje, geselecteerd); polygoon: tekenen met klikken of met het kruisje en Spatie. *This area › Shape* zet een vorm om (de omtrek blijft). |
| `shape` default | *Whole picture*. Schrijft `coords="0,0,100%,100%"` (ADR 0011). Altijd het laatste gebied (HOT-01); één per interactie; **uitgeschakeld** in graphic gap match met reden (HOT-01). |
| `shape` ellipse | Niet aan te maken (verouderd). Bij lezen getoond, met waarschuwing (COORDS-01) en *Shape: Circle / Polygon* om om te zetten. |
| `coords` | Op het plaatje: slepen (muis) of pijltjes (1 px, Shift 10 px); grootte: hoekhandvat / straalhandvat of Alt+pijltjes; polygoonpunten: handvat slepen, of **P** → [ ] kiezen, pijltjes, Insert, Delete. Exact: *This area › Position* (left/top/right/bottom; centre x/y/radius; een rij per punt). Polygonen worden met het eerste punt herhaald geschreven. |
| `hotspot-label` (AUTH-09) | **De naam in de rij** ("Name this area (students hear it)"); ook *This area › Name*. Zonder naam: waarschuwing "Area without a name". |
| `identifier` (ID-01) | *This area › Identifier*; met *QTI names* in de goot |
| `template-identifier`, `show-hide` | *This area › Show only when* (stap 6) |
| `match-max` (verplicht), `match-min`, `match-group` (associable) | *How students answer › Each area takes: one … / any number* en per gebied *This area › Can be used / Must be used / Only with* |
| Volgorde | De rijvolgorde = leesvolgorde (zie boven) |
| Verwijderen | Delete op het geselecteerde gebied, of het gebiedsmenu (Shift+F10). Het **laatste gebied** kan niet weg (de interactie eist er één); Ctrl+Z zet een verwijderd gebied terug. |

## Hotspot (`qti-hotspot-interaction`) — "Click areas on a picture"

| Spec | Waar |
|---|---|
| Juist antwoord | **Mark correct** op de rij; **Ctrl+Enter (⌘↩)** in de naam of op het plaatje met het gebied geselecteerd; vinkjes in *Correct answer*. Juiste gebieden zijn groen op het plaatje. |
| `max-choices`, `min-choices` (BIND-03, MINMAX-01) | *How students answer › Students pick: One area / Up to… / Any number* + bereik. Een tweede juist gebied bij *One area*: dezelfde vraag als 3a ("Let students pick up to 2" / "No, replace the correct area"); bij een zelf gezet maximum geweigerd. |
| `qti-selections-dark` / `-light` | *Look › Chosen areas look* |
| `qti-unselected-hidden` | *Look › Hide areas until chosen* |
| `data-min/max-selections-message` | *Answer variable and more › Message: too few / too many* |

## Select point (`qti-select-point-interaction`) — "Click a point on a picture"

| Spec | Waar |
|---|---|
| Geen gebieden in de interactie | Klopt: de gebieden die je tekent zijn **Correct areas**, groen gestippeld, met de zin "not shown to students" |
| Juist antwoord: area mapping (raakt stap 4) | Elk correct gebied wordt een `qti-area-map-entry` (`mapped-value="1"`); `qti-area-mapping default-value="0" upper-bound="1"`. `qti-correct-response` = het middelpunt van gebied 1 (voor "toon de oplossing"). Punten per gebied: *Scoring…* (stap 4). |
| `max-choices` (default 0!), `min-choices` | *Students click: One point / Up to… / Any number*. Nieuw object begint op **One point** (`max-choices="1"`, single); de spec-default 0 staat erbij. |
| Try it | Klik of pijltjes + Spatie zet een punt; uitslag "Point at 240, 160: outside every correct area. Score 0 of 1" / "inside correct area 1. Score 1 of 1" |

## Graphic order (`qti-graphic-order-interaction`) — "Put areas in order"

| Spec | Waar |
|---|---|
| Juist antwoord (ordered) | Lijst **Correct order** onder de gebieden (`listbox`); Alt+Shift+↑/↓ verplaatst. Op het plaatje staan de juiste posities als nummers. Nieuwe gebieden komen achteraan in de juiste volgorde. |
| Leesvolgorde ≠ sleutel (AUTH-10) | De gebiedenlijst (leesvolgorde) staat los van *Correct order*. Zijn ze gelijk: waarschuwing "reading order gives the answer away". |
| `min-choices`, `max-choices` (ORDER-01) | *Students order: All areas / Only some…* (from–to); de sleutel is dan de eerste *max* in *Correct order* (AUTH-11) |
| `qti-default-value` | *Answer variable and more › Starting order…* |

## Graphic associate (`qti-graphic-associate-interaction`) — "Connect areas"

| Spec | Waar |
|---|---|
| Juist antwoord (pair) | **Correct pairs**: het driehoeksraster uit 3a met de gebiedsnamen |
| `max-associations`, `min-associations` (MINMAX-02) | *Pairs students may make*; volgt ⌊gebieden / 2⌋ tot de auteur het zet of ergens `match-max` ≠ 1 kiest; respons altijd multiple (zoals associate, ADR 0026 §1) |
| `match-max`/`match-min`/`match-group` | zie Gebieden |

## Graphic gap match (`qti-graphic-gap-match-interaction`) — "Drag pictures onto a picture"

| Spec | Waar |
|---|---|
| `qti-gap-img` (`identifier`, `match-max`, één `img`) | **+ Picture…** (voetregel): dezelfde plaatjesdialoog, beschrijving verplicht (ALT-01). Chip met miniatuur en bewerkbare beschrijving. |
| `qti-gap-img` `object-label`, `top`, `left`, `match-min`, `match-group`, `template-identifier`, `show-hide` | *This picture* in Properties (niet in het prototype) |
| `qti-gap-text` | **+ Label**; chip met bewerkbare tekst |
| Nooit leeg (XSD: minstens één keuze en één gebied) | Begint met één gebied en één leeg label (waarschuwing). Het laatste label/plaatje en het laatste gebied kunnen niet weg (`aria-disabled` met reden). |
| Juist antwoord (directedPair, altijd multiple) | **Correct places**: raster plaatjes/labels × gebieden ("The sun goes on Sky") |
| `max-associations` (ADR 0026 §3) | Volgt het aantal gebieden (één plaatje per gebied) tot de auteur het zet of een gebied meer dan één plaatje laat nemen; **altijd geschreven** |
| `match-max` op plaatjes / gebieden | *A picture can be placed more than once*; *Each area takes: one picture / any number* |
| Geen `default`-gebied (HOT-01) | *Whole picture* uitgeschakeld met reden; wisselen naar graphic gap match is "not possible" als er een is |
| `qti-choices-top/bottom/left/right`, `qti-selections-*`, `qti-unselected-hidden` | *Look* |
| `data-min/max-selections-message`, `data-choices-container-width` | *Answer variable and more* |

## Position object (`qti-position-object-stage` + `qti-position-object-interaction`) — "Place objects on a picture"

| Spec | Waar |
|---|---|
| Stage met achtergrond | Eerste dialoog: "the picture objects are placed on" |
| Interactie met de te plaatsen afbeelding | Tweede dialoog: "the object students place" (beschrijving verplicht). Meer objecten: **+ Object…**. Elk object is een eigen rij, een eigen interactie en een eigen answer name. |
| Juist antwoord | Per object een **correct place**: een groen gebied op de stage (standaard een cirkel), met het object als schaduw erin. Als bij select point: `qti-area-mapping` + middelpunt als `qti-correct-response`. |
| `max-choices` (1), `min-choices` (POS-01) | *This object › Students place it: once / up to n / any number*, *At least* (leeg of ≥ 1) |
| `center-point` | *This object › Anchor point: Middle of the object / Custom…* |
| Geen prompt | De instructie staat in de tekst erboven |
| Try it | Kies het object, klik of pijltjes + Spatie plaatst het; uitslag per object "inside / outside its correct place" |

## Regels: voorkomen of tonen

| Regel | Voorkomen | In Problems |
|---|---|---|
| ALT-01 | De dialoog sluit niet zonder beschrijving | Error bij geplakte/geïmporteerde plaatjes |
| AUTH-09 | De naam staat als eerste veld in de rij | Warning "Area without a name" |
| AUTH-10 | *Correct order* staat los van de leesvolgorde | Warning als ze gelijk zijn |
| AUTH-01 | — | Warning "No correct answer" |
| HOT-01 | *Whole picture* altijd onderaan; uitgeschakeld in graphic gap match | — |
| COORDS-01 | Vormen ontstaan alleen geldig; polygoon pas dicht bij 3 punten; eerste punt herhaald bij schrijven | Warning bij een ingelezen ellips |
| BIND-02/03, MINMAX-01..03, ORDER-01, POS-01 | Afgeleid en gekoppeld zoals in 3a | — |
| AUTH-11 (sleutel past niet binnen de grenzen, ADR 0026) | Vraag of weigering bij Mark correct; een gebied of plaatje dat vaker juist is krijgt een hogere match-max en het maximum gaat mee | **Error** met rode vlag, alleen als de auteur een grens zelf verlaagt |
