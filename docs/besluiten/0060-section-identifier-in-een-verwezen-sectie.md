# 0060 — section-identifier en secties in een verwezen sectiebestand

Datum: 2026-12-19 · Status: besloten (spec-analist, op vraag van ontwerper-a via de lead)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Vraag
Mag `section-identifier` in outcome processing verwijzen naar een sectie die binnen een
`qti-assessment-section-ref` ligt, dus pas zichtbaar is na het volgen van de ref? Het gaat om
`qti-test-variables`, `qti-number-correct` en de andere Number-expressies, en om
`qti-outcome-minimum` en `qti-outcome-maximum`.

## Spec
- info§7.27.1 (Number), §7.28.1 (OutcomeMinMax) en §7.39.1 (TestVariables) zeggen alle drie: "If
  specified, only variables from items in the qti-assessment-section with matching identifier are
  matched. Items in sub-sections are included in this definition." Er staat geen beperking bij tot de
  secties die letterlijk in het toetsdocument staan.
- info§7.5 (AssessmentSectionRef): de ref "functions as a facade for the qti-assessment-section to
  which it refers. That means that, at runtime, the document that contains the reference, with the
  refered-to section merged in, should behave exactly the same as a document that has all the same
  sections aggregated in one document."
- In dezelfde paragraaf maakt info§7.5 één uitzondering: "Adaptive test branch rules can only refer
  to included or directly referenced sections […] branching rules should treat referred sections as
  leaf nodes". Voor outcome processing staat er geen uitzondering.
- info§7.5.1: de ref heeft een eigen identifier, "the unique identifier for the section reference".
  Het bestand heeft als root een `qti-assessment-section` met een eigen identifier. Welke van de twee
  na het samenvoegen de naam van de sectie is, zegt de spec niet.

## Besluit
1. **Ja.** Een `section-identifier` mag een sectie binnen een verwezen sectiebestand noemen. Op deze
   manier volgt het uit de facade-zin van info§7.5. Omdat de spec de uitzondering alleen voor branch
   rules maakt, geldt ze niet voor outcome processing. Dit is een interpretatie, geen letterlijke
   spec-tekst.
2. **De ref zelf heet naar zijn eigen identifier.** Een `section-identifier` gelijk aan de identifier
   van de `qti-assessment-section-ref` telt alle items van het verwezen bestand mee. De identifier van
   de root-sectie in dat bestand telt niet als naam. Dit punt laat de spec open. Wij kiezen de ref, om
   twee redenen:
   - hetzelfde bestand mag vaker in de toets staan, met een eigen identifier per ref (ADR 0046 punt 2,
     TEST-04);
   - de engine doet het al zo: `inlineSectionRefs` en de plan-stap in `test-session.ts` geven de
     samengevoegde sectie de identifier van de ref.
3. **Subsecties in het bestand houden hun eigen identifier.** Staat hetzelfde bestand twee keer in de
   toets, dan bestaat zo'n identifier dubbel. Een `section-identifier` daarnaar telt dan de items van
   beide plekken. Of dat bedoeld is, zegt de spec niet. Een catalogusregel maken we nu niet; dat
   gebeurt pas als het in de praktijk voorkomt.
4. **Voor de UI** (ontwerper-a): de keuzelijst voor de sectie van een toetsexpressie toont:
   - de gewone secties;
   - per ref één keuze, met de identifier van de ref;
   - de subsecties binnen het bestand, met hun herkomst ("in <bestand>").

   De root-identifier van het bestand staat er niet in.
5. **Engine:** `createTestEnvironment` werkt al zo, op de toets met ingevoegde refs. Er is niets te
   bouwen.
