# 0026 — Associate-standaard, haalbare sleutel en `max-associations` bij gap match

Datum: 2026-11-26 · Status: besloten (spec-analist, op vraag van de lead). Aanvulling op ADR 0020 §2.

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

Bron: open punten in `docs/ontwerpen/03-interactie-editors/definitief/interacties.md` §7.

## 1. Standaard voor een nieuwe associate-interactie

**Spec.**
- `match-max` op `qti-simple-associable-choice` is verplicht. Het is het maximale aantal keuzes
  waarmee deze keuze geassocieerd mag worden; 0 is onbeperkt (info §5.131.6).
- `max-associations` heeft als default 1; 0 is onbeperkt. Boven 1 (of bij 0) moet de respons
  multiple zijn (info §5.8.2; BIND-03).
- De respons heeft base-type `pair`, dus de paren zijn ongericht.

**Afleiding.** Met `match-max="1"` op elke keuze zit elke keuze in hoogstens één paar. Het
grootste aantal paren is dan ⌊n/2⌋, bij n keuzes. Een hogere `max-associations` kan de
kandidaat niet bereiken; een lagere maakt een volledige koppeling onmogelijk.

**Besluit.** De standaard uit het ontwerp klopt spec-technisch en is verstandig voor de gewone
vraag "maak paren":
- elke keuze krijgt `match-max="1"` en `match-min="0"`; `match-max` wordt altijd geschreven,
  omdat het verplicht is;
- `max-associations` wordt ⌊n/2⌋ en `min-associations` 0;
- de respons is **altijd multiple**, ook als ⌊n/2⌋ ≤ 1. De spec staat multiple bij één paar
  toe, en zo verandert de vorm van de sleutel niet als er keuzes bijkomen;
- de editor houdt `max-associations` op ⌊n/2⌋ zolang de auteur hem niet zelf heeft ingesteld
  en alle keuzes `match-max="1"` hebben. Zet de auteur `match-max` ergens hoger of op 0
  (bijvoorbeeld één begrip met meerdere partners), dan stopt het automatisch bijwerken. De
  waarde blijft dan staan en AUTH-11 bewaakt dat de sleutel haalbaar blijft.
- Bij een oneven n blijft één keuze over. Dat is een afleider en geen fout.

## 2. Sleutel die de kandidaat niet kan geven (AUTH-11)

**Spec.** Er is geen regel die eist dat `qti-correct-response` binnen `max-choices`,
`max-associations` of `match-max` past. Wel zegt info §5.115.5 dat het de waarde is die "the
only possible value of the response variable to be considered correct" of een optimale waarde
is. Een waarde die de interactie niet kan opleveren, past daar niet bij. BIND, MINMAX en VAL
dekken dit niet:
- BIND-03 gaat over de cardinality;
- MINMAX gaat over grenzen ten opzichte van elkaar;
- VAL-01 gaat over base-type en aantal bij single.

**Besluit.** Auteursregel **AUTH-11**, error. Volgens ADR 0022 is het item dan kapot voor de
kandidaat: bij `match_correct` kan niemand het goed hebben, en de getoonde oplossing kan de
kandidaat niet geven. De regel toetst:
- het aantal waarden tegen `min-`/`max-choices` en `min-`/`max-associations`;
- per keuze het aantal paren tegen `match-max`;
- bij gap match het aantal keuzes per gap: "Each gap can have at most one choice associated
  with it" (info §5.57).

## 3. Ontbrekende `max-associations` bij gap match en graphic gap match

**Spec.** In QTI 3 hebben `qti-gap-match-interaction` en `qti-graphic-gap-match-interaction`
`max-associations` met default 1 (info §5.57.3, §5.60.2). De klassebeschrijving zegt echter dat
de respons "single or multiple cardinality, depending on the number of gaps" heeft, en dat elke
gap hoogstens één keuze krijgt: de grens volgt dan uit het aantal gaps. QTI 2.x kende het
attribuut niet. Twaalf officiële voorbeelden met meerdere gaps laten het weg; letterlijk
gelezen kan de kandidaat daar maar één gap vullen. De spec spreekt zichzelf hier tegen.

**Besluit.**
- Bij lezen en valideren: ontbreekt `max-associations` bij deze twee interacties, dan is de
  bovengrens het aantal gaps (bij graphic gap match het aantal `qti-associable-hotspot`'s), en
  niet 1. Zo geven de officiële voorbeelden geen fout bij AUTH-11.
- Bij schrijven: de editor schrijft `max-associations` altijd expliciet, gelijk aan het aantal
  gaps, zodat het item niet afhangt van hoe een player de default leest.
- Op de 1EdTech-lijst (vraag 16 in `docs/specs/07-open-vragen.md`).

## Gevolgen
- `spec/rules/catalog.json`: AUTH-11 is nieuw.
- AUTH-10 geldt ook voor order met `shuffle="true"` als alle keuzes `fixed="true"` hebben;
  dan schudt er niets (info §5.97.1, §5.132.2).
- `docs/validatieregels.md` is opnieuw gegenereerd.
- model-validatie: AUTH-11 implementeren en AUTH-10 uitbreiden, met testgevallen.
- Interactie-editors (stap 3): associate-standaard volgens §1; gap match en graphic gap match
  schrijven `max-associations` volgens §3.

## Correctie (2026-11-26, spec-analist): graphic gap match
§2 en §3 behandelden graphic gap match als gap match. Dat klopt niet. Info §5.60 zegt: "Unlike
the simple gapMatchInteraction, each gap can have several choices associated with it if desired,
furthermore, the same choice may be associated with an associableHotspot multiple times". De
respons is altijd multiple. Daarom:
- **AUTH-11**: de controle "één keuze per gap" geldt alleen voor `qti-gap-match-interaction`. Bij
  graphic gap match begrenzen alleen `match-max` van het gebied (`qti-associable-hotspot`) en
  van de keuze (`qti-gap-text`/`qti-gap-img`). Een herhaald paar is toegestaan.
- **Ontbrekende `max-associations` bij graphic gap match**: bij lezen en valideren is er geen
  bovengrens uit `max-associations`, alleen `match-max`. Het aantal gebieden is geen
  bovengrens, omdat een gebied meerdere keuzes mag krijgen.
- **Schrijven bij graphic gap match**: `max-associations` altijd expliciet. De standaard is de
  som van de `match-max` van de gebieden. Is één daarvan 0, dan wordt de standaard 0
  (onbeperkt).
- Gap match blijft zoals in §3: de bovengrens is het aantal gaps.
