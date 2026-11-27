# Variant C (stap 8) — kaart: waar zit elk element en attribuut van de toets

Prototype: [index.html](index.html). Rationale: [rationale.md](rationale.md). Bron voor volledigheid:
[../spec-brief.md](../spec-brief.md).

## Leeswijzer: het draaiboek

De toets is één tabel (treegrid), weergave **Running order**.

| Deel | Waar | Wat erin zit |
|---|---|---|
| **Rijen** | de tabel | *Test* · *Part* · secties (genest, in te klappen) · vragen. Een ingeklapte sectie toont haar aantal vragen en haar uitkomst per afname. |
| **Kolommen = regels** | *Pick* · *Order* · *Time (min)* · *Tries* · *Weight* · *Path* | elke regel op de rij van het niveau dat hem bepaalt. Een geërfde waarde staat cursief in een gestippeld vak met `↑` en "from Section A". |
| **Path** | laatste regelkolom | pre-conditions en branch rules als zin; de knop opent een rij eronder met de zinnen |
| **Sittings** | kolommen rechts | per gesimuleerde afname (soort leerling + seed): per vraag de plek in het verloop en de score, of "not picked" / "skipped by the rule on …"; per sectie "2 of 3" |
| **Onderste rijen** | onder de vragen | de zin "The test score is […]" met de uitkomst per afname; de berichten van de toets met "shown / not shown" |
| **Scoring** | weergave naast Running order | de Rules-tab van de werkmap (ADR 0034): outcome processing in formulenotatie met een kolom per afname, en de padregels |
| **Properties** | rechts | alle attributen van de gekozen rij, met bij item session control per instelling waar de waarde vandaan komt |
| **Problems** | onder de tabel | de regels van het model (`validate`, `checkSerializable`), met de naam van de rij ervoor; `F8` |

Toetsen: `↑` `↓` rijen · `←` `→` inklappen · `Enter` in de rij · `Insert` vragen toevoegen ·
`Ctrl+Alt+S` sectie · `Alt+Shift+↑/↓` verplaatsen · `Alt+Shift+←/→` uit of in een sectie ·
`Delete` · slepen (op een sectie = erin, op een vraag = ervoor).

## Opbouw

| Spec | Waar |
|---|---|
| `qti-assessment-test` `identifier`, `title` | rij *Test* (titel); Properties › *Identifier*, *Title* |
| – `tool-name`, `tool-version` | Properties › *Made with* |
| – `qti-outcome-declaration`, `qti-context-declaration` | SCORE, MAXSCORE, PERCENT, FEEDBACK en SCORE_<sectie> maakt de editor; eigen declaraties en lookup tables: Variables-tab van de werkmap |
| – `qti-stylesheet` | algemene laag (stap 2) |
| `qti-test-part` `identifier`, `title` | rij *Part*; *+ Part*; Properties |
| `qti-assessment-section` `identifier`, `title` | rij; *+ Section* (`Ctrl+Alt+S`); titel in de rij |
| – genest | `Alt+Shift+→` zet een sectie in de sectie erboven |
| `qti-assessment-item-ref` `identifier`, `href` (TEST-07) | *Add questions* / `Insert`: "de volgende n" of aanvinken met zoeken; Properties › *Identifier*, *File* |
| – identifier = dat van het item; tweede opname eigen identifier (ADR 0015) | voorgesteld; afwijken mag, met de waarschuwing; `q01_2` bij een tweede opname |
| – punt in een identifier, dubbele identifiers (TEST-04) | geweigerd met de reden |
| `qti-assessment-section-ref` (`identifier`, `href`), `xi:include` | Insert › *Section from a file* (genoemd in Properties van een sectie; niet in het prototype) |
| Lege sectie (TEST-08) | mag tijdelijk; fout van het model in Problems |

## 1. Navigatie en indiening

| Spec | Waar |
|---|---|
| `navigation-mode` | in de rij van de part: "questions come [one by one, in order / in any order, back and forth]"; Properties |
| `submission-mode` | idem: "answers are handed in [per question / all at once at the end]" |
| TEST-05, gevolgen van simultaneous | melding bij de keuze; fout van het model |

## 2. Secties

| Spec | Waar |
|---|---|
| `visible` (verplicht) | Properties › *Students see it as a section*; in de rij "not shown as a section" |
| `keep-together` | Properties › *Keep its questions together when the level above shuffles* |
| `required`, `fixed` (sectie en item-ref) | Properties › *Always picked*, *Stays in place*; labels in de rij |

## 3. Selectie en volgorde

| Spec | Waar |
|---|---|
| `qti-selection` `select` (TEST-03) | kolom **Pick**: "[3] of 5"; leeg = alle |
| – `with-replacement` | Properties › *The same one may be picked more than once* |
| `qti-ordering` `shuffle` | kolom **Order**: as listed / shuffled |
| Extensies in selection/ordering | gelezen en bewaard |
| `qti-adaptive-selection` · `qti-adaptive-engine-ref` | Properties van de sectie › *Picked by an outside engine (address)*; Pick en Order vervallen dan |
| – `-settings-ref`, `qti-usagedata-ref`, `qti-metadata-ref` | drie adressen, bewaard en bewerkbaar in de algemene laag (ADR 0015); geen simulatie |

## 4. Pre-conditions en branch rules — kolom Path

| Spec | Waar |
|---|---|
| `qti-pre-condition` | *Only if…*: "Only if [the score of Section A] [is at least] [1]; otherwise this is skipped." |
| `qti-branch-rule` `target` | *After this, if…*: "After this, if [the score of Section A] [is less than] [3]: [skip Section B]." |
| – doel: later element, `EXIT_SECTION`, `EXIT_TESTPART`, `EXIT_TEST` | keuzelijst in gewone taal: *skip X*, *skip X and Y*, *leave this section*, *leave this part of the test*, *end the test*; de editor rekent het doel uit |
| – alleen vooruit, zelfde part (TEST-02) | de lijst biedt alleen wat mag |
| – alleen in linear (TEST-01) | waarschuwing in de padrij en van het model; de afname negeert de regels dan ook |
| De voorwaarde | score van een sectie, van een vraag, of tot nu toe. In het bestand: `qti-variable` op `SCORE_<sectie>` (een outcome die de outcome-regels bijhouden), `ITEM.SCORE` of `SCORE`. Toetsfuncties mogen niet in een padregel (EXPR-02). |
| Andere voorwaarden | formule in de werkmap; de zin toont wat er staat |
| Zichtbaar als pad | de kolommen *Sitting*: wie wat krijgt, en "skipped by the rule on Section A" |

## 5. Tijd

| Spec | Waar |
|---|---|
| `qti-time-limits` `max-time` | kolom **Time (min)** op toets, part, sectie en vraag; geschreven in seconden |
| – `min-time` (TEST-06) | Properties › *At least (minutes)* |
| – `allow-late-submission` | Properties › *Accept answers handed in after the time* |

## 6. Item session control

| Spec | Waar |
|---|---|
| `max-attempts` | kolom **Tries**; een lege cel toont de geërfde waarde met `↑` (niets gezegd = 1) |
| `show-feedback`, `allow-review`, `show-solution`, `allow-comment`, `allow-skipping`, `validate-responses` | Properties › *For each question in here*: per instelling "yes / no (Part 1)" = geërfd, of een eigen keuze |
| Dichtstbijzijnde niveau wint | de afname gebruikt de effectieve waarde (item-sessie van de engine) |
| TEST-06 (alleen bij individual) | hulptekst; fout van het model |

## 7. Item-refs

| Spec | Waar |
|---|---|
| `qti-weight` (`identifier`, `value`) | kolom **Weight** (identifier `W`); meer gewichten: werkmap |
| `qti-variable-mapping` | Properties › *Other names for its outcomes* (`naam in de toets=naam in de vraag`) |
| `qti-template-default` | Properties › *Starting values for a varying question* (`waarde=getal`; formule in de werkmap) |
| `category` | Properties › *Categories*; labels in de rij |

## 8. Outcome processing

| Spec | Waar |
|---|---|
| Standaard "som" / "percentage" | de zin onder de tabel: "The test score is [the sum … / a percentage …]" |
| `qti-outcome-processing`, `qti-set-outcome-value` | Scoring › Rules: `SUM(TESTVARIABLES(SCORE, weight: W))`, `SUM(OUTCOMEMAXIMUM(SCORE, weight: W))`, `SCORE / MAXSCORE * 100` |
| `qti-test-variables`, `qti-outcome-maximum` (+ `weight-identifier`, `section-identifier`) | door de editor gebruikt; zichtbaar in Rules |
| `qti-number-correct/-incorrect/-presented/-responded/-selected`, `qti-outcome-minimum`, `include-category`, `exclude-category` | formules in de werkmap (groep F) |
| `qti-outcome-condition` (if / else-if / else) | ontstaat bij een bericht; verder in de werkmap |
| `qti-lookup-outcome-value`, `qti-exit-test`, `qti-outcome-processing-fragment`, `xi:include` | regelsoorten van de werkmap (ADR 0034) |
| `ITEM.VAR`, `ITEM.n.VAR` | in een padregel "the score of [vraag]"; verder in formules |

## 9. Test feedback en rubric blocks

| Spec | Waar |
|---|---|
| `qti-test-feedback` | *+ Message of the test*: "Show the message [titel] [at the end / right away] when [the percentage] [is at least] [70]: [tekst]" |
| – `access`, `title`, inhoud | in de zin |
| – `outcome-identifier`, `identifier`, `show-hide` | door de editor (`FEEDBACK`, `MSG1`, `show`); `hide` en een bericht op een test part: Properties van het bericht (niet in het prototype) |
| `qti-rubric-block` (`view`, `use` optioneel, RUBRIC-01) | Properties van toets, part en sectie › *Instructions*: tekst en "for whom" |

## Voorbeeld en controle

| Wat | Waar |
|---|---|
| Afname simuleren | *+ Sitting*; per afname de soort leerling (alles goed, alles fout, om en om, goed bij de tweede poging, ongeveer twee op drie) en de **seed** |
| Welke items bij welke selectie en branch | de kolom van de afname |
| Toetsscore narekenen | onderste rijen; Scoring › Rules per regel |
| Engine | `createItemSession` per vraag (met de effectieve `max-attempts`), `createTestEnvironment`, `runOutcomeProcessing`, `evaluateRuleCondition` voor elke voorwaarde; kiezen en husselen met `seededRandom` |
| TEST-regels | Problems, met de tekst van het model |
| 60 items in 6 secties | tweede document: zes ingeklapte rijen met "10 questions" en "8 of 10" per afname |
