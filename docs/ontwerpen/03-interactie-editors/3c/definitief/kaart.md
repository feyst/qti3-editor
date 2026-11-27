# Stap 3c definitief — kaart: waar zit elk attribuut en kind-element

Prototype: [index.html](index.html). Bouwspec: [overige.md](overige.md). Besluit: ADR 0032.
Bron voor volledigheid: `../../spec-brief.md`, familie 4, plus "Wat elke interactie gemeen heeft".

## Leeswijzer: de anatomie van ADR 0023, met de zin als formulier

| Deel | Waar | Wat erin zit |
|---|---|---|
| **Tabje** | boven het kader | soort ("Slider", "Audio", "Custom question (PCI): Shaded grid") |
| **Prompt** | eerste regel | `qti-prompt` (niet bij de knop en de verouderde custom interaction) |
| **Leerlingbeeld** | onder de prompt | de slider zelf, de speler, de afbeelding, de uploadknop, of een kaart voor een PCI |
| **Rijen** | waar iets op te sommen valt | ondertitels en bestanden (media), bestandstypen (upload), instellingen (PCI) |
| **De zin** | onder de rijen | één zin die zegt wat de leerling overkomt; de woorden die je kunt wijzigen zijn velden (hoogstens zes). Eén i18n-sleutel per zin. |
| **Voetregel** | onderaan | *Add scorer instructions* · *Scoring…* · **Try it** · **Done** |
| **Properties** | rechts | 1 *How students answer* · 2 *Correct answer* · 3 *Look* · (*This text track*) · 4 *Answer variable and more*; tab *Accessibility* |

Alles in de zin staat ook in Properties, als gewoon gelabeld formulier; Properties heeft daarnaast
de zeldzame instellingen. *QTI names* zet onder elk veld de attribuutnaam. De toegankelijke naam
van elk object bevat de feiten: wat het is, wat het oplevert en wie het scoort.
"Stap 4/5/6/7/10" = de plek ligt vast, het scherm wordt daar ontworpen.

## Gemeenschappelijk

| Spec | Waar |
|---|---|
| `response-identifier` (BIND-01) | *Answer variable and more › Answer name*; uniek afgedwongen, ook tegen `SCORE`, `MAXSCORE`, `FEEDBACK`, `completionStatus` |
| Declaratie: `base-type`, `cardinality` (BIND-02) | Afgeleid. *Answer variable and more › Answer storage*, in gewone taal met de QTI-waarden. Alleen bij een nieuwe PCI kiest de auteur zelf (*It hands back* / *How many*). |
| `qti-prompt` | Eerste regel van het object; `Enter` gaat naar het eerste veld |
| `id`, `label` (+ `tool-name`, `tool-version`, LABEL-01), `class`, `data-*` | *Answer variable and more › ID, Author label, Classes and data attributes…* |
| `role`, `aria-*`, `data-qti-suppress-tts`, `data-ssml` | Tab *Accessibility* |
| `aria-keyshorts` op `qti-end-attempt-interaction` | Niet aangeboden, wel bewaard (ADR 0011) |
| Proberen | **Try it** in de voetregel, `Ctrl+Shift+F2`, objectmenu, contextgroep |
| Soort wisselen | Objectmenu › *Change question type…*: uitgeschakeld met de reden |

## De scoringskeuze (alle soorten, ADR 0032 punt 1)

Eén keuze met dezelfde vier woorden bij elke vraagsoort. Een keuze die niet kan, staat er
uitgeschakeld bij, met de reden in de hulptekst.

| Keuze | QTI | Waar |
|---|---|---|
| *Scored automatically* | sleutel + regel in de standaardvorm (ADR 0029) | *Correct answer › Scoring*. Slider: standaard. Media en nieuwe PCI: via stap 4. Drawing, upload, knop: kan niet. |
| *Scored by a person* | `external-scored="human"` op een outcome | **In de zin** bij drawing en upload ("This answer is […]"); *Correct answer › Scoring* bij alle soorten |
| *Scored by another system* | `external-scored="externalMachine"` | idem |
| *Not scored* | geen outcome, geen regel | idem; standaard bij media, knop, nieuwe PCI |
| `normal-maximum` | | In de zin: "for at most [n] points"; *Correct answer › Highest score* |
| Welke outcome | | *Correct answer › Stored in*, en tussen haakjes achter de zin. Scoort verder niets en is er één extern gescoorde vraag: `SCORE` zelf. Anders `SCORE_<antwoordnaam>`. Nooit `external-scored` op een outcome die de regels zetten. |
| De outcome verschuift | | De melding na de wijziging zegt het: "The score of “…” is now stored in SCORE, the score of the item, because nothing else in the item is scored." |
| `qti-rubric-block use="scoring" view="scorer"` (AUTH-12) | | Voetregel › **Add scorer instructions**; ontbreekt het bij "a person", dan een notitie in Problems |
| Regels, deelpunten | | *Scoring… (step 4)* |

## Per interactie

### Slider (`qti-slider-interaction`)

| Spec | Waar |
|---|---|
| `lower-bound`, `upper-bound` (verplicht; MINMAX-05) | In de zin: "A slider from [0] to [100]". *How students answer › Runs*. Het andere eind schuift mee als ze elkaar kruisen. |
| Niet negatief (ADR 0011) | De velden gaan niet onder 0; de hulptekst zegt waarom en geeft de omweg |
| `step` | In de zin: "in steps of [5]"; *How students answer › Step* |
| base-type integer / float | *How students answer › Answer is*. Een stap met decimalen zet het vanzelf om, met melding. |
| `step-label` | *Look › Write the value at each step* |
| `orientation` | *Look › Direction* |
| `reverse` | *Look › Turn it round* |
| Juist antwoord (`qti-correct-response`) | **De duim op de slider** (pijltjes, `Page Up`/`Page Down`, `Home`/`End`, `Delete`, slepen). In de zin: "The correct value is [85]". *Correct answer › Correct value*. |
| Juist bereik (regelvorm "bereik", ADR 0029/0032) | In de zin: "and [only that value / a range] counts". Het bereik staat **op de slider**: een groene band met twee eigen duimen (*Range from*, *Range up to*), met pijltjes of slepen. De grenzen staan als tekst in de zin en als velden in *Correct answer › Range*. Wordt `qti-and(qti-gte, qti-lte)`; de sleutel blijft binnen het bereik. |
| Beginwaarde (`qti-default-value`) | *How students answer › Starts at*, met de waarschuwing over "niet aangeraakt" |

### Media — "Audio or video" (`qti-media-interaction`)

| Spec | Waar |
|---|---|
| `audio` / `video` / `object` | Invoegdialoog (pakket of *From disk…*). *Look › Shown as*. |
| `source` (`src`, `type`) | Rijen *Files*; *Add another format…*; `×` (de laatste kan niet weg) |
| `track` (`kind`, `src`, `srclang`, `label`, `default`) | Rijen *Subtitles and other text tracks*: naam in de rij (`label` = naam van het spoor, ADR 0024); soort, taal en bestand in *This text track*; sleutelknop **Shown by default** (`Ctrl+Enter`) |
| `autostart` (verplicht) | In de zin: "It starts [when they press play / by itself]". Altijd geschreven. |
| `max-plays`, `min-plays` (MINMAX-04) | In de zin: "[as often as they like / at most] [2] times … at least [0] times". Min en max bewegen samen. |
| `loop` | In de zin: "at the end it [stops / starts again]" |
| `loop` op het media-element zelf | Niet aangeboden; bij een geopend bestand met afwijkende waarden een melding (niet in het prototype) |
| `controls`, `width`, `height` | *Look › Show play, pause and volume*, *Size* |
| `coords` | *Look › Clickable part* |
| `data-qti-media-player-controls` | *Look › Player of the test (uncertain) › Player buttons* |
| `data-qti-media-player-pause-count` | *… › Pauses allowed* |
| `data-qti-media-player-pause-delay` | *… › Pause possible after [n] seconds* |
| `data-qti-media-player-pause-duration` | *… › A pause lasts at most [n] seconds* |
| Wat het oplevert | In de zin: "The item records how often it was played (RESPONSE)". *Correct answer › What it gives*. |

### Drawing — "Drawing on a picture" (`qti-drawing-interaction`)

| Spec | Waar |
|---|---|
| Achtergrond `img` / `picture` / `object` | Invoegdialoog; *Look › Picture*, *Stored as* |
| `alt` (ALT-01) | Verplicht in de dialoog, geen "decoratief"; *Look › Description* weigert leegmaken |
| Geen eigen attributen | *How students answer* zegt dat de player de tekenhulpmiddelen bepaalt |
| Respons: een bestand | *Answer storage* |
| Scoring | De scoringskeuze, in de zin; standaard *a person* |
| Geen niet-visuele weg | Tab *Accessibility* + hint in Problems + *Alternative for this question…* (stap 7) |

### Upload — "File upload" (`qti-upload-interaction`)

| Spec | Waar |
|---|---|
| `type` (lijst van MIME-types) | Rijen *File types students may hand in*; *Add a file type* (zeven gangbare of *Another type…*). Geen rijen = elk bestand. |
| Respons: één bestand | In de zin en in *Answer storage* |
| Scoring | De scoringskeuze, in de zin; standaard *a person* |

### End attempt — "Hint button" (`qti-end-attempt-interaction`)

| Spec | Waar |
|---|---|
| Inline-element | De knop staat **in de regel tekst** (een inline atoom, zoals de dropdown in 3a). `Enter` op de knop opent zijn zin in een popover onder de alinea; `Esc` sluit. |
| `title` (verplicht) | In de zin: "A button with the text [Show hint]"; leeg wordt geweigerd |
| Doel | In de zin: "that [shows a hint / finishes the question]". *Shows a hint* hoort bij een feedbackblok onder de alinea. |
| `count-attempt` (ADR 0011) | In de zin: "Pressing it [does not count / counts] as an attempt" |
| `adaptive` op het item | **In één stap bij het invoegen**, zichtbaar: het vinkje *Students can answer again after the hint (makes the whole item adaptive)* staat aan, de melding noemt het gevolg voor de andere vragen, `Ctrl+Z` draait alles terug. Ook *How students answer* en de Item-eigenschappen. Uit: waarschuwing in Problems. |
| Respons boolean | *Correct answer › What it gives* |
| Feedback na de knop (`qti-feedback-block`, `FEEDBACK`) | Het blok onder de alinea; *Go to the hint*. Meer: *Feedback… (step 5)*. |
| `completionStatus` | Gezet door de regel bij gewoon inleveren (zie overige.md §4); genoemd in *Correct answer › After it* en in Try it |

### Portable custom interaction — "Custom question (PCI)" (`qti-portable-custom-interaction`)

| Spec | Waar |
|---|---|
| Wat de docent ziet | Een kaart: naam van de soort, type-aanduiding, de module(s) met **waar het bestand staat** (*in the package* / *from the internet* / *not in the package*), en eerlijk: "The editor cannot show this question type itself". Geen sandbox. |
| `custom-interaction-type-identifier` (verplicht) | *How students answer › Question type*; URI gecontroleerd, URN geadviseerd |
| `module` | In de zin en *How students answer › Module* |
| Configuratie als `data-*` | **Rijen** *Settings the module receives*: naam en waarde, met het geraden soort (text / number / colour / yes or no) en, in een geopend bestand, **"was …"** bij een gewijzigde waarde |
| `qti-interaction-modules` (`primary-configuration`, `secondary-configuration`) | *Answer variable and more › Modules › Configuration*, *Fallback configuration* (ADR 0010) |
| `fallback-configuration` uit een geopend bestand (ADR 0010) | Fout in Problems; `F8` of de melding gaat naar de knop *Change into secondary-configuration…* in Properties. Eén gedrag: de knop vraagt eerst bevestiging ("This changes your file"), daarna pas de omzetting. |
| `qti-interaction-module` (`id`, `primary-path`, `fallback-path`) | *Modules › Module list*: naam, pad, fallback-pad, elk met de status van het bestand; `−`, *Add a module* |
| PCI-03 | Het laatste van module of modulelijst kan niet leeg |
| `qti-interaction-markup` (verplicht; ook `template`) | *Answer variable and more › Markup* (bronveld; niet-welgevormd wordt geweigerd). Op de pagina als **inert voorbeeld**: "shown, not run". |
| `qti-template-variable` (PCI-02) | *Template variables*: vinkjes |
| `qti-context-variable`, ook `QTI_CONTEXT` (PCI-01) | *Context variables*: vinkjes |
| `qti-stylesheet`, `qti-catalog-info` | *Look › Style sheets*, *Catalog*: getoond, ongewijzigd bewaard |
| `class` | *Look › Classes* |
| Declaratie | Nieuw: *It hands back*, *How many*. Geopend: de bestaande declaratie wordt getoond en bewaard. |
| **Lossless** | **Bij openen**: de editor schrijft het bestand ongewijzigd terug en zegt dat ("Checked on opening: written back unchanged"). **Bij opslaan**: een dialoog met het verschil ("1 line changes; the other 41 lines stay exactly as they were"), per attribuut en als regels. |
| Proberen | **Try it**: het prototype toont wat de module zou ontvangen |

### Custom interaction — verouderd (`qti-custom-interaction`)

| Spec | Waar |
|---|---|
| Lezen, tonen, bewaren | Een kaart "Outdated custom question" met de bewaarde XML (alleen-lezen). Niet te maken, niet te wijzigen, wel te verwijderen. Ongewijzigd teruggeschreven, ook andere namespaces. Notitie in Problems. |

## Regels: voorkomen of tonen

| Regel | Voorkomen | In Problems |
|---|---|---|
| MINMAX-05 | De eindwaarden schuiven mee | — |
| ADR 0011 (slider ≥ 0) | Velden met minimum 0 | — |
| MINMAX-04 | Min en max bewegen samen; 0 = geen limiet | — |
| BIND-01/02 | Afgeleide declaratie; naamveld weigert dubbele namen | — |
| ALT-01 | Dialoog sluit niet zonder beschrijving | fout bij een lege beschrijving uit een geopend bestand |
| AUTH-01 | — | automatisch gescoorde slider zonder juiste waarde (waarschuwing) |
| Sleutel buiten het bereik | De sleutel in de XML is dan het midden van het bereik | waarschuwing |
| AUTH-08 | — | lege feedback na de knop (waarschuwing) |
| AUTH-12 | — | door een mens gescoord, geen aanwijzing (notitie) |
| PCI-01, PCI-02 | Alleen bestaande variabelen aan te vinken | fout bij een onbekende verwijzing |
| PCI-03 | Laatste module kan niet leeg | fout |
| ADR 0010 | — | fout + omzetknop met bevestiging |
| Modulebestand niet in het pakket | — | fout |
| Modulebestand van internet | — | waarschuwing (fallback van internet: hint) |
| Geen ondertitels · hintknop in een niet-adaptief item | Vinkje staat standaard aan | waarschuwing |
| Slider met > 400 stappen · geluid dat vanzelf start · elk bestandstype · type-aanduiding geen URN | — | hint |
