# 0005 — Visuele richtlijn (ontwerpstap 0)

Datum: 2026-11-26 · Status: besloten (team, op advies van de jury)

Audit 2026-12-26 (66da0455): deels vervangen door ADR 0031 (kleur, schiltypografie, vormen en diepte); de principes gelden. Zie `docs/team/adr-audit-2026-12-26.md`.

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
1. **Pagina in donker thema:** standaard licht, iets gedimd; donkere pagina als optie (View ›
   Dark page, zie de aanvulling hieronder).
2. **Accentkleur:** vast (petrol), niet de systeemkleur; systeemkleuren alleen bij forced colors.
3. **Itemfont:** Source Serif 4 (OFL), zelf gehost, gedeeld door documentvlak en preview.
   Een schreefloos alternatief (Source Sans 3) is niet nu; heroverwegen als de
   pariteitstest staat.

## Gevolgen
Ontwerper B levert de definitieve richtlijn in `docs/ontwerpen/00-visuele-richtlijn/definitief/`
met tokens als bruikbaar bestand. Lint of geen lint wordt beslist in stap 1.

## Aanvulling 2026-12-25: donkere pagina

View › Dark page maakt ook de pagina donker. De keuze is alleen te bedienen in het donkere thema
(gekozen, of gevolgd van het systeem); in het lichte thema is het menu-item uitgeschakeld met de
reden "Only in the dark theme.". De keuze wordt per computer bewaard (`flags`, localStorage) en
standaard staat hij uit. Ook de themakeuze zelf (View › Theme) wordt zo bewaard.

- De kleuren staan in `tokens.json` onder `darkPage`; `tokens.css` past ze toe bij
  `data-page="dark"` op `<html>`, alleen in het donkere thema en niet bij forced colors. Tekst haalt
  minstens 4,5:1 (WCAG 2.2 SC 1.4.3), kaders, bedieningselementen, selectie en focus minstens 3:1
  (SC 1.4.11); `tokens.test.ts` bewaakt dat.
- Plaatjes blijven zoals ze zijn. Een tekening met doorzichtige achtergrond en donkere lijnen is op
  de donkere pagina slechter te zien; we kleuren plaatjes niet om.
- **De Preview blijft licht** (de gedimde pagina). De Citolab-player schildert zijn eigen witte
  vlakken; donkere tekst-kleuren zouden daarop onleesbaar zijn, en de Preview toont wat de student
  ziet.
