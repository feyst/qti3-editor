# Variant C (stap 3c) — kaart: waar zit elk attribuut en kind-element

Prototype: [index.html](index.html). Rationale: [rationale.md](rationale.md). Bron voor volledigheid:
`../../spec-brief.md`, familie 4, plus "Wat elke interactie gemeen heeft".

## Leeswijzer: de anatomie van ADR 0023, met de zin als formulier

| Deel | Waar | Wat erin zit |
|---|---|---|
| **Tabje** | boven het kader | soort ("Slider", "Audio", "Custom question (PCI): Shaded grid") |
| **Prompt** | eerste regel | `qti-prompt` (niet bij de knop en de verouderde custom interaction) |
| **Leerlingbeeld** | onder de prompt | de slider zelf, de speler, de afbeelding, de uploadknop, of een kaart voor een PCI |
| **Rijen** | waar iets op te sommen valt | ondertitels en bestanden (media), bestandstypen (upload), instellingen (PCI) |
| **De zin** *(eigen invalshoek)* | onder de rijen | één zin die zegt wat de leerling overkomt; de woorden die je kunt wijzigen zijn velden. Vervangt de samenvatting uit 3a. |
| **Voetregel** | onderaan | *Add scorer instructions* · *Scoring…* · **Try it** · **Done** |
| **Properties** | rechts | 1 *How students answer* · 2 *Correct answer* · 3 *Look* · (*This text track*) · 4 *Answer variable and more*; tab *Accessibility* |

Alles in de zin staat ook in Properties; Properties heeft daarnaast de zeldzame instellingen.
*QTI names* zet onder elk veld de attribuutnaam. "Stap 4/5/6/7/10" = de plek ligt vast, het scherm
wordt daar ontworpen.

## Gemeenschappelijk

| Spec | Waar |
|---|---|
| `response-identifier` (BIND-01) | *Answer variable and more › Answer name*; uniek afgedwongen |
| Declaratie: `base-type`, `cardinality` (BIND-02) | Afgeleid. *Answer variable and more › Answer storage*, in gewone taal met de QTI-waarden. Alleen bij een PCI kiest de auteur zelf (*It hands back* / *How many*). |
| `qti-prompt` | Eerste regel van het object; `Enter` gaat naar het eerste veld |
| `id`, `label` (+ `tool-name`, `tool-version`, LABEL-01), `class`, `data-*` | *Answer variable and more › ID, Author label, Classes and data attributes…* |
| `role`, `aria-*`, `data-qti-suppress-tts`, `data-ssml` | Tab *Accessibility* |
| `aria-keyshorts` op `qti-end-attempt-interaction` | Niet aangeboden, wel bewaard (ADR 0011) |
| Proberen | **Try it** in de voetregel, `Ctrl+Shift+F2`, objectmenu, contextgroep |
| Soort wisselen | Objectmenu › *Change question type…*: uitgeschakeld met de reden (deze soorten hebben niets gemeen om over te dragen) |

## Extern scoren (drawing, upload; dezelfde vorm als extended text in 3a)

| Spec | Waar |
|---|---|
| `external-scored="human"` / `"externalMachine"` op een outcome | **In de zin**: "It is scored by [a person / another system / nobody]". Ook *Correct answer › Scored by*. |
| `normal-maximum` | In de zin: "for at most [n] points"; *Correct answer › Highest score* |
| Welke outcome | *Correct answer › Stored in*, en tussen haakjes achter de zin. Is dit de enige gescoorde vraag van het item, dan `SCORE` zelf. Anders krijgt de vraag een eigen outcome `SCORE_<antwoordnaam>`, zodat regels `SCORE` kunnen blijven schrijven; optellen is stap 4. |
| `qti-rubric-block use="scoring" view="scorer"` (AUTH-12) | Voetregel › **Add scorer instructions**: een blok onder de vraag met het tabje "For the scorer · not shown to students". Ontbreekt het bij "a person", dan een notitie in Problems. |
| Regels, deelpunten | *Scoring… (step 4)* |

## Per interactie

### Slider (`qti-slider-interaction`)

| Spec | Waar |
|---|---|
| `lower-bound`, `upper-bound` (verplicht; MINMAX-05) | In de zin: "A slider from [0] to [100]". *How students answer › Runs*. Het andere eind schuift mee als ze elkaar kruisen. De eindwaarden staan links en rechts van de slider. |
| Niet negatief (ADR 0011) | De velden gaan niet onder 0; de hulptekst zegt waarom en geeft de omweg (0 tot 20 voor −10 tot 10) |
| `step` | In de zin: "in steps of [5]"; *How students answer › Step*. De streepjes op de slider volgen. |
| base-type integer / float | *How students answer › Answer is*: a whole number / a number with decimals. Een stap met decimalen zet het vanzelf om, met melding. |
| `step-label` | *Look › Write the value at each step* |
| `orientation` | *Look › Direction*: as the player shows it / flat / upright |
| `reverse` | *Look › Turn it round* |
| Juist antwoord (`qti-correct-response`) | **De duim op de slider**: pijltjes (één stap), `Page Up`/`Page Down` (tien stappen), `Home`/`End`, `Delete` (geen), of slepen. In de zin: "The correct value is [85]". *Correct answer › Correct value*. |
| Juist bereik (raakt stap 4) | In de zin: "and [only that value / a range] counts: from [80] to [90]". Het bereik staat als groene band op de slider. Het wordt een scoringsregel (`qti-gte`, `qti-lte`), geen attribuut; stap 4 toont en wijzigt hem. |
| Beginwaarde (`qti-default-value`) | *How students answer › Starts at*, met de waarschuwing dat "niet aangeraakt" en "op de beginwaarde gelaten" hetzelfde antwoord geven |

### Media — "Audio or video" (`qti-media-interaction`)

| Spec | Waar |
|---|---|
| `audio` / `video` / `object` | Invoegen: dialoog met de bestanden uit het pakket of *From disk…*. *Look › Shown as*. |
| `source` (`src`, `type`) | Rijen *Files*: het gekozen bestand plus de andere formaten van dezelfde opname; *Add another format…*; `×` (de laatste kan niet weg) |
| `track` (`kind`, `src`, `srclang`, `label`, `default`) | Rijen *Subtitles and other text tracks*: **naam** in de rij (`label`, hier de naam van het spoor, ADR 0024); soort, taal en bestand eronder en in *This text track*; sleutelknop **Shown by default** (`default`; `Ctrl+Enter`). *Add subtitles…* stelt het bestand voor dat bij de opname hoort. |
| `autostart` (verplicht) | In de zin: "It starts [when they press play / by itself]". Wordt altijd geschreven. |
| `max-plays`, `min-plays` (MINMAX-04) | In de zin: "Students can play this [as often as they like / at most] [2] times and must play it at least [0] times". Min en max bewegen samen, met melding. |
| `loop` | In de zin: "at the end it [stops / starts again]" |
| `loop` op het media-element zelf | Niet aangeboden; bij een geopend bestand met afwijkende waarden een melding (de melding zit niet in het prototype) |
| `controls`, `width`, `height` | *Look › Show play, pause and volume*, *Size* |
| `coords` | *Look › Clickable part* |
| `data-qti-media-player-controls` e.d. (shared vocabulary, twijfelachtig) | *Look › Player buttons*, gemarkeerd als onzeker |
| Wat het oplevert | In de zin: "The item records how often it was played (RESPONSE)". *Correct answer › What it gives*: geen sleutel, wel bruikbaar in een regel (stap 4). |

### Drawing — "Drawing on a picture" (`qti-drawing-interaction`)

| Spec | Waar |
|---|---|
| Achtergrond `img` / `picture` / `object` | Invoegdialoog (pakket of schijf); *Look › Picture*, *Stored as* |
| `alt` (ALT-01) | Verplicht in de dialoog, geen "decoratief" (zoals ADR 0027); *Look › Description* weigert leegmaken |
| Geen eigen attributen | *How students answer* zegt dat de player de tekenhulpmiddelen bepaalt |
| Respons: een bestand | *Answer storage*: "one file: the drawing, in the format of the picture" |
| Scoring | Zie "Extern scoren"; standaard *a person* |
| Geen niet-visuele weg | Tab *Accessibility* + hint in Problems + *Alternative for this question…* (stap 7) |

### Upload — "File upload" (`qti-upload-interaction`)

| Spec | Waar |
|---|---|
| `type` (lijst van MIME-types) | Rijen *File types students may hand in*: naam in gewone taal + de MIME-naam. *Add a file type*: PDF, Word, Excel, PNG, JPEG, platte tekst, MP3, of *Another type…* (MIME-naam met controle). Geen rijen = elk bestand (attribuut weggelaten). |
| Respons: één bestand | In de zin en in *Answer storage* |
| Scoring | Zie "Extern scoren" |

### End attempt — "Button that ends the attempt" (`qti-end-attempt-interaction`)

| Spec | Waar |
|---|---|
| Inline-element | De knop staat in de tekst (in de bouw een inline atoom met een popover, zoals dropdown en answer box in 3a). Het prototype toont hem als eigen regel. |
| `title` (verplicht) | In de zin: "A button with the text [Show hint]"; leeg wordt geweigerd |
| `count-attempt` (ADR 0011) | In de zin: "and that [does not count / counts] as an attempt"; *How students answer › Counts as an attempt* |
| Respons boolean | *Correct answer › What it gives*: ja als de poging via deze knop eindigde; een beginwaarde wordt genegeerd |
| `adaptive` op het item | Aanbod onder de knop zolang het item niet adaptief is: *Let students try again (adaptive item)*; ook *How students answer*. Waarschuwing in Problems. |
| Feedback na de knop (stap 5) | In de zin: "After it the student sees [nothing new yet / the feedback below]". *The feedback below* maakt een `qti-feedback-block` onder de knop, met de outcome `FEEDBACK` en de regel die hem zet. Meer: *Feedback… (step 5)*. |

### Portable custom interaction — "Custom question (PCI)" (`qti-portable-custom-interaction`)

| Spec | Waar |
|---|---|
| Wat de docent ziet | Een kaart met de naam van de soort, de type-aanduiding, de module(s) en de zin "The editor cannot show this question type itself: the module draws it. Try it loads it in the player." |
| `custom-interaction-type-identifier` (verplicht) | *How students answer › Question type*; URI gecontroleerd, URN geadviseerd (hint) |
| `module` | In de zin (keuze uit de modules van het pakket) en *How students answer › Module* |
| Configuratie als `data-*` | **Rijen** *Settings the module receives*: naam en waarde per rij; *Add a setting*; rijmenu (verplaatsen, verwijderen). De naam wordt gecontroleerd (kleine letters, cijfers, `_ . -`) en geschreven als `data-<naam>`. |
| `qti-interaction-modules` (`primary-configuration`, `secondary-configuration`) | *Answer variable and more › Modules › Configuration*, *Fallback configuration* (ADR 0010) |
| `fallback-configuration` uit een geopend bestand (ADR 0010) | Fout in Problems; `F8` gaat naar *Rename it to secondary-configuration*. Niet stil omgezet. Bestaat er al een andere secundaire waarde, dan kiest de auteur. |
| `qti-interaction-module` (`id`, `primary-path`, `fallback-path`) | *Modules › Module list*: tabel met Name, Path, Fallback path, `−`, *Add a module* |
| PCI-03 (module of modulelijst) | Het laatste van de twee kan niet leeg; anders fout |
| `qti-interaction-markup` (verplicht; ook `template`) | *Answer variable and more › Markup*: bronveld. Niet-welgevormde invoer wordt geweigerd; de laatste geldige versie blijft (ADR 0013). |
| `qti-template-variable` (PCI-02) | *Template variables*: vinkje per templatevariabele van het item; een verwijzing naar een onbekende variabele staat er rood bij |
| `qti-context-variable`, ook `QTI_CONTEXT` (PCI-01) | *Context variables*: vinkjes |
| `qti-stylesheet`, `qti-catalog-info` | *Look › Style sheets*, *Catalog*: aantal getoond, ongewijzigd bewaard; bewerken in stap 7/10 |
| `class` | *Look › Classes* |
| Declaratie (niet vastgelegd) | Nieuw: *It hands back* (base-type) en *How many* (cardinality). Geopend bestand: de bestaande declaratie wordt getoond en bewaard. |
| Juist antwoord | Niet af te leiden; bestaande waarde blijft bewaard; *Scoring… (step 4)* |
| Module toevoegen aan het pakket | Invoegdialoog › *Add a module to the package…* (stap 10) |
| **Lossless** | Het element blijft als XML in het model en wordt ter plekke gewijzigd: commentaar, markup, onbekende attributen en de volgorde blijven. **Save** op een geopend bestand meldt wat er veranderd is ("1 change (data-selected_color: “green” → “blue”). Everything else is exactly as it was"). |
| Proberen | **Try it**: de plek waar de player de module laadt; het prototype toont wat de module zou ontvangen (instellingen, variabelen) |

### Custom interaction — verouderd (`qti-custom-interaction`)

| Spec | Waar |
|---|---|
| Lezen, tonen, bewaren | Een kaart "Outdated custom question" met de bewaarde XML (alleen-lezen). Niet te maken (staat niet in de galerij) en niet te wijzigen; wel te verwijderen, en in de bouw te verplaatsen zoals elk blok. Wordt ongewijzigd teruggeschreven, inclusief elementen en attributen uit andere namespaces. Een notitie in Problems. |

## Regels: voorkomen of tonen

| Regel | Voorkomen | In Problems |
|---|---|---|
| MINMAX-05 | De eindwaarden schuiven mee | — |
| ADR 0011 (slider ≥ 0) | Velden met minimum 0 | — |
| MINMAX-04 | Min en max bewegen samen; 0 = geen limiet | — |
| BIND-01/02 | Afgeleide declaratie; naamveld weigert dubbele namen | — |
| ALT-01 | Dialoog sluit niet zonder beschrijving | fout bij een lege beschrijving uit een geopend bestand |
| AUTH-01 | — | slider zonder juiste waarde (waarschuwing) |
| AUTH-08 | — | lege feedback na de knop (waarschuwing) |
| AUTH-12 | — | door een mens gescoord, geen aanwijzing (notitie) |
| PCI-01, PCI-02 | Alleen bestaande variabelen aan te vinken | fout bij een onbekende verwijzing uit een geopend bestand |
| PCI-03 | Laatste module kan niet leeg | fout |
| ADR 0010 | — | fout + hernoemknop |
| Geen ondertitels · knop in een niet-adaptief item | Aanbod onder de knop | waarschuwing |
| Slider met > 400 stappen · geluid dat vanzelf start · elk bestandstype · type-aanduiding geen URN | — | hint |
