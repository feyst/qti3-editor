# 0049 — Dekkingsaanvullingen op besloten ontwerpen

Datum: 2026-12-04 · Status: besloten (lead, na de dekkingsaudit)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
De dekkingsaudit (`docs/ontwerpen/dekkingsaudit.md`) vond QTI 3-onderdelen zonder plek in de UI.
De harde eis "alles via de UI instelbaar" (`docs/specs/01-visie-en-uitgangspunten.md`) gaat voor een
uitzondering waar een plek mogelijk is. Uitwerking: `docs/ontwerpen/dekkingsaanvullingen/`
(README met kaartfragmenten, toetsenbordpaden, XML; klikbaar prototype; XSD-geldig in beide
validators, getest in Chromium en WebKit).

## Keuze
1. **Embedded object** (aanvulling op ADR 0019): *Insert › More › Embedded object (old)…* met file,
   type, maat, fallbacktekst en een parametertabel (Name, Value, Kind DATA/REF, Type). `object` is
   inline in de XSD en komt daarom in een eigen alinea, zoals een plaatje; de kaart van stap 2 §E
   wordt daarop aangepast.
2. **Custom operator** (aanvulling op ADR 0034): *Insert function › Extension › Custom operator* met
   class, definition, argumenten als formules en attributen uit andere namespaces; formulebalk
   `CUSTOM(…)`; PREV-03 op de regel.
3. **Custom interaction** (ADR 0047): *Insert › More › Custom interaction (deprecated)…* met
   antwoordvariabele, class, XML-bronveld (moet well-formed zijn, anders melding met regelnummer en
   geen wijziging) en vaste melding "deprecated".
4. **Template file location** (aanvulling op ADR 0034): *Points › More*; geen, een kopie in het
   pakket (resourcetype `imsqti_rptemplate_xmlv3p0`, stap 10) of een ander adres.
5. **Loop op het mediabestand** (aanvulling op ADR 0032): *Properties › Look › Loop the file
   itself*, met melding als de interactie zelf niet loopt en een fix in één klik.

## Gevolgen
- Spec-analist: waarschuwingsregel voor `loop` op audio/video terwijl `qti-media-interaction/@loop`
  false is.
- Overige audit-punten (rijnummers van `dekkingsaudit.md`): 7 in ADR 0046; 8 en 9 in het besluit
  over stap 10; 6 en de twijfelrijen (13) in ADR 0047.

## Aanvulling: alt-tekst bij import (ALT-01)
Bij import zet de editor `data-qte-needs-description="true"` (en bewaart `alt=""`) alleen op een
afbeelding waarvan de bron geen beschrijving geeft en die niet als decoratief is aangemerkt. Een
`alt=""` zonder merkteken blijft "decoratief" (HTML-lezing) en geeft geen ALT-01-melding; zonder
`alt` is het bestand XSD-ongeldig en gaat de normale importmelding van toepassing. Het merkteken
verdwijnt zodra de auteur een beschrijving geeft of "decoratief" kiest (fixes `save-description` en
`decorative` van `fixesFor`, `packages/qti-model/src/validation/fixes.ts`).
