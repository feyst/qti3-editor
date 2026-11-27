# Variant B (stap 8) — kaart: waar zit elk element en attribuut

Prototype: [index.html](index.html). Rationale: [rationale.md](rationale.md). Bron en tests:
[bron/](bron/). Volledigheid volgt [spec-brief.md](../spec-brief.md) (`spec/coverage/toets.json`).

**Klikbaar** = zit in het prototype en is getest in `bron/paths.mjs`. **Ontwerp** = de plek staat
vast in dit ontwerp, maar is niet uitgewerkt in het prototype.

## Leeswijzer

De toets is een **overzicht**, zoals de Overzichtsweergave van Word. De toets zelf is de titelregel,
test parts en secties zijn koppen, en vragen zijn regels onder een kop. Een vraag hoort bij de kop
erboven. Het pakket staat links, Properties rechts.

| Waar | Wat |
|---|---|
| Links: *Questions in this package* | Filter en een lijst met meervoudige selectie (Space, Shift+↓, Ctrl+A). Enter, *Add below “…”* of slepen voegt toe onder de regel waar je was |
| Midden: het overzicht | Pijltjes lopen door de regels; ← → klappen in en uit; **Alt+Shift+↑/↓** verplaatst (een sectie met haar vragen); **Alt+Shift+→/←** nest of ontnest een sectie; Ctrl+Enter maakt een nieuwe sectie; Delete verwijdert; Alt+Shift+1 toont alleen koppen, Alt+Shift+A alles |
| Op elke regel | Labels voor wat **op die regel** is ingesteld ("2 tries", "pick 3 of 5", "after this: …") |
| *Show settings* (Ctrl+Shift+8) | Elke vraag toont haar geldende instellingen mét herkomst: "2 tries (from Section A)" |
| Rechts: Properties | De instellingen van de gekozen regel. Elke overerfbare instelling noemt haar herkomst: "Same as Section A: 2 tries" / "set here" / "QTI default" |
| Werkbalk *Run through* (F9) | Een doorloop met seed: welke vragen, in welke volgorde, welke overgeslagen, en de toetsscore uit de engine |
| Statusbalk › *Points* | Het Points-blad van de werkmap (ADR 0034) op toetsniveau: score als som of percentage, gewicht en tags per vraag, feedback aan het eind |
| Statusbalk › *Rules* | Outcome processing en de paden (pre-conditions, jumps) als formules met een zin |
| Problems | TEST-01 t/m TEST-08 en de voorstellen hieronder |
| Menu *Test* | Vervangt *Item* zodra een toets actief is (ADR 0012); bevat dezelfde opdrachten |

## `qti-assessment-test` (`info§4.4`)

| Spec | Waar | Status |
|---|---|---|
| `identifier`! | Titelregel › Properties › *More › Name* | Klikbaar |
| `title`! | Titelregel › *Title*; ook de documenttab | Klikbaar |
| `tool-name`, `tool-version` | Door de editor geschreven bij opslaan (stap 10) | Ontwerp |
| `qti-outcome-declaration` | Gemaakt door het Points-blad (SCORE, MAXSCORE, PERCENT, SCORE_A, TEST_FEEDBACK). Eigen outcomes en lookup tables: *Rules › Variables*, als in stap 4 | Klikbaar (gemaakte); eigen: ontwerp |
| `qti-context-declaration` | *Rules › Variables*, als in stap 4 | Ontwerp |
| `qti-time-limits` | Titelregel › *Time › At most … minutes* | Klikbaar |
| `qti-stylesheet` | *Test › Stylesheets…* (bewaard, als bij items) | Ontwerp |
| `qti-rubric-block` | Zie *Rubric blocks* | Ontwerp |
| `qti-test-part`+ | Kopregels *Part 1*, *Part 2* | Klikbaar (één part); meer: ontwerp |
| `qti-outcome-processing` | Points-blad (gewone vorm) en *Rules* (alles) | Klikbaar |
| `qti-test-feedback` | Points › *Feedback at the end of the test* | Klikbaar |

## `qti-test-part` (`info§5.159`)

| Spec | Waar | Status |
|---|---|---|
| `identifier`! | Part › *More › Name* | Klikbaar |
| `title` | Part › *Title* | Klikbaar |
| `navigation-mode`! | *How students go through Part 1*: "One question at a time, in order" (linear) / "Freely, back and forth" (nonlinear). Wordt altijd geschreven | Klikbaar |
| `submission-mode`! | *When answers are handed in*: "After each question" (individual) / "All together at the end of the part" (simultaneous). Wordt altijd geschreven | Klikbaar |
| `qti-pre-condition`, `qti-branch-rule` | *Conditions and jumps* (zie onder); op een part altijd geldig | Klikbaar |
| `qti-item-session-control` | *Question settings* van het part | Klikbaar |
| `qti-time-limits` | *Time* van het part | Klikbaar |
| `qti-rubric-block` | Zie *Rubric blocks* | Ontwerp |
| `qti-assessment-section-ref` | *Insert › Section from another file…*: een kopregel met een koppelingsteken en de bestandsnaam; elke verwijzing een eigen naam (TEST-04, TEST-07) | Ontwerp |
| `qti-test-feedback` op part | Part › *Feedback at the end of this part*, zelfde dialoog als bij de toets | Ontwerp |
| Nieuw part | *Insert › Part* (kop op niveau 1, zoals een sectie-einde in Word) | Ontwerp |

## `qti-assessment-section` (`info§4.2`)

| Spec | Waar | Status |
|---|---|---|
| `identifier`! | Sectie › *More › Name* (voorgesteld als A, B, …) | Klikbaar |
| `title`! | Sectie › *Title*; F2 op de kop | Klikbaar |
| `visible`! | *Students see this title*; uit = label "title hidden". Wordt altijd geschreven | Klikbaar |
| `required` | *More › Always include this section when its parent picks* | Klikbaar |
| `fixed` | *More › Keep in place when its parent shuffles* | Klikbaar |
| `keep-together` | *More › Keep its questions together when shuffled (only when the title is hidden)* | Klikbaar |
| Geneste secties | Alt+Shift+→ / ← op de kop (Word: degraderen/promoveren); ook slepen | Klikbaar |
| `qti-selection` `select`! | *Which questions, in which order › Pick [3] of 5 at random* | Klikbaar |
| ↳ `with-replacement` | *More › A question can be picked more than once* | Klikbaar |
| ↳ extensies | Gelezen en bewaard, niet bewerkbaar (ADR 0015) | Ontwerp |
| `qti-ordering` `shuffle` | *Shuffle the order* | Klikbaar |
| ↳ extensies | Gelezen en bewaard (ADR 0015) | Ontwerp |
| `qti-adaptive-selection` | Sectie › *Which questions › Chosen by an adaptive engine (CAT)*: vier velden voor `qti-adaptive-engine-ref`, `-settings-ref`, `qti-usagedata-ref`, `qti-metadata-ref` (elk identifier + href); sluit *Pick* en *Shuffle* uit; geen doorloop (ADR 0015) | Ontwerp |
| `qti-pre-condition`, `qti-branch-rule`, `qti-item-session-control`, `qti-time-limits` | Zoals bij part | Klikbaar |
| `qti-rubric-block` | Zie *Rubric blocks* | Ontwerp |
| `xi:include` | Een regel "Included: file.xml", bewaard | Ontwerp |
| Lege sectie (TEST-08) | Toegestaan tijdens het werk, fout in Problems (ADR 0015) | Klikbaar |

## `qti-assessment-item-ref` (`info§5.6`)

| Spec | Waar | Status |
|---|---|---|
| `identifier`! | Het item-identifier (ADR 0015); tweede opname van dezelfde vraag krijgt `q01-2`; *More › Name in the test* met een waarschuwing bij afwijken | Klikbaar |
| `href`! | Volgt uit de vraag in het pakket (`items/q01.xml`) | Klikbaar |
| `required` | *Always included when the section picks* | Klikbaar |
| `fixed` | *Stays in place when the section shuffles* | Klikbaar |
| `category` | *Tags* (Properties en Points-blad) | Klikbaar |
| `qti-weight` (`identifier`, `value`) | *Counts [2] times* (Properties en Points-blad); identifier `W` | Klikbaar |
| ↳ meer gewichten per vraag | *Rules › Weights*: een kolom per gewicht | Ontwerp |
| `qti-variable-mapping` | *More › SCORE is called …* | Klikbaar (één mapping); meer: ontwerp |
| `qti-template-default` | *More › Starting values for variables*: per templatevariabele van de vraag een formule (stap 6). In het prototype hebben de vragen geen variabelen | Ontwerp |
| `qti-pre-condition`, `qti-branch-rule`, `qti-item-session-control`, `qti-time-limits` | Zoals bij part | Klikbaar |

## Item session control (`info§7.19`)

Op part, sectie en vraag. Elke rij is een keuzelijst waarvan de eerste optie de geërfde waarde mét
herkomst is ("Same as Section A: 2 tries", "Default: 1 try"); daaronder staat "set here",
"from Section A" of "QTI default".

| Attribuut | Label | Status |
|---|---|---|
| `max-attempts` | *Tries per question*: 1, 2, 3, 5, Unlimited (0). Afwezig = 1 (default getoond) | Klikbaar |
| `show-feedback` | *More question settings › Show feedback after the last try*; hint bij > 1 poging zonder feedback | Klikbaar |
| `allow-review` | *Let students look back* | Klikbaar |
| `show-solution` | *Show the correct answer* | Klikbaar |
| `allow-comment` | *Let students add a comment* | Klikbaar |
| `allow-skipping` | *Let students skip a question* (TEST-06 bij simultaneous) | Klikbaar |
| `validate-responses` | *Check the answer is complete before handing in* (TEST-06 bij simultaneous) | Klikbaar |

## Tijd (`info§7.40`)

| Attribuut | Waar | Status |
|---|---|---|
| `max-time` | *Time › At most … minutes* (geschreven in seconden) | Klikbaar |
| `min-time` | *More about time › At least … minutes* (TEST-06 buiten linear) | Klikbaar |
| `allow-late-submission` | *More about time › Accept answers handed in late* | Klikbaar |
| `duration` in formules | *Rules*: `duration`, `A.duration` in de formulelijst | Ontwerp |

## Voorwaarden en sprongen (`info§5.23`, `info§2.8.3`)

| Spec | Waar | Status |
|---|---|---|
| `qti-pre-condition` | *Ask only if…*: zin "If [the points in ▾][Section A ▾] are [at least ▾][3]" | Klikbaar |
| `qti-branch-rule` | *Add a jump…*: dezelfde zin + "then [skip ▾][Section B ▾]" | Klikbaar |
| ↳ `target` sectie/vraag | *go on at …* (alleen regels verderop in hetzelfde part) | Klikbaar |
| ↳ *skip X* | De editor rekent het doel uit: de regel na X, of `EXIT_TESTPART` als X de laatste is | Klikbaar |
| ↳ `EXIT_SECTION`, `EXIT_TESTPART`, `EXIT_TEST` | *leave this section* / *end the part* / *end the test* | Klikbaar |
| Punten van een sectie | De editor maakt een toets-outcome `SCORE_A` = SUM(TEST_VARIABLES(SCORE, section A)) in outcome processing, want toetsexpressies mogen niet in een voorwaarde (EXPR-02) | Klikbaar |
| Punten van een vraag | `q01.SCORE` | Klikbaar |
| Toetsscore / percentage tot nu toe | `SCORE` / `PERCENT` | Klikbaar |
| Eigen formule | *Rules* (formulenotatie van stap 4) | Ontwerp |
| Zichtbaar als pad | Label "after this: …" op de bron, "skipped if …" op het doel, een lijn links langs de regels die kunnen wegvallen; in *Run through* "skipped: jump after Section A" | Klikbaar |
| TEST-01 (alleen linear) | Melding in Properties en Problems bij nonlinear | Klikbaar |
| TEST-02 (vooruit, bestaat) | De dialoog biedt alleen regels verderop aan; verwijderde doelen nemen de sprong mee | Klikbaar |

## Toetsscore en outcome processing (`info§5.102`, `info§2.9`)

| Spec | Waar | Status |
|---|---|---|
| Som van alle SCORE's | Points › *All points added up*: `SUM(TEST_VARIABLES(SCORE))` | Klikbaar |
| Percentage | Points › *A percentage of the most points possible*: `MAXSCORE = SUM(OUTCOME_MAXIMUM(SCORE))`, `PERCENT = ROUND_TO(SCORE ÷ MAXSCORE × 100)` (ADR 0029: normal-maximum per item) | Klikbaar |
| `weight-identifier` | Zodra één vraag een ander gewicht heeft, gebruiken SCORE en MAXSCORE `W` (ADR 0021 nr. 6–8) | Klikbaar |
| `section-identifier` | Score per sectie (gemaakt voor sprongen; zelf: *Rules*) | Klikbaar (gemaakt) |
| `include-category`/`exclude-category` | *Rules*: "score per tag" | Ontwerp |
| `qti-number-correct/-incorrect/-presented/-responded/-selected`, `qti-outcome-minimum` | *Rules › Insert formula* (groep F van stap 4) | Ontwerp |
| `qti-outcome-condition`, `qti-set-outcome-value` | Gemaakt door Points; zelf in *Rules* | Klikbaar (gemaakt) |
| `qti-lookup-outcome-value` | *Rules*, als in stap 4 (bv. cijfer uit percentage) | Ontwerp |
| `qti-exit-test`, `qti-outcome-processing-fragment`, `xi:include` | *Rules*; fragment en include bewaard | Ontwerp |

## Test feedback (`info§5.157`)

| Attribuut | Waar | Status |
|---|---|---|
| `access`! | *Feedback at the end of the test* = `atEnd`; *More › Show straight after each answer* = `during` | Klikbaar (atEnd); during: ontwerp |
| `outcome-identifier`!, `identifier`! | Volgen uit de zin ("the percentage is at least 70" → `TEST_FEEDBACK` = `FB_PCT_70`) | Klikbaar |
| `show-hide`! | Altijd `show` geschreven; *hide* via *More* | Klikbaar (show) |
| `title` | *More › Title* | Ontwerp |
| Inhoud (`qti-content-body`) | Het tekstveld; rijke tekst als in stap 5 | Klikbaar (platte tekst) |

## Rubric blocks (`info§5.160`)

| Spec | Waar | Status |
|---|---|---|
| `qti-rubric-block` op toets, part, sectie | *Insert › Instructions*: een tekstblok direct onder de kop, met *Who reads this* (`view`: candidate, author, proctor, scorer, testConstructor, tutor) | Ontwerp |
| `use` (optioneel op toetsniveau) | *More › Purpose* | Ontwerp |
| `qti-printed-variable` erin | *Insert › Field* (stap 6) | Ontwerp |
| RUBRIC-01 (niet genest) | Het commando is uit binnen een instructieblok | Ontwerp |

## Doorloop (brief punt 5)

| Wat | Waar | Status |
|---|---|---|
| Seed | *Run through › Seed*; dezelfde seed geeft dezelfde doorloop | Klikbaar |
| Nieuwe doorloop | *New run* / F9 | Klikbaar |
| Antwoorden | *Answers*: wisselend (uit de seed), alles goed, alles fout, fout in de eerste sectie; per vraag *In this run: Right / Wrong / Wrong, then right* | Klikbaar |
| Selectie, volgorde, sprongen | Per regel: "#3 right · 1 pt", "not picked", "skipped: jump after Section A"; de volgorde staat onder *How this score was worked out* | Klikbaar |
| Pogingen | Elke vraag in de item-sessie van de app met haar geldende `max-attempts` (ADR 0033) | Klikbaar |
| Score | `createTestEnvironment` + `runOutcomeProcessing` na elk antwoord; voorwaarden via `evaluateRuleCondition` | Klikbaar |
| CAT | Geen doorloop (ADR 0015) | Ontwerp |
| Tijd | Niet gesimuleerd (stap 11) | Buiten deze stap |

## Validatieregels

| Regel | Hoe de UI het toont |
|---|---|
| TEST-01 | Warning op de regel met een sprong of voorwaarde in een vrij part |
| TEST-02 | Kan via de dialoog niet ontstaan; een doel dat verdwijnt geeft een fout |
| TEST-03 | Fout bij "pick 6 of 5" en bij te weinig voor de verplichte vragen |
| TEST-04 | Fout bij een dubbele naam of een punt in een naam; tweede opname krijgt `-2` |
| TEST-05 | Fout bij een adaptieve vraag in een simultaan part (ontwerp: het pakket weet of een vraag adaptief is) |
| TEST-06 | Warnings bij skippen/valideren/meer pogingen in simultaan, en `min-time` buiten linear |
| TEST-06 (voorstel) | Warning: een sprong op punten in een simultaan part ziet nog geen punten |
| TEST-07 | Verwijzingen komen uit het pakket; een ontbrekend bestand is een fout (ontwerp) |
| TEST-08 | Lege sectie (en een vraag buiten een sectie) |
| EXPR-02 | De zin biedt alleen toegestane bronnen; de editor maakt `SCORE_A` |
| ADR 0015 | Warning als de naam in de toets afwijkt van de vraag |
