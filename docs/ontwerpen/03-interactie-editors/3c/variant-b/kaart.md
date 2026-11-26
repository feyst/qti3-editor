# Variant B (stap 3c) — kaart: waar zit elk attribuut en kind-element

Prototype: [index.html](index.html). Rationale: [rationale.md](rationale.md). Bron en tests:
[bron/](bron/).

Volledigheid volgt [spec-brief.md](../../spec-brief.md), familie 4, en de gemeenschappelijke
onderdelen daarboven.

## Leeswijzer

De anatomie uit 3a (ADR 0023) blijft gelijk. Eén deel krijgt een vaste vorm: de voetregel van elk
object is de **opbrengstregel** "Students hand in: … · scored …". Properties houdt de vier secties
uit 3a:
1. *How students answer*;
2. *Scoring* (bij de slider: *Correct answer and scoring*);
3. *Look*;
4. *Answer variable and more*.

Daarnaast blijft de tab *Accessibility*.

| Interactie | Vorm op het vel | Schermlezermodel (vlak.md §5) | Waar je het bewerkt |
|---|---|---|---|
| Slider | blokobject, de echte slider erin | B (prompt = contentDOM, knop en schuif = widgets) | op de slider zelf + Properties |
| Media | atoom met spelerweergave en een feitenregel | **C** | Properties (Enter op het object zet de focus daar; Esc terug) |
| Drawing | blokobject met de achtergrond | B | Properties; achtergrond via de plaatjesdialoog uit 3b |
| Upload | blokobject met een "drop"-vak en de toegestane typen | B | Properties |
| End attempt | inline knop in de tekst | inline atoom (popover) | popover onder de knop (Enter) + Properties |
| PCI | atoom: een "dichte doos" met type, instellingen en bestanden | **C** | paneel op het bureau (Enter), zoals de picture editor uit 3b |
| Custom (oud) | atoom, alleen-lezen | C | niet bewerkbaar; *Show its XML* |

## Gemeenschappelijk

| Spec | Waar |
|---|---|
| `response-identifier` (BIND-01) | *Answer variable and more › Answer name*; uniek, gecontroleerd |
| base-type/cardinality (BIND-02) | Afgeleid. *Stored as* in gewone taal, met *QTI names* de termen. Slider: integer als grenzen en stap geheel zijn, anders float. Media: integer. Drawing en upload: file. End attempt: boolean. Altijd single. |
| `qti-prompt` | Op het vel, de eerste regel van het object (bewerkbaar, plaatshouder). End attempt en custom hebben geen prompt. |
| `id`, `class`, `data-*`, taal | *Answer variable and more › ID, Data attributes*; *Look › Other classes* |
| `role`, `aria-*`, `data-qti-suppress-tts`, `data-ssml` | Tab *Accessibility* (met *All ARIA attributes (46)…*) |
| `aria-keyshorts` op end attempt (leeg element) | Niet aangeboden, wel bewaard (ADR 0011) |
| `label` | Niet als auteurslabel aangeboden (LABEL-01). Op `track` heet het *Track name* (ADR 0024). |
| Proberen | *Try it* in de opbrengstregel, de contextgroep of Ctrl+Shift+F2 |
| Invoegen | *Insert question › Other questions*. End attempt is uitgeschakeld met de reden "Click in a sentence first" als de cursor niet in een zin staat. Old custom question is uitgeschakeld: "kept when imported; new custom questions are PCIs". |

### Scoring door een mens of een ander systeem (brief punt 7)

Eén keuze, gelijk voor drawing, upload en, in de afwerking, ook voor extended text (3a). De slider
gebruikt hetzelfde segment.

| Spec | Waar |
|---|---|
| Wie scoort | *2 Scoring › Scored: Automatically / By a person / By another system / Not scored*. *Automatically* is uitgeschakeld bij drawing en upload, met de reden ("A file cannot be checked automatically"). |
| `qti-outcome-declaration/@external-scored` (`human` / `externalMachine`) | Een **eigen outcome** `SCORE_<answer name>` met `external-scored`. De gewone `SCORE` blijft van de response processing; het afleversysteem telt ze op. Zo kunnen een slider (automatisch) en een tekening (mens) in één item staan. |
| `normal-maximum` | *Points*: de hoogste score die een beoordelaar kan geven |
| `qti-rubric-block use="scoring" view="scorer"` | *For the scorer*: tekst die alleen beoordelaars zien. Op het vel staat ze als grijs blok onder het object ("For the scorer (not shown to students)"). Zonder tekst volgt een *Note* (AUTH-12): de spec eist het niet. Geschreven met de verplichte `use` én `view`. |
| Punten en regels | *Scoring… (step 4)* |

## Slider (`qti-slider-interaction`, info§5.134)

| Spec | Waar |
|---|---|
| `lower-bound`, `upper-bound` (verplicht) | *How students answer › Range from / to*. Waarden onder 0 worden geweigerd met de reden (ADR 0011). "to" kan niet onder "from" (MINMAX-05): de waarde gaat mee omhoog, of wordt geweigerd. Altijd geschreven. |
| `step` (1.0) | *Step*, met het aantal posities ernaast. 0 of minder wordt geweigerd. |
| `step-label` | *Step labels: Show a label at every step* |
| `orientation` | *Direction: Horizontal / Vertical*; altijd geschreven (er is geen default) |
| `reverse` | *Order: Highest value first* |
| Juist antwoord | **Op de slider**: schuif hem (pijltjes per stap, PageUp/Down, Home/End, of slepen) en druk op *Mark correct* of Ctrl+Enter. De groene streep markeert de waarde. Ook in *Correct answer and scoring › Correct value*, afgerond op de stap. |
| Bereik als goed | *Also accept ±*: tekent een groene band; RP met `qti-gte`/`qti-lte` (raakt stap 4). |
| Beginwaarde (default-value) | Niet aangeboden; de spec waarschuwt dat "niet aangeraakt" en "beginwaarde" dan samenvallen. Te vinden in Structure. |

## Media (`qti-media-interaction`, info§5.92)

| Spec | Waar |
|---|---|
| `audio` / `video` / `object` | Dialoog *Audio or video* met Media uit het pakket of van de computer. Geschreven als `audio`/`video` met `controls` en een `source` (`src`, `type`). `object` wordt alleen gelezen en bewaard. |
| `track` (`kind`, `src`, `srclang`, `label`, `default`) | *How students answer › Captions › Add captions…*: WebVTT-bestand, soort (captions, subtitles, descriptions, chapters, metadata), taal, *Track name* (= `label`, ADR 0024) en *On by default*. Zonder captions volgt een waarschuwing. |
| `autostart` (verplicht) | *Start: Start by itself when the question opens*; altijd geschreven, ook `false` |
| `max-plays` (0 = onbeperkt) | *Students may play it: Any number of times / At most… [n]* |
| `min-plays` (MINMAX-04) | *At least [n] times before they can continue*; min en max bewegen samen |
| `loop` | *Repeat: Play again from the start when it ends*. De `loop` van het media-element zelf wordt niet aangeboden, zodat de twee niet botsen; een gelezen waarde blijft bewaard. |
| `coords` | *Answer variable and more › Position on a picture* (zelden gebruikt) |
| `width`/`height` (video) | *Size* |
| Antwoord | Opbrengstregel: "how many times they played it · not scored". Punten voor afspelen zijn stap 4. |

## Drawing (`qti-drawing-interaction`, info§5.44)

| Spec | Waar |
|---|---|
| `img` / `picture` / `object` (achtergrond) | Dialoog uit 3b (pakket of computer). De beschrijving is verplicht en er is geen "decoratief" (ALT-01, ADR 0027). *Background description* en *Change…* staan in Properties. |
| Antwoord (file) | Opbrengstregel: "their drawing, as a picture file (same format as the background)" |
| Scoring | Standaard *By a person*, 2 punten, met *For the scorer*. *Automatically* is uit, met de reden. |

## Upload (`qti-upload-interaction`, info§5.165)

| Spec | Waar |
|---|---|
| `type` (lijst van MIME-types) | *Students may hand in*: vinkjes in gewone taal (PDF, Word, OpenDocument, PNG, JPEG, MP3, MP4) plus *Other type* (vrije MIME-type). Niets aangevinkt betekent elk bestand. Met *QTI names* zie je de letterlijke `type`. Nieuw: alleen PDF. |
| Antwoord (file) | Opbrengstregel: "one file: PDF document" |
| Scoring | Standaard *By a person*. |

## End attempt (`qti-end-attempt-interaction`, info§5.45)

| Spec | Waar |
|---|---|
| Plaats | Inline in een zin, op de cursor (*Insert question › Button: hint or finish*) |
| `title` (verplicht) | Popover › *Button text*; start als "Show hint". Leeg geeft een error. |
| `count-attempt` | *Counts as an attempt* (ADR 0011); bij een hint uit, met uitleg |
| Wat er gebeurt (stap 5) | *When pressed: Show a hint / Finish the question / Other (step 5)*. Bij *Show a hint* maakt de editor in dezelfde transactie: een outcome `FEEDBACK`, een `qti-feedback-block` (HINT) met de hinttekst onder de zin, en de RP-tak "knop ingedrukt → FEEDBACK = HINT". |
| Adaptief item (`adaptive`) | *Students can answer again after the hint* (standaard aan) zet `adaptive="true"` op het item. De RP zet `completionStatus` op `completed` zodra het antwoord echt wordt nagekeken. Ook in Properties van het item: *Adaptive*. |
| Antwoord (boolean) | Opbrengstregel: "whether they pressed the button (yes/no)" |

## PCI (`qti-portable-custom-interaction`, info§5.106)

| Spec | Waar |
|---|---|
| Op het vel | Atoom "Custom question (PCI)": type (laatste deel van de URN + maker), instellingen, modulebestanden, en "The editor cannot draw this question itself". Enter of *Open settings* opent het paneel. |
| `custom-interaction-type-identifier` (verplicht) | Paneel › *Module files* (alleen lezen: het bepaalt wélke vraag het is) |
| `module` | Paneel › *Module files* (als hij er is) |
| `data-*` (configuratie) | Paneel › **Settings**: één rij per attribuut, met een veld naar soort (getal, ja/nee, tekst), gewijzigde rijen gemarkeerd ("was 2"), *New setting*, verwijderen |
| `qti-interaction-modules` › `qti-interaction-module` (`id`, `primary-path`, `fallback-path`) | Paneel › tabel *Module files*: bestand en terugvalbestand, met status "in the package" / "from the internet" / "not in the package" |
| `primary-configuration`, `secondary-configuration` | *Configuration* en *Fallback configuration*. Geschreven als `secondary-configuration` (ADR 0010); een geïmporteerd `fallback-configuration` wordt een error in Problems. De knop om het om te zetten (ADR 0010) zit niet in het prototype. |
| `qti-interaction-markup` (+ `template`) | Paneel › *Markup*: alleen lezen, *Edit markup…* geeft een tekstvak. *Apply* parseert; niet well-formed wordt geweigerd met de foutregel. |
| `qti-template-variable`, `qti-context-variable` (PCI-01, PCI-02) | Paneel › *Passed to the module*, met de status "declared in the item" of "not declared (PCI-02)". `QTI_CONTEXT` is "built in". Toevoegen gaat via Structure. |
| `qti-stylesheet` | Idem, met de bestandsstatus |
| `qti-catalog-info` | Bewaard; bewerken in stap 7 |
| PCI-03 (module of modules) | Error in Problems |
| Lossless | **Alles wat het paneel niet toont, blijft byte voor byte staan**: commentaar, de volgorde van de attributen, witruimte en vreemde namespaces. Bij openen controleert de editor of lezen en terugschrijven precies dezelfde tekst geeft (*Round trip*). **Opslaan (Ctrl+S) toont eerst de gewijzigde regels**, met "the other n lines stay exactly as they were". |
| Proberen | *Try it* laadt de module in de player (in de app gesandboxed). Het prototype heeft geen player. |
| Nieuwe PCI | *Insert question › Custom question (PCI)…*: kies een module uit het pakket (schets) |

## Custom (`qti-custom-interaction`, info§5.36, verouderd)

| Spec | Waar |
|---|---|
| Vrije inhoud en vreemde attributen | Alleen-lezen atoom "Old custom question": "kept exactly as imported", *Show its XML*, en een *Note* in Problems. Niet in te voegen. |
