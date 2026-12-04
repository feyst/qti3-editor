# Stap 11, variant B: bouwen en testen

Alle commando's draaien vanaf de root van de repo, na `pnpm install`. `<B>` staat voor
`docs/ontwerpen/11-preview-validatie/variant-b/bron`.

| Stap | Commando | Wat het doet |
|---|---|---|
| 1 | `node <B>/build-engine.mjs` | Bundelt `engine-entry.ts` (uit `packages/qti-model`: `parseItem`, `serializeItem`, `asiVersionOf`, `createItemSession`, `runTemplateProcessing`, `previewSignals`, `previewScenarios`, `previewMessagesEn`, `readAs`, `checkResponses`, `responseMessagesEn`, `validate`, `checkSerializable`, `formatMessage`, `RULE_META` …) met vite naar `engine.js` (IIFE `QtiEngine`). Schrijft ook `player.js`: de CDN-build van `@citolab/qti-components` 9.6.2 (ADR 0001), ongewijzigd, in een functie gewikkeld omdat de bundel honderden globals lekt (waaronder `$`). |
| 2 | `sh <B>/build.sh` | Voegt `head.html`, `style.css`, `body.html`, `player.js`, `engine.js`, `model.js` en `ui.js` samen tot `../index.html`. |
| 3 | `node <B>/paths.mjs chromium` (of `webkit`) | Loopt de zes paden, het adaptieve item en de schaal door (86 controles). Opgeslagen XML gaat naar `$OUT` (standaard `<tmpdir>/qti3-11-variant-b`), als `<engine>-<id>.xml`. Bees 6 wordt helemaal hersteld en als `bees-6-fixed` opgeslagen. |
| 4 | `node <B>/axe.mjs chromium` (of `webkit`) | Draait axe (WCAG 2.2 AA) op 17 toestanden, in licht en donker. De player telt mee. |
| 5 | `node spec/tools/validate.mjs "$OUT"/*.xml` | Valideert de opgeslagen items; ook met `validate-xerces.mjs`. |

Bestanden:
- `model.js` bevat:
  - zes voorbeeldvragen ("Bees 1–6") als QTI-XML;
  - de bank met 200 vragen;
  - de voorbeeldkandidaten per vraag (`examplesFor`);
  - de drie lagen van de problemenlijst (`problemsOf`: XSD, regels, *When tried*, en *Updates* als aparte soort);
  - de oplossingen per regel (`fixesFor`/`applyFix`);
  - "Lock values" als extra constraint op een kopie (`withLocks`).
  Scoring, template processing, validatie en preview-signalen komen uit `QtiEngine`.
- `ui.js` bevat:
  - het venster;
  - het vel met kronkels;
  - de problemenlijst (dock), met F8 en F7;
  - *Try as student* (Ctrl+F2): instellingen, de player, *What happened*, *Show hidden*, ballonnen voor PNP;
  - *More settings…* en het opslaan (Ctrl+S).

De voorbeeldvragen zijn met opzet niet in orde:
- Bees 2 heeft een feedbackregel vóór de regel die SCORE zet (FB-01, alleen bij proberen te zien). Zonder antwoord geeft die vraag een NULL-score (PREV-02).
- Bees 3 heeft een constraint `a×b ≥ 20` die met een vastgezette `a = 2` niet haalbaar is (PREV-01).
- Bees 6 is een QTI 3.0.0-import met 30 meldingen (20 errors, 10 warnings) plus één update.

De stijl komt uit de app: `packages/ui/src/tokens/tokens.css` en `shell.css`, plus de `overrides.css`
van 0b (ADR 0031).

Licentie: de player (`player.js`) is `@citolab/qti-components`, GPL-3.0. Het prototype bundelt hem
ongewijzigd met een kopregel. Dat past bij ADR 0003: de verspreide app is GPL-3.0.
