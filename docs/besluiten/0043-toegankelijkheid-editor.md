# 0043 — Toegankelijkheid in de editor (ontwerpstap 7)

Datum: 2026-12-04 · Status: besloten (team, op advies van de jury)

Audit 2026-12-26 (66da0455): geldt; de wijziging van 2026-12-12 is gebouwd (matrixrij `qti-html-content/@xml:lang` staat op getest). Zie `docs/team/adr-audit-2026-12-26.md`.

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

## Aanvulling 2026-12-12: SSML-elementen zonder bewerkformulier (UI-uitzondering)

Besluit van de lead. Vastgelegd door spec-analist.

**Wat de spec zegt.**
- info§2.13.2 noemt twaalf SSML-elementen die in inhoud mogen staan: `p`, `s`, `say-as`, `phoneme`,
  `sub`, `voice`, `emphasis`, `break`, `prosody`, `mark`, `audio` en `speak` (via `SSMLGroup` in
  `FlowContentModel` en `InlineContentModel`).
- Data-SSML (`data-ssml.html` §1.1) beschrijft een JSON-attribuut op tekstelementen met de
  SSML-functies `phoneme`, `sub`, `say-as`, `prosody` en `break`. Het is "recommended only for
  elements containing text" (§4.1, best practice, niet normatief). Voor `audio`, `emphasis`, `mark`,
  `p`, `s`, `speak` en `voice` kent het geen functie.
- De spec zegt **nergens** dat `data-ssml` de voorkeur heeft boven de SSML-elementen, en verbiedt of
  ontraadt de elementen niet. Dat `data-ssml` de vorm is die de editor aanbiedt, is een keuze van de
  editor (ADR 0014 nr. 7, deze ADR), geen spec-eis.

**Besluit.**
1. Zeven SSML-elementen krijgen geen bewerkformulier: `audio`, `emphasis`, `mark`, `p`, `s`, `speak`
   en `voice`. Data-SSML kent voor geen van hen een functie. Ze worden gelezen, verliesvrij bewaard
   en op de pagina getoond (een gestippeld woord met *Spoken as marked*), en de auteur kan de opmaak
   weghalen met *Remove the SSML markup, keep the words* (Shift+F10). De woorden blijven staan. De
   editor schrijft deze elementen zelf niet.
2. De andere vijf (`break`, `phoneme`, `prosody`, `say-as`, `sub`) zet de auteur om met *Write as
   data-ssml* (Shift+F10, `a11y.ssml.toData`). Een `break` wordt de `break` van het woord ervoor
   (data-ssml §2.3.1.1); zonder woord ervoor of als dat woord al een pauze heeft, blijft hij staan,
   met de reden in het menu.
3. De `data-*` op `qti-card-entry` en `qti-html-content` (info§5.27.3, §5.63.2) staan als vrije lijst
   in de vertaaldialoog (*Other settings of language n*).
4. In de matrix krijgen de zeven rijen uit punt 1 een UI-uitzondering (ADR 0043, scope `ui`): "read,
   shown and removable, not edited". Ze staan op getest omdat `ssmlElements.test.ts` lezen, bewaren,
   tonen en weghalen bewijst.

## Aanvulling 2026-12-12 (2): `xml:lang` op `qti-html-content` (UI-uitzondering)

Besluit van de lead, op advies van spec-analist. Test: `packages/editor/test/a11y/catalog.test.ts`
(model-pakket).

**Wat de spec zegt.** `qti-html-content` heeft één taalattribuut: `xml:lang` (info§5.63.1, "language").
Er is geen `lang`, dus de grond van ADR 0016 (de editor schrijft `lang`, `xml:lang` is deprecated,
info§5.20.3–5.20.4) geldt hier niet. De taal van een vertaling staat al op het omliggende
`qti-card-entry/@xml:lang` (*Translate › Language*); de spec zegt niet wat een afwijkende taal op de
`qti-html-content` betekent.

**Besluit.** De editor zet `qti-html-content/@xml:lang` niet. Een gelezen waarde wordt verliesvrij
bewaard, ook als de auteur de tekst van die taal wijzigt. In de matrix: UI-uitzondering (ADR 0043,
scope `ui`), getest: `catalog.test.ts` bewijst het bewaren.

**Wijziging 2026-12-12 (vervalt).** Besluit van de lead. De UI-uitzondering hierboven vervalt. Visie §2
vraagt dat alles uit de spec in de UI instelbaar is, en de redenering van ADR 0016 §1 geldt hier net
als bij `qti-printed-variable`: het element heeft alleen `xml:lang` en geen `lang`
(HTMLContentDType, info§5.63.1), dus de editor biedt `xml:lang` zelf aan. De rij wordt gebouwd bij
het gedeelde-tekstblad van ontwerper-b (ADR 0056, consistent met `qti-printed-variable`). Tot die tijd
staat de matrixrij op `ontwerp`, zonder uitzondering. Het verliesvrij bewaren van een gelezen waarde
blijft gelden (`catalog.test.ts`). De spec zegt nog steeds niet wat een afwijkende taal ten opzichte
van `qti-card-entry/@xml:lang` betekent; de editor schrijft wat de auteur kiest.
