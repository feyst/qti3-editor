# Overdracht ontwerper-a

Stand: 2026-12-05. Dit bestand wordt telkens overschreven; het is geen logboek.

## Opdracht
Fixes uit de eigen gebruikerstest (`docs/ontwerpen/gebruikerstest-2026-12-04.md`):
- volgorde #2, #4, #6, #9, #11, daarna #13–#20 voor zover in de app-code;
- #6 volgens het besluit van de lead, optie (b): een plaatje is een los pakketbestand. Vier stappen:
  1. het bestand in het pakket;
  2. de resolver;
  3. de Media-telling;
  4. het naamconflict.

Spelregels:
- elke fix krijgt een vitest en een e2e in Chromium en WebKit, met een eigen poort: `E2E_PORT=4391 E2E_OUT=dist-e2e-ota`;
- lint, typecheck en format moeten groen zijn;
- UI-teksten via i18n;
- niet in `apps/web/src/shell/a11y` werken;
- voor bestanden van frontend-editor eerst afstemmen;
- geen stash en geen pkill;
- de lead commit; meld per twee of drie fixes.

## Klaar
Alles hieronder is getest (vitest + e2e Chromium/WebKit) en gemeld aan de lead (batch 1, stap 3, batch 2). Wat al gecommit is: zie `git log`.
- #2 focus in prompt (`controller.ts` focusView; `focusNewObject.test.ts`, e2e #2).
- #4 Try it met plaatje en gebiedsomtrekken (`graphic/tryPicture.ts`; `tryPicture.test.ts`).
- #6 alle vier stappen: laden bij blur/Enter; "Choose file…" → `images/<naam>` via `media.ts` (cp-functies qti-model, alleen gebruikte plaatjes); één resolver `resolveMediaSrc`/`setMediaResolver` (packages/editor `view/mediaSrc.ts`); Media-telling (`PackagePanel.tsx`, `useMediaStore`); naamconflict `-2`. Tests: `media.test.ts`, `mediaCount.test.tsx`, `mediaSrc.test.ts`, `e2e/picture-file.spec.ts` (XSD van item en manifest).
- #9 statusbalk (`pageHost.ts`; `staleCounts.test.ts`, e2e #9).
- #11 Points-kolom in gewone namen (`plainNames.ts`, `scoring/texts.ts` `scoringView.kind.*`).
- #15 enkele punt na beschrijving (`altInSentence` in `graphic/areas.ts`), één *Change picture…*.
- #19 starttegel Short answer (`newItem({ insert })`).

## Bezig
- Open bij ontwerper-c (preview, map `apps/web/src/shell/preview/`): `withResolvedMedia(xml)` voor plaatjes in de Citolab-player en `plainAnswers` in `WhatHappened.tsx` (#11). Ik raak die map niet aan.
- Lage bevindingen #13, #14, #16, #17, #18, #20: nog niet begonnen.

## Volgende stap
1. #17 XML-weergave (terugloop, lege `<p/>` aan het eind), #20 Mac-sneltoetsvolgorde, #16 Properties in Structure/XML, #13 invulballon, #14 balk boven het vel, #18 structuurweergave.
2. E2E altijd met `E2E_PORT=4391 E2E_OUT=dist-e2e-ota` en `--output` in de scratchpad (anderen legen `test-results/`); WebKit met `--workers=1` (hoge load geeft flaky focusfouten).
3. Gebruik `command cp -f` / `command rm -f` (aliassen vragen om bevestiging en hangen).
