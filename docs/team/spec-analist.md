# Overdracht — spec-analist

**Opdracht**: spec-analist van het team (lead 2026-12-04). Nu: spec-oordelen per ontwerpstap
(jury-anon), spec-vragen beslechten in ADR's; stap 9-d nakijken; stap 8 na het sein van de lead.

**Klaar** (2026-12-04):
- Spec-oordelen stap 5 en 7 (`docs/ontwerpen/0{5,7}-*/jury-anon/spec-oordeel.md`); jury gemeld.
- FB-01 feedbackTest bevestigd als fout in het voorbeeld (baseline-notitie).
- ADR 0038–0041 besloten (status gezet); ADR 0029 §2b aangevuld (per gekozen antwoord per soort
  respons); AUTH-16 in `spec/rules/catalog.json`, implementatie gevraagd aan model-validatie.
- Check stap 9/10 tegen ADR 0040/0041, gemeld aan de ontwerpers:
  - ontwerper-b (stap 9-b): de vorm klopt; mist breedtes 4/8 enz. en de melding over terugvallen.
  - ontwerper-c (stap 9-c): docking-div met kolomklasse op één element in plaats van genest; inhoud
    vóór de stimulusplek blijft buiten de rij. Stap 10-c volgt 0041; valt terug op taal 'en'
    (core.js r.193), en de dependency moet weg als extern naar manifest gaat.
  - ontwerper-d: vooraf de regels van 0040/0038 gestuurd; stap 9-d is nog niet binnen.

- ADR 0029 §2c "opnieuw proberen" (ADR 0042, B1/B2): `ATTEMPT_FEEDBACK` per inzending op NULL en
  opnieuw opgebouwd, hints in FEEDBACK, afronding bij goed of `numAttempts ≥ n`; nu een
  standaardvorm (§1, §4 aangepast). Voorbeeld `docs/besluiten/voorbeelden/0029-adaptief-opnieuw-proberen.xml`,
  XSD-geldig, regelcatalogus schoon, nagerekend met `rp.createItemSession` (sessies A–D). Lead gemeld.

- Stap 6 (2026-12-04): spec-oordeel `docs/ontwerpen/06-template-items/jury-anon/spec-oordeel.md`
  (jury gemeld). Spec-brief stap 6 §3: valkuil "identifier van de keuze zelf" (info§5.132.4) en
  float-sleutel. ADR 0029 §2d "afgerond": float-respons → `qti-equal-rounded` decimalPlaces d,
  berekende sleutel in `qti-round-to`; voorbeeld `docs/besluiten/voorbeelden/0029-float-sleutel-afgerond.xml`
  (XSD beide, catalogus schoon, engine-tabel in §2d). EXPR-03 in de catalogus uitgebreid naar
  match_correct/CC2_match* met float-RESPONSE; `validatieregels.md`, `generated/rules.ts` en
  `rules.generated.test.ts` opnieuw gegenereerd (404 tests groen). Implementatie van het
  template-geval gevraagd aan model-validatie.

- ADR 0044 (2026-12-04): AUTH-17 "vaste sleutel in variërende vraag" en AUTH-18 "keuzes in
  verschillende vragen delen een zichtbaarheidsschakelaar" in de catalogus; ID-01 blijft per
  interactie (spec laat reikwijdte open; 16 officiële voorbeelden hergebruiken keuze-id's over
  interacties). Regels gerenderd/gegenereerd (91). catalog.test.ts is rood (3) tot model-validatie
  AUTH-17/18 bouwt — gevraagd.
- Stap 9-b na herstel nagekeken: breedtes col${n}/col${12-n} zonder offsets, terugvalmelding staat er. OK.

- Stap 9-d nagekeken (2026-12-04), gemeld aan ontwerper-d: vorm klopt; punten: stille xml:lang="en"
  (model.js r.91/124, ADR 0038), docking+kolomklasse op één element niet herkend (0040 p4), links en
  rechts tegelijk bij twee stimuli.

- Stap 8 (2026-12-04): spec-oordeel `docs/ontwerpen/08-toets-samensteller/jury-anon/spec-oordeel.md`
  (jury gemeld): 2 volgt ADR 0036/0037 exact; 1 en 3 sectiescore zonder guard/view; 1 biedt
  EXIT_SECTION op top-sectie; 3 telt overgeslagen items niet in maximum (strijd met 0036).
- ADR 0015 aangevuld (AfA DRD): niet in 3.0.1-output; melding bij openen en in opslagverslag; geen
  uitwijk naar file/metadata (XSD-geldig, nagerekend, maar door de spec niet beschreven).

- PKG-06 (md§2.7.1.3, LOM general/language vs xml:lang) in de catalogus; model-validatie bouwt
  hem (catalog.test.ts rood op 2 tot dan). AUTH-17-lezing aan model-validatie bevestigd.
- Spec-check scoring-editor (view/scoring.ts e.a.) tegen ADR 0029/0034, gemeld aan frontend-editor:
  herkenning marge/bereik te ruim, §2d ontbreekt, berekende sleutel geeft geen regel, n/marge niet
  instelbaar, §2c later (feedback-editor), `=` op floats → match.

- Spec-check 3c/ScoringChoice (frontend-overig) tegen ADR 0029/0030/0032: fouten gemeld —
  scorer-rubric zonder verplichte `use` (XSD-ongeldig; moet use="scoring"), readScoringState
  matcht `SCORE_<rid>_`-prefix en pakt SCORE_RESPONSE_2 voor RESPONSE. Rest klopt. Mogelijk
  ADR 0029 §5 (botsingsachtervoegsel) aanpassen als frontend-overig dat voorstelt.

- Stap 9-d herstel nagekeken (OK); ADR 0040 punt 4 aangevuld: gelezen docking+kolom-vorm blijft
  staan tot plek/breedte wijzigt. ontwerper-d gewezen op xml:lang="" vs ontbreekt.

- Preview-signalen (2026-12-04, verzoek lead via model-validatie): PREV-01/02/03 in
  `spec/rules/catalog.json` onder een eigen lijst `signals` (categorie `preview`), dus niet in
  `rules`: generate-rules en catalog.test.ts lezen alleen `rules`. PREV-03 ernst `note` (niet
  `info`). FB-01 specRef uitgebreid met FeedbackBlock/FeedbackInline/TestFeedback.
  `render-rules.mjs` controleert signals (PREV-prefix, ernst, ankers) en rendert ze als aparte
  tabel; ook ernstcontrole voor rules. Gegenereerd; qti-model 1471 tests groen.

- Stap 10 B-vragen (2026-12-04): ADR 0038 aangevuld (inhoudstaal = eerste waarde van
  general/language in de manifest-LOM, rest afgeleid; extra talen: spec open, in 07-open-vragen).
  ADR 0015 aanvulling (2): AfA-variant niet automatisch naar catalogus; alleen bij een bestand
  zonder interacties handmatig "Add as a catalog card…" (qti-file-href op qti-item-body,
  XSD-geldig nagerekend), support kiest de auteur.
- Dekkingsaudit (2026-12-04): ADR 0047 — custom-interaction via XML-bronveld (geen uitzondering);
  matrix-uitzonderingen op qti-selection/qti-ordering @{##other} (ADR 0015) en 11×
  aria-keyshorts (ADR 0011); data-qti-aria-details naar ruis (vocab.mjs), pause-* aangenomen in
  data-vorm (lezen beide). PREV-03 uitgebreid met custom-interaction, PREV-02 noemt ADR 0033.
  Inventaris geregenereerd (406 vocab-rijen, 17 doubts); coverage-, schema- en validatietests groen.

- TTS-01 (2026-12-04, verzoek model-validatie): catalogusregel + ADR 0048 (onderdrukking erft;
  tegenspraak = nakomeling dekt niet alle lezers die voorouders samen onderdrukken; méér
  onderdrukken mag). catalog.test.ts rood (2) tot model-validatie TTS-01 bouwt.

- Stap 9 (2026-12-04): spec-oordeel `docs/ontwerpen/09-stimuli-companion/jury-anon/spec-oordeel.md`
  (jury gemeld): 1 herkent ADR 0040 §4 maar herschrijft gelezen vorm (A1); 2 en 3 vaste xml:lang
  "en" (ADR 0038) en lezen geen XML; 3 één stimulus per zijkant.
- Stap 11 C-vragen: ADR 0033 aanvulling show-feedback (geldt na de laatste poging; geïntegreerde
  feedback dan volgens defaults, niet "alles weg"; max-attempts 0 open). Regelaantallen in brief en
  spec-brief stap 11 gelijkgetrokken (93 + PREV-01..03).

- Spec-check checkResponses/readAs (2026-12-04), gemeld aan model-dev: order-regel bevestigd
  (info§5.97.2); pattern-mask ongeldig = geldig mits gemeld, XSD-regex-verschillen (^ $ letterlijk,
  \i \c \d Unicode); fouten: defaults max-choices/max-associations=1 niet toegepast, inline-choice
  min-choices; readAs negeert data-reading-type. ADR 0039 aanvulling (spoken-kaart, entrykeuze).

- Inventaris: impl-only vocabulaire als lijst IMPL_VOCABULARY in spec/tools/generate-inventory.mjs
  (id-prefix impl:): data-reading-type, data-stimulus-idref, qti-shared-stimulus. Coverage-test groen.

- AUTH-19 (loop op audio/video, interactie loopt niet; ADR 0049) in catalogus; catalog.test rood (2)
  tot model-validatie bouwt.

- CAT-04 (lege kaart/entry, info§5.26/5.27) in catalogus; catalog zonder kaart = XSD-fout, ontbrekend
  bestand = CAT-03. Wacht op model-validatie.

- Stap 10 (2026-12-04): spec-oordeel `docs/ontwerpen/10-pakketten-metadata/jury-anon/spec-oordeel.md`.
  Auditpunt 7 (qtim) door alle drie gehaald; auditpunt 8 (volledige LOM) alleen ontwerp 1.
  Taal in de manifest-LOM wijkt bij alle drie af van ADR 0038 (1 vult stil in bij openen, 2 bij
  opslaan, 3 overschrijft de talenlijst). PKG-01-vraag: blijft error (impl§6.1 MUST); aanvulling op
  ADR 0025; catalogus ongewijzigd.

- Citolab-issues (2026-12-04): `docs/ontwerpen/11-preview-validatie/citolab-issues.md` nagelopen;
  per issue een blok "Spec-toets" en het "expected" gecorrigeerd. Issue 3 was fout: aria-label en
  aria-labelledby mogen op qti-text-entry-interaction (ARIABaseEmpty, info§7.1.5/7.1.6; XSD-geldig
  nagerekend). Issue 4 is geen spec- of WCAG-eis (alleen APG). Gat gevonden: validate meldt een
  qti-variable naar een niet-gedeclareerde identifier niet (info§2.2.2); voorgelegd aan de lead.

- Stap 11 (2026-12-04): spec-oordeel `docs/ontwerpen/11-preview-validatie/jury-anon/spec-oordeel.md`.
  Ontwerp 2 volgt spec en ADR's het nauwst; 1 verbergt alle feedback na de laatste poging, lockt
  via extra constraint, onderdrukt NULL-vs-0; 3 verbergt feedback bij elke poging en rekent
  geldigheid zelf. ADR 0018 aanvulling (map-response op NULL: spec zwijgt, players can differ
  tonen); ADR 0033 aanvulling (completionStatus blijft unknown, info§2.2.2.3; Citolab wijkt af).

- DECL-03 (2026-12-04, op verzoek van de lead): nieuwe regel "Expressies verwijzen naar een
  gedeclareerde variabele" (qti-variable/default/correct/map-response(-point); toets alleen zonder
  punt). Dit is geen uitbreiding van SHOW-01: de overige verwijzingen hebben al eigen regels (BIND-01,
  SHOW-01, PV-01, RP-02, TPL-01/02, PCI-01/02). Gerenderd en gegenereerd (96 regels); catalog.test
  faalt (2) tot model-validatie de regel bouwt (gevraagd); model-validatie meldt het aan de lead.
  ontwerper-c gemeld: QTI_CONTEXT-voorbeeld via qti-field-value.

- Citolab issue 6 (completionStatus) toegevoegd en zelf gereproduceerd (script
  scratchpad spike11/cs.mjs: completed na elke poging, incomplete bij ongeldig); spec-toets bij
  issue 5 (catalog "dormant", impl§3.7.10).

- Review ADR 0050/0051 (2026-12-05): 0050 herstel 7 (stimulus-body: alleen HTML-blokken, MathML,
  audio, video, xi:include); 0051 herstel 4 (file/metadata strict ##other: bewaren + XSD-fout met
  Remove, export geblokkeerd) en beslispunt 4 (spatie in naam → %20 in xs:anyURI).

- ADR 0013 aanvulling (2026-12-05, besluit lead optie a): ongeldig binnengekomen inhoud verliesvrij
  bewaren en terugschrijven, XSD-fout met Remove, export geblokkeerd; nooit voor eigen output.

- Dekkingsmatrix bijgewerkt (2026-12-05, opdracht lead): `spec/coverage/*.json` en `report.md`.
  - generate-inventory.mjs bewaart nu ook `design` en `note` per rij en `shared` in index.json.
  - Gebouwde UI per rij (uiLocation, tests, status gebouwd/getest) uit drie survey-agents (scratchpad
    matrix/built-{A,B,C,shared}.json, merge.py); vocabulaire en constraints zelf (klassenkiezer
    PageProperties, problemenpaneel via de schematron-bron van de catalogusregels).
  - `design` {adr, stap} op elke rij uit de besloten ADR's (0012–0051); niet-gebouwd = status ontwerp.
  - `shared` (118 generieke controls, ADR 0008) met `scope`: bereik is vaak deels (geen ARIA/id op
    interacties, marks, li/td).
  - Nieuwe uitzondering ADR 0051 (scope ui) op 11 afgeleide qtim-rijen (toolVendor/scoringMode niet).
  - Stand: getest 724, gebouwd 194, ontwerp 7200, uitzondering 48. Coverage-test groen.

- PKG-07 (2026-12-05, verzoek model-validatie): vreemd element in imscp:file/metadata (CP-XSD
  grpStrict.any ##other strict; ADR 0051 herstel 4, 0013). Beide validators geven een fout (nagerekend). Gegenereerd (97
  regels); catalog.test rood (2) tot model-validatie bouwt. DECL-03 is inmiddels gebouwd.

- ADR 0046 (toetsniveau, 5 punten, afgestemd met ontwerper-b) en 0051 (CSM): besloten door de lead
  2026-12-05; kopjes en status gezet, matrix-`design` bijgewerkt. TEST-09 kreeg variant
  `during-feedback` (alleen part-niveau; ADR 0046 punt 4 daarop gecorrigeerd); bouw bij model-validatie.
- Review ADR 0052 (spec-punten) aan de lead gestuurd: beslispunt 6 te smal (toets/part/item-ref,
  manifestgroep, CAT per vraag, fixes 0025/0013/0050, exportblokkade), beslispunt 7 via i18n-sleutels,
  completionStatus bij adaptief telt wel (0033 p4), dubbele IDREF-melding (gevraagd aan model-validatie).
  Constraints in de matrix wijzen naar ADR 0052.
- ADR 0052 (2026-12-05, akkoord lead): review verwerkt in herstel 1 en 4 en in beslispunten 3, 6 en 7. ADR 0005 zegt
  alleen "F8 = volgende probleem"; de volgorde errors-warnings-notes komt uit de ernsten van de catalogus.

**Bezig**: niets.

**Volgende stap**: wachten op model-validatie (TEST-09 during-feedback, dubbele IDREF-melding, AUTH-19, CAT-04) en de
jury van stap 11. Bij de bouw van stap 8–10 de matrix opnieuw laten surveyen (zelfde brief, scratchpad
matrix/merge.py als voorbeeld). Nummering: ADR 0049 noemt de dekkingsaudit-rijen 8/9 "7 en 8".
