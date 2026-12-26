# 0072 — Klok van een sectie of testdeel, en een testdeel verlaten is definitief

Datum: 2026-12-24 · Status: besloten (spec-analist, op vraag van ontwerper-a voor Try the test)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

Bron: ASI Information Model 3.0.1 (info). Geldt voor Try the test en voor wat de editor over een
toets zegt; een andere player mag anders doen waar de spec open is.

## 1. De klok van een sectie of testdeel telt alleen de tijd erin

**Spec.**
- info §2.8.5: "For qti-assessment-sections, qti-test-parts and whole qti-assessment-tests the time
  limits relate to the durations of all the item sessions plus any other time spent navigating that
  part of the test."
- info §2.2.2.2: de `duration` van een item is "the accumulated time … of all Candidate Sessions for
  all Attempts", dus zonder de tijd waarin de sessie suspended was (de leerling was elders).
- info §2.8.5: de tijd van een sectie of testdeel is een ingebouwde `duration` in die scope
  (`<id>.duration`).

**Besluit.** De klok van sectie S telt alleen de tijd die de leerling in S doorbrengt: in de items
van S en op schermen die bij S horen. Gaat de leerling in een nonlinear deel terug naar S1, dan
staat de klok van S2 stil. Een klok die doorloopt vanaf de eerste keer binnengaan, past niet bij
§2.8.5, omdat die tijd niet in de item sessions van S2 zit.

**Open in de spec.** Welke schermen "time spent navigating that part" zijn. Wij tellen een
overzichtsscherm van het hele testdeel mee voor het testdeel en de toets, niet voor een sectie.
`min-time` geldt alleen in linear mode (§2.8.5).

## 2. Een testdeel verlaten is definitief

**Spec.**
- info §2.8.2 en §5.159.4 (navigation-mode): nonlinear betekent "free to navigate to any item in
  the test at any time". De mode is een eigenschap van het testdeel (§5.159: een testdeel "is used
  to control the basic mode parameters that apply to all sections and sub-sections within that
  part").
- info §2.8.2 en §5.159.5 (submission-mode): bij simultaneous gaan de antwoorden "all submitted
  together at the end of the testPart", met één poging per item. Na die verwerking zijn de item
  sessions closed (§2.2.1: "When no more attempts are allowed the item session passes into the
  closed state").
- info §2.8.2: aan het einde van het testdeel moet de player laten zien dat er niet-ingeleverde
  antwoorden zijn. Testfeedback "atEnd" komt "at the end of the test-part" (§2.10).
- info §5.23.1: EXIT_TESTPART "finishes the current test-part immediately".

**Open in de spec.** Nergens staat dat een leerling niet terug mag naar een eerder testdeel. Dat
"any item in the test" letterlijk de hele toets bedoelt, is niet aannemelijk naast de zinnen
hierboven. §2.8.3 spreekt zichzelf tegen ("The overarching test parts are effectively navigated in
nonlinear mode and so can therefore have associated pre-conditions and branch rules", terwijl de
zin ervoor zegt dat die alleen in linear mode gelden).

**Besluit.** Een testdeel verlaten is altijd definitief, voor elke combinatie van
navigation-mode en submission-mode.
- Binnen een nonlinear deel mag de leerling vrij heen en weer. Over de grens van een testdeel
  nooit terug.
- Next op de laatste vraag van een testdeel (of een sprong met EXIT_TESTPART of naar een ander
  testdeel) sluit het deel. Bij simultaneous worden dan de antwoorden van het deel verwerkt.
- Try the test toont "you cannot go back" dus bij elk vertrek uit een testdeel dat niet het
  laatste is. Bij een linear deel geldt dat al per vraag (§5.159.4: "Once the candidate moves on
  they are not permitted to return").
- Een andere player mag terug laten gaan; de editor belooft de docent niets anders dan wat Try the
  test doet.
