# 0012 — Applicatieschil (ontwerpstap 1)

Datum: 2026-11-26 · Status: besloten (team, op advies van de jury)

Audit 2026-12-26 (66da0455): geldt; de genoemde bestanden en code zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
Drie varianten, blind beoordeeld (`docs/ontwerpen/01-applicatieschil/jury.md`):
B "Word met weergaven" 63/75, A "Word met een pakketmap ernaast" 61, C "Pages and views" 59.

## Keuze
Variant B is de basis.
1. **Geen lint.** Menubalk (macOS: systeemmenubalk), één werkbalk met contextgroep voor de
   selectie, en Alt+Q-zoeken dat opdrachten, eigenschappen en QTI-namen vindt en de focus in
   het veld zet. "Waar zou je X zoeken?" gaat mee in de eerste gebruikerstest.
2. **Documenttabs, één pakket per venster.** Een tweede pakket opent in een nieuw venster of
   browsertabblad. Pakketpaneel krijgt een filter.
3. **Eén UI met progressieve onthulling**, geen Simple/Expert-schakelaar. Weergaven
   Page / Structure / XML (bewerkbaar sinds ADR 0059; was alleen-lezen) / Preview. Scoring, feedback en toegankelijkheid van
   een object staan bij dat object in het eigenschappenpaneel ("More options · n", Show QTI
   names); regel-editors openen als eigen tab.
4. **Preview op dezelfde plek** (Ctrl+F2 / Esc) met Result-paneel rechts; naast elkaar en
   apart venster worden opties in stap 11.
5. **Opslaan:** zie ADR 0013.

Overnemen uit C: rij "How should students answer?" op een lege vraag, Mark correct zichtbaar
zolang er geen antwoord is, F6 tussen regio's, sluitdialoog in Firefox met wijzigingenteller,
tijdstempel in downloadnaam, "How this score was worked out".
Overnemen uit A: tegel Multiple choice op Start, contextgroep in de werkbalk, Result-paneel
rechts in preview, keuze .zip/map/.xml in de opslagdialoog, vaste infobalk in Firefox.
Herstellen in B: focusbeheer (geen val naar body), invoegen zonder lege extra's,
AltGr-veilige sneltoetsen met verbodenlijst in de toetsbindingstabel, overlap in Insert-menu.
