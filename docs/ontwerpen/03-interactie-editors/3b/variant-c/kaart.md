# Variant C (stap 3b) — kaart: waar zit elk attribuut en kind-element

Prototype: [index.html](index.html). Rationale: [rationale.md](rationale.md).
Bron voor volledigheid: `../../spec-brief.md`, familie 3, plus "Wat elke interactie gemeen heeft".

## Leeswijzer: de anatomie van ADR 0023, met één toevoeging

| Deel | Waar | Wat erin zit |
|---|---|---|
| **Tabje** | boven het kader | soort ("Click areas on a picture"), en bij proberen "Trying as a student" |
| **Prompt** | eerste regel van het object | `qti-prompt` (niet bij position object) |
| **Afbeelding met de pen** *(toevoeging)* | onder de prompt | de achtergrond met alle gebieden, genummerd zoals de rijen. Eén tabstop (`role=application`). Daaronder de **penregel**: positie van de pen, een zin die zegt wat de volgende toets doet, *Step* en *Grid*. |
| **Rijen** | onder de afbeelding | per gebied: **goot** (nummer + vormknop), **naam** (direct te typen), **sleutel** (*Mark correct*), penknop (F2) en menu (Shift+F10) |
| **Parenraster** | onder de rijen | alleen bij *connect* en *drag pictures* |
| **Voetregel** | onderaan | samenvatting in één zin, *Try it* |
| **Properties** | rechts | 1 *How students answer* · 2 *Correct answer* · 3 *Look* · (*This area* / *This picture* / *This object*) · 4 *Answer variable and more*; tab *Accessibility* |

*QTI names* (werkbalk) zet onder elk veld de attribuutnaam. Alt+Q (schil) vindt elk veld ook op de
QTI-naam. "Stap 4/6/7" betekent: de plek ligt vast, het scherm wordt daar ontworpen.

## De pen: gebieden tekenen en bewerken (brief punt 2 en 5)

Er zijn geen tekengereedschappen. Je zet punten; het aantal punten bepaalt de vorm.

| Wat | Muis | Toetsenbord | Zonder de afbeelding |
|---|---|---|---|
| Rechthoek (`rect`) | slepen | pen: pijltjes, `Space`, pijltjes, `Space`, `Enter` (2 punten) | *This area*: Left, Top, Right, Bottom |
| Cirkel (`circle`) | dubbelklik | `Space`, `Enter` (1 punt) | Centre x, Centre y, Radius |
| Vrije vorm (`poly`) | hoek voor hoek klikken; dubbelklik of klik op het eerste punt sluit | `Space` per hoek, `Enter` (3 of meer punten). `Backspace` neemt het laatste punt terug, `Esc` breekt af. | puntentabel: x en y per punt, `+` na een punt, `−` |
| Hele afbeelding (`default`) | vormknop in de goot › *Whole picture* | hetzelfde menu (Enter op de vormknop) | *This area › Shape* |
| Ovaal (`ellipse`, verouderd) | vormknop › *Oval (outdated)* | idem | Centre x/y, Half width, Half height |
| Vorm achteraf wisselen | vormknop in de goot, of rijmenu › *Make it a …* | idem | *This area › Shape*. Omzetten behoudt de plek (rechthoek → 4 punten, cirkel → 8 punten, vrije vorm → omsluitende rechthoek). |
| Verplaatsen | gebied slepen | `F2` in de naam, dan pijltjes (`Ctrl`/⌘ = 1 pixel) | coördinaten typen |
| Formaat | hoekpunt slepen | `Shift`+pijltjes (rechthoek, cirkel, ovaal) | coördinaten typen |
| Punt verplaatsen | punt slepen | `Page Down`/`Page Up` kiest een punt, pijltjes verplaatsen het, `Home` = weer het hele gebied | x/y in de tabel |
| Punt toevoegen / verwijderen (`poly`) | klik op het gestippelde middenpunt van een zijde | `Insert` (of `+`) na het gekozen punt; `Delete` | `+` / `−` in de tabel |
| Pen bewegen | — | pijltjes = één stap (*Step*: 20, 10, 5 of 1 px), `Shift` = vijf stappen, `Ctrl`/⌘ = 1 pixel | — |
| Van naam naar vorm en terug | klik | `F2` (ook de penknop in de rij en het rijmenu); `Enter`, `F2` of `Esc` terug | — |

- Elke handeling meldt zich via `role=status`: "Point 2 at 410, 380. Enter makes a rectangle.",
  "Left 270, top 310", "First corner of “Roots” at 270, 310".
- **Naam eerst of vorm eerst, allebei kan.** `Enter` in de laatste naam maakt een nieuw gebied dat
  nog niet getekend is (gestippeld, in het midden, met een waarschuwing). Wat je daarna tekent,
  wordt dat gebied. Teken je zonder open rij, dan komt er een rij bij en staat de cursor in de naam.
- **Slepen is nergens de enige weg** (WCAG 2.5.7): elke uitkomst kan met de pen of met getallen.

## Gemeenschappelijk (alle grafische interacties)

| Spec | Waar |
|---|---|
| Achtergrond: `img` / `picture` / `object` | Invoegen opent *Insert: … › Picture*: kiezen uit het pakket of *From disk…* (bestandskiezer van de schil). Later: *Look › Picture › File › Change…*, objectmenu of de contextgroep *Change picture…*. *Look › Stored as*: Picture (`img`) / Picture with versions per screen (`picture`) / Object (outdated). |
| `alt` van de achtergrond (ALT-01) | Verplicht in de invoegdialoog: *Description*, of het vinkje *Decorative only*. Zonder een van beide sluit de dialoog niet (veld rood, met uitleg). Later: *Look › Description*. "Nog niet beschreven" (alleen na plakken/import) wordt `alt=""` + `data-qte-needs-description`, met een fout die export blokkeert (ADR 0019). |
| `width`, `height`, schaal | Dialoog: *Width* (hoogte volgt; origineel erbij). *Look › Width*. Bij een andere maat **schalen alle gebieden mee**, met de melding "All areas were scaled with it". |
| `coords` in pixels of procenten | Per gebied: *This area › Measured in: Pixels / Percent*. Standaard voor nieuwe gebieden: *Look › New areas use*. Procenten zijn hele procenten (XSD-patroon); het gebied verspringt naar het dichtstbijzijnde procent, met melding. De straal van een cirkel is een percentage van de korte zijde. |
| `shape`, `coords` (COORDS-01) | De pen en *This area* (zie hierboven). Aantal waarden volgt altijd uit de vorm; `poly` schrijft het eerste punt nog eens als laatste; `default` schrijft `0,0,100%,100%` (ADR 0011). |
| `hotspot-label` | **De naam in de rij** (plaatshouder "Name this area (read to students who cannot see it)"), ook *This area › Name*. Zonder naam: waarschuwing per gebied. |
| Volgorde van de gebieden = tabvolgorde; bij overlap wint het eerste (HOT-01) | De volgorde van de rijen (`Alt+Shift+↑/↓`, rijmenu). *How students answer › Keyboard order › Sort as in the picture*. *Whole picture* staat altijd onderaan en kan niet omhoog. Een gebied dat helemaal onder een hoger gebied ligt, krijgt een waarschuwing. Uitzondering: graphic order, zie daar. |
| `identifier` van een gebied (ID-01) | *This area › Identifier*; uniek en geldig afgedwongen; hernoemen werkt door in sleutel en paren |
| `template-identifier`, `show-hide` | *This area › Show only when* (stap 6) |
| `response-identifier` (BIND-01) | *Answer variable and more › Answer name*; uniek afgedwongen (ook niet `SCORE`) |
| Declaratie: `base-type`, `cardinality` (BIND-02/03) | **Afgeleid, nooit getypt.** *Answer variable and more › Answer storage*: "RESPONSE: one area. Follows from the settings above." met de QTI-waarden eronder. *Open the answer variable in Structure*. |
| `qti-prompt` | Eerste regel van het object; `Enter` gaat naar het eerste gebied |
| `id`, `label`, `class`, `data-*`, `lang`, `dir`, `xml:base`, `data-catalog-idref` | *Answer variable and more › ID, Label, Data attributes*; *Look › Other classes › All classes…*; taal zoals in stap 2 |
| `role`, `aria-*`, `data-qti-suppress-tts`, `data-ssml` | Tab *Accessibility › For the whole question* |
| `aria-keyshorts` op `qti-hotspot-choice` / `qti-associable-hotspot` | Niet aangeboden, wel bewaard (ADR 0011) |
| Juiste antwoord, punten, mapping, RP | *Correct answer* (per soort hieronder) + *Points: Scoring… (step 4)* |
| Proberen | *Try it* in de voetregel, `Ctrl+Shift+F2`, objectmenu, contextgroep |
| Soort wisselen | *Change question type…* (Properties-kop, objectmenu, contextgroep): dialoog *What / After the change / Why*; Ctrl+Z zet terug |

## Per interactie

### Hotspot — "Click areas on a picture" (`qti-hotspot-interaction`)

| Spec | Waar |
|---|---|
| `qti-hotspot-choice` | Een rij + een gebied op de afbeelding |
| `max-choices`, `min-choices`, cardinality (MINMAX-01, BIND-03) | *How students answer › Students pick*: **One / Up to… / Any number**, met bereik *at least / at most*; bij *One* het vinkje *An answer is required* (`min-choices="1"`). Min boven max verhoogt max, met melding. |
| Juist antwoord | **Mark correct** in de rij (`Ctrl+Enter` / ⌘↩ in de naam, ook op de afbeelding als het gebied gekozen is). Het gebied wordt groen. Ook als vinkjes in *Correct answer*. |
| Tweede juiste gebied bij *One* | Geen stille vervanging: *Let students pick up to 2* of *No, replace the correct area* (zoals 3a) |
| `data-min-selections-message`, `data-max-selections-message` | *Answer variable and more › Message: too few / too many* |
| `qti-selections-dark|light` | *Look › Selected areas* |
| `qti-unselected-hidden` | *Look › Hide areas until they are selected* |
| Advies "alleen als de plek ertoe doet" | Hint in Problems bij één gebied; *Change question type* |

### Select point — "Click a point on a picture" (`qti-select-point-interaction`)

| Spec | Waar |
|---|---|
| Geen gebieden in de interactie | De rijen heten *What counts as correct (students never see these areas)*. Ze worden met dezelfde pen getekend en gestippeld groen getoond. |
| `max-choices` (default 0!), `min-choices` | *Students click*: One / Up to… / Any number. Een nieuwe vraag begint op **One** en schrijft `max-choices="1"` + single. |
| Juist antwoord: `qti-area-mapping` / `qti-area-map-entry` (`shape`, `coords`, `mapped-value`) | Elke rij is één entry met 1 punt. Eén punt + `Enter` (of dubbelklik) geeft een cirkel: het punt met zijn marge. Vorm en coördinaten in *This correct area*. Altijd in pixels. |
| `qti-correct-response` (point) | Afgeleid: het midden van elk gebied (voor "toon de oplossing") |
| `default-value`, `lower-bound`, `upper-bound`, andere `mapped-value` | *Points per area…* in de voetregel en *Scoring… (step 4)*; stap 4 gebruikt dezelfde pen (open punt 4 van de spec-brief) |
| Bij overlap wint de eerste entry | Volgorde van de rijen |

### Graphic order — "Put areas of a picture in order" (`qti-graphic-order-interaction`)

| Spec | Waar |
|---|---|
| Juist antwoord (ordered) | **De volgorde van de rijen is de sleutel** (`Alt+Shift+↑/↓`); het nummer in de goot en op de afbeelding is de plaats in de juiste volgorde |
| Volgorde van `qti-hotspot-choice` in het item (= tabvolgorde) | **Afwijking van 3a, zie rationale:** *How students answer › Keyboard order*: **Follows the picture** (standaard: links → rechts, boven → onder) of *Same as the list* (met waarschuwing: de lijst is het antwoord) |
| `min-choices`, `max-choices` (ORDER-01) | *Students order*: All areas (niets geschreven) / Only some… met *from – to*, begrensd op 1 … aantal |
| Berichten | Niet gedeclareerd voor dit type; *Answer variable and more* verwijst naar Data attributes |

### Graphic associate — "Connect areas of a picture" (`qti-graphic-associate-interaction`)

| Spec | Waar |
|---|---|
| `qti-associable-hotspot` | Rij + gebied (zoals hotspot) |
| Juist antwoord (pair, ongericht) | Driehoekig **parenraster** *Correct pairs* onder de rijen: pijltjes + `Space`, één tabstop; de paren staan als lijnen op de afbeelding |
| `max-associations`, `min-associations` (MINMAX-02, BIND-03) | *Pairs students may make*: at least / at most (0 = no limit). Volgt het aantal gebieden tot de auteur het zelf zet; *Follow the number of areas again*. |
| `match-max` (verplicht), `match-min` (MINMAX-03) | *This area › Can be used: at most / at least*. Krijgt een gebied meer juiste partners dan `match-max`, dan gaat `match-max` mee, met melding. |
| `match-group` | *This area › Only pairs with* |

### Graphic gap match — "Drag pictures onto a picture" (`qti-graphic-gap-match-interaction`)

| Spec | Waar |
|---|---|
| `qti-gap-img` (één `img`) | Invoegdialoog *Pictures students drag* (meerkeuze uit het pakket) en *Add picture…*. Rijen onder *Pictures and labels students drag*: miniatuur + **beschrijving** (`alt`, ALT-01). |
| `qti-gap-text` | *Add text label*; ook de start als er geen afbeelding gekozen is (nooit leeg, zoals ADR 0023 punt 3) |
| `qti-associable-hotspot` | Rijen *Drop areas* + de pen. *Whole picture* is hier uitgeschakeld met reden (HOT-01). |
| Juist antwoord (directedPair, keuze → gebied) | **Parenraster**: rijen = afbeeldingen, kolommen = gebieden. De afbeelding toont elk stuk op zijn juiste gebied. Meer stukken per gebied en hetzelfde stuk op meer gebieden kan. |
| `max-associations`, `min-associations` | *Pairs students may make*; volgt het aantal gebieden. Altijd multiple (*Answer storage* zegt dat erbij). |
| `match-max`, `match-min` per stuk en per gebied | Snel: *Each picture: can be used once / any number of times* en *Each drop area: takes one picture / any number*. Per stuk: *This picture*; per gebied: *This area*. |
| `match-group` | *This picture* / *This area › Only pairs with* |
| `object-label` | *This picture › Spoken label* |
| `top`, `left` op `qti-gap-img` | *This picture › Starts at* |
| `identifier`, `template-identifier`, `show-hide` van een stuk | *This picture* |
| `data-min/max-selections-message`, `data-choices-container-width` | *Answer variable and more* |
| `qti-choices-top|bottom|left|right`, `qti-selections-*`, `qti-unselected-hidden` | *Look › Pictures to drag*, *Selected areas*, *Hide areas…* |

### Position object — "Place an object on a picture" (`qti-position-object-stage` + `qti-position-object-interaction`)

| Spec | Waar |
|---|---|
| Stage met achtergrond | Het object zelf: één kader, één afbeelding. Geen prompt (het kader biedt er geen). |
| `qti-position-object-interaction` + de te plaatsen afbeelding | Een **rij** per object onder *Objects students place*: miniatuur + beschrijving (`alt`). *Add object…* voegt een tweede interactie op dezelfde stage toe. |
| Juist antwoord (point) | **Het object staat op de afbeelding op zijn juiste plek.** Slepen, of `F2` in de rij en pijltjes. Ook *Correct answer › Correct place x / y*. |
| `qti-area-mapping` (tolerantie) | De gestippelde ring: `Shift`+pijltjes, of *Correct answer › Close enough: within … px*. Andere vormen: stap 4. |
| `max-choices`, `min-choices` (POS-01) | *Students place it*: Once / Up to… / Any number; minimum is 0 (niet geschreven) of ≥ 1 |
| `center-point` | *This object › Holding point*: the middle of the object, of x / y |
| Eigen response-declaratie per interactie | *This object › Answer name*; *Answer storage* per object |

## Toegankelijkheid van het resultaat (brief punt 4)

| Wat | Waar |
|---|---|
| Naam per gebied | De rij; ontbreekt hij, dan een waarschuwing per gebied en een teller in de voetregel ("2 without a name") |
| Wat een leerling zonder beeld krijgt | Tab *Accessibility › Students who cannot see the picture*: de beschrijving van de afbeelding en daarna de namen **in de volgorde van het item** |
| Het zelf zo beantwoorden | *Try it › As a screen reader hears it*: de afbeelding maakt plaats voor de lijst met namen |
| Select point en position object | De tab zegt eerlijk dat er geen niet-visuele weg is, met *Alternative for this question… (step 7)*; een hint in Problems |
| Alternatieve inhoud, uitspraak | *Accessibility* → stap 7 |

## Try it (brief punt 7)

In place, zoals 3a: *Check answer*, *Fill in the correct answer*, *Start again*, *Back to editing* (Esc).

| Soort | Als leerling | Score |
|---|---|---|
| Hotspot | gebieden zijn knoppen (Tab, Space) | "Score 1 of 1 · correct" |
| Select point | klik, of pijltjes + Space | per punt: "Point (515, 64) is inside correct area 1" / "…outside every correct area"; *Show what counts as correct* |
| Graphic order | gebieden in volgorde aanklikken | volgorde gelijk aan de sleutel |
| Graphic associate | twee gebieden na elkaar | paren gelijk |
| Graphic gap match | stuk kiezen, dan gebied (geen slepen nodig) | paren gelijk |
| Position object | klik, of pijltjes + Space | "… is 331 px from the correct place (allowed: 60)" |

## Regels: voorkomen of tonen

| Regel | Voorkomen door | In Problems |
|---|---|---|
| COORDS-01 | Vorm bepaalt de velden; `poly` sluit zichzelf en houdt ≥ 3 punten; `default` vast | — |
| HOT-01 | *Whole picture* altijd onderaan, niet te verplaatsen; uit bij drag pictures | — |
| BIND-01/02/03 | Declaratie afgeleid; cardinality volgt het maximum; select point begint op One | — |
| MINMAX-01/02/03 | Gekoppeld bereik; `match-max` volgt de sleutel | meer juiste gebieden of paren dan toegestaan (als de auteur het maximum zelf zette) |
| ORDER-01 | Bereik begrensd op 1 … aantal | — |
| POS-01 | Minimum 0 of ≥ 1 | — |
| ID-01 | Identifier- en naamvelden weigeren dubbele of ongeldige namen | — |
| ALT-01 | De dialoog voor de achtergrond (en *Add picture…*, *Add object…*) sluit niet zonder beschrijving of *Decorative only* | fout zolang een beschrijving leeg is. Dat geldt ook voor de stukken en het object die je in de invoegdialoog aanvinkt: die beschrijf je in hun rij, en tot dan blokkeert de fout de export. |
| XSD: minstens één gebied / stuk / object | Het laatste kan niet weg ("the question needs at least one"); een nieuwe vraag begint met één nog te tekenen gebied | "… is not drawn yet" |
| Geen sleutel, gebied zonder naam, gebied onbereikbaar onder een ander, object zonder plek, tabvolgorde = antwoord | — | waarschuwing, met `F8` naar het veld dat het oplost |
