# Variant A (stap 3c) — kaart: waar zit elk attribuut en kind-element

Prototype: [index.html](index.html). Rationale: [rationale.md](rationale.md). Bron en tests:
[bron/](bron/). Patroon: ADR 0023 (3a) en ADR 0027 (3b). Volledigheid: `../../spec-brief.md`,
familie 4. UI-teksten staan in het Engels zoals in het prototype; in de bouw worden het i18n-sleutels.

**Werking van het prototype.** Vier documenten als tabs:
- *Plants and light*: slider en audio;
- *School garden plan*: drawing en upload, beoordeeld door een mens;
- *Who planted it?*: een adaptief item met een end attempt "Show hint";
- *Sharing a pizza*: een bestaand item met een PCI en een oude custom interaction, via
  **File › Open** (Ctrl+O).

De drie nieuwe items komen uit één serializer. Het geopende item blijft een DOM en wordt met
XMLSerializer teruggeschreven (lossless, zie rationale).

## Gemeenschappelijk

| Spec | Waar |
|---|---|
| `response-identifier` (BIND-01/04) | *Answer variable and more › Answer name*. In een geopend item alleen te lezen: hernoemen gaat via Structure, zodat de scoring meegaat. |
| Declaratie `base-type`/`cardinality` (BIND-02; Schematron 15B/16B/17B: file, file, boolean) | Afgeleid. *Answer storage* zegt het in gewone taal ("RESPONSE keeps the drawing, as a picture file"). Bij PCI zet de auteur het zelf (*Correct answer › Answer type, Values*), want de editor weet niet wat de module antwoordt. |
| `qti-prompt` | Eerste regel van het object (slider, media, drawing, upload, PCI). End attempt en custom hebben er geen. |
| `id`, `class`, `data-*`, `aria-*`, `lang` | Als in 3a: *Answer variable and more*, *Look › Other classes*, tab *Accessibility* |
| Try it | Voetregel en Ctrl+Shift+F2 (slider, media, drawing, upload); in de popover (end attempt). PCI en custom: uitgeschakeld met reden ("The editor cannot run PCI modules: use Preview"). |

## Externe beoordeling (drawing, upload, en extended text uit 3a)

| Spec | Waar |
|---|---|
| `qti-outcome-declaration SCORE @external-scored` | *Correct answer › Who scores: A person / Another system* (`human` / `externalMachine`). Eén keuze voor het hele item, op elk extern beoordeeld object gelijk getoond. Een drawing of upload zet standaard *A person*. |
| `SCORE @normal-maximum` | *Correct answer › Maximum points* |
| `qti-rubric-block view="scorer" use="instructions"` | *Add scorer instructions* (voetregel en Properties): een blok na de vraag, "Instructions for the scorer · students do not see this", direct te typen. Zonder dit blok volgt een waarschuwing. |
| Geen RP voor SCORE | De serializer schrijft dan geen regel voor SCORE (AUTH-05 is tevreden via `external-scored`) |
| Gemengd automatisch + mens | Waarschuwing "Mixed scoring": SCORE wordt buiten het item gezet; hoe de delen optellen, bepaal je in Scoring (stap 4) |

## Slider (`qti-slider-interaction`) — "Choose a value on a slider"

| Spec | Waar |
|---|---|
| Juist antwoord (`qti-correct-response`) | **De slider op het vel is de sleutel**: verschuif hem (←/→ een stap, PageUp/PageDown tien, Home/End) of druk Ctrl+Enter (⌘↩) om de waarde waar hij staat juist te maken. Zolang er geen sleutel is, is de knop gestreept met "?". |
| Juist bereik | *Correct answer: One value / A range* op het vel: twee knoppen *from* en *to*. Schrijft een eigen RP-regel met `qti-gte` en `qti-lte` (raakt stap 4). |
| `lower-bound`, `upper-bound` (verplicht; MINMAX-05; ADR 0011) | *Values from: lowest / highest*. Gekoppeld (hoogste nooit onder laagste). Een negatieve waarde wordt geweigerd met uitleg. |
| `step` | *In steps of*. Een decimale stap zet *Values are* op decimals. |
| base-type integer/float | *Values are: whole numbers / decimals*. Bij whole numbers worden grenzen en stap afgerond. |
| `step-label` | *Show a label at every step* |
| `orientation` | *Direction: left to right / bottom to top* (altijd geschreven; de spec kent geen default) |
| `reverse` | *Reverse: highest value first* |
| Beginwaarde (`qti-default-value`) | *Starts at*, met de waarschuwing dat "niet aangeraakt" en "deze waarde gekozen" niet te onderscheiden zijn |

## Media (`qti-media-interaction`) — "Listen or watch"

| Spec | Waar |
|---|---|
| `audio` / `video` / `object` | Dialoog *Choose audio or video* (pakket of schijf). Op het vel een echte speler om te luisteren. `object` wordt niet aangeboden, maar bij lezen bewaard. |
| `source` (`src`, `type`) | Uit de gekozen file |
| `track` (`kind`, `src`, `srclang`, `default`) | Rijen *Subtitles, captions and descriptions* op het vel; *Subtitles…* (kind: subtitles/captions/descriptions/chapters, WebVTT-bestand, taal, *On by default*). De naam komt uit kind + taal, nooit uit `track/@label` (ADR 0019/0024). Zonder track volgt een waarschuwing. |
| `autostart` (verplicht) | *Starts by itself*, altijd geschreven |
| `min-plays`, `max-plays` (MINMAX-04, 0 = onbeperkt) | *Plays: at least / at most*, gekoppeld |
| `loop` | *Repeat while playing* |
| `coords` | *Look › Place on a picture* (zeldzaam) |
| `data-qti-media-player-controls`, `-pause-delay`, `-pause-duration`, `-pause-count` (vocab §1.2.11) | *Look › Player controls, Pauses* |
| `video` `width`/`height`, `controls` | *Look › Video size*; `controls="true"` altijd |
| Wat het oplevert | *Correct answer*: "Records how often students played it. Not scored." (integer) |
| Transcript | *Accessibility › Add a transcript… (step 7)* |

## Drawing (`qti-drawing-interaction`) — "Draw on a picture"

| Spec | Waar |
|---|---|
| `img` (of `picture`/`object`) | Plaatjesdialoog uit 3b, zonder "decoratief" (ADR 0027): de beschrijving is verplicht (ALT-01) |
| Wat het oplevert | Een bestand (file). Try it laat tekenen met muis of toetsenbord (pijltjes + Spatie) en meldt "a picture file … no automatic score". |
| Beoordeling | Zie Externe beoordeling |

## Upload (`qti-upload-interaction`) — "Upload a file"

| Spec | Waar |
|---|---|
| `type` (lijst MIME-types) | *Students may upload*: PDF, Word document, Photo (PNG/JPEG), Spreadsheet, Sound recording; *Other type* (gecontroleerd type/subtype). Niets aangevinkt = elk bestand (attribuut weg). |
| Wat het oplevert | Eén bestand. Try it accepteert alleen de toegestane typen. |

## End attempt (`qti-end-attempt-interaction`) — "Button that ends the attempt"

| Spec | Waar |
|---|---|
| Plaats | Een knop in de zin, op de cursor (*Insert question*). Zonder cursor in een zin is het galerij-item uitgeschakeld met reden. |
| `title` (verplicht) | *Button text* in de popover; leeg = fout |
| `count-attempt` (ADR 0011) | *Counts as an attempt* (altijd geschreven) |
| Respons boolean | Antwoordnaam standaard `HINTREQUEST` |
| Relatie met feedback en adaptief (stap 5) | *When pressed: Show a hint / Nothing yet*. *Show a hint* zet in één stap een hintblok na de zin (`qti-feedback-block identifier="HINT" outcome-identifier="FEEDBACK"`), de outcome `FEEDBACK` en de RP-regels (NOHINT, daarna HINT als de knop is ingedrukt), en maakt het item adaptief. Melding als het item niet adaptief is. |
| `adaptive` op het item | *Item properties › Adaptive* (Properties zonder selectie) |

## Custom interaction (`qti-custom-interaction`) — "Old custom interaction"

| Spec | Waar |
|---|---|
| Vrije inhoud en attributen in eigen namespaces | **Lezen, tonen als blok, ongewijzigd bewaren.** Het blok toont de answer name, de eigen attributen en de namespace, plus *Show the XML*. Er is geen bewerking en geen Try it. Een notitie in Problems zegt dat de editor hem niet controleert. |

## Portable custom interaction (`qti-portable-custom-interaction`) — "Custom interaction (PCI)"

Model C (vlak.md §5): een atoom op het vel; de instellingen staan in Properties, buiten de editable.

| Spec | Waar |
|---|---|
| Wat de docent ziet | Op het vel: "The editor cannot run this module…", met type, module(s), instellingen en variabelen in gewone tekst, en de markup als inerte voorvertoning. *Settings…* en Enter openen Properties. |
| `custom-interaction-type-identifier` (verplicht, URI) | *How students answer › Interaction type* (gecontroleerd op URI) |
| `module` (PCI-03: module of modules) | *How students answer › Module* |
| `data-*` (configuratie) | *How students answer › Settings*: naam/waarde-rijen, *Add setting*, verwijderen. Namen in kleine letters (EXT-01). |
| `qti-interaction-modules` `primary-configuration` | *Answer variable and more › Primary configuration* |
| `secondary-configuration` (ADR 0010) | *Fallback configuration*. Leest ook `fallback-configuration`, toont dat als fout met *Change into secondary-configuration* (in Properties en in Problems), en schrijft altijd `secondary-configuration`. |
| `qti-interaction-module` `id`, `primary-path`, `fallback-path` | Tabel *Modules* |
| `qti-interaction-markup` (incl. `template`) | *Markup*: XHTML-veld. Bij verlaten gecontroleerd op welgevormdheid; een fout houdt de oude markup. |
| `qti-template-variable` (PCI-02), `qti-context-variable` (PCI-01) | *Variables passed*, met controle of de declaratie bestaat |
| `qti-stylesheet` | *Look › Stylesheets* (getoond, bewaard) |
| `qti-catalog-info` | *Catalog: kept (step 7)* |
| `class` | *Look › Classes* |
| Declaratie en sleutel | *Correct answer › Answer type, Values, Correct value* (waarden gescheiden door \|) |
| Nieuw invoegen | *Insert question › Custom interaction (PCI)*: type (URN) en een modulebestand uit het pakket |
| Lossless | Alles wat niet bewerkt wordt, blijft staan: commentaar, namespaces (`xmlns:ext`), vreemde attributen, volgorde en tekst. Opslaan (Ctrl+S) meldt precies welke wijzigingen er zijn. Ctrl+Z draait de laatste terug. |

## Regels

| Regel | Voorkomen | In Problems |
|---|---|---|
| MINMAX-04, MINMAX-05 | Gekoppelde velden | — |
| ADR 0011 (slider ≥ 0) | Negatieve waarde geweigerd | — |
| ALT-01 | De dialoog eist een beschrijving | Error als hij ontbreekt (alleen bij import) |
| AUTH-01 | — | Slider zonder juiste waarde |
| AUTH-05 | `external-scored` bij een drawing of upload | — |
| PCI-01, PCI-02, PCI-03, EXT-01 | Gecontroleerde velden | Error |
| ADR 0010 | — | Error met herstelknop |
| Schematron 15B/16B/17B (base-type file/file/boolean) | Afgeleid | — |
| Geen ondertitels; geen beoordelaarsinstructies; gemengde scoring; hintknop in een niet-adaptief item; lege knoptekst | — | Waarschuwing (lege knop: error) |
