# Spec-brief ontwerpstap 9 — stimuli en companion materials

Spec-kant van de brief, door de `qti-spec-analist` (2026-11-26). Bron: ASI 3.0.1-XSD, Information
Model (`info`) en Implementation Guide (`impl` §3.7). Volledige lijst: `spec/coverage/stimulus.json`
(3 elementen, 67 attribuutrijen) en de companion materials in `catalog-toegankelijkheid.json`.
Regel-id's verwijzen naar [validatieregels.md](../../validatieregels.md).

## 1. De stimulus als eigen document

```
qti-assessment-stimulus  @identifier! @title! @xml:lang @label @tool-name @tool-version @data-*
  qti-stylesheet*
  qti-stimulus-body                      (+ ARIA en inhoudsattributen, nieuw in 3.0.1)
  qti-catalog-info?
```

specRef: `info§4.3#Root_AssessmentStimulus`, `info§5.137#Data_StimulusBody`.

**Inhoud van `qti-stimulus-body`** (content set `set-23`, 27 elementen): de HTML-blokken uit stap 2
(`p`, koppen, lijsten, tabellen, `div`, `figure`, `audio`, `video`, HTML5-secties …), MathML en
`xi:include`. **Geen** interacties, feedback, template-content, printed variables of rubric blocks,
en net als het item body geen losse tekst of inline-elementen op het hoogste niveau.
*Correctie 2026-12-05:* dat "geen" geldt alleen op het hoogste niveau. Genest in een `div` of `p`
zijn interacties, feedback en printed variables XSD-geldig (zie §4.2).

Valkuilen:
- Het Information Model zegt dat de stimulus body "interacties" bevat (`info§5.137`), maar de XSD
  staat dat niet toe. De XSD wint (open punt 1).
- Een stimulus heeft **geen eigen variabelen of scoring**; alles wat varieert of scoort hoort in de
  items.
- Stylesheets van de stimulus gelden alleen voor de stimulus, niet voor het item dat hem gebruikt,
  en omgekeerd (`impl` §3.7, best practice).
- Catalog-inhoud (stap 7) in de stimulus hoort bij de stimulus; `data-catalog-idref` in de
  stimulus wijst naar een catalog in de stimulus zelf (CAT-01).
- De gemeenschappelijke inhoudsattributen (`id`, `class`, ARIA, `data-*` …) op
  `qti-stimulus-body` zijn nieuw in 3.0.1; 3.0.0-materiaal heeft ze niet.

## 2. Een stimulus koppelen aan items

`qti-assessment-stimulus-ref` in het item, direct na de declaraties en template processing
(`info§7.6#Derived_AssessmentStimulusRef`): `@identifier`!, `@href`! (pad naar het
stimulusbestand), `@title`. Een item mag meerdere stimuli hebben; meerdere items mogen dezelfde
stimulus gebruiken (STIM-01).

**Waar de stimulus verschijnt** bepaalt standaard de player. Het Implementation Guide beschrijft
een manier om de plaats vast te leggen: een element in het item body (meestal een `div`) met
`data-stimulus-idref="<identifier van de stimulus-ref>"` en bij voorkeur
`class="qti-shared-stimulus"` (`impl` §3.7). Beide staan niet in de XSD of de Shared Vocabulary,
maar zijn geldig als vrij `data-*`-attribuut en klasse.

Valkuilen:
- In het pakket is de stimulus een eigen resource (`imsqti_stimulus_xmlv3p0`) en het item heeft
  er een dependency op (stap 10, PKG-03).
- De editor moet een stimulus samen met het item kunnen tonen (zoals de kandidaat het ziet) én
  apart bewerken; wijzigingen raken alle items die hem gebruiken. De editor moet dus kunnen
  laten zien welke items een stimulus gebruiken.
- Bij `href` naar een bestand buiten het pakket of zonder juiste root: fout (STIM-01, TEST-07).
- Er is geen QTI-mechanisme om in een toets "deze items horen bij deze stimulus samen" uit te
  drukken behalve via secties; dat is een ontwerpkeuze in stap 8 (bijv. een sectie per stimulus
  met `keep-together`).

## 3. Companion materials

`qti-companion-materials-info` (alleen in items, niet in stimuli of toetsen;
`info§5.33#Data_CompanionMaterialsInfo`). De volledige lijst staat in de brief van stap 7, §2:
rekenmachine (`basic`, `standard`, `scientific`, `graphing` + beschrijving + optioneel bestand),
liniaal (SI of US, minimumlengte, kleine en grote schaalverdeling met eenheid), gradenboog
(radialen of graden/minuten/seconden), digitaal materiaal (bestand + icoon), fysiek materiaal
(tekst) en eigen elementen in een andere namespace.

Aanvullend voor deze stap:
- De volgorde ligt vast: rekenmachines, linialen, gradenbogen, digitaal, fysiek, extensies.
- Bestanden (`qti-file-href`, `qti-resource-icon`) moeten in het pakket (CAT-03); de spec zegt niet
  welke resource-type ze krijgen. In de praktijk `webcontent` met een dependency vanuit het item.
- Companion materials zijn **per item**; een toets kan ze niet centraal instellen. Bij een toets met
  overal dezelfde rekenmachine moet de editor ze in elk item gelijk houden (of dat vereenvoudigen).
- `qti-calculator-type` staat in de XSD als element, niet als attribuut (`info§5.24.1`).
- Het PNP-support `calculator-on-screen` (stap 7) en `qti-calculator` horen bij elkaar: de PNP
  zegt of de kandidaat een rekenmachine krijgt, het item zegt welke.

## Validatieregels die deze stap raakt
STIM-01, TEST-07, PKG-03, CAT-01, CAT-03, EXT-01, IDREF-01.

## Open punten
Alle open punten hieronder zijn besloten volgens het advies in [ADR 0015](../../besluiten/0015-spec-onduidelijkheden-ronde-3.md).
1. **Interacties in een stimulus.** Information Model ja, XSD nee. Advies: de XSD volgen (geen
   interacties in stimuli), lezen van afwijkend materiaal geeft een validatiefout; op de
   vragenlijst voor 1EdTech.
   *Correctie 2026-12-05:* de XSD weigert ze alleen op het hoogste niveau. Daardoor geeft afwijkend
   materiaal nu géén validatiefout; zie §4.2 voor het voorstel.
2. **Plaatsing van de stimulus** (`data-stimulus-idref`, `qti-shared-stimulus`). Advies: de editor
   biedt "stimulus hier plaatsen" aan en schrijft beide, omdat het de enige gedocumenteerde manier
   is om de plaats vast te leggen; zonder plaatsing beslist de player.
3. **Companion materials op toetsniveau** bestaan niet in QTI 3. Advies: in de toets-samensteller
   een hulpfunctie "zelfde companion materials voor alle items", die het naar elk item schrijft.

## 4. Spec-toets voor de bouw van ADR 0050 (2026-12-05)
Per onderdeel: wat de XSD eist (ASI 3.0.1, `imsqti_asiv3p0p1_v1p0.xsd`), wat de spec daarbovenop
eist, en wat er al op main staat. De XSD-proeven s1–s9 (stimulus) en i1–i9 (item) zijn nagerekend
met `spec/tools/validate.mjs` (libxml2).

Al op main:
- `cp.linkSharedText` en `cp.unlinkSharedText` (`cp/stimulus-link.ts`);
- `cp.usedBy`, `cp.materialsOf` en `cp.parsedDocuments` (`cp/used-by.ts`);
- `cp.makeSharedText`, `cp.copyStimulusForItem`, `cp.suggestReplacement` en `cp.pointReferences`
  (`cp/package-edit.ts`);
- `cp.renameDocument`, dat ook de plaatsingen bijwerkt;
- `writeMaterials` en `readMaterials` (`editor/src/a11y/companion.ts`).

Nog niet op main: de flow-modus voor stimulus (`flowUse.ts`, `flowDoc.ts`, `explicitParagraphs`).

### 4.1 Het stimulusdocument (`info§4.3#Root_AssessmentStimulus`, `AssessmentStimulusDType`)
- XSD:
  - attributen: `identifier`! (IdentifierDType), `title`! (normalizedString), `label`, `xml:lang`,
    `tool-name`, `tool-version` en `data-*`;
  - kinderen in vaste volgorde: `qti-stylesheet`*, `qti-stimulus-body` (precies 1),
    `qti-catalog-info`?;
  - geen declaraties, geen template- of response processing, geen companion materials en geen
    modal feedback.
- Namespace `http://www.imsglobal.org/xsd/imsqtiasi_v3p0`. De root staat in dezelfde ASI-XSD als het
  item, dus de `xsi:schemaLocation` van het item meenemen is juist (`makeSharedText` doet dat).
  - **Valkuil uit de spec zelf:** het voorbeeld in impl§3.7.7 gebruikt de namespace
    `http://www.imsglobal.org/xsd/qti/imsqtiasi_v3p0` en een XSD-naam `imsqti_stimulusv3p0p1_v1p0.xsd`.
    Die namespace is fout en die XSD bestaat niet onder de bronnen. Niet overnemen.
- `title` is verplicht. Een nieuwe gedeelde tekst krijgt dus altijd een titel. Een lege titel is
  XSD-geldig maar zinloos, want de ref neemt hem over (§4.3).
- De identifier moet volgens info§4.3.1 "unique" zijn, maar de spec zegt niet binnen welk bereik.
  - Keuze: uniek in het pakket (`stimulusIdentifiers`).
  - "should have no more than 32 characters" (§4.3.1 en §7.6.1) is een *should*. De achtervoegsels
    `-copy` en `-2` kunnen daar overheen gaan: liever inkorten dan een melding geven.
- Taal: AUTH-16 waarschuwt bij een stimulus zonder `xml:lang`. Volgens ADR 0050 herstel 2 schrijft
  de editor zonder bekende taal er geen, en dan staat die waarschuwing er dus. Dat is correct gedrag.
- impl§3.7.7 eist round-trip: "System A must be able to recognize/identify/process the original
  shared stimulus information". De editor mag daarom bij opslaan de identifier, de `href` en de
  resource van een gelezen stimulus niet hernoemen. Alleen een expliciete handeling mag dat
  (*Rename*, *Make a copy*).

### 4.2 Wat `qti-stimulus-body` mag bevatten (`info§5.137#Data_StimulusBody`, `StimulusBodyDType`)
- XSD (`mixed="false"`, minstens één kind):
  - op het hoogste niveau mogen alleen `xi:include`, `m:math`, `pre`, `h1`–`h6`, `p`, `address`,
    `dl`, `ol`, `ul`, `hr`, `blockquote`, `table`, `div`, `article`, `aside`, `audio`, `figure`,
    `footer`, `header`, `nav`, `section` en `video` staan;
  - ongeldig op het hoogste niveau:
    - losse tekst (s7);
    - een lege body (s8);
    - `img` (s5);
    - `details` (s3).
  - Binnen een `div` is `details` wel geldig (s4).
  - De flow-patch klopt hiermee: `explicitParagraphs` schrijft altijd een expliciete `<p>`, en
    `flowDoc` en `filterForFlow` zetten een `details` op het hoogste niveau in een `div`.
  - Een nieuwe, lege gedeelde tekst moet minstens `<p/>` schrijven. AUTH-07 meldt die lege body
    dan als fout, maar het bestand blijft XSD-geldig.
- **Genest zijn vraagelementen wél XSD-geldig.** Geldig zijn:
  - `qti-choice-interaction` in een `div` (s1);
  - `qti-printed-variable` in een `p` (s2);
  - `qti-feedback-block` in een `div` (s6).

  info§5.137 noemt interacties bovendien uitdrukkelijk ("text, graphics, media objects and
  interactions").
  - De spec zegt niet waar zulke elementen hun variabelen vandaan halen, want een stimulus
    declareert niets. Dat is **open in de spec**.
  - Dat de editor ze weigert, is dus een keuze (ADR 0015 punt 9, ADR 0050 herstel 7) en geen
    XSD-regel. Het commentaar in `flowUse.ts` (patch) zegt dat al goed.
    `makeSharedText` (`cp.shared-text-not-allowed`) volgt dezelfde keuze.
  - Er is **geen validatieregel** die ze bij lezen meldt, terwijl ADR 0015 dat wel aanneemt.
    Voorstel aan de lead:
    - een AUTH-regel met severity warning, "Vraagelementen in een gedeelde tekst";
    - niet error, omdat spec en XSD het toelaten;
    - bij lezen ondoorzichtig bewaren (zoals de flow-patch al doet met `opaque_*`).
- Stylesheets: `qti-stylesheet` vraagt `@href`! en `@type`! (MIME), met `@media` en `@title`
  optioneel.
  - De spec legt niet vast dat een stylesheet van de stimulus alleen voor de stimulus geldt.
  - impl§3.7.7 raadt aan de inhoud in een `div class="qti-shared-stimulus-wrapper"` te zetten om
    stijlbotsingen te beperken. Dat is best practice, geen eis.
  - Zo te lezen is ook §1 hierboven (de valkuil "gelden alleen voor de stimulus").
- Catalog:
  - `data-catalog-idref` in de stimulus wijst naar een `qti-catalog` in de `qti-catalog-info` van
    de stimulus zelf (CAT-01 per document; voorbeeld in impl§3.7.7);
  - impl§3.7.7 zegt ook: "alternative accessibility definitions can be contained implicitly with
    the stimulus content (i.e., reference to an external file is NOT to be used)". De catalog hoort
    dus in de stimulus;
  - kaartbestanden via `qti-file-href` blijven toegestaan (CAT-03). Of die zin ook die bestanden
    bedoelt, is **open in de spec**. Advies: toestaan.

  `makeSharedText` doet dit goed: het kopieert de gebruikte catalogs, haalt ze uit het item als het
  item ze niet meer gebruikt, en herschrijft relatieve paden (`rebaseReferences`).
- `makeSharedText`, twee gaten:
  1. Verplaatste blokken met een `id` waar het item nog naar verwijst (bijv. `aria-describedby` of
     `aria-labelledby` op een interactie die achterblijft) geven in het item IDREF-01. IDREF's gelden
     per document. Advies: zo'n blok weigeren of de verwijzing in de dialoog noemen.
  2. Een plaatsingselement (`data-stimulus-idref`) tussen de verplaatste blokken komt in de stimulus
     terecht, waar het niets betekent. Advies: zo'n blok niet verplaatsen.

### 4.3 `qti-assessment-stimulus-ref` in het item (`info§7.6#Derived_AssessmentStimulusRef`, impl§3.7.7)
- XSD-plaats in `qti-assessment-item`:
  - ná `qti-context-declaration`*, `qti-response-declaration`*, `qti-outcome-declaration`*,
    `qti-template-declaration`* en `qti-template-processing`?;
  - vóór `qti-companion-materials-info`?, `qti-stylesheet`*, `qti-item-body`?,
    `qti-catalog-info`?, `qti-response-processing`? en `qti-modal-feedback`*;
  - een ref na de body (i1) of vóór een templatedeclaratie (i2) is ongeldig;
  - 0..n refs.

  `linkSharedText` (`AFTER_REFS`) en `makeSharedText` (`ITEM_REF_ORDER`) voegen in vóór het eerste
  latere element. Een nieuwe ref komt dus achter de bestaande refs. ✓
- `@identifier`!:
  - IdentifierDType, maar geen `xs:ID`, dus de XSD controleert de uniciteit niet;
  - de spec eist "each reference must have a unique identifier" (§7.6.2). STIM-01 controleert dat
    ('duplicate');
  - of hij ook moet verschillen van andere identifiers in het item (responses, outcomes) zegt de spec
    niet. Keuze: uniek onder de refs. `linkSharedText` neemt de identifier van de stimulus en maakt
    hem uniek met `-2`. ✓
- `@href`! (anyURI, i3) is relatief ten opzichte van het item. Daar komen drie eisen bij:
  - het doel heeft root `qti-assessment-stimulus`;
  - "The stimuli must be contained as separate resources in the QTI package" (impl§3.7.7);
  - de resource heeft type `imsqti_stimulus_xmlv3p0`.

  Dat is STIM-01 ('file-missing', 'wrong-root', 'not-a-resource', 'wrong-resource-type'). Meerdere
  items mogen naar dezelfde stimulus wijzen, en `href` hoeft niet uniek te zijn (§7.6.2).
  `linkSharedText` weigert een stimulus zonder eigen resource (`cp.stimulus-not-a-resource`) en is
  idempotent. ✓
- `@title`? "to enable the stimulus to be selected … when the contents are not available"
  (§7.6.3). `linkSharedText` en `makeSharedText` nemen de titel van de stimulus over. ✓
  - **Gat:** `copyStimulusForItem` met `options.title` zet de nieuwe titel op de kopie, maar laat de
    oude `title` op de ref staan. Advies: de ref-titel meezetten.
- Dependency: impl§6.2.7 laat zien dat "each of the items which references the stimulus includes
  the stimulus resource as a dependency".
  - In onze catalogus is dat een warning (PKG-03), omdat het corpus vaak geen dependencies heeft.
  - Link, unlink, make en copy eindigen allemaal met `finalizePackage`, dat de dependency toevoegt
    of laat vallen. ✓

### 4.4 De plaatsing (`data-stimulus-idref`, impl§3.7.7; ADR 0040)
- De spec zegt drie dingen:
  - plaatsing gaat via "a `<div>` (any QTI 3 HTML5 qti-item-body element may be used) with a
    reference to the identifier of the shared stimulus by means of a data-stimulus-idref
    attribute";
  - `class="qti-shared-stimulus"` is "best practice", "though not required";
  - zonder plaatsing beslist de player, wat "may reduce interoperability".
- De waarde is de identifier van de **ref** in het item, niet de identifier van de stimulus zelf.
  Die twee zijn alleen gelijk zolang `linkSharedText` de standaard volgt. De code moet altijd de ref
  gebruiken. `renameDocument` en `unlinkSharedText` doen dat. ✓
- XSD: het attribuut staat niet in de XSD. Het is een vrij `data-*`-attribuut (EXT-01 ✓; s9 en i9
  zijn geldig). Daarom controleert IDREF-01 het **niet**.
  - Er is nu geen regel die een plaatsing zonder bijbehorende ref meldt.
  - Voorstel: **STIM-02** (warning): "`data-stimulus-idref` wijst naar een stimulusreferentie in
    hetzelfde item", met specRef impl§3.7.7. Een `data-stimulus-idref` in een stimulus of toets
    valt onder dezelfde melding. Warning en geen error, omdat de spec geen MUST gebruikt.
- **Open in de spec:**
  - wat er in het plaatsingselement mag staan (het voorbeeld is een lege `div`);
  - of één ref meer plaatsingen mag hebben.

  Advies:
  - de editor schrijft een leeg element;
  - één plaatsing per ref;
  - gelezen afwijkingen bewaren (ADR 0050 herstel 6).
- `unlinkSharedText` haalt de plaatsing weg, en daarmee ook een `qti-layout-col*` die leeg raakt.
  Daarna loopt `flattenRows` over **het hele item body** en maakt elke `qti-layout-row` met nul of
  één kolom plat.
  - Dat raakt ook een rij van de auteur die niets met de stimulus te maken had (een rij met één
    kolom is geldig).
  - XSD-technisch klopt het resultaat, maar het breekt "de gelezen vorm bewaren" (ADR 0050
    herstel 6).
  - Advies: alleen de rij platmaken waar de verwijderde plaatsing in stond.

### 4.5 Companion materials (`info§5.33#Data_CompanionMaterialsInfo`, impl§3.7.8)
- Alleen in items (§5.33, parent `AssessmentItem`). De plaats is ná de stimulus-refs en vóór
  `qti-stylesheet`; daarna ongeldig (i4). `writeMaterials` (`insertAt`) doet dat goed. ✓
- De volgorde van de kinderen ligt vast (i7): `qti-calculator`*, `qti-rule`*, `qti-protractor`*,
  `qti-digital-material`*, `qti-physical-material`*, en daarna elementen in een andere namespace.
  `writeMaterials` schrijft in die volgorde en laat de vreemde elementen achteraan staan. ✓
  Een lege `qti-companion-materials-info` is geldig (i8); `writeMaterials` laat hem weg. ✓
- Verplichte delen:
  - **rekenmachine:** `qti-calculator-type` (`basic` | `standard` | `scientific` | `graphing`, in
    kleine letters) én `qti-description` zijn beide verplicht, plus optioneel `qti-calculator-info`
    (ItemFileInfo);
  - **liniaal:** `qti-description` plus precies één van `qti-rule-system-si` of
    `qti-rule-system-us`, met daarin:
    - `qti-minimum-length` (integer);
    - `qti-minor-increment`? en `qti-major-increment`!, met een eenheid uit Millimeter, Centimeter,
      Meter en Kilometer (si) of Inch, Foot, Yard en Mile (us);
  - **gradenboog:** `qti-description` plus `qti-increment-si` (Radian) of `qti-increment-us`
    (Degree, Minute, Second), met de major increment verplicht;
  - **digitaal materiaal:** `qti-file-href`!, `qti-resource-icon`?, `@mime-type` en `@label`;
  - **fysiek materiaal:** alleen tekst (normalizedString, zonder opmaak).

  Een schakelaar "rekenmachine: scientific" in het pakketblad moet dus ook een beschrijving
  schrijven. `defaultDescription` doet dat, en `RULE_UNITS`/`PROTRACTOR_UNITS` kloppen met de XSD. ✓
- **Valkuil uit de spec zelf:** de voorbeelden in impl§3.7.8 schrijven `Basic` en
  `qti-rule-system-SI`. Allebei zijn ze XSD-ongeldig (i5, i6). Niet overnemen. Gelezen materiaal
  met die vorm krijgt de XSD-fout.
- Per item, niet per toets (ADR 0015 punt 3). Het pakketblad schrijft per item. ✓
  `usedBy({material})` telt via `materialsOf`, dat ook elementen in een andere namespace als kolom
  ziet.
- impl§3.7.8.4: "If candidates are required to access the materials to answer questions (like a
  reading passage), use the assessment stimulus structures … instead of digital materials." Dat kan
  als hint in het pakketblad.

### 4.6 Verpakken (impl§3.7.7, §6.2.7; PKG-01…03, CAT-03)
- Stimulus:
  - een eigen resource van type `imsqti_stimulus_xmlv3p0`, met `href` naar het stimulusbestand;
  - als `file`: het stimulusbestand plus de afbeeldingen en stylesheets die de stimulus gebruikt
    (voorbeeld §6.2.7);
  - het item krijgt een `dependency` op de stimulusresource.

  `finalizePackage` doet dat: een bestand met één gebruiker komt in die resource, en een bestand met
  meer gebruikers krijgt een eigen `webcontent`-resource met dependencies. ✓ `usedBy` telt de media
  van een stimulus mee voor de items die hem tonen. ✓
- Bestanden van companion materials: de spec zegt niet welk resource-type ze krijgen
  (impl§3.7.8.4: "the delivery system has discretion over the manner of presentation"). Wij
  behandelen `qti-file-href` als media (`documentReferences`). ✓
  - **Gat:** `qti-resource-icon` (ItemFileInfo, info§5.80.4) staat niet in `MEDIA_ATTRIBUTES`, en
    ook niet in het herschrijven bij hernoemen of verplaatsen. Daardoor:
    - komt het icoon niet als `file` of dependency in het manifest;
    - telt `usedBy` het niet mee;
    - kan een hernoeming het icoon breken.

    CAT-03 controleert het icoon wel. Advies aan model-pakket: `qti-resource-icon` overal behandelen
    zoals `qti-file-href`.

### 4.7 Regels
STIM-01, PKG-01, PKG-02, PKG-03, CAT-01, CAT-03, AUTH-07, AUTH-16, EXT-01, IDREF-01, INC-01 en de
XSD.

Besloten (lead, 2026-12-05), beide als warning en opgenomen in de catalogus:
- **STIM-02**: een plaatsing zonder ref (impl§3.7.7);
- **AUTH-20**: vraagelementen in een gedeelde tekst (§4.2; ADR 0015, correctie 2026-12-05).
