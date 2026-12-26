# 0058 — Een include in een toetssectie: welk bestand mag erin

Datum: 2026-12-18 · Status: besloten (spec-analist, op vraag van model-pakket via de lead)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
Model-pakket bouwt de outline-rij voor een `xi:include` in een toetssectie (ADR 0019, aanvulling
2026-12-05: Insert › Include from file… "in een toetssectie, als SectionPart"). De vraag: wat mag het
ingevoegde bestand bevatten, en wie meldt het als het niet past?

Nagerekend op eb19f5f: een include in een sectie naar een bestand met root `p`, een heel
`qti-assessment-item` of een `qti-outcome-condition` geeft alleen een doorgegeven TEST-08
(`empty-section`, via INC-02), en niets als de sectie nog een ander deel heeft. INC-02 draait op het
gevolgde document alleen de catalogusregels, niet de XSD, en de XSD kijkt niet in het ingevoegde
bestand.

## Spec
- info§2.12: "A fragment may appear anywhere in the model where one of the following abstract classes
  may appear: flowStatic, inlineStatic, blockStatic, responseRule, sectionPart or outcomeRule" en
  "The instance of include is treated as if it was actually an instance of the root element of the
  fragment referred to by the 'href' characteristic".
- info§4.2.15 (`sectionPart` van AssessmentSection): de kinderen van een sectie zijn
  assessment-item-refs, assessment-section-refs en assessment sections.
- XSD `AssessmentSectionDType`: `(xi:include | qti-assessment-item-ref | qti-assessment-section |
  qti-assessment-section-ref)*`; het bestand achter `href` valt buiten de XSD-validatie.

De spec zegt niet letterlijk "de root moet een sectiedeel zijn". Het volgt uit de twee zinnen van
info§2.12: de include geldt als zijn root-element, en staat op een plek waar alleen een sectionPart
mag staan.

## Besluit
1. **Catalogusregel INC-03** (error, category spec): een `xi:include` als kind van
   `qti-assessment-section` wijst naar een bestand met als root `qti-assessment-item-ref`,
   `qti-assessment-section` of `qti-assessment-section-ref` in de ASI-namespace. Anders
   `wrong-root` met `href` en `root`. Geen automatische fix.
2. **Stil**, omdat een andere regel het al meldt of omdat er niets te controleren is:
   - geen of onbekende `href` (PKG-01 en de melding van het model);
   - `xpointer` of `parse="text"` (INC-01);
   - een los document zonder pakket.
3. **Open in de spec: een bestand waarvan de root zelf een `xi:include` is.** XInclude volgt zo'n
   include, maar QTI zegt er niets over, en `resolveIncludes` volgt een root-include niet. INC-03
   meldt dan niets. Komt het voor, dan beslissen we opnieuw.
4. **Fallback in een sectie.** Kan de include niet gevolgd worden, dan komt volgens XInclude de inhoud
   van `xi:fallback` op de plek van de include, en die zou dan ook een sectiedeel moeten zijn. Een
   tekst-fallback heeft in een sectie dus geen zin. Advies aan de UI: de outline-rij biedt geen
   *Fallback text*. Een gelezen fallback blijft staan (ADR 0013). INC-03 controleert de fallback niet,
   want de spec zegt er niets over.
5. **Niet in INC-03**: unieke identifiers over het gevolgde fragment heen (TEST-04) en verwijzingen
   binnen het fragment (TEST-07). Die horen bij de bestaande regels, via INC-02 op het gevolgde
   document.
