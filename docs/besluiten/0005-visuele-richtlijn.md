# 0005 — Visuele richtlijn (ontwerpstap 0)

Datum: 2026-11-26 · Status: besloten (team, op advies van de jury)

## Context
Drie onafhankelijke varianten (A "Werkbank en papier", B "Papier op het bureau",
C "Galley"), blind beoordeeld: B 63/75, A 61, C 57. Zie `docs/ontwerpen/00-visuele-richtlijn/jury.md`.

## Keuze
Variant B is de basis, aangevuld met:
- uit A: klik op een probleem zet de focus in het foute veld met een melding wat wél mag;
  waarschuwingslabel op het objectkader; sneltoetslabels uit één toetsbindingstabel;
  wel/niet-lijst; menugedrag bij Enter/Escape;
- uit C: forced-colors-regels; per kleur een tabel waarvoor wel/nooit; ernst als vorm + woord;
  F8 = volgende probleem; "Mark correct" op de keuzerij;
- herstelpunten: pijltjesnavigatie in de menubalk, focus visueel anders dan selectie,
  forced colors en reduced motion uitgeschreven, geen gevulde Preview-knop, fonts zelf gehost.

Open punten, besloten volgens juryadvies:
1. **Pagina in donker thema:** standaard licht, iets gedimd; donkere pagina als optie (later).
2. **Accentkleur:** vast (petrol), niet de systeemkleur; systeemkleuren alleen bij forced colors.
3. **Itemfont:** Source Serif 4 (OFL), zelf gehost, gedeeld door documentvlak en preview.
   Een schreefloos alternatief (Source Sans 3) is niet nu; heroverwegen als de
   pariteitstest staat.

## Gevolgen
Ontwerper B levert de definitieve richtlijn in `docs/ontwerpen/00-visuele-richtlijn/definitief/`
met tokens als bruikbaar bestand. Lint of geen lint wordt beslist in stap 1.
