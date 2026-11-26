# Grafische interacties (stap 3b, definitief) — kaart: waar zit elk attribuut en kind-element

Prototype: [index.html](index.html) · bouwspec: [grafisch.md](grafisch.md) · besluit:
[ADR 0027](../../../besluiten/0027-grafische-interacties.md). Bron voor volledigheid:
`../../spec-brief.md`, familie 3, plus "Wat elke interactie gemeen heeft".

## Leeswijzer: de anatomie van ADR 0023, met één toevoeging

| Deel | Waar | Wat erin zit |
|---|---|---|
| **Tabje** | boven het kader | soort ("Click areas on a picture"); bij proberen "Trying as a student" |
| **Prompt** | eerste regel van het object | `qti-prompt` (niet bij position object) |
| **Afbeelding met de pen** *(toevoeging)* | onder de prompt | de achtergrond met alle getekende gebieden, genummerd zoals de rijen. Eén tabstop. Daaronder de **penregel**: penpositie, een zin die zegt wat de volgende toets doet, *Step*, *Snap to step*, *Grid*, *Zoom*. |
| **Rijen** | onder de afbeelding | per gebied: **goot** (nummer + vormknop), **naam**, **sleutel** (*Mark correct*), penknop (F2), menu (Shift+F10) |
| **Parenraster** | onder de rijen | alleen bij *connect* en *drag pictures* |
| **Voetregel** | onderaan | samenvatting in één zin · *Try it* · *Done* |
| **Properties** | rechts | 1 *How students answer* · 2 *Correct answer* · 3 *Look* · (*This area* / *This correct area* / *This picture* / *This object*) · 4 *Answer variable and more*; tab *Accessibility* |
| **Problems** | onder het vel | elke regel met de regel-id (ALT-01, AUTH-09, …); `F8` gaat naar het veld dat het oplost |

*QTI names* (werkbalk) zet onder elk veld de attribuutnaam. Alt+Q (schil) vindt elk veld ook op de
QTI-naam. "Stap 4/6/7" betekent: de plek ligt vast, het scherm wordt daar ontworpen.

## De pen: gebieden tekenen en bewerken

Er zijn geen tekengereedschappen. Je zet punten; het aantal punten bepaalt de vorm.

| Wat | Muis | Toetsenbord | Zonder de afbeelding |
|---|---|---|---|
| Rechthoek (`rect`) | slepen | pijltjes, `Space`, pijltjes, `Space`, `Enter` (2 punten) | *This area*: Left, Top, Right, Bottom |
| Cirkel (`circle`) | dubbelklik | `Space`, `Enter` (1 punt) | Centre x, Centre y, Radius |
| Vrije vorm (`poly`) | hoek voor hoek klikken; dubbelklik of klik op het eerste punt sluit | `Space` per hoek, `Enter` (3 of meer). `Backspace` neemt het laatste punt terug. | puntentabel: x en y per punt, `+`, `−` |
| Hele afbeelding (`default`) | vormknop in de goot › *Whole picture* | hetzelfde menu | *This area › Shape* |
| Ovaal (`ellipse`, verouderd) | vormknop › *Oval (outdated)* | idem | Centre x/y, Half width, Half height |
| Vorm achteraf wisselen | vormknop, of rijmenu › *Make it a …* | idem | *This area › Shape*; de plek blijft |
| Verplaatsen | gebied slepen | `F2` in de naam (of `1`–`9` op de afbeelding), dan pijltjes; `Ctrl`/⌘ = 1 pixel | coördinaten typen |
| Formaat | hoekpunt slepen | `Shift`+pijltjes (rechthoek, cirkel, ovaal) | coördinaten typen |
| Punt verplaatsen | punt slepen | `Page Down`/`Page Up` kiest een punt, pijltjes verplaatsen het, `Home` = het hele gebied | x/y in de tabel |
| Punt toevoegen / verwijderen (`poly`) | klik op het gestippelde middenpunt van een zijde | `Insert` (of `+`); `Delete` | `+` / `−` in de tabel |
| Gebied kiezen op de afbeelding | klik | `1`–`9` | de rij |
| Juist punt zetten (select point, position object) | dubbelklik; ronde greep slepen | `T` | *Correct point* / *Correct place* x, y |
| Pen bewegen | — | pijltjes = één stap (*Step*: 20, 10, 5, 1 px), `Shift` = vijf stappen, `Ctrl`/⌘ = 1 pixel | — |
| Op het raster zetten | *Snap to step* | altijd (de pen loopt in stappen) | — |
| Vergroten | *Zoom* 100 / 150 / 200 % | idem; het beeld schuift mee met de pen | — |
| Van naam naar vorm en terug | klik | `F2` (ook de penknop en het rijmenu); `Enter`, `F2` of `Esc` terug | — |
| Terug | — | `Esc`: tekenen afbreken → punt loslaten → naar de rij → naar het object. *Done* in de voetregel. | — |

- Elke handeling meldt zich via de ene `role=status`: "Point 2 at 410, 380. Enter makes a rectangle."
- **Naam eerst of vorm eerst, allebei kan.** `Enter` in de laatste naam maakt een rij die nog niet
  getekend is ("not drawn yet"). Wat je daarna tekent, wordt die rij. Teken je zonder open rij, dan
  komt er een rij bij en staat de cursor in de naam.
- **Er verschijnt geen gebied in het midden**, behalve de plaatshouder van een nieuwe vraag. Die
  vangt geen muis: de eerste sleep tekent.
- **Slepen is nergens de enige weg** (WCAG 2.5.7).

## Gemeenschappelijk (alle grafische interacties)

| Spec | Waar |
|---|---|
| Achtergrond: `img` / `picture` / `object` | Invoegen opent *Insert: … › Picture*: kiezen uit het pakket of *From disk…*. Later: *Look › Picture › File › Change…*, objectmenu, contextgroep. *Look › Stored as*: Picture (`img`) / Picture with versions per screen (`picture`) / Object (outdated). |
| `alt` (ALT-01) | Verplicht in de dialoog: *Description*. **Geen "decoratief"**: "Students answer on it, so it is never only decoration." Later: *Look › Description* (weigert leegmaken). |
| `width`, `height` | Dialoog: *Width*. *Look › Size*: width; *Keep the proportions of the picture* (aan: hoogte volgt; uit: ook height). |
| Gebieden bij een andere maat | *Look › Areas move and scale with the picture* (standaard aan), met melding. *Change picture…*: *Scale the areas to the new picture* / *Keep them where they are*. Bij vrije proporties wordt een cirkel een vrije vorm. |
| `coords` in pixels of procenten | Per gebied: *This area › Measured in: Pixels / Percent*. Standaard: *Look › New areas use*. Hele procenten. |
| `shape`, `coords` (COORDS-01) | De pen en *This area*. `poly` herhaalt het eerste punt; `default` schrijft `0,0,100%,100%` (ADR 0011). |
| `hotspot-label` (AUTH-09) | **De naam in de rij**; ook *This area › Name*. Teller op *Accessibility*: "2 of 3 areas described". |
| Volgorde van de gebieden in het item = tabvolgorde; bij overlap wint het eerste (HOT-01) | **Accessibility › Reading order**: *By position* / *As listed* (/ *Own order* na *Mix the order*). Standaard *As listed*; bij graphic order *By position*. *Whole picture* altijd als laatste. `Alt+Shift+↑/↓` verplaatst de rij en zet (behalve bij graphic order) de stand op *As listed*. |
| `identifier` van een gebied (ID-01) | *This area › Identifier*; hernoemen werkt door in sleutel, paren, groepen en leesvolgorde |
| `template-identifier`, `show-hide` | *This area* / *This picture › Show only when*: always shown / shown only when … / hidden when … (variabelen uit stap 6) |
| `response-identifier` (BIND-01) | *Answer variable and more › Answer name* |
| Declaratie (BIND-02/03) | **Afgeleid.** *Answer variable and more › Answer storage*, met de QTI-waarden eronder. *Open the answer variable in Structure*. |
| `qti-prompt` | Eerste regel; `Enter` gaat naar de eerste rij (geen rijen: naar de afbeelding) |
| `label` (LABEL-01) | *Answer variable and more › Author label*; de editor schrijft dan `tool-name` en `tool-version` op het item |
| `id`, `class`, `data-*`, `lang`, `dir`, `xml:base`, `data-catalog-idref` | *Answer variable and more › ID, Data attributes*; *Look › Other classes › All classes…*; taal zoals in stap 2 |
| `role`, `aria-*`, `data-qti-suppress-tts`, `data-ssml` | Tab *Accessibility › For the whole question* |
| `aria-keyshorts` op de lege gebiedselementen | Niet aangeboden, wel bewaard (ADR 0011) |
| Juiste antwoord, punten, mapping, RP | *Correct answer* + *Points: Scoring… (step 4)* |
| Proberen | *Try it* in de voetregel, `Ctrl+Shift+F2`, objectmenu, contextgroep |
| Soort wisselen | *Change question type…*: dialoog *What / After the change / Why*; Ctrl+Z zet terug |

## Per interactie

### Hotspot — "Click areas on a picture" (`qti-hotspot-interaction`)

| Spec | Waar |
|---|---|
| `qti-hotspot-choice` | Een rij + een gebied |
| `max-choices`, `min-choices`, cardinality | *How students answer › Students pick*: One / Up to… / Any number; bij *One* het vinkje *An answer is required* |
| Juist antwoord | **Mark correct** in de rij (`Ctrl+Enter` / ⌘↩, ook op de afbeelding). Ook als vinkjes in *Correct answer*. |
| Tweede juiste gebied bij *One* | Aanbod: *Let students pick up to 2* / *No, replace the correct area* |
| `data-min/max-selections-message` | *Answer variable and more › Message: too few / too many* |
| `qti-selections-dark|light`, `qti-unselected-hidden` | *Look › Selected areas*, *Hide areas until they are selected* |

### Select point — "Click a point on a picture" (`qti-select-point-interaction`)

| Spec | Waar |
|---|---|
| Juist antwoord: `qti-correct-response` (point) | **Het punt dat de auteur zet**: dubbelklik of `T`. Een kruisje op de afbeelding; *This correct area › Correct point* x, y. |
| Acceptatiegebied: `qti-area-map-entry` (`shape`, `coords`, `mapped-value`) | Standaard een cirkel (straal 30) om het punt; elke rij is één entry met 1 punt. Een rechthoek of vrije vorm tekenen kan ook: het punt komt dan binnen het gebied te liggen. Altijd pixels. |
| Punt buiten zijn gebied | Melding tijdens het verplaatsen, waarschuwing in Problems, knop *Move the point inside* |
| `qti-area-mapping` `default-value`, `upper-bound` | Geschreven als 0 en het aantal juiste punten; wijzigen in stap 4 |
| `max-choices` (default 0!), `min-choices` | *Students click*: One / Up to… / Any number. Nieuw: **One**, geschreven als `max-choices="1"`. Er worden hoogstens `max-choices` juiste punten geschreven. |
| Andere `mapped-value`, `lower-bound`, extra gebieden | *Points per area…* en *Scoring… (step 4)*; dezelfde pen |
| Geen niet-visuele weg | *Accessibility*: uitleg + *Alternative for this question…* en *Make a click-areas version…* (stap 7) |

### Graphic order — "Put areas of a picture in order" (`qti-graphic-order-interaction`)

| Spec | Waar |
|---|---|
| Juist antwoord (ordered) | **De volgorde van de rijen** (`Alt+Shift+↑/↓`); het nummer is de plaats in de sleutel |
| Volgorde in het item | *Accessibility › Reading order*, standaard *By position* |
| AUTH-10 (volgorde verraadt het antwoord) | Live in de statusmelding, in de voetregel en in Problems. *Accessibility*: **Mix the order** (vaste gemengde volgorde, stand *Own order*) of **Keep it**. |
| `min-choices`, `max-choices` (ORDER-01) | *Students order*: All areas / Only some… (*from – to*); de eerste *max* rijen zijn dan de sleutel |

### Graphic associate — "Connect areas of a picture" (`qti-graphic-associate-interaction`)

| Spec | Waar |
|---|---|
| `qti-associable-hotspot` | Rij + gebied |
| Juist antwoord (pair) | Driehoekig **parenraster** *Correct pairs*: pijltjes + `Space`; lijnen op de afbeelding |
| `max-associations`, `min-associations` | *Pairs students may make*; volgt de helft van het aantal gebieden tot de auteur het zet; *Let it follow the areas again*. Altijd multiple. |
| `match-max`, `match-min` | *This area › Can be used: at most / at least*; `match-max` gaat mee met de sleutel |
| `match-group` | *This area › Only pairs with*: vinkjes per ander gebied |

### Graphic gap match — "Drag pictures onto a picture" (`qti-graphic-gap-match-interaction`)

| Spec | Waar |
|---|---|
| `qti-gap-img` | Invoegdialoog *Pictures students drag* en *Add picture…*. Rijen: miniatuur + beschrijving (`alt`, ALT-01). |
| `qti-gap-text` | *Add text label*; ook de start als er geen afbeelding gekozen is |
| `qti-associable-hotspot` | Rijen *Drop areas* + de pen. *Whole picture* is uitgeschakeld met reden (HOT-01). |
| Juist antwoord (directedPair) | **Parenraster**: stukken × gebieden; elk stuk staat op zijn gebied op de afbeelding |
| `max-associations` | *Pairs students may make*; volgt de som van wat de gebieden kunnen nemen (0 als er één onbeperkt is); altijd geschreven |
| `match-max`, `match-min` | *Each picture: can be used once / any number of times*; *Each drop area: takes one picture / any number*; per stuk in *This picture*, per gebied in *This area*. Standaard 1. |
| `match-group` | *This picture* / *This area › Only pairs with* |
| `object-label` · `top`, `left` | *This picture › Spoken label* · *Starts at* |
| `identifier`, `template-identifier`, `show-hide` van een stuk | *This picture* |
| `data-min/max-selections-message`, `data-choices-container-width` | *Answer variable and more* |
| `qti-choices-*`, `qti-selections-*`, `qti-unselected-hidden` | *Look* |

### Position object — "Place an object on a picture" (`qti-position-object-stage` + `qti-position-object-interaction`)

| Spec | Waar |
|---|---|
| Stage met achtergrond | Het object zelf; geen prompt |
| `qti-position-object-interaction` + afbeelding | Een rij per object: miniatuur + beschrijving. *Add object…* voegt een tweede interactie toe. |
| Juist antwoord (point) | **Het object op zijn plek**: slepen, `F2` + pijltjes, of `T` op de afbeelding. *Correct answer › Correct place* x, y. |
| `qti-area-mapping` (tolerantie) | De gestippelde ring: `Shift`+pijltjes, of *Close enough: within … px*; `upper-bound="1"` |
| `max-choices`, `min-choices` (POS-01) | *Students place it*: Once / Up to… / Any number |
| `center-point` | *This object › Holding point*: the middle of the object (niet geschreven) of x / y |
| Eigen declaratie per interactie | *This object › Answer name* |
| Geen niet-visuele weg | zoals select point |

## Toegankelijkheid van het resultaat

| Wat | Waar |
|---|---|
| Naam per gebied (AUTH-09) | De rij; teller in de voetregel en op *Accessibility* |
| Wat een leerling zonder beeld krijgt | *Accessibility › Students who cannot see the picture*: de beschrijving en de namen in de leesvolgorde |
| Leesvolgorde | *Accessibility › Reading order* |
| Zelf zo beantwoorden | *Try it › As a screen reader hears it* |
| Hint bij beschrijvingen | "Describe what the picture shows, not the answer." |
| Alternatieve inhoud, uitspraak | *Accessibility* → stap 7 |

## Try it

*Check answer*, *Fill in the correct answer*, *Start again*, *Back to editing* (Esc). Per soort:
gebieden als knoppen (hotspot, order, associate), stuk kiezen en dan gebied (gap match), klik of
pijltjes + `Space` (select point, position object). Bij punten zegt de uitslag "inside correct area
1" / "outside every correct area" / "331 px from the correct place (allowed: 60)"; *Show what counts
as correct* toont de gebieden.

## Regels: voorkomen of tonen

Zie [grafisch.md §6](grafisch.md) voor de volledige tabel (ALT-01, AUTH-09, AUTH-10, AUTH-11,
HOT-01, COORDS-01, POS-01 en de editorregels).
