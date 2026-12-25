# Hoe lang duurt de suite? (ontwerper-a, 25 december, be0ceaf4)

## Conclusie

**De 10 minuten worden niet gehaald.** De job `Unit tests (editor)` duurt alleen al **9:47**; met de
opzet van een CI-job erbij is dat ongeveer 11 minuten. Alle andere jobs blijven onder 5 minuten
(`static` net boven 7). Splitsen van twee jobs lost het op zonder één test te schrappen.

## Hoe gemeten

Elke job uit `.github/workflows/ci.yml`, na elkaar, via `heavy.sh`, met `CI=true` en turbo
`--force`, vastgezet op 4 cores (zoals een runner van een openbare repo; een private repo heeft er
2 en is trager). De machine was intussen bezet (load 7 tot 12), dus de tijden zijn eerder te hoog
dan te laag. Niet gemeten: checkout, `pnpm install`, spec ophalen en browsers installeren
(geschat 1 tot 2 minuten per job), Windows en macOS.

| Job | Tijd (commando's) | Uitkomst |
| --- | --- | --- |
| Unit tests (editor) | **9:47** | 9097 groen |
| Typecheck, lint, format | 7:15 (lint 4:45, typecheck 1:36, format 0:52) | spec-controle rood, sinds a02f0a64 hersteld |
| Conformance + Xerces | 4:48 koud, 0:44 met xmllint-cache | groen |
| Unit tests (other) | 3:26 (qti-model 205 s, qti-import 136 s) | groen |
| E2E Chromium 1/2 | 3:21 | 1 rood (`a11y-catalog`), over budget |
| Unit tests (web) | 3:14 | 1 rood (`ModalFeedbackPanel`, onder load) |
| E2E Chromium 2/2 | 3:08 | groen, over budget |
| E2E web (alleen push) | 3:03 | rood (`recovery-tabs`) |
| E2E WebKit | 1:33 | groen, over budget |
| E2E platform | 1:07 | 1 time-out onder load |
| Tauri (Linux) | 1:10 met warme cargo-cache | clippy rood |
| Build, budget, licenties | < 0:05 | budget rood |

CI draait de jobs naast elkaar, dus de wandkloktijd is de langste job: **ongeveer 11 minuten**
(9:47 plus opzet). `Conformance` en daarna `Xerces` is samen hooguit 7 minuten met opzet.
Alle commando's achter elkaar, zoals de hele suite lokaal: ongeveer 43 minuten.

Tauri is lokaal niet representatief (cache) en de desktop-smoketest kon niet draaien
(`tauri-driver` ontbreekt). Beide compileren de app in CI; reken op enkele minuten, niet gemeten.

## Voorstel (nog niets gedaan)

In volgorde van opbrengst:

1. **`Unit tests (editor)` in twee shards** (`vitest --shard=1/2` en `2/2` in de matrix).
   Wordt ongeveer 5 minuten; wandklok daarna circa 8 minuten (`static`).
2. **`static` splitsen** in lint en de rest. Lint alleen is 4:45; wandklok daarna circa 6,5 minuut.
3. **E2E-budget** (Chromium 744 s testtijd tegen 600, WebKit 173 tegen 120). Dit laat de jobs
   falen, ook al is de wandklok goed.
   - `a11y-sweep` (92 s, 5 tests): axe over veel schermen. Schermen die ook in `a11y`,
     `a11y-reflow`, `a11y-check` en `a11y-catalog` langskomen één keer scannen; wat jsdom kan
     zien (namen, rollen) naar vitest.
   - `walkthrough-graphic` (43 s), `sentence-list` (27 s), `chain` (22 s): overlap met
     `walkthrough-*`, `interaction-*` en de unit-tests van de editors nalopen.
   - WebKit: `citolab-preview` is 42 van de 173 s (5 tests, alle `@webkit`). Eén `@webkit`
     volstaat; dan blijft ongeveer 135 s, met nog één of twee andere tags weg onder 120.
4. Samenvoegen van specs die hetzelfde scherm openen (`shared-text*` 3 bestanden,
   `test-outline*`, `package-*`): elke test betaalt opnieuw het opstarten.

De e2e-tijden zijn onder load gemeten; het budget wordt op een rustige runner minder ruim
overschreden. Eerst een echte CI-run meten voor er getests worden geschrapt.

## Fouten die CI nu zou geven

- **`E2E budget` faalt altijd in CI.** `scripts/e2e-budget.mjs` leest `Total: N tests` uit
  `playwright test --list`; met `CI=true` kiest de config de `github`-reporter en die regel komt
  niet. Oplossing: `--reporter=list` in het script.
- **Clippy:** `apps/desktop/src-tauri/src/main.rs:47` (`collapsible if`, cargo 1.100).
- `a11y-catalog.spec.ts:93` faalde twee keer (retry 1) op be0ceaf4; nog niet op main nagekeken.
- `recovery-tabs` (crash bij tekenen, 5 seconden schrijven) rood in Chromium en WebKit; kan load zijn.

## Nieuwe e2e's (batch 42 en 43)

Testtijd per spec, `--workers=2` via `heavy.sh`, op de boom van batch 43. Onder load gemeten, behalve
`click-place` (opnieuw gedraaid op 4dff9b70).

| Spec | Chromium | WebKit |
| --- | --- | --- |
| `a11y-try-it` (1 test, `@webkit`) | 7,6 s | 21,9 s |
| `plane-menus` (2) | 8,1 s | - |
| `popup-undo` (1) | 4,8 s | - |
| `click-place` (2) | 4,6 s | - |
| `toolbar-long-texts` (1) | 1,5 s | - |
| **Samen (7 tests)** | **ongeveer 27 s** | **ongeveer 22 s** |

Alles groen. Met deze specs erbij komt het budget op ruwweg 770 van 600 s (Chromium) en 195 van 120 s
(WebKit), dus het snoeivoorstel hierboven is nog harder nodig. Kandidaten:

- `popup-undo`: het terugdraaien staat ook in `ModalFeedbackPanel.test.tsx`; het menu openen doet
  `plane-menus` al. Samenvoegen met `plane-menus` scheelt een keer opstarten.
- `a11y-try-it` in WebKit: met 22 s de duurste enkele test; samen met `citolab-preview` (42 s) het eerst
  bekijken.

`a11y-catalog.spec.ts:93`, eerder twee keer rood, was in deze run groen.
