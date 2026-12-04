# Kaart — stap 8 toets-samensteller, variant A "The test as an outline"

Waar elk onderdeel uit `spec-brief.md` (en `spec/coverage/toets.json`: 27 elementen) in de UI zit. De toets is
één document in de schil van ADR 0012 met drie **bladen** onderaan, zoals werkbladen in Excel of de weergaven
van Word:

- **Outline**: de toets als overzicht (Word-overzichtsweergave) in een treegrid met kolommen *Part, section,
  item · Selection and order · Attempts · Time · Points*. Regels (sprongen, voorwaarden) staan als regels in
  het overzicht, op de plek waar ze werken.
- **Test score**: de standaard toetsscore als formulier (som of percentage, gewichten, categorieën, feedback).
- **Rules**: de outcome processing in de werkmap en formulenotatie van stap 4 (ADR 0034), met groep F.

Rechts het zijpaneel met twee tabs: **Properties** (van wat in het overzicht geselecteerd is, met overerving)
en **Try the test** (een verloop met seed). Links het pakketpaneel (ADR 0012). Het menu *Item* heet hier *Test*.

Legenda: **✓** = klikbaar in het prototype; **schets** = plek en vorm vastgelegd, niet nagebouwd. Het model is de
XML-DOM van de toets; wat de editor niet kent, blijft staan.

## 1. Opbouw

| Spec | UI | Gedrag |
|---|---|---|
| `qti-assessment-test` `@identifier` `@title` | ✓ bovenste rij in Outline; Properties: Title, Identifier | |
| `@tool-name` `@tool-version` | schets: File › Properties (Made with) | de editor vult ze zelf bij opslaan |
| `qti-test-part` (`+`) | ✓ Test › **Add a test part**; rij "Part" | nieuw part: linear, per item, met één lege sectie |
| `@navigation-mode` (verplicht) | ✓ Properties › **Navigation**: "Linear: one way, no going back" / "Nonlinear: free to go back" | altijd gezet, geen "leeg" |
| `@submission-mode` (verplicht) | ✓ Properties › **Submitting**: "Per item" / "All at the end of the part" | uitleg onder het veld noemt de gevolgen (één poging, geen feedback, TEST-09) |
| `qti-assessment-section` | ✓ **Insert** of werkbalk *Section*: nieuwe sectie na de huidige; nesten met Alt+Shift+→ ("Into section above") of slepen | een lege sectie mag even (TEST-08 in de problemen, niet in de output) |
| `@visible` (verplicht) | ✓ vinkje "Students see this as a section" | altijd geschreven |
| `@keep-together` | ✓ vinkje "Keep together when the section above shuffles", alleen zichtbaar bij een onzichtbare sectie | op zichtbare secties heeft het geen effect, dus niet getoond |
| `@required` `@fixed` (sectie en item-ref) | ✓ Properties › *In the section above*: "Always chosen (required)", "Keeps its place when shuffling (fixed)" | |
| `qti-assessment-item-ref` `@href` | ✓ pakketpaneel: Space kiest, Enter voegt toe aan de sectie die het paneel noemt; of slepen naar een sectie- of itemrij | de rij toont titel en identifier |
| item-ref `@identifier` | ✓ Properties › Identifier; bij toevoegen het identifier van het item | tweede opname van hetzelfde item: eigen identifier (`item-01-2`) en een melding; afwijken van het item geeft een waarschuwing onder het veld (ADR 0015) |
| `@category` | ✓ Properties › Category, en in de tabel van Test score | woorden met spaties |
| `qti-assessment-section-ref` (`@identifier` `@href`) | schets: Test › **Insert section from file…**; rij "Section file" met de titel uit dat bestand, opengeklapt alleen-lezen | elke invoeging een eigen identifier (TEST-04/07); createTestSession leest hem via `options.sections` |
| `xi:include` | schets: rij "Included from …", vergrendeld | gelezen en bewaard, niet gevolgd |
| `@class`, `data-*` | schets: Properties › *Advanced* (zoals in stap 2) | vrije `naam=waarde` |
| Volgorde wijzigen | ✓ Alt+Shift+↑/↓, Alt+Shift+→ (in sectie erboven), Alt+Shift+← (eruit), werkbalk Up/Down/Into/Out, **slepen** in het overzicht (boven/onder een rij, of in een sectie) | items kunnen alleen in een sectie; Delete verwijdert, Ctrl+Z zet terug |
| Schaal (60 items, 6 secties) | ✓ werkbalk **Show**: "parts and sections" (8 rijen), "items too", "everything, with rules"; ←/→ klapt in en uit | het pakketpaneel heeft een filter |

## 2. Selectie en volgorde (Properties van een sectie › *Selection and order*)

| Spec | UI | Gedrag |
|---|---|---|
| `qti-selection@select` | ✓ "Choose [ ] of 5" (leeg = allemaal) | de rij in Outline zegt "choose 3 of 5, shuffled"; TEST-03 als het niet kan |
| `@with-replacement` | ✓ "May choose the same one more than once" | |
| `qti-ordering@shuffle` | ✓ "Shuffle"; uitleg "Fixed children keep their place" | |
| extensies in selection/ordering | schets: "extra settings from another tool", alleen lezen | bewaard (ADR 0015) |
| `qti-adaptive-selection` + `qti-adaptive-engine-ref`, `-settings-ref`, `qti-usagedata-ref`, `qti-metadata-ref` (elk `identifier`, `href`) | schets: keuze "Chosen by an adaptive engine…" in hetzelfde blok; vier regels met identifier en bestand | sluit Choose/Shuffle uit (XSD-keuze); in Try the test: "not simulated" (ADR 0015) |

## 3. Per item (item session control) — Properties › *Per item (session control)*

Op part, sectie en item-ref. Elk veld begint met **"Same as above: 1 (default)"** of **"Same as above: 2 (section
Section A)"**: de waarde die van boven komt, en waarvandaan. In Outline staat in de kolom Attempts grijs wat
geërfd is (met de bron eronder) en zwart wat op dat niveau staat.

| Spec | Veld | Default |
|---|---|---|
| `max-attempts` | ✓ Attempts: 1, 2, 3, 5, unlimited | afwezig = 1 |
| `show-feedback` | ✓ Show feedback | no |
| `allow-review` | ✓ Review | yes |
| `show-solution` | ✓ Show solution | no |
| `allow-comment` | ✓ Comment | no |
| `allow-skipping` | ✓ Skipping | yes; TEST-06 bij "All at the end" |
| `validate-responses` | ✓ Validate answers | no; TEST-06 bij "All at the end" |

## 4. Tijd — Properties › *Time* (toets, part, sectie, item)

| Spec | UI | Gedrag |
|---|---|---|
| `qti-time-limits@max-time` | ✓ "At most [30] minutes" | opgeslagen in seconden (1800) |
| `@min-time` | ✓ "At least [ ] minutes" | bij sectie/item: "Only in linear parts" (TEST-06) |
| `@allow-late-submission` | ✓ "Accept answers after the time" | |
| `duration`, `<id>.duration` | in de formulenotatie bekend als tijdwaarde (stap 4) | |

## 5. Sprongen en voorwaarden — dialoog vanuit Test-menu, werkbalk of Properties

| Spec | UI | Gedrag |
|---|---|---|
| `qti-branch-rule` | ✓ **Jump after this…**: "If [the score of Section A] [is less than] [3]", "then go to [the end of the test part]" | de dialoog toont vóór OK de zin en wat er wordt overgeslagen ("Skips: Section B (5 items)"); in Outline een eigen regel onder het element met zin, formule en "Skips" |
| `@target`: item-ref/sectie verderop | ✓ keuzelijst met alleen latere elementen in hetzelfde part | terugspringen is niet te kiezen (TEST-02) |
| `EXIT_SECTION` | ✓ "the end of this section" bij een item; bij een geneste sectie "the end of section <ouder>" | niet aangeboden bij een sectie direct in het part (ADR 0037) |
| `EXIT_TESTPART`, `EXIT_TEST` | ✓ "the end of the test part", "the end of the test" | |
| branch rule op een test part | ✓ dezelfde dialoog; doelen: latere parts en EXIT_TEST | |
| `qti-pre-condition` | ✓ **Only show this if…** | regel "Only if …" boven het element in Outline |
| "de punten van sectie S" | ✓ keuze "the score of Section A" | de editor maakt de standaardvorm van ADR 0037: `SCORE_A` (float, `view="author"`, default 0) en vooraan in de outcome processing de NULL-guard met `qti-test-variables section-identifier="A"`; met gewichten in de toets neemt hij `weight-identifier` over; verdwijnt de laatste regel die `SCORE_A` leest, dan ruimt hij beide op |
| eigen formule | ✓ "my own formula" en het veld **Formula** (stap 4-notatie) | getypt, alleen bewaard als hij compleet en boolean is (RP-03); toetsfuncties van groep F worden hier geweigerd (EXPR-02) |
| nonlinear | ✓ melding in Properties: "This part is nonlinear: players ignore these rules (TEST-01)" | |
| simultaan part | ✓ TEST-09-waarschuwing in de problemen (ADR 0036) | |

## 6. Toetsscore — blad **Test score** (standaard) en blad **Rules** (eigen regels)

| Spec | UI | Gedrag |
|---|---|---|
| standaard: som | ✓ "Sum of the item scores" | `SCORE = SUM(TESTVARIABLES(SCORE))`, `MAXSCORE = SUM(OUTCOMEMAX(SCORE))` |
| standaard: percentage | ✓ "Percentage of the maximum" | plus `PERCENT = 100 × SCORE / MAXSCORE` |
| `qti-weight` (`identifier`, `value`) | ✓ kolom **Weight** per item | `WEIGHT`; zodra er één is, krijgen TESTVARIABLES en OUTCOMEMAX `weight-identifier` |
| maximum | ✓ voet van de tabel: MAXSCORE zoals de engine hem rekent voor de trekking van de seed | overgeslagen items tellen mee (ADR 0036) |
| score per categorie (`include-category`) | ✓ vinkjes "Score per category" | outcome `CATEGORY_<c>` |
| `qti-test-feedback` `access="atEnd"` | ✓ "Feedback at the end": drempel, titel, tekst | `FEEDBACK` = `FB_70` bij ≥ 70; `show-hide="show"`; hoogste drempel wint |
| `qti-test-feedback` `access="during"`, op een test part, `show-hide="hide"` | schets: zelfde tabel met kolommen "When" (at the end / right after each answer) en "For" (the test / part …) | inhoud zoals modal feedback (stap 5) |
| `qti-outcome-processing` | ✓ blad Rules: elke regel een rij, formule + zin | bij de standaard alleen-lezen ("written by the editor") |
| eigen regels | ✓ **Edit rules myself…** | daarna bepaalt het blad Rules; Test score regelt nog gewichten en categorieën |
| `qti-outcome-condition` / `-if` / `-else-if` / `-else` | ✓ rijen "If", "Otherwise if", "Otherwise", ingesprongen | |
| `qti-set-outcome-value`, `qti-lookup-outcome-value` | ✓ "Set X", "Look up X" | |
| `qti-exit-test` | ✓ rij "Stop" | |
| `qti-outcome-processing-fragment`, `xi:include` | schets: vergrendelde rij "Included rules" | bewaard |
| groep F (`qti-number-*`, `qti-outcome-minimum/-maximum`, `qti-test-variables`, filters) | ✓ in de formulenotatie (fn.js van stap 4) | alleen in outcome processing (EXPR-02) |
| `qti-outcome-declaration` (met lookup tables), `qti-context-declaration` | schets: blad Rules › **Variables** (zoals stap 4) | DECL-01, OUT-01 |

## 7. Item-refs: namen en templatewaarden — Properties van een item › *Item*

| Spec | UI |
|---|---|
| `qti-variable-mapping` (`source-identifier`, `target-identifier`) | ✓ **Variable names…**: tabel "In the item" → "In the test" |
| `qti-template-default` (`template-identifier` + expressie) | ✓ **Template values…**: variabele + formule |
| verwijzingen moeten bestaan (TEST-07) | ✓ in de problemen |

## 8. Rubric blocks en stijl — Properties › *More at this level* (✓ uitklapbaar, inhoud is schets)

| Spec | UI |
|---|---|
| `qti-rubric-block` op toets, part, sectie (`view`!, `use`, `qti-content-body`, `qti-printed-variable`, ARIA/catalog/SSML-attributen) | schets: Insert › **Instructions**: een tekstblok bovenaan het niveau, met "For: candidate / author / proctor / scorer / tutor / testConstructor" en een optioneel doel; inhoud in het documentvlak van stap 2, toegankelijkheid via de Accessibility-tab (stap 7); geen interacties, geen geneste blokken (RUBRIC-01) |
| `qti-stylesheet` | schets: Test › Style sheet… |

## 9. Voorbeeld en controle

| Wat | UI |
|---|---|
| verloop | ✓ zijpaneel **Try the test** (F9): seed, antwoorden (all right, all wrong, first section wrong, wrong then right, per item), uitkomsten, feedback zoals de kandidaat hem ziet, "Selection (seed 42)" en "Route" met elke sprong en wat hij oversloeg |
| engine | `createTestSession` (selectie, volgorde, sprongen, item sessions, outcome processing); de Route-zinnen komen uit `decisions` en `skipped` |
| problemen | ✓ statusbalk "n problems" (F8 = volgende, springt naar het element); regels uit de validatielaag (TEST-01 t/m TEST-09, EXPR-02 …) |
| QTI | ✓ File › Show QTI |

## Toetsenbord

F6 wisselt pakket/overzicht/properties; pijlen in het overzicht; Alt+Shift+pijlen verplaatsen; Insert voegt een
sectie toe; Delete verwijdert; Space/Enter in het pakket kiezen en toevoegen; Ctrl+PageDown/PageUp wisselen van
blad; F8 volgend probleem; F9 verloop. Help › Keyboard shortcuts (F1).
