# 0043 — Toegankelijkheid in de editor (ontwerpstap 7)

Datum: 2026-12-04 · Status: besloten (team, op advies van de jury)

## Context
Drie varianten, blind beoordeeld met spec-oordeel (`docs/ontwerpen/07-toegankelijkheid/jury.md`):
B "Controleren, zoals in Word" 64/75, C "De kantlijn" 63, A 56. A verloor op dekking (`ext:`-supports
en `qti-calculator-info` niet instelbaar) en op toegankelijkheid (target size, focus na een fix).

## Keuze
Variant B: toegankelijkheid **per stuk inhoud**, niet per plek — één glossary-catalog voor alle
voorkomens (`impl` §3.7.10.2), uitspraak in één keer op alle plekken van hetzelfde woord; Shift+F10
op de selectie zoals in Word; bewaking dat een kind de voorleesinstelling van zijn ouder niet
tegenspreekt (`info` §5.20.9); Simulate PNP.

Overnemen uit C: de controle als `validate` + `checkSerializable` op de geschreven XML, export
geblokkeerd bij ALT-01; simulatie op de geparste XML met één gedeelde functie (`readAs`, model-dev,
ook voor stap 11); per blok "the voice reads …" in de kantlijn; bewerken in de ballon; de regel
"With this question the student may use: [+ Tool]"; volledige calculator-info en ARIA-lijst.
Overnemen uit A: echte videospeler en Read aloud per blok in de studentweergave; tabel
"Alternatives in this item" met filter "Show only"; "Listen as written"; "Add a spoken text…" voor
formules.

## Herstellen in B
1. `data-ssml` schrijven in vorm 2 (dubbele aanhalingstekens, `&quot;` in de JSON); alle vier de
   vormen lezen.
2. Uitspraak van een formule via een kaart `spoken` of MathML-`alttext`, niet via `data-ssml` op de
   span (ADR 0039 voor attributen op formules).
3. "Set language" raadt de taal niet (ADR 0038, AUTH-16).
4. `break` met alle sterktes; één `role=status`.
5. Wat nu alleen in de kaart staat wordt bouwbaar: US-liniaal, radialen, digital material,
   calculator-info, `data-qti-aria-*`.

## Beslispunten
1. Eén catalog **per stuk inhoud**.
2. "Niet voorlezen" schrijft `computer-read-aloud`.
3. `data-ssml` in vorm 2 (zie boven).
4. Formule-uitspraak met kaart `spoken` of `alttext`.
5. Simulate PNP: presets én losse supports.
6. Item zonder taal: waarschuwing (AUTH-16) met een keuze uit talen als fix; nooit stil invullen.

## Gevolgen
- Model-dev: `readAs` (welke inhoud een leerling met bepaalde supports krijgt en wat er gezegd
  wordt) als functie in `packages/qti-model`, gedeeld door editor, Simulate PNP en preview (stap 11).
- Bouw in `packages/editor`/`apps/web` na feedback (ADR 0042).

## Aanvulling 2026-12-05: sneltoets voorlezen
Ctrl+Alt+Space kan niet: Ctrl+Alt is AltGr op Windows en Linux, Control+Option is VoiceOver op
macOS, en Space-combinaties staan op de verboden lijst (`packages/ui/src/keys/forbidden.ts`).
*Read aloud* krijgt Ctrl+Shift+9 (macOS ⌥⌘9).
