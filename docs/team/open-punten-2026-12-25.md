# Open punten, 25 december 2026 (main 2bfa9d65 + land34; bijgewerkt op main fa43f51c)

Opgesteld door spec-analist in opdracht van de lead. De afspraak met de gebruiker is dat het werk pas af is als alle
open punten weg zijn, ook de punten die op "later" staan. Deze lijst bevat alles wat nog open staat. Er is niets
gerepareerd.

**Basis**: worktree op `0cfb7a0c` (land34, uit `/home/mark/qti3-work/lead/wt`, stamt af van 2bfa9d65). Teamdocs
die nieuwer zijn in de gedeelde map (zoals `doorloop-2026-12-24.md` en de persoonsdocs) zijn daar gelezen.

**Bronnen**:

- `docs/status.md`;
- `docs/team/*.md`: alle persoonsdocs, walkthroughs, doorlopen en audits;
- de ADR's in `docs/besluiten/` (72 genummerd plus één concept);
- `spec/coverage` (de matrix en `report.md`) en `spec/mapping/qti2-to-qti3.json`;
- de code: TODO/FIXME, "not built", "later", `.skip`/`.todo` en i18n-sleutels.

**Controle**: voor elk punt is in de code, de tests of de git log van land34 nagegaan of het echt nog open is.

**Bijgewerkt 25-12 op main fa43f51c** (`spec-analist-a9-on-fa43f51c.patch`):
- A9 is gedaan, op de tweede doorloop na.
- A6 is nagelopen:
  - het voorbeeld van ADR 0029 klopte al; er is een test bij gekomen;
  - de Citolab-checklist noemt nu wat de zes gesnoeide specs dekt en waar de gaten zitten.
- Alle 36 onzekere punten (C) zijn alleen lezend nagelopen. Elk punt staat nu in A met een eigenaar, of in D of E met bewijs.
- C is leeg.

**Status**:

- **open**: er is geen fix of test gevonden;
- **onzeker**: niet met zoeken vast te stellen; dit punt moet iemand nalopen;
- **opgelost**: met bewijs; deze punten staan onderaan, zodat te zien is dat ze gecontroleerd zijn.

**Opzet**: drie deelzoektochten liepen naast elkaar (status en teamdocs, ADR's, code). Ik heb de matrix zelf
nagelopen, de uitkomsten samengevoegd en de belangrijkste "opgelost"-claims steekproefsgewijs bevestigd:

- de klikhandler op het Answer box (`packages/editor/src/view/interactions/inlineView.ts:180`);
- `apps/web/src/shell/recoveredWork.test.tsx`;
- `apps/web/src/shell/package/liveCounts.test.tsx`.

## Samenvatting

| | Aantal |
|---|---:|
| Open, werk voor het team | 67 |
| Open, wacht op iets buiten het team (opdrachtgever, Citolab 10, handtest op echte hardware) | 17 |
| Onzeker, moet nagelopen worden | 0 |
| Opgelost (gecontroleerd, onderaan) | ±90 |
| Besluit, geen werk (onderaan) | 27 |

Code: geen TODO, FIXME, XXX of HACK. Er zijn geen i18n-sleutels voor functies die nog niet gebouwd zijn
("notBuilt", "later"), dus ook geen ongebruikte sleutels om op te ruimen. In de dekkingsmatrix staan alle 8179 rijen
op "getest". De open punten in de matrix zitten in de testverwijzingen (A9) en in de importmatrix (A4).

Open punten (team en extern) per voorgestelde eigenaar:

| Eigenaar | Open (A+B) | Onzeker (C) |
|---|---:|---:|
| frontend-editor | 11 | 0 |
| lead / opdrachtgever | 10 | 0 |
| frontend-properties | 9 | 0 |
| model-validatie | 10 | 0 |
| frontend-overig | 9 | 0 |
| model-pakket | 8 | 0 |
| architect | 8 | 0 |
| conformance-tester | 8 | 0 |
| spec-analist | 1 | 0 |
| ontwerper-a/b/c/d | 4 | 0 |
| model-dev | 2 | 0 |
| toegankelijkheid | 4 | 0 |
| **totaal** | **84** | **0** |

"Met"-punten tellen bij de eerstgenoemde eigenaar.

## A. Open: werk voor het team

### A1. Editor en pagina (frontend-editor)

| Bron | Punt | Bewijs dat het open is |
|---|---|---|
| frontend-editor.md (gedeeld):242-249 | Een klik op "needs a correct answer" in Problems opent het Answer box niet; RPT-01 heeft geen plek | patch `frontend-editor-answerbox-delta-on-land34` zit niet in land34; geen RPT-01 in `packages/editor/src/page/problems.ts` |
| ADR 0042:67 | Rijke inhoud in een pop-up (`qti-modal-feedback`) bewerken | de pop-up is alleen-lezen (`feedback.modal.keptAsIs`) |
| ADR 0059:234 | XML bewerken voor gedeelde tekst, toets en sectie (met model-pakket) | de XML-weergave werkt alleen voor items (`bindCommands.ts:193`, `hasItem`) |
| ADR 0019:91 | "Open the included file": een fragment als eigen tabblad (eerst een ontwerp van ontwerper-a) | sleutel `include.props.open` staat alleen in `include/texts.ts:39`; er is geen knop |
| audit-regels-2026-12-24.md:21 | Show in XML view selecteert niets; de plek gaat verloren onder StrictMode | `xml/XmlView.tsx:197-203`, `xml/active.ts:25-28` |
| frontend-a11y-catalog.md:30 | Catalog buiten het item (stimulus, feedback, PCI) | `useCatalogHost.ts:15` werkt alleen met `currentItem` |
| frontend-a11y-catalog.md:30 | Meer bestanden op één catalogkaart | `CatalogDialog.tsx:105,153` gebruikt alleen `files[0]` |
| woordcontrole-2026-12-23.md:93 | "(kept together, as qti-response-processing-fragment)" in tekst voor de docent | `scoring/texts.ts:52`, `ruleOpsTexts.ts:28-30` |
| walkthrough-zicht-2026-12-23.md:18 | Puntentabel bij 200 %: niets laat zien dat er meer is | `scoring/scoring.css` heeft alleen `overflow: auto` |
| walkthrough-zicht-2026-12-23.md:20 | De vaste Read aloud-balk kost bij 400 % de meeste ruimte (eerst een besluit van ontwerper-a) | `app.css:494-497` (`position: sticky`) |
| C → walkthrough-properties-2026-12-23.md:124 | K6: een lege vraag (select point, position object) zegt niet dat je per punt of object kunt instellen hoe dichtbij goed genoeg is | `packages/editor/src/view/interactions/graphic/texts-point.ts:33,48` noemen "Close enough" niet; alleen Alt+Q wijst het aan (`searchKinds.ts:126-127`) |


### A2. Schil, toets, preview (frontend-overig)

| Bron | Punt | Bewijs dat het open is |
|---|---|---|
| ontwerper-c.md (gedeeld):532 | Het systeemklembord werkt niet in de paklijst | `package/listClipboard.ts` gebruikt `navigator.clipboard` niet |
| walkthrough-import-2026-12-23.md:54 | Export blocked: de itemnaam staat zonder scheiding achter de fout | `a11y/ExportBlockedDialog.tsx:109` |
| walkthrough-toets-samenstellen-2026-12-23.md:46 | Een leeg Weight-veld zegt niet dat het als 1 telt | `test/ScoreSheet.tsx:118-130`, zonder plaatshouder |
| woordcontrole-2026-12-23.md:86 | DrawNote zegt ook in de Preview "Try it" | `template/texts.ts:71`, `CitolabPreview.tsx:499` |
| doorloop-2026-12-24.md W-L3 | Het paneel Problems is bij 800 px hoog maar 86 px (één rij); de kop is wel opgelost | bij de hoogte geen wijziging gezien |
| ADR 0005:20 | Donkere pagina als optie (eerst een ontwerp van ontwerper-b) | `tokens.css:3` houdt de pagina licht; er is geen schakelaar |
| ADR 0071:189 | Bij Citolab 10 `pciIframe.sandbox` gebruiken in plaats van ons eigen omwikkelen | `pciSandbox.ts:58`; wacht op Citolab 10 (zie B) |
| C → frontend-pakket-lijst.md:25 | In de kaart van de paklijst ontbreekt de knop Open voor een gedeelde tekst; via de boom kan het wel | `package/LineCard.tsx:107`: `openable` geldt alleen voor item en test |
| C → woordcontrole-2026-12-23.md:85 | `pkgLabel.goals.partHint` zegt altijd "one of two questions". Op het etiket van een toets kiest de lijst item-refs (W1 item); op een item kiest hij outcome-identifiers. Per soort een eigen voorbeeld geven. Spec: CSM `resourcePartId` "e.g. a QTI-Item within a QTI-Assessment" (`imsqtiv3p0_csmv1p1_v1p0.xsd`, CurriculumStandardsMetadataSet.Type); wat een deel binnen een item is, laat de spec open | `label/texts.ts:190-191`, `label/model.ts:526-544` |


### A3. Properties en zoeken (frontend-properties)

| Bron | Punt | Bewijs dat het open is |
|---|---|---|
| walkthrough-eerste-keer-2026-12-23.md:57 | H6: het tabblad Item staat vol vaktaal ("Top heading level", "Adaptive") | `editorTexts.ts:565-567`, `panel/texts.ts:9-10` |
| walkthrough-properties-2026-12-23.md:106 | K1: hetzelfde attribuut heet per vraagsoort anders | `editorTexts.ts:177/185`, `graphic/texts-gap.ts:60,70` |
| walkthrough-properties-2026-12-23.md:122 | K5: het label "Keep it" zegt niets | `graphic/texts-order.ts:31` |
| walkthrough-properties-2026-12-23.md:128 | K8: per control kan maar één `xsdPath` (orientation en shape zijn niet gekoppeld) | `controls.ts:20` |
| walkthrough-properties-2026-12-23.md:13-21 | Er is geen bewaking meer van het bereik van Alt+Q (`properties-reach.spec.ts` is gesnoeid en heeft geen vervanger) | spec verwijderd in 2bfa9d65 |
| frontend-properties.md (gedeeld):277 | `graphic.messageFew/Many` ook bij graphic associate en select point (de matrix: spec-analist) | `controlPaths.ts:41` noemt alleen graphic-gap-match |
| woordcontrole-2026-12-23.md:87 | "Attributes of the item body" | `attributes/texts.ts:8` |
| woordcontrole-2026-12-23.md:95 | "(qti-label)" en "text in qti-prompt" in hints | `editorTexts.ts:352`, `pciTexts.ts:116` |
| code: `packages/ui/src/commands/search.ts:3` | Verouderd commentaar ("later design steps call register") | `Shell.tsx:274` doet het al |

### A4. Pakket, opslaan, import (model-pakket)

| Bron | Punt | Bewijs dat het open is |
|---|---|---|
| model-pakket.md (gedeeld):291 | "Add to package" voor een los item bestaat niet | geen treffer in `apps/web/src` |
| ADR 0063:43 | APIP-inhoud omzetten bij de 2.x-import | `qti-import/src/convert.ts:665` laat het weg (`import.apip-dropped`) |
| woordcontrole-2026-12-23.md:84 | "outcomes file" naast "a file of outcome declarations" | `package/texts.ts:59,117` |
| woordcontrole-2026-12-23.md:102 | "QTI 3.0" tegenover "3.0.1" in de importbalk | `import/texts.ts:34` |
| status.md:51-56; report.md (import) | Importmatrix: 38 rijen staan op `open` (zonder test): 12 resourceTypes, 21 metadata, 5 constructs (namespaces, `xml:lang`) | `spec/mapping/qti2-to-qti3.json`; baseline `import-coverage.baseline.json` (open 38) |
| idem | 144 rijen hebben `review: true` (133 structure, 6 attributes, 4 constructs, 1 required); nalopen met spec-analist | baseline (review 145, nu 144) |
| code: `packages/qti-model/src/cp/package.ts:582` | Verouderd commentaar "test model is generic for now" | `test-document.ts` heeft een getypeerd model |
| C → ontwerpen/10-pakketten-metadata/variant-d/rationale.md:69 (bevinding 4) | Wisselt de taal van een item, dan verhuist de titel in het etiket niet mee; PKG-04 neemt de eerste LOM-titel zonder taal | `qti-model/src/validation/rules/package.ts:358`; `followTitle.ts` volgt alleen een titelwijziging |


### A5. Validatieregels en meldingen (model-validatie)

| Bron | Punt | Bewijs dat het open is |
|---|---|---|
| status.md:148; audit-regels-2026-12-24.md:18 | Fixknoppen voor meer regels (SCOPE-01, SHOW-02, DECL-01, TABLE-01, PAT-01, STIM-02 …) | alleen STIM-01 en TEST-07 hebben een handeling (`package/attention.ts:203`) |
| ADR 0069:51 | Pakketfix voor vragen zonder verwijzing | niet gevonden |
| walkthrough-2026-12-19-h4-meldingen.md:42 | Placeholders met een koppelteken (`{catalog-id}`) worden niet ingevuld | de regex `\{(\w+)\}` in `validation/messages.en.ts:515` |
| audit-regels-2026-12-24.md:19 | "Why" toont ruwe spec-ankers | `margin/ProblemMargin.tsx:264-265` |
| audit-regels-2026-12-24.md:20 | Meldingen over onderdelen die je alleen in XML ziet, gebruiken XML-woorden | `messages.en.ts:248,281-285` |
| walkthrough-qti2-corpus-2026-12-24.md:67 | H3: Problems-meldingen in technische taal (deels opgelost) | `messages.en.ts:198,206` |
| woordcontrole-2026-12-23.md:78 | "metadata title/identifier" naast "packing list" | `fixes-package.ts:287-289`, `messages.en.ts:372` |
| woordcontrole-2026-12-23.md:80 | "The organizations element…" | `messages.en.ts:354` |
| model-dev.md:132-134 | `suppressConflicts` als validatieregel | staat alleen in `qti-model/src/read-as.ts` |
| C → ADR 0069:51 | De pakketfix ook aanbieden vanuit TEST-10 in de toets | `fixes-elements.ts:276-289` hernoemt alleen refs en slaat bezette identifiers over; de pakketfix hangt alleen aan PKG-08 (`fixes-package.ts:86`) |


### A6. Model en RP (model-dev)

| Bron | Punt | Bewijs dat het open is |
|---|---|---|
| citolab-10-overstap.md:16-27 (bijgewerkt 25-12) | Drie gaten in de bewaking van de overstap: rubric-blokken in de toets (omweg 21 en 30, `qc-item-transform`); de kolom Citolab van een toets (23, 24, 29; alleen unit in `compat.test.ts`); de tekst bij tijdslimieten zonder max-time (28, `preview.differTimeLimits`) | de zes gesnoeide specs zijn weg; de rest staat nu per omweg in de tabel. Met conformance-tester |


### A7. Architectuur, release, administratie (architect)

| Bron | Punt | Bewijs dat het open is |
|---|---|---|
| ADR 0004:66 | Tauri-updater aanzetten | geen updater-plugin in `Cargo.toml`; `release.yml:16` |
| ADR 0004:172 | `minimumSystemVersion` voor macOS vastleggen | ontbreekt in `tauri.conf.json` |
| ADR 0004:51, :185 | ARM64-build voor Linux (alleen als de repo openbaar wordt) | `release.yml` bouwt geen aarch64 |
| audit-regels-2026-12-24.md:17 | Geen XML-weergave voor meldingen bij een toets of pakket | `showInXml` alleen in `margin/ProblemMargin.tsx:401` |
| ADR 0002, 0004, 0059, 0061, 0062, 0069 | Deze ADR's staan nog op "voorstel" maar zijn gebouwd; het concept `concept-details-in-tekstvelden.md` is vervangen door ADR 0068 en kan weg | kop van de ADR's |
| ADR 0001:18; code `packages/ui/src/i18n/index.ts:5` | Nederlandse vertaling van de UI (eerst een productkeuze van de lead) | alleen `locales/en` |
| code `packages/platform/src/tauri/platform.ts:159`, `types.ts:66` | Commentaar "not built yet" bij `menu.install` (op Windows en Linux bewust geweigerd) is misleidend | commentaar |
| C → ontwerpen/10-pakketten-metadata/variant-d/rationale.md:76 (bevinding 7); ADR 0015 punt 11 | ADR 0015 punt 11 zegt "volledige run bij opslaan en export" van XSD en regelcatalogus. In de app draait geen XSD-validator; de regels uit `schema.ts` dekken de contentmodellen. Nagaan of dat genoeg is, en dat in een aanvulling op 0015 vastleggen | geen `validateXsd` buiten tests in `apps/web/src` of de platformlaag |


### A8. Tests en CI (conformance-tester)

| Bron | Punt | Bewijs dat het open is |
|---|---|---|
| status.md:145; conformance-tester.md:15, (gedeeld):95 | De koude CI-looptijd en de minuten per job meten na de eerste GitHub-run (wacht op de push, zie B) | er is geen git-remote |
| code `packages/conformance/src/rp/run.ts:28`, `session-run.ts:70`, `extra-run.ts:112,151`, `test-session-run.ts:53`, `validation/run.ts:16` | Dode `it.skip('no … engine wired yet')`-takken: alle runners krijgen een engine | opruimen |
| code `packages/conformance/src/rp/rp.test.ts:231` | Verouderd commentaar "engines not built yet" | de template- en outcome-engines bestaan |
| C → frontend-properties/model-pakket/model-validatie.md (gedeeld) | De opruiming per testbestand (`apps/web/src/testSetup.ts:13-27`, `packages/editor/test/setup.ts`) is nooit met `--sequence.shuffle` gedraaid, terwijl `vite.config.ts:165-170` `isolate: false` heeft. Eén of twee shuffle-runs, en de uitkomst vastleggen | geen shuffle-run in de docs na 7fcdcf75 |


### A9. Spec, dekkingsmatrix, testen.md (spec-analist)

| Bron | Punt | Bewijs dat het open is |
|---|---|---|
| spec-analist.md; walkthrough-toetsenbord-2026-12-23.md:57 | Tweede doorloop van testen.md (web) als alles geland is, met K7 (Esc na "Accepted answers"); ontwerper-a doet desktop | opdracht van de lead |

### A10. UX-ontwerp (ontwerpers)

| Bron | Punt | Eigenaar |
|---|---|---|
| ontwerper-a.md (gedeeld):456-462 | Doorloopscripts opnieuw draaien en de Status-kolommen in de README's van de submappen (toets, import, tabellen, zoeken, instructies) bijwerken; ze staan nog op b469f4d | ontwerper-a |
| walkthrough-qti2-corpus-2026-12-24.md:144-146 | Niet gedaan: vragen beantwoorden en de scoring vergelijken, WebKit, desktop | ontwerper-a |
| ADR 0012:13 | De vraag "Waar zou je X zoeken?" voor Alt+Q in een echte gebruikerstest | ontwerper-a met lead |

### A11. Toegankelijkheid

| Bron | Punt | Bewijs dat het open is |
|---|---|---|
| ADR 0057:75 | Taal (`xml:lang`) van kaarttekst ook in de andere catalogusvensters | alleen in Translate (`CatalogDialog.tsx:566`) |
| frontend-a11y-speech.md:33 | Toetsenbordtoegang tot de SSML-widgets in de kantlijn (nu bewust `tabIndex -1`) | `speechMargin.ts:67,101` |
| C → ontwerper-d.md:21-23 | De fixknoppen van de Accessibility check (F7) alleen met het toetsenbord nalopen. De rest van de ontwerptrouw-review van 4-12 is achterhaald door de doorlopen van 23 en 24 december | `apps/web/e2e/a11y-check.spec.ts:25` gebruikt `.click()`. Met ontwerper-d |


## B. Open: wacht op iets buiten het team

| Bron | Punt | Waarop | Eigenaar |
|---|---|---|---|
| status.md:1 | status.md staat nog op 23-12 (7a33916); batches 28-34 ontbreken | bijwerken | lead |
| status.md:171 | Pushen naar een privé GitHub-repo voor CI | besluit van de opdrachtgever | lead |
| ADR 0001:19, 0004:173-176; `release.yml:84` | Code-ondertekening: Windows-certificaat, Apple Developer ID met notarisatie (vraag 9) | opdrachtgever | lead |
| ADR 0003:121; status.md:173; 07-open-vragen 15 | Licentie van de 1EdTech-XSD's en -voorbeelden, en van wat ervan is afgeleid: de dekkingsmatrix én `packages/qti-model/src/generated/schema.ts` (220 kB, zit in de verspreide app). Uitweg: de XSD's bij de eerste start ophalen en de tabel lokaal maken (vraag 15 aangevuld) | opdrachtgever | lead met spec-analist |
| status.md:164-170; ADR's 0014, 0015, 0018, 0024, 0026, 0030, 0033, 0035-0037, 0039, 0047, 0052, 0065, 0071 | Externe meldingen indienen (1EdTech: match-table, vraag 16; Citolab: B1, B2, C1-C8) | de gebruiker dient in; de teksten liggen klaar in `.git/lead-patches/externe-meldingen.md` | lead |
| walkthrough-graphic-2026-12-24.md:110 | P2: rechthoek verschoven in graphic associate (Citolab, ook in next.106); concept C9 staat nog niet in externe-meldingen.md | toevoegen, daarna indienen | lead |
| status.md:159-161 | Citolab-issues 13 (CC2-templates) en 22 (view-lijst); omweg `narrowViews` | Citolab | ontwerper-a (bewaken) |
| citolab-10-overstap.md:10-138; walkthrough-adaptive/graphic-2026-12-24 | Omwegen 1-32, P1 end-attempt, P1/P3 graphic weghalen of herzien; `compat.ts` ophogen | Citolab 10.0.0 final | model-dev met ontwerper-a |
| ADR 0063:11, :151 | Praktijkcorpus van QTI 2.x | levering door de opdrachtgever | lead |
| status.md:172; ADR 0059:198, :244; ADR 0019:46 | Echte schermlezertest (NVDA, VoiceOver, Orca) en echte klembordopnames uit Word en Google Docs | handtest door de opdrachtgever | toegankelijkheid |
| ADR 0071:199 | Handtest van de PCI-sandbox op Windows en macOS bij de eerste release | hardware | lead |
| walkthrough-desktop-doorloop-2026-12-24.md:90-91 | H3/H4: Cmd+Q, appmenu en het macOS-systeemmenu op een echte Mac | Mac | conformance-tester |
| walkthrough-desktop-doorloop-2026-12-24.md:62-86; walkthrough-desktop-toets-2026-12-24.md:53-55 | PCI in WebView2 en WKWebView, de checklist voor Windows en Mac, Try the test met tijd op desktop | hardware | conformance-tester |
| doorloop-2026-12-24.md (Niet beoordeeld) | Echte bestandsvensters, Edge, Firefox en Safari zelf, schermlezer, slepen, Windows en macOS | handtest | conformance-tester met ontwerper-d |
| walkthrough-desktop-bestanden-2026-12-23.md:5 | Echte Tauri-bestandskiezers en schrijven naar schijf | handtest | conformance-tester |
| woordcontrole-2026-12-23.md:101 | Blijft de uitzondering W26 voor het menu "Advanced"? | besluit | lead |
| model-pakket.md (gedeeld):292 | Blijft `e2e-web/zz-perf.spec.ts` staan? | besluit van de gebruiker | lead |

## C. Onzeker: moet nagelopen worden

Leeg. De 36 punten van 25-12 zijn op main fa43f51c alleen lezend nagelopen (spec-analist, deels met een
zoekagent; de belangrijkste claims steekproefsgewijs bevestigd). Elk punt staat nu in A (gemarkeerd met "C →"), of
hieronder in D of E.

## D. Opgelost: gecontroleerd op land34

- **Doorloop 24-12 (web)**: alle W-punten zijn opgelost, behalve twee:
  - opgelost:
    - W-H1 (klik en Enter op het Answer box): `inlineView.ts:180`, `inlineChip.test.ts`;
    - W-H2 (herstel): `recoveredWork.test.tsx:82-107`;
    - W-M1: `useTest.ts`, `useLiveFiles`;
    - W-M2: `liveCounts.test.tsx`;
    - W-M3: `ignoreCapitals.test.ts`;
    - W-M4: `shellFlows.test.tsx:488,808`;
    - W-L1: testen.md;
    - W-L2: `import/report.ts`;
    - W-L4: `find/tabSwitch.test.ts`;
    - W-L5: `searchReach.test.ts:543`;
    - W-L6: `margin/todoCount.test.tsx`;
    - W-L7: `StartView.tsx`;
  - nog open:
    - W-L3: alleen de hoogte (A2);
    - de klik vanuit Problems naar het Answer box (A1).
- **Doorloop 24-12 (desktop)**: alle H-, M- en L-punten zijn opgelost:
  - H1, M3, L1 en L2: `recoveredWork.test.tsx`;
  - M1 en L5: `testTotal.test.ts`, `tryMaximum.test.ts`;
  - M2: `insertAnnounce.test.ts`;
  - M4: `Dialogs.tsx`;
  - L3: `todoWords.test.ts`;
  - L4 en L6: `playerLogLine.test.tsx`, `PageDialogs.test.tsx`;
  - L7: `platform.dialog.exportPackage`.
- **Walkthroughs 19-12 tot en met 24-12**: alle H- en K-punten die niet in A of C staan (19-12: B1-B3, H1-H2, H4-H11,
  K1-K3, K5-K8; eerste keer; gedeelde tekst; import; schermlezer; scoring; try the test; toets samenstellen;
  zicht; desktop-toets; qti2-corpus B1, B2, H2, H4-H6, K3, K5; adaptief; graphic).
- **woordcontrole-2026-12-23.md**: punten 1, 2, 4, 11, 13, 15 en 16.
- **inventaris-later-2026-12-23.md**: alle punten A1–E2 zijn opgelost. Per punt nagelopen op land34:
  - A1 en A2: `bindCommands.ts:131,134` heeft een handler voor `file.newWindow` en `file.exit`.
  - A3: `context.markCorrect` en `context.addAnswer` openen via `menuOpens.ts:15-16`.
  - A4 had geen werk.
  - B1: de items van More voeren het commando uit (`Shell.tsx:515-521`).
  - B2: modules toevoegen werkt via `interactionProps/pci.tsx:442` en de marge.
  - B3: end-attempt-feedback heeft een eigen tekst en actie (`endAttempt.ts:423,604`).
  - C1: Structure heeft eigen eigenschappen (`StructureProperties`).
  - C2 en C3 verwijzen naar de XML-weergave of Edit XML (`texts-text.ts:11`, `editorTexts.ts:150`).
  - C4 verwijst naar de Rules-tab (`editorTexts.ts:326`).
  - C5 belooft niets meer (`label/texts.ts:281`).
  - D1-D3: de sleutels zijn weg.
  - E1: `planned` en `plannedLabel`/`plannedTag`/`common.later` komen in de bron niet meer voor.
  - E2: `menuLater.test.ts:22` draait ook met `runtime: 'tauri'`.
  - De lijst `OPEN` in `textPins.test.ts:93` is leeg. Er komt daardoor niets bij in A–C.
- **ADR 0065:106**: de matchtable-rijen in `spec/coverage/item.json` noemen 0065 in de reden
  (patch `spec-analist-open-punten-on-land34`).
- **status.md**:
  - `KNOWN_UNCHANGED` is leeg (`importRoundtrip.test.ts:119`);
  - `SECTION_PANELS` bevat alle soorten (`interactionProps/index.tsx:58-75`);
  - de docenttaal van de import (`plain.ts`).
- **ADR's**:
  - de import van QTI 2.x (0001, 0015, 0063) en de toetspreview (0015);
  - de schermlezer-spike (0019);
  - feedback na een end-attempt-knop (0029);
  - AUTH-16 (0038);
  - `data-*` op een pop-up (0042);
  - `qti-html-content/@xml:lang` (0043);
  - plaatsen op de cursor en de titel in de boom (0050);
  - `timeFactor` (0052);
  - `math-variable` en `param-variable` in de preview (0054);
  - samenvoegen van cellen (0055/0066);
  - de `data-*` van test-feedback en de attributen van een gedeelde tekst (0056);
  - undo-gaten G1-G10 (0062);
  - tabellen in gap match en hottext (0070).
- **Persoonsdocs**:
  - File upload en de class van drawing en upload in Properties;
  - Esc uit Alt+Q;
  - de pageHost-timer;
  - het opruimen van gedeelde teksten in `testSetup`;
  - de toetsnamen `qe-item-N`;
  - de rooktest met twee vensters;
  - menuLater en textsLater;
  - de melding "comes later".

- **A9 en A6 (25-12, deze patch)**:
  - 5 testverwijzingen zonder matrixrij:
    - `paste.test.ts` gebruikt nu `cp-3.0.1:imscp:resource`;
    - `shellFlows.test.tsx` zet "user test #2/#9" niet meer tussen haken.
  - De placeholder in `convert-test.test.ts`:
    - de structuur-lus heet nu `[import:el:${name}]` over een letterlijke lijst;
    - de operator-lus heeft geen spec-ref meer, want `mapping.test.ts` dekt elke elementrij.
  - 7 ankers `DataAttribute_*_object`/`_imageSelection` staan als `anchorsWithoutRow` in `spec/coverage/index.json`, met als reden: abstracte container of kind-element met een eigen rij, getest als MEDIA-03.
  - Resultaat in `report.md`: 0 placeholders, 0 refs zonder rij, 0 ankers zonder rij. De dekkingstest is ook groen met `QTI_COVERAGE_ENFORCE=1`.
  - `timeFactor`: ADR 0052:134 en spec-brief 11 (§3, §6.5) noemen nu `extraTime`.
  - Voorbeeld 0029:
    - de guard van §2a staat al sinds 10c2f42c in het voorbeeld; de notitie in `model-dev.md:142` is van daarvoor;
    - nu getest: twee keer een hint geeft één `HINT_HINT_1`, en daarna `RESPONSE_1_RIGHT` (`packages/editor/test/interactions/endAttempt.test.ts`, "the official example with feedback").
- **Uit C (25-12)**:
  - "Feedbackblok kiezen": `feedback/ShownWhen.tsx:90`, `feedbackShownWhen.test.tsx:126,134`.
    - Restje: bij modal feedback is "outcome" nog vrije tekst (`ModalFeedbackPanel.tsx:190`).
  - K9 "Description … in Properties": `find/actions.ts:409-449`, e2e `find-replace.spec.ts:63`.
  - K2 exacte treffer bovenaan: `propertyHits.ts:23-24`, `searchReach.test.ts:467,478`.
  - selectPoint-maxChoices en mapEntry uit 2.1: `qti-import/test/convert.test.ts:109,133`, `convert.ts:878-888`.
  - 2b vraag in een feedback-blok: `questionsInContainers.test.ts:42`, `importRoundtrip.test.ts:172,184`.
  - Corpusbaseline AUTH-09: `validation-baseline.json:161` (24-12), `corpus.test.ts:155-187`.
  - H3 PKG-03 na "Add items…": `package/liveTests.ts:7,18`, `test/liveProblems.test.ts:22`.
  - Oude etiketgaten LOM contributor, requirement en relation, plus de statusbalkteller: `label/listKeys.ts:2-9`, `listLines.test.tsx:63,118,130`, `StatusBarView.tsx:9`. De openknop staat in A2.
  - Stap 10, bevindingen 1-3: `cp/index.ts:65-67`, `cp/messages.en.ts:34`, `cp/manifest.ts:212`. Bevinding 4 staat in A4, 7 in A7, 6 in E.
  - K4 `airport.png` in Selection: `package/state.ts:72-76`, `PackageProperties.tsx:25`, `Contents.tsx:301`. Er is geen test op `picked`.
  - De rooktest: `git ls-tree fa43f51c apps/desktop/smoke/` geeft 10 bestanden; CI-job `desktop-smoke` (`ci.yml:295`). Alleen in de gedeelde map zijn ze niet-gecommit verwijderd: terugzetten, niet opnieuw bouwen.
  - "Details in een bijschrift": `packages/editor/test/captionForms.test.ts:14-23,47`, zoals ADR 0068 §Tests vraagt.
  - ConversionTable zonder knop voor een match table: `VariablesTab.test.tsx:121-124,181-187`.
  - `pluralTexts.test`: opgegaan in `textPins.test.ts:116-119`. Daarmee is `status.md:151` verouderd.
  - K9 "Package" als standaardnaam: nu "My package" (`package/texts.ts:31`, `shellFlows.test.tsx:122`).
  - Toets 18, een andere titel blokkeert de export: `followTitle.ts:31-35`, `followTitle.test.ts`.
  - W27 en het aankomstverslag: een omgezet 2.x-bestand krijgt het verslag niet; alleen de balk (`ArrivalReport.tsx:34-35`, `convertedFrom`). Er is geen test op die tak.

## E. Besluit, geen werk

Deze punten zijn bewuste keuzes en staan niet open:

| Punt | ADR |
|---|---|
| ICU-meervouden | 0002:180 |
| Offline-installer voor WebView2 | 0004:185 |
| Match table niet in de UI | 0014, 0065 |
| AfA DRD niet in de uitvoer | 0015 |
| Kolommen stapelen op een smal scherm (aan de player) | 0040 |
| Geen UI voor een outcomes-resource; geen vocabulaire voor `providerId`, `region` en `version` | 0051 |
| Een root die zelf een `xi:include` is | 0058 |
| Catalogusregel voor een dubbele sectie-identifier | 0060 |
| Hoofdletterregels per taal | 0061 |
| QTI 2.0 en 1.x | 0063 |
| Prompt en keuzes alleen-lezen | 0068 |
| `object` en `picture` als woord | 0070 |

Ook bewust, geen werk:

- de uitzonderingen in de matrix (ADR 0011, 0014, 0015, 0016, 0043, 0051, 0055);
- de `.skip`'s voor een andere browser, zonder Java of zonder corpus;
- de Citolab-workarounds met hun bewaking (`compat.ts`, `watch/cases.mjs`).

Twee punten staan hier, maar gaan open zodra de gebruiker dat wil. Ze zijn bewust uitgesteld, niet afgewezen:

- de ADR's met "pas op verzoek" (0058, 0060, 0061, 0068);
- de Nederlandse UI-vertaling (A7).

Uit C (25-12):

| Punt | Bewijs |
|---|---|
| De seed van `qti-random` is altijd 1 (`rp/types.ts:131`) | Bewust, voor reproduceerbare RP-tabellen. `qti-random` wordt over 80 seeds getest (`template-cases/qti-random.json:15`, `extra-run.ts:73-99`). Alleen "for now" in het commentaar misleidt |
| Kindvolgorde `child-order.ts` of `allows-child.ts` | Beide lezen `PARTICLES` uit `generated/schema`: de XSD is de bron. child-order dient voor invoegen, allows-child voor controleren (CHILD-01); bewaakt door `synthetic-order.test.ts` |
| K4: Try it in de popover van Short answer | Het gekozen ontwerp van stap 3: `ontwerpen/03-interactie-editors/definitief/interacties.md:173` |
| Undo van een pakketstap voor een open tabblad of een hernoemd bestand | ADR 0062:180-183: niets doen en het melden ("Close the tab first", `controller.ts:1864`) |
| K10: Save in Chromium zonder melding vooraf | Bewust laten liggen (`walkthrough-eerste-keer-2026-12-23.md:79`) |
| CSP voor de webapp | ADR 0071:184-187 noemt het als voorwaardelijk risico, zonder besluit. De desktop heeft een CSP (`tauri.conf.json:30`) |
| GPG of checksums voor Linux | ADR 0004:63 "later eventueel", onder "ongetekende builds (voorlopig)"; `release.yml:8` |
| De skip "schema is not generated yet" (`attribute-roundtrip.ts:321`) | Een terechte bewaking voor een toekomstige md- of external-attribuutrij; laten staan |
| Source Sans 3 als alternatief | ADR 0031:21-23: pas als de pariteitstest groen is. Die test (ADR 0002 §8) bestaat nog niet; dat valt onder de punten van ontwerper-b |
| Simulate PNP in de pagina zelf | Optioneel ("eventueel"). De gekozen vorm, per blok via `readAs` (ADR 0043), is gebouwd (`SimulatedBlocks.tsx:11-15`) |
| Read aloud per blok in de Citolab-preview | ADR 0043:20 vraagt het per blok in de studentweergave van de editor, en dat is gebouwd. In de player van een derde is het bewust één knop (`frontend-a11y-speech.md:33`) |
| Round trip voor packaging: 79 van 81 | De twee rijen zijn `cpext:variant/@identifier` en `@identifierref`. Geen manifest kan ze bevatten, want een CP 3.0.1-resource laat geen `cpext:variant` toe (ADR 0009; `attribute-roundtrip.ts:289`). Andere tests hebben ze wel |
| Een control voor `phoneme.type` | data-ssml §2.4.2.3: `type` (default/ruby) is optioneel, met default "default". Een gelezen waarde blijft bewaard (`speechSsml.ts:72-77` voegt samen). Een control is niet nodig (spec-analist) |
| PKG-01 file-not-in-resource als warning (stap 10, bevinding 6) | Nee, het blijft een error: impl§6.1.1 zegt "All files in the Content Package other than the manifest must be referenced in a resource declaration" |
