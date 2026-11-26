# 0013 — Opslaan van onvoltooid werk

Datum: 2026-11-26 · Status: besloten (team, op advies van de jury)

**Onvoltooid is niet ongeldig.**
- Het model is altijd XSD-geldig. "Geen juist antwoord" of "lege keuze" zijn geldige QTI en
  dus gewone problemen in de problemenlijst.
- Save wordt nooit geblokkeerd en schrijft altijd XSD-geldige QTI. Geen conceptmarkering in het
  manifest, geen aparte conceptopslag; problemen worden bij openen opnieuw berekend.
- Fouten blokkeren alleen "Export for delivery" en "Check package".
- Tussentoestanden die nog geen QTI kunnen zijn (half getypte XML, onvolledige regel) blijven in
  de herstelopslag; Save schrijft dan de laatste geldige versie en meldt dat in de statusbalk.
- Een auteur kan een item expliciet als "nog niet af" markeren via LOM lifeCycle/status = draft.

**Test:** conformiteitstest "opslaan met open problemen geeft XSD-geldige output"
(eigenaar: conformance-tester).
