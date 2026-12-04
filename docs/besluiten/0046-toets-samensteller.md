# 0046 — Toets-samensteller (ontwerpstap 8)

Datum: 2026-12-04 · Status: besloten (team, op advies van de jury)

## Context
Drie varianten, blind beoordeeld met spec-oordeel in Chromium en WebKit
(`docs/ontwerpen/08-toets-samensteller/jury.md`): A "The test as an outline" 67/75, B "De toets als
overzicht" 58, C "Het draaiboek" 53. C telde overgeslagen vragen niet mee in het maximum (in strijd
met ADR 0036); B schreef `SCORE_<S>` zonder NULL-guard en gewicht en bood EXIT_SECTION aan op een
sectie direct in het part (TEST-02).

## Keuze
Variant A: de toets als **overzicht** (treegrid zoals de overzichtsweergave van Word) met parts,
secties en items en kolommen voor selectie, pogingen, tijd en punten; geërfde waarden grijs met hun
bron ("from section A"), in Properties "Same as above"; sprongen en voorwaarden als eigen regels in
het overzicht (zin, formule, wat ze overslaan); bladen Outline · Test score · Rules (werkmap van ADR
0034, outcome processing bewerkbaar); Try the test met één kandidaat en een seed via
`createTestSession`. Volgt ADR 0036 en 0037 exact.

Overnemen uit B: *Show settings* (Ctrl+Shift+8), Alt+Shift+1 voor alleen de koppen, de uitslag van
een doorloop op de regels.
Overnemen uit C: afnamekolommen in het overzicht (optioneel, uit dezelfde `createTestSession`), een
kolom per afname op het Rules-blad, "Add the next n unused questions".

## Herstellen in A
1. Het doel van een sprong in gewone taal ("skip Section B").
2. De kolom "in words" op Rules in gewone zinnen, geen attribuutnamen.
3. Toegankelijke naam gelijk aan het zichtbare label ("At least", WCAG 2.5.3).
4. Een bereik kiezen in het pakket met Shift+↓.

## Beslispunten
1. **Eén verloop** voor editor en preview: altijd `createTestSession`, geen eigen simulatie.
2. **Sprong op de bron** ("after Section A, if … skip Section B"); *Only if…* blijft de
   pre-condition op het doel.
3. **Sectiescore:** de standaardvorm van ADR 0037 §2, met hetzelfde gewicht als de toetsscore.
4. **Afnamekolommen** standaard uit, met één klik aan.
5. **Dekking (dekkingsaudit):** `qti-outcome-processing-fragment` en `xi:include` in een toets worden
   bewerkbaar zoals in stap 4 (groep met een naam; gedeeld fragment), niet vergrendeld. Wat in A
   alleen geschetst is — rubric blocks en stylesheets op toetsniveau, adaptive selection en
   section-ref, test feedback *during* en op een part, eigen declaraties op toetsniveau — wordt bij de
   bouw uitgewerkt op de plek die `kaart.md` aanwijst (onder *More at this level*).

## Gevolgen
- Bouw na stap 6 in `packages/editor`/`apps/web`; toetspreview (stap 11) gebruikt hetzelfde verloop.
