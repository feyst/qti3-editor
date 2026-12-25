# Open punten, 25 december 2026 (main 2bfa9d65 + land34)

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
| Open, werk voor het team | 64 |
| Open, wacht op iets buiten het team (opdrachtgever, Citolab 10, handtest op echte hardware) | 17 |
| Onzeker, moet nagelopen worden | 36 |
| Opgelost (gecontroleerd, onderaan) | ±70 |
| Besluit, geen werk (onderaan) | 13 |

Code: geen TODO, FIXME, XXX of HACK. Er zijn geen i18n-sleutels voor functies die nog niet gebouwd zijn
("notBuilt", "later"), dus ook geen ongebruikte sleutels om op te ruimen. In de dekkingsmatrix staan alle 8179 rijen
op "getest". De open punten in de matrix zitten in de testverwijzingen (A9) en in de importmatrix (A4).

Open punten (team en extern) per voorgestelde eigenaar:

| Eigenaar | Open (A+B) | Onzeker (C) |
|---|---:|---:|
| frontend-editor | 10 | 2 |
| lead / opdrachtgever | 10 | 1 |
| frontend-properties | 9 | 4 |
| model-validatie | 9 | 3 |
| frontend-overig | 7 | 2 |
| model-pakket | 7 | 3 |
| architect | 7 | 2 |
| conformance-tester | 7 | 4 |
| spec-analist | 5 | 5 |
| ontwerper-a/b/c/d | 4 | 7 |
| model-dev | 3 | 3 |
| toegankelijkheid | 3 | 0 |
| **totaal** | **81** | **36** |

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

### A6. Model en RP (model-dev)

| Bron | Punt | Bewijs dat het open is |
|---|---|---|
| model-dev.md:142 | Voorbeeld bij ADR 0029: `FEEDBACK multiple` geeft de hint dubbel | `docs/besluiten/voorbeelden/0029-adaptief-hint-feedback.xml:82-86` |
| citolab-10-overstap.md:14, :48-89 | De checklist noemt zes e2e-specs die bij het snoeien verdwenen zijn (onder meer preview-rubric-view en test-default-score) | niet meer in `apps/web/e2e/` |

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

### A8. Tests en CI (conformance-tester)

| Bron | Punt | Bewijs dat het open is |
|---|---|---|
| status.md:145; conformance-tester.md:15, (gedeeld):95 | De koude CI-looptijd en de minuten per job meten na de eerste GitHub-run (wacht op de push, zie B) | er is geen git-remote |
| code `packages/conformance/src/rp/run.ts:28`, `session-run.ts:70`, `extra-run.ts:112,151`, `test-session-run.ts:53`, `validation/run.ts:16` | Dode `it.skip('no … engine wired yet')`-takken: alle runners krijgen een engine | opruimen |
| code `packages/conformance/src/rp/rp.test.ts:231` | Verouderd commentaar "engines not built yet" | de template- en outcome-engines bestaan |

### A9. Spec, dekkingsmatrix, testen.md (spec-analist)

| Bron | Punt | Bewijs dat het open is |
|---|---|---|
| report.md:63; status.md:152 | 5 testverwijzingen raken geen matrixrij: 3× `imscp:resource` in `package/paste.test.ts` (moet `imscp:resource` mét namespace of `cp-3.0.1:resource` zijn) en 2× `user test #2/#9` in `shellFlows.test.tsx` (geen spec-ref: weghalen of als ADR-ref schrijven) | report.md |
| report.md:61 | 1 verwijzing met een placeholder die de scan niet kan uitvouwen (`convert-test.test.ts`, `${specRef(name)}`) | report.md |
| report.md:69-76 | 7 spec-ankers zonder matrixrij (`DataAttribute_*_object` en `_imageSelection`, 28 testverwijzingen): een rij maken of als `anchorsWithoutRow` met reden opnemen | report.md |
| model-dev.md:115 | Verouderd `timeFactor` in andere docs | `docs/besluiten/0052-preview-en-validatie.md:134`, `ontwerpen/11-preview-validatie/spec-brief.md` |
| spec-analist.md | Tweede doorloop van testen.md (web) als alles geland is; ontwerper-a doet desktop | opdracht van de lead |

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

| Bron | Punt | Waarom onzeker | Eigenaar |
|---|---|---|---|
| status.md:146 | Feedbackblok kiezen in plaats van identifiers typen | niet gericht gevonden | frontend-properties |
| status.md:146; walkthrough-zoeken K9 | "Description of the picture, in Properties" wijst het veld niet aan | geen bewijs van een fix | frontend-properties |
| walkthrough-properties-2026-12-23.md:111 | K2: een exacte treffer bij de huidige vraag bovenaan | `searchSources.ts:111` doet het deels | frontend-properties |
| walkthrough-properties-2026-12-23.md:124 | K6: een lege vraag zegt niets over de tolerantie | alleen te vinden via Alt+Q (`searchKinds.ts:132`) | frontend-properties |
| status.md:147 | selectPoint-maxChoices en mapEntry uit 2.1 bij de import | niet te vinden in `convert.ts` | model-dev |
| qti2-importtest.md:54 | 2b: een vraag in `qti-feedback-block` telt niet mee bij "declaraties gelijk" | niet opnieuw gemeten | model-dev |
| code `rp/types.ts:131`, `session-types.ts:82` | De seed voor `qti-random` is "always 1 for now" | testopzet: bewust of niet? | model-dev |
| status.md:148 | Corpusbaseline verversen (AUTH-09) | niet nagegaan | model-validatie met conformance-tester |
| ADR 0069:51 | De pakketfix ook vanuit TEST-10 in de toets | f3cf3ac2 voegde een andere TEST-10-fix toe | model-validatie |
| model-dev.md:105 | Welke bron bepaalt de kindvolgorde (`child-order.ts` of `allows-child.ts`)? | CHILD-01 gebruikt `allows-child.ts` | model-validatie |
| walkthrough-2026-12-19.md:82 | H3: vijf PKG-03-waarschuwingen direct na "Add items…" | het manifest wordt pas bij opslaan bijgewerkt (`controller.ts:1210`) | model-pakket |
| frontend-pakket-etiket.md:24; frontend-pakket-lijst.md:25 | Oude gaten: LOM contributor, requirement en relation, de statusbalkteller, de openknop voor een stimulus | deels gebouwd (`label/listKeys.ts:4-5`) | model-pakket |
| ontwerper-d.md:27 | Open bevindingen uit stap 10 (rationale 3-7) | 1-2 opgelost (`cp/index.ts:65`) | model-pakket |
| walkthrough-2026-12-19.md:134 | K4: de Short answer-popover bevat Preview-knoppen | mogelijk bewust (Try-teksten in `texts-inline.ts:6-8`) | frontend-editor |
| ADR 0062:180 | Undo van een pakketstap werkt niet voor een toets of gedeelde tekst in een tabblad, of voor een hernoemd bestand dat open is | genoemd als beperking, zonder plan | frontend-editor |
| walkthrough-eerste-keer-2026-12-23.md:61 | K10: Save in Chromium zonder melding vooraf | het doc laat het bewust liggen (:79) | frontend-overig |
| walkthrough-qti2-corpus-2026-12-24.md:125 | K4: Selection toont `airport.png` na het openen van items.zip | niet met grep vast te stellen | frontend-overig |
| ADR 0071:184 | CSP voor de webapp | als risico beschreven; `apps/web` heeft geen CSP | architect |
| ADR 0004:63 | GPG-handtekeningen of checksums voor Linux ("later eventueel") | niets in `release.yml` | architect |
| conformance-tester.md (gedeeld):596 | De rooktest opnieuw bouwen volgens `apps/desktop/smoke/README.md` | in land34 nog aanwezig; in de gedeelde map niet-gecommit verwijderd | lead |
| frontend-properties/model-pakket/model-validatie.md (gedeeld) | Tests die afhangen van de volgorde in het gedeelde vitest-project (packageFlows, ProblemMargin, StructureProperties) | er is per bestand opgeruimd (`testSetup.ts`), maar niet gedraaid | conformance-tester |
| conformance-tester.md:16 | Test voor "details in een bijschrift" in `packageProperties.test.ts` | de functie zit in ae578a15; de test niet gevonden | conformance-tester |
| ADR 0065:109 | Unit-test dat de ConversionTable geen knop voor een match table heeft | `VariablesTab.test.tsx:181` dekt het half | conformance-tester |
| code `attribute-roundtrip.ts:321` | Skip "schema is not generated yet" wordt nooit geraakt | 0 rijen; kan weg | conformance-tester |
| report.md (tabel 1, CP) | Round trip voor packaging: 79 van 81 | waarschijnlijk de AfA-rijen van ADR 0015 (bewust geen round trip); bevestigen en anders als uitzondering vastleggen | spec-analist |
| woordcontrole-2026-12-23.md:85 | `partHint` "one of two questions": item of vraag? | niet beantwoord (`label/texts.ts:191`) | spec-analist |
| woordcontrole-2026-12-23.md:88 | Aankomstverslag "was made for QTI {{version}}" tegenover W27 | niet gecontroleerd bij 2.x | spec-analist |
| frontend-a11y-speech.md:33 | Control voor `phoneme.type` | spec-vraag: SSML-phoneme kent `type` niet in alle versies | spec-analist |
| walkthrough-toetsenbord-2026-12-23.md:57 | K7: Esc na "Accepted answers" niet nagelopen | meenemen in de tweede doorloop | spec-analist |
| status.md:151 | Nagaan of `pluralTexts.test` slaagt | het bestand bestaat niet meer; waarschijnlijk vervallen | ontwerper-b |
| ADR 0005:23 | Schreefloos font als alternatief (Source Sans 3) | "heroverwegen als de pariteitstest staat" | ontwerper-b |
| walkthrough-2026-12-19.md:143 | K9: standaardnaam "Package" bij de eerste keer opslaan | nu "My package" (`package/texts.ts:31`) | ontwerper-a |
| ontwerper-a.md (gedeeld):330 | Toets 18: een andere titel blokkeert de export | melding niet meer gevonden | ontwerper-a |
| frontend-a11y-catalog.md:49-50 | Simulate PNP in de pagina zelf ("eventueel") | `SimulatedBlocks.tsx` toont een lijst | ontwerper-c |
| frontend-a11y-speech.md:33 | Read aloud per blok in de Citolab-preview | één knop (`CitolabPreview.tsx:469`) | ontwerper-c |
| ontwerper-d.md:21-23 | Previewpunten uit de ontwerptrouw-review opnieuw nakijken; WebKit, schermlezer en fixknoppen met het toetsenbord | momentopname van 4-12 | ontwerper-d met toegankelijkheid |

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
