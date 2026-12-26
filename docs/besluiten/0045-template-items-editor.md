# 0045 — Template-items in de editor (ontwerpstap 6)

Datum: 2026-12-04 · Status: besloten (team, op advies van de jury)

Audit 2026-12-26 (66da0455): geldt; de genoemde bestanden en code zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
Drie varianten, blind beoordeeld met spec-oordeel (`docs/ontwerpen/06-template-items/jury.md`):
D "Draws" 64/75, C "Make it vary" 60, B "Velden" 52. Alle drie XSD-geldig en zonder afwijking van de
engine over 300 sessies. B verloor op volledigheid (template-block/-inline, hide, else-if, exit en
outcome-default alleen in de kaart) en op Rules dat yes/no toont terwijl de XML D/NONE schrijft.

## Keuze
Variant D: een variabele vraag als samenvoegbrief — Alt+Shift+F maakt in één handeling declaratie,
regel en `qti-printed-variable` (veld «a»); het antwoord als formule bij het antwoordvak; de volledige
template processing bewerkbaar in de Rules-werkmap van ADR 0034; onder het vel de tabel **Draws** met
trekkingen als kolommen (waarden, juiste antwoord, zichtbare antwoorden, pogingen, "A right answer
scores"), met Lock, Draw again, Show en Try it. Eigen regels worden nooit herschreven.

Overnemen uit C: "Make it vary" met het eigen voorbeeld als trekking 1; voorstellen in één handeling;
toetsenbord in de trekkingentabel (↑↓, Spatie, F9); de AUTH-17-waarschuwing (ADR 0044).
Overnemen uit B: Alt+F9/F9 vanaf het vel; voorwaarden typen in rekentekens met "Reads as"; de
∅-melding bij een onhaalbare voorwaarde (ADR 0014, 100 pogingen); Number format met voorbeelden.

## Herstellen in D
1. Een geselecteerd getal of woord omzetten in een variabele (de 7 verdwijnt, «a» komt ervoor).
2. Zichtbaarheid per element als `SHOW_<id>` (identifier, single) = id of NULL, in een
   template-condition zonder else — niet de gedeelde lijst `SHOWN` (spec-brief stap 6 §3, ADR 0044).
3. Vijf vaste seeds die verschillende trekkingen geven.
4. Float-sleutel volgens ADR 0029 §2d (`qti-equal-rounded`, `qti-round-to`).
5. Het juiste antwoord ook op het vel tonen.

## Beslispunten
1. **Beginnen:** invoegen én omzetten; omzetten voorop.
2. **Zichtbaarheid:** `SHOW_<id>` per element (zie herstelpunt 2).
3. **Trekkingen als kolommen**, gelijk aan de werkmap van ADR 0034.
4. **"Kan een leerling dit goed hebben?"** altijd aan, als rij in het trekkingenpaneel.
5. **Eerste trekkingen:** vijf vaste seeds met verschillende uitkomsten; een dubbele trekking schuift
   door naar de volgende seed.

## Gevolgen
- Bouw na scoring (ADR 0034) en feedback (ADR 0042) in `packages/editor`/`apps/web`; één engine
  (`runTemplateProcessing`, `createItemSession`) voor tabel, Try it en preview.

## Aanvulling 2026-12-05: sneltoets variabele invoegen
Alt+Shift+F kan niet: op macOS typt ⌥⇧F een teken (verboden lijst, `packages/ui/src/keys/forbidden.ts`).
*Insert › Variable* krijgt Ctrl+F9 (macOS ⌘F9), het "veld invoegen" van Word, passend bij de
samenvoegbrief. F9 blijft *Draw again*.
