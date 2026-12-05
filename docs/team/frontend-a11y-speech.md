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

## Nieuw (ronde 2)
- `speechVoice.ts` (editor): `voiceBlocks` (= `readAs`), `utterancesOfSegments` (rate/pauze uit `ReadAsBlock.segments`),
  `speak/stopSpeaking/speechAvailable` (Web Speech; app `webSpeech.ts` re-exporteert).
- `speechMargin.ts` (editor, plugin in createPageEditor): kantlijn "The voice reads …" + "Listen as written"
  per blok (aan zolang de Read aloud-balk open is, `setSpeechMargin`), en een Read aloud-knop per blok in de
  studentsituatie van de pagina. Widgets zijn `aria-hidden`/tabIndex -1; de balk heeft dezelfde tekst.
- Read aloud-balk: store `readAloudStore.ts`; sneltoets **Ctrl+Shift+9** (mac ⌥⌘9), View-menu "Read aloud".
  Ctrl+Alt+Space kan niet (AltGr, VoiceOver, Space-combinaties verboden).
- Break staat in readAs ná de tekst: dialoogtekst is "Pause after it".

## Bewust niet / open
- Simulate PNP; SSML-elementen tonen/Alt+Q; `phoneme.type`-control; Read aloud per blok in de Citolab-preview
  (ontwerper-c); toetsenbordtoegang tot de widgets (alleen balk + sneltoets).

## Volgende stap
SSML-elementen als gestippeld woord met ballon (NodeView `opaque_inline` met ns synthesis).
