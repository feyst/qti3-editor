# Overdracht conformance-tester

## Stand 24 dec (na herstart, basis 173ca68)
- **Opdracht** (lead, 24-12): (1) stapel op 173ca68; (2) inventarispunten C3-C5, D1-D3, E2 (`docs/team/inventaris-later-2026-12-23.md`); (3) tweede venster + Exit in de desktop-rooktest zodra ontwerper-d levert.
- **Klaar**: `conformance-tester-stack-on-173ca68.patch` (in batch 30); `conformance-tester-ci-light-on-stack.patch`; `conformance-tester-inventaris-cde-on-batch30.patch` (C3-C5, D1, D2, E2; D3 hoort bij E1). Open lijsten: `menuLater.test.ts` (A3), `textsLater.test.ts` (C1, E1): wie zo'n punt bouwt haalt de regel weg.
- **Bezig**: opdracht 3, desktop-rooktest met twee vensters en Exit (brief van ontwerper-d: (1) Exit met wijzigingen in beide vraagt per venster Save/Don't save/Cancel en haalt dat venster naar voren; (2) Cancel in het tweede: app blijft; (3) Save zonder plek opent Save as, Cancel stopt Exit; (4) na Don't save niets 'Recovered'; (5) Exit zonder wijzigingen beeindigt het proces). `window-exit` zit NIET in batch 30 (listen-bug): wacht op de nieuwe versie.
- Werkwijze: een worktree (`/home/mark/qti3-work/conformance-tester/wt16`), alles via `heavy.sh`, een gedeelde CARGO_TARGET_DIR.
- Rooktest lokaal: `QTI3_SMOKE_TOOLS=/home/mark/qti3-work/conformance-tester/tools`, `apps/desktop/smoke/README.md`; actionlint staat daar ook in `bin/`.

## Stand 24 dec (desktop-rooktest)
- `apps/desktop/smoke/` (harness.mjs + smoke.mjs, 5 scenario's) + `pnpm --filter @qti3-editor/desktop smoke` + CI-job `desktop-smoke`.
- Native dialogen via xdotool; `GDK_BACKEND=x11` nodig onder WSLg. GTK-mapkiezer start in Recent: eerst Home in de zijbalk, pad typen, Delete, Return.
- Waarneming: `recovery-live/<id>` blijft na sluiten staan (heartbeat, veroudert vanzelf); niet geassert.
- CI (lichte variant, besluit lead 24-12): e2e 4+4 shards, 18 jobs op een PR en 20 op main (plus Xerces erna); `tauri-check.yml` is herbruikbaar, PR's alleen Linux, main en release alle drie; concurrency per ref bestond al.
- **TE DOEN na de eerste echte GitHub-run**: minuten per job meten en hier noteren (ook: blijven de e2e-shards ruim onder de 30 min).
- Nog open: "details in een bijschrift" in `packageProperties.test.ts` zodra frontend-editor levert.

## Stand 23 dec (avond, basis 7a33916)
- Round trip via de editor: Item 59/59 en Response processing 72/72. De ontbrekende rijen hadden als documentwortel
  `qti-outcome-declaration`, `qti-response-processing` of `qti-outcome-processing`, die geen editor als document opent.
  Twee nieuwe vias (`editor-save-processing`, `editor-outline-processing`) verpakken ze in een item of toets, slaan op
  als de editor en pakken uit. Niets ging verloren, dus geen test.fails. Patch `conformance-tester-roundtrip-item-rp-on-7a33916.patch`.
- Laatste rijen (patch `conformance-tester-last-rows-on-7a33916.patch`, ligt op de round-trip-patch): `track/@data-*` had de UI al
  (test `[asi-3.0.1:%s/@data-*]` in mediaProps.test.tsx); alleen de matrixrij stond nog op `ontwerp`, nu `getest` met uiLocation: UI 7356/7356.
  Rood-check gedaan: een weggelaten `template`, `interpretation` of `include-boundary` laat precies die rij falen.
  `cpext:variant` (2 rijen, 4 overgeslagen tests): kan niet, CP 3.0.1 staat het element niet toe; reden als `note` in de matrix.
  De vijfde overgeslagen test (klembord-corpus) draait nu in `packages/editor/test/view-commands/clipboardCorpus.test.ts`;
  `meta.json` vroeg om een element `qti-underline` dat QTI 3.0 niet kent, nu `span.qti-underline`.
- Eigenschapstest bewerken (patch `conformance-tester-edit-properties-on-7a33916.patch`, los van de rest te leggen): `packages/editor/test/editProperties.test.ts`,
  eigen seeded generator (geen fast-check in de repo), 24 vaste seeds in CI (~8 s), `QTI_PROP_RUNS=<n> QTI_PROP_SEED=<eerste>` voor lange runs.
  Vier eisen per reeks: Save XSD-geldig, alles undo = begindocument, redo = einde, save-open-save zelfde bytes. 600 + 1500 seeds gedraaid.
  Twee fouten, elk met `it.fails`: (a) aria-*-waarden die geen id zijn worden niet geweigerd door `checkAttributeValue` (model-dev) en geven XSD-ongeldige Save;
  (b) een tabel invoegen terwijl de cursor in een gap-match-vraag staat splitst de vraag (dubbele response-identifier, gap-text zonder identifier): frontend-editor.
  De reeksen sluiten (a) uit (aria-* alleen met id-waarden) zodat ze andere fouten kunnen vinden. Undo/redo/bytes: geen enkele fout gevonden.

## Opdracht
`packages/conformance`: XSD-validators (libxml2 via xmllint-wasm, Xerces in CI), corpus-runner,
dekkingstest, RP-/template-/outcome-/validatiegevallen, ADR 0013-test en de validatiebaseline. Hangt af
van `@qti3-editor/qti-model` (ADR 0017), nooit andersom. Niet committen; de lead commit.

## Klaar
- ADR 0021 in de outcome- en templategevallen (`decidedBy`), alle gevallen groen tegen de engine.
- `validation-baseline.json`: statussen `unreviewed`, `example-violates-spec`, `rule-too-strict`,
  `authoring-expected` (AUTH-regels, ADR 0022) en `warning-confirmed`. Elke status heeft een note; de
  oordelen komen van de spec-analist (ADR 0024, 0025). Verversen: `UPDATE_VALIDATION_BASELINE=1 pnpm
  --filter @qti3-editor/conformance test -- src/validation/corpus.test.ts`, daarna prettier; statussen blijven.
- Corpustest met pakketcontext: elke map met een `imsmanifest.xml` gaat door `cp.readPackage` en
  `validatePackage` (PKG-regels, CAT-03, TEST-07). Buiten het pakket blijven `.DS_Store`, `readme.*` en de
  zip in de root (ADR 0025).
- ADR 0013-test (`src/save-open-problems.test.ts`): 14 onvoltooide toestanden, exacte regelset met ernst en
  `blocksExport`, XSD-geldige output, regels blijven na heropenen gelijk.
- Round-trip schrijft alle 27 manifesten, geüpgraded naar CP 3.0.1, naar `out/roundtrip/cp/`.

- Procent-coördinaten (ADR 0030 §2): `rp-cases/coords-percent.json`, 26 gevallen voor area mapping, template
  `map_response_point` en `qti-inside`. Daarvoor heeft `RpCase` een optioneel veld `itemBody` (de afbeelding waartegen
  het percentage telt).
- Item-sessies met meerdere pogingen: `session-cases/` (24 gevallen), `runSessionCases(engine)` met
  `rp.sessionEngine`, types en loader in `src/rp/session-*.ts`. De dekkingsscan telt ze mee zodra de runner met een
  engine is aangeroepen; hetzelfde geldt nu voor de template-, outcome- en validatiegevallen (`runTemplateCases`,
  `runOutcomeCases`, `runValidationCases`). De open lezingen (count-attempt, responsen tussen pogingen, rapporteren bij een limiet)
  zijn door ADR 0033 beslist en staan met `decision` in `ambiguity`; er is geen open vraag meer. Let op: de default
  van `max-attempts` is 1 bij non-adaptief (info §7.19.1); gevallen met meer pogingen zetten `maxAttempts` expliciet.

- Overgeslagen items (ADR 0036): `outcome-cases/skipped-items.json`, 10 gevallen (pre-condition en branch rule; een overgeslagen item is
  geselecteerd, telt mee in number-selected en outcome-maximum/-minimum, niet in presented/responded/correct/incorrect, en
  test-variables negeert het). De engine volgt het ADR; geen afwijkingen gevonden. Het JSON is met een eenmalig script gemaakt;
  pas het direct aan.
- Dekkingsrapport eerlijker: de template-, outcome- en validatiegevallen tellen mee; de template-, RP-template-,
  coords-percent- en sessiegevallen verwijzen naar de rijen die ze echt toetsen (rij-id's als `asi-3.0.1:qti-repeat/@number-repeats`
  of de volledige specRef). De scan sorteert onbekende verwijzingen in vier groepen (typo, anker zonder rij, sectie zonder
  rij, geen specverwijzing). De 87 ankers zonder rij komen uit `spec/rules/catalog.json` via `rules.generated.test.ts`; de
  matrix of catalogus moet daar aangepast worden (spec-analist).

## SIGSEGV in xmllint-wasm (november 2026)
**Symptoom.** Eén worker van vitest sterft met `signal SIGSEGV`; de rest van die testfile gaat mee.
Eerder ook gezien in `packages/qti-model/test/xsd.test.ts`. Ongeveer 1 op 12 volledige runs onder belasting.

**Wat zeker is.**
- `dmesg` (WSL) toont voor de crashes dezelfde instructie in node (`RIP 0x27b7f02`, drie keer, en een
  keer een `int3` van V8 zelf), steeds in een thread met de naam `WorkerThread`. Dat is een V8-achtergrondthread
  (wasm-compilatie/tier-up), geen testcode. Het adres waarin gelezen wordt is rommel (oneven): het ziet
  eruit als een use-after-free.
- xmllint-wasm 5.3.0 start per aanroep een `worker_threads`-Worker, laadt daarin xmllint.wasm en doet
  direct na het resultaat `worker.terminate()`. Dat is de enige plek waar deze stack threads maakt en
  stopt. Een terminate terwijl V8 nog wasm-taken op achtergrondthreads heeft lopen past bij het beeld.
- Vitest laat een gecrashte fork altijd falen: exitcode 1, "Worker exited unexpectedly with signal SIGSEGV"
  onder "Unhandled Errors". Dat is nu met een test vastgelegd (`packages/xmllint-runner/test/xmllint-runner.test.ts`). Het wordt dus niet
  stil groen; wel kost een crash de hele testfile.

**Wat niet is aangetoond.** Ik heb het niet op commando kunnen reproduceren: 36 runs van
`validator.test.ts` (6 parallel), ongeveer 40 micro-stressruns met 6 gelijktijdige gedeelde-schema-batches
(4 processen), 7200 korte workers (8 gelijktijdig, 6 processen) en 12 volledige suites (3 parallel, load
average 25 tot 60): geen enkele crash. De oorzaak hierboven is dus een sterk vermoeden uit de crashgegevens,
niet bewezen. Niet de oorzaak, voor zover getest: geheugengroei (de runs gebruiken ~250 MB per proces) en
vitest `pool` (forks is de standaard en blijft zo). `--liftoff-only` (geen TurboFan-taken) is bijna twee keer
zo traag en is daarom niet gekozen.

**Wat is gedaan.** xmllint draait nu in een eigen kindproces per batch (`packages/xmllint-runner/src`), niet meer in de vitest-worker. Een crash kost dan alleen dat kindproces: de batch
wordt opnieuw gestart (maximaal 3 pogingen, elke poging wordt als waarschuwing gelogd en geteld in
`childCrashes`). Blijft het misgaan, dan gooit de validator `XmllintCrashError` en faalt de test; dat wordt
nooit als "document ongeldig" gelezen. Dit is een vangnet rond een bug in Node of V8, geen oplossing van die
bug. Meet je het over een tijd: een waarschuwing "xmllint-wasm child crashed" in een CI-log betekent dat het
vangnet gewerkt heeft.

**Gedeeld package.** De runner staat in `packages/xmllint-runner` (besluit lead, aanvulling op ADR 0017) en
wordt gebruikt door `packages/conformance` (validator en C14N), `packages/qti-model/test/helpers/validate.ts` en
`spec/tools/validate.mjs`. ESLint verbiedt `packages/qti-model/src` de import. `validate-xerces.mjs` gebruikt
Java en valt er niet onder.

## Werkwijze
- Onder vitest-jsdom is de globale `URL` die van jsdom: `new URL(x, import.meta.url)` geeft daar een http-URL. In
  `packages/xmllint-runner` dus `fileURLToPath(import.meta.url)` gebruiken; de editor-tests laden de runner via
  qti-model/test/helpers.
- Spec-twijfel gaat naar de qti-spec-analist; ik beslis niet over interpretaties.
- Tests die spec-gedrag vastleggen noemen een spec-paragraaf (`specTest`).
- Een geval aanpassen of terugzetten: genereer niet met `cp`, hier is `cp` een alias met bevestiging. De gevallen
  van `coords-percent.json` en `session-cases/` zijn met een eenmalig Python-script gemaakt; pas het JSON direct aan.
- De suite duurt ongeveer 2 minuten; bij veel parallelle vitest-processen kan dat vier keer zo lang zijn.
- `rm` vraagt in deze omgeving om bevestiging; gebruik `rm -f`.

## Aandachtspunten
- AUTH-11 meldt `media_coords.xml` om de omgekeerde sleutel `C1 squirrel` (info §5.60); baseline
  `example-violates-spec`, bevestigd door de spec-analist.
