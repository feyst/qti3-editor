# frontend-a11y-speech

**Opdracht**: voorlezen en uitspraak van ADR 0043 (variant B): `data-ssml`, `data-qti-suppress-tts`,
Shift+F10-uitspraakmenu, Read aloud-balk, SSML-elementen. Zie
`docs/besluiten/0043-toegankelijkheid-editor.md` en `docs/ontwerpen/07-toegankelijkheid/spec-brief.md` §4.

## Klaar (getest)
- `packages/editor/src/a11y/`: `speechSsml.ts` (lezen/schrijven data-ssml, lossless, rate/pause-mapping),
  `speechSuppress.ts` (echte waarden, kinderen niet tegenspreken, `toggleTools`), `speechEdit.ts`
  (bereik = selectie of woord onder cursor, "andere plekken", `patchSpan` op de `span_attrs`-mark,
  `applySsml/applySuppress/applyLanguage/applyKeywordEmphasis`, één transactie), `speechRead.ts`
  (`readAloudParts`, `utterancesOf`, `spokenCardText`), `speechMenu.ts` (Shift+F10), `speechTexts.ts`,
  barrel `speech.ts` (geëxporteerd via `packages/editor/src/index.ts`).
- `DialogRequest` kreeg `{ kind: 'speech', mode: 'sounds' | 'language', from, to, text }` (view/types.ts).
- `apps/web/src/shell/a11y/`: `SpeechDialog.tsx` (How it sounds / Language), `SpeechSection.tsx`
  (`BlockSuppressRow` vervangt de checkbox `page.suppressTts`, `SuppressSelect`, woorden/formule-sectie),
  `ReadAloud.tsx` (`ReadAloudBar` in PageView, `ReadAloudButton` in PreviewView), `webSpeech.ts`,
  `speechTexts.ts`. Control-id's in `controls.ts` (`speech.*`, `page.suppressTts` blijft).
- Tests: `packages/editor/test/a11y/speech.test.ts`, `apps/web/src/shell/a11y/speech.test.tsx`,
  `apps/web/e2e/speech.spec.ts` (incl. axe licht/donker/forced colors).

## Bewust niet / open
- `ReadAloudBar` gebruikt nu `readAs` uit qti-model (per blok `spoken`, `quiet`). `readAloudParts` in
  speechRead.ts (eigen adapter) wordt niet meer gebruikt door de balk; kan weg. Rate/pauze van
  browserstemmen gaan hierdoor verloren (readAs geeft alleen tekst). NIET gebouwd: "the voice
  reads …" in de kantlijn van de pagina en Simulate PNP.
- Formule-uitspraak via kaart `spoken`: alleen gelezen (`spokenCardText`); schrijven is catalog-agent.
  Menu op formule biedt alleen "Don’t read the formula aloud".
- SSML-elementen (ssml:speak enz.): gelezen en bewaard als `opaque_inline` (lossless, bestaand
  gedrag), maar NIET getoond als gestippeld woord met ballon en niet bewerkbaar via Alt+Q.
- Geen globale sneltoets Ctrl+Alt+Space / menu-item voor Read aloud (keymap is gedeeld); alleen
  een knop in de balk boven de pagina en in de preview.
- `phoneme.type` (ruby), `break`/`prosody` zijn wel bouwbaar; `phoneme.type` heeft nog geen control.
- Een oude waarde `data-qti-suppress-tts="true"` wordt als ongeldig getoond en pas vervangen als
  de auteur kiest (geen stille migratie).

## Volgende stap
1. Als `readAs` er is: `readAloudParts` erop aansluiten en kantlijn "the voice reads …" bouwen.
2. SSML-elementen tonen (NodeView voor `opaque_inline` met ns synthesis) + bewerken via Alt+Q.
3. Sneltoets/menu voor Read aloud, `phoneme.type`-control.
