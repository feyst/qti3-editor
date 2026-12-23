# Importrapport QTI 2.x: een docentzin per meldcode

**Status:** voorstel van spec-analist (2026-12-22), op main `b469f4d`. Model-dev bouwt het in.
**Bronnen:** ADR 0063 (QTI 2.x-import), ADR 0065 (match table), ADR 0006 en 0015 (3.0.1, resourcetypes),
`docs/specs/woordenlijst.md`, de code in `packages/qti-import/src` en de officiële 1EdTech-documenten
in `spec/docs` (info = ASI Information Model 3.0, impl = Implementation Guide, migr = APIP-migratiegids)
en de ASI 3.0.1- en CP 3.0.1-XSD.

## Waarom

Elke `ImportMessage` heeft nu één Engelse zin (`text`) die voor de ontwikkelaar is geschreven: hij
noemt QTI-elementen (`<matchTable>`, `qti-content-body`) en zegt niet wat de docent kan doen.
Woordenlijst regel 3 staat QTI-namen alleen toe met View › Show QTI names, in tooltips en in de
XML-weergave. ADR 0063 §5 vraagt per melding "wat er gebeurd is en wat de auteur kan doen", in gewone
woorden en via i18n.

## Voorstel voor de inbouw

1. **Twee sleutels per code**, in `apps/web/src/shell/import/texts.ts` (dezelfde platte vorm als de
   bestaande `importReport.*`-sleutels):
   - `importReport.what.<code>`: wat er gebeurde;
   - `importReport.do.<code>`: wat de docent kan doen.

   `<code>` is de code zonder `import.`. Een variant krijgt een achtervoegsel:
   `importReport.what.manifest-fixed.no-metadata`.
2. **Welke variant** volgt uit wat al in de melding staat (`element`, `attribute`, de plaats in de
   code). De kolom "Variant" zegt per regel hoe je hem herkent. Waar dat niet eenduidig kan, is het
   advies een optioneel veld `variant` op `ImportMessage`.
3. **De huidige `text` blijft bestaan.** Hij komt als detailregel onder de docentzin, en alleen met
   View › Show QTI names. Het JSON-rapport (Save report…) houdt `text` en krijgt de docentzin erbij.
   "Copy report" en de tekstversie gebruiken de docentzin.
4. **De kantlijnmarkering** (`importReport.marker`, "Not converted from QTI 2.x: {{text}}") krijgt de
   docentzin in plaats van `text`.
5. **Parameters** in `{{…}}` komen uit de melding. Ze zijn nooit een QTI-naam of identifier, behalve
   waar de kolom dat zegt. Een bestandsnaam is toegestaan in het pakketrapport, want daar staat het
   bestand zelf ter discussie.
6. Het niveau verandert niet: info = **Changed**, warning = **Check this**, error = **Not converted**
   (`importReport.level.*`).

De termen komen uit de woordenlijst: item (W1), question (W2), answer en option (W3), word (W3b),
correct answer (W11), shared text (W12), instructions (W14), pop-up feedback (W15), student (W16),
points, score en Maximum (W17), Description (W20), Check item (W7), Scoring en Try scoring (W8).
Properties-labels zijn de bestaande: "Students pick", "Kind of instructions", "Shown to",
"Ignore capitals", "Runs from", "Runs to", "Label of the package".

## Tabel

Spec-verwijzingen gebruiken de vorm van de dekkingsmatrix (`info§5.30.2`). "Keuze" betekent dat het
gedrag een besluit van ons is en geen regel uit de spec. De spec-paragraaf zegt dan waarom.

### A · Het hele bestand (het item, de toets of het pakket wordt niet geopend)

De app toont deze zinnen in `importReport.refused` ("{{name}} cannot be opened: {{reason}}"). De
`do`-zin volgt erachter.

| Code | Niveau | Variant | Wat er gebeurde (`what`) | Wat de docent kan doen (`do`) | Spec |
|---|---|---|---|---|---|
| `not-xml` | error | item, toets of sectie (convert.ts) | The file is damaged or incomplete, so it could not be read. | Export it again from the program it came from, or ask for a new copy. The file itself is not changed. | impl§2.2.1 (XML); ADR 0063 §3.5 (de invoer blijft ongemoeid) |
| `not-xml` | error | `.manifest` (manifest.ts) | The packing list of this package is damaged, so the package could not be read. | Export the package again from the program it came from. | impl§6.1.1 (Manifest); impl§2.2.1 |
| `not-xml` | error | `.usage-data` (package.ts, usage data) | The item statistics in this package are damaged and are left out. | The items and tests are not affected. Export the statistics again if you need them. | info§2.1.3 (Usage Data); impl§6.5 |
| `not-qti2` | error | algemeen | This is not a QTI 2.1 or 2.2 file, so it could not be converted. | Check that you chose the right file. A file from another test program has to be exported as QTI first. | info§1.2 (3.0 vervangt 2.2); keuze: ADR 0063 besluit 1 (alleen 2.1 en 2.2) |
| `not-qti2` | error | `.no-manifest` (package.ts, geen `imsmanifest.xml`) | This zip file is not a QTI package: it has no packing list. | Choose the zip file exactly as the other program exported it, without unpacking and zipping it again. | impl§1.1.4 (Packaging), impl§6.1.1 |
| `already-qti3` | error | — | This file is already QTI 3.0 and does not need converting. | Open it with File › Open…. | info§1.2; ADR 0006 |
| `unsupported-version` | error | `{{version}}` = de gevonden versie | This file is QTI {{version}}. Only QTI 2.1 and 2.2 can be converted. | If the program it came from can export QTI 2.1, 2.2 or 3.0, export it again in one of those. | keuze: ADR 0063 besluit 1; info§1.2 |
| `unsupported-root` | error | `{{kind}}` = test, section of shared text: een losse toets, sectie of gedeelde tekst als item geopend (prepare.ts) | Only an item can be opened on its own. This file is a {{kind}}. | Open the zip file of the whole package instead. | info§2.1.1 (roots); impl§6.2 (resourcetypes); keuze: prepare.ts zet alleen een item los om |
| `unsupported-root` | error | zonder `kind` (een andere root) | Only an item can be opened on its own, and this file is not an item. | Open the zip file of the whole package instead. | info§2.1.1 |
| `unsupported-root` | error | `.failed` (convert.ts: de omzetting gaf geen element) | This file could not be converted. | The file itself is not changed. | ADR 0063 §3.5 (de invoer blijft ongemoeid) |
| `unsupported-root` | — | in een pakket: een itemresource met een andere root | hoort `wrong-root` met `{{kind}}` = item te worden ("The packing list says this file is an item, …"), niet de zin hierboven: het pakket is al geopend | — | impl§6.2; open punt model-dev (review v2, 2026-12-23) |
| `wrong-root` | error | `{{kind}}` = test, section of shared text (en item, zie hierboven; lidwoord "an") | The packing list says this file is a {{kind}}, but it holds something else, so it is left out. | Check the file in the program it came from and export the package again. | impl§6.2 (resourcetype per bestand); info§2.1.1 |

### B · Omgezet met een regel (niveau Changed, de betekenis blijft gelijk)

| Code | Niveau | Variant | Wat er gebeurde (`what`) | Wat de docent kan doen (`do`) | Spec |
|---|---|---|---|---|---|
| `default-written` | info | keuzevraag, hotspot, hottext, object op plaatje (alleen 2.1) | This question set no limit on how many answers a student may pick. In QTI 2.1 that meant any number; QTI 3.0 would read it as one, so "any number" is now written down. | Check "Students pick" in Properties › How students answer. | info§5.30.2, info§5.68.2, info§5.66.1, info§5.107.3 (3.0: default 1, 0 = geen grens). **Spec open:** bij hotspot, hottext en object op plaatje zegt het 2.1-informatiemodel 1 en de 2.1-XSD 0; de omzetter volgt de XSD (mappingrij, ADR 0063 §4). |
| `base-type-changed` | info | SCORE integer bij een standaardsjabloon | The score of this item can now have decimals, because the standard scoring of QTI 3.0 works with decimals. The points stay the same. | Nothing to do. | info§2.5.1 (sjablonen), info§4.5.3 (base-type) |
| `required-attribute-written` | warning | instructies zonder soort; `{{kind}}` = "instructions" of "scoring" | These instructions did not say what kind they are. QTI 3.0 needs that, so "{{kind}}" was chosen from who they are shown to. | Select the instructions and check "Kind of instructions" in Properties. | info§5.120.1 (use, verplicht [1]); info§5.120.2 (view) |
| `content-wrapped` | info | `{{part}}`: zie de lijst hieronder | The {{part}} is stored the way QTI 3.0 requires. Students see no difference. | Nothing to do. | info§5.120.4, info§5.93, info§5.49, info§5.145, info§5.157 (inhoud in een content body) |
| `attribute-renamed` | info | nu alleen het middelpunt van het object bij "Place an object on a picture" | A setting of this question has another name in QTI 3.0 and was copied under that name. Students see no difference. | Nothing to do. | info§5.107.1 (center-point) |
| `template-uri` | info | — | The standard scoring of this item now points to its QTI 3.0 version. | Nothing to do. | info§2.5.1, info§4.6.1 (template) |
| `match-table-converted` | info | — | A table that turns a result into points was written in another form that gives the same points, because QTI 3.0 does not accept the original form. | Nothing to do. Use Try scoring if you want to see the points. | info§5.90, info§5.78; ADR 0065 |
| `adaptive-selection` | info | — | The adaptive selection of items in this section was kept in its QTI 3.0 form. | Nothing to do. | info§2.8.4, info§5.3, info§4.2.13 |

Namen voor `{{part}}` bij `content-wrapped` (3.0-element → docentterm):

| Element | `{{part}}` | Woordenlijst |
|---|---|---|
| `qti-rubric-block` | instructions | W14 |
| `qti-modal-feedback` | pop-up feedback | W15 |
| `qti-feedback-block` | feedback | — |
| `qti-template-block` | text shown only when… | W10b (Insert › Varies per student) |
| `qti-test-feedback` | feedback for the test | — |

### C · Niet of niet helemaal omgezet

Bij een error staat op het vel een markering en is het item een concept (draft) (ADR 0063 besluit 2).
De knoppen "Show the original" en "Take away the marker" bestaan al (`importReport.original.show`,
`importReport.marker.remove`).

| Code | Niveau | Variant | Wat er gebeurde (`what`) | Wat de docent kan doen (`do`) | Spec |
|---|---|---|---|---|---|
| `element-replaced` | warning | infoControl → details | A box with extra information that opens on a click was made into a box that opens and closes. Its title is the text students click. | Check on the page that the box looks and works the way you want. | info§5.42 (Details); 2.x-infoControl heeft geen 3.0-klasse |
| `element-not-converted` | error | algemeen | This part could not be converted, because QTI 3.0 has nothing like it. It is marked on the page and the item stays a draft. | Use Show the original to see what stood here, make the part again with the editor and then take away the marker. | keuze: ADR 0063 besluit 2; de 3.0-inventaris (geen tegenhanger) |
| `element-not-converted` | error | `.match-table-no-default` | A table that turns a result into points could not be converted: it gives no points for a result that is not in the table, and QTI 3.0 cannot express that. | Use Show the original to see the table, set up the points again in Scoring and then take away the marker. | info§5.90, info§5.90.1, info§5.78; ADR 0065 |
| `element-not-converted` | error | `.match-table-empty` | A table that turns a result into points was empty and is left out. | Set up the points again in Scoring and then take away the marker. | info§5.90; ADR 0065 |
| `element-not-converted` | error | `.info-control-place` | A box with extra information stood where QTI 3.0 does not allow one. | Use Show the original, add the text again in a place where it fits and then take away the marker. | info§5.42 (Details: toegestane ouders) |
| `child-not-allowed` | error | item | This part stood in a place where QTI 3.0 does not allow it, so it could not be converted. It is marked on the page. | Use Show the original, add the part again in a place where it is allowed and then take away the marker. | ASI 3.0.1-XSD, inhoudsmodel van de ouder (mappingrijen `not-allowed`, klasse C) |
| `child-not-allowed` | warning | `.ordering` (toets: volgorde naast adaptieve selectie) | This section had both an adaptive selection and a fixed order of items. QTI 3.0 allows only one, so the order is left out. | Nothing to do if the adaptive engine decides the order. | ASI 3.0.1-XSD `AssessmentSectionDType` (keuze tussen `qti-adaptive-selection` en `qti-selection`/`qti-ordering`); info§4.2.13, info§5.98 |
| `attribute-not-converted` | warning | `.title` (`title` op article, aside, audio, video, figure, section enz.) | The tooltip text of a part of the page is left out, because QTI 3.0 does not have it there. | If students need that text, add it to the page itself. | ASI 3.0.1-XSD (geen `title` op deze elementen); bijv. info§5.166. **Spec open:** info zegt niet waarom; de XSD beslist. |
| `attribute-not-converted` | warning | `.gap-text-fixed` | A word in "Drag words into gaps" stayed in place when the words were shuffled. QTI 3.0 cannot keep a single word in place, so it now shuffles too. | If the order of the words matters, turn off shuffling for this question in Properties. | info§5.58 (gap-text: geen `fixed`), info§5.57.1 (shuffle) |
| `attribute-not-converted` | warning | algemeen | A setting of this part does not exist in QTI 3.0 and is left out. | Check the part in Properties. | ASI 3.0.1-XSD (attributen van het element) |
| `value-replaced` | warning | `role="directory"` | A screen-reader role in the text ("directory") no longer exists. "List" is used instead. | Nothing to do, unless you test with a screen reader. | info§5.2.1 (role), info§2.13.3 (ARIA 1.0 tot 1.2) |
| `value-undefined` | warning | alleen 2.1 | For an accepted answer it was not stated whether capitals count. QTI 3.0 then ignores capitals: "Paris" and "paris" both get the points. | If capitals should count, select the question and turn off "Ignore capitals" in Properties. | info§7.21.3 (case-sensitive, default false). **Spec open:** het 2.1-informatiemodel eist het attribuut, de 2.1-XSD niet; de betekenis zonder attribuut is in 2.1 niet vastgelegd. |
| `value-not-converted` | warning | algemeen (min/max, verwachte lengte, aantal keren afspelen) | A setting had a value QTI 3.0 does not allow: a number below 0 or not a whole number. It is left out, so the standard value is used. | Check the settings of this question in Properties. | NonNegativeInteger/NonNegativeDouble, bijv. info§5.30.2, info§5.48.3 |
| `value-not-converted` | warning | `.normal-maximum` | The Maximum of the score was below 0 and is left out. | Set Maximum points again in Scoring. | info§4.5.7 (normal-maximum) |
| `value-not-converted` | warning | `.time-limit` | A time limit was below 0 and is left out. | Set the time limit again. | info§7.40.1, info§7.40.2 |
| `value-not-valid` | error | slider; `{{from}}`, `{{to}}` | This slider ran from {{from}} to {{to}}. In QTI 3.0 a slider starts at 0 or higher, so it could not be converted. It is marked on the page. | Insert a new slider that starts at 0 or higher, give it the correct answer and points, and then take away the marker. | info§5.134.1, info§5.134.2 (NonNegativeDouble, verplicht [1]) |
| `value-not-valid` | error | algemeen | A required setting of this part has a value QTI 3.0 does not allow, so the part could not be converted. It is marked on the page. | Use Show the original, make the part again and then take away the marker. | ASI 3.0.1-XSD (datatype van het verplichte attribuut) |
| `id-duplicate` | warning | — | Two parts of this item had the same reference name. The second name is left out, so anything that used it now points to the first part. | Use Check item (F7) to see whether something now points to the wrong part. | impl§2.3.3 (id uniek in het document); XSD-type `xs:ID` |
| `template-unknown` | warning | — | This item uses a scoring template that is not one of the QTI 3.0 standard templates. Not every player can score it. | Open Scoring and set up the scoring in the editor, or check that your player knows this template. | info§2.5.1, info§4.6.1, info§4.6.2 (template-location) |
| `apip-dropped` | warning | — | Accessibility information in the older APIP format, such as spoken text or braille, is left out. QTI 3.0 stores it in another way. | Add the supports that students need again in the editor. | info§1.2, info§2.13.1; migr§3 tot §5 |
| `foreign-dropped` | warning | toets | A part of this test that QTI 3.0 does not know is left out. | Nothing to do, unless another program needs it. | info§5.3 (AdaptiveSelection); ASI 3.0.1-XSD |
| `foreign-kept` | — | — | *(wordt nergens gegeven, zie Open punten)* | — | — |

### D · Het pakket (packing list, metadata, statistieken)

De UI noemt het manifest "packing list" (`packageList.title`).

| Code | Niveau | Variant | Wat er gebeurde (`what`) | Wat de docent kan doen (`do`) | Spec |
|---|---|---|---|---|---|
| `manifest-schema` | info | — | The package is marked as a QTI 3.0 package. | Nothing to do. | impl§6.1.1; 3.0.1 in plaats van "3.0.0": ADR 0006, ADR 0015 punt 10 |
| `manifest-fixed` | info | `.no-metadata` | The packing list did not say what kind of package this is. That is now filled in. | Nothing to do. | impl§6.1.1 |
| `manifest-fixed` | info | `.file-twice` | A file was listed twice in the packing list and is now listed once. | Nothing to do. | impl§6.1.1; CP 3.0.1-XSD |
| `manifest-fixed` | info | `.file-added` | A file was missing from its own entry in the packing list and is now listed. | Nothing to do. | impl§6.1.1 (elk bestand in een resource) |
| `manifest-dropped` | warning | algemeen | Information in the packing list that QTI 3.0 has no place for is left out. The items and tests are not affected. | Nothing to do, unless another program needs that information. | impl§6.1.1; CP 3.0.1-XSD |
| `manifest-dropped` | warning | `.organizations` | The table of contents of the packing list is left out; a QTI 3.0 package does not use one. | Nothing to do. | CP 3.0.1-XSD; impl§6.2 (voorbeelden met lege `organizations`) |
| `manifest-dropped` | warning | `.second-lom` | A file had two labels in the packing list. The second one is left out. | Check the Label of that item or test. | CP 3.0.1-XSD; impl§2.1.2 |
| `legacy-metadata` | warning | — | A label in an old format (for example keywords, author or rights) is left out. | Fill it in again in the Label of the package or the item, if you need it. | impl§2.1.2 (LOM Metadata); impl§6.1.1 |
| `resource-not-converted` | error | `.file-missing` (`{{name}}`) | {{name}} is left out of the package: its file is missing from the zip file. | Add the file in the program it came from and export the package again. | impl§6.1.1 (een resource verwijst naar een bestand) |
| `resource-not-converted` | error | `.kind` (`{{name}}`) | {{name}} is left out of the package: this kind of file cannot be converted yet. | Make it again in the editor if you need it. | keuze: ADR 0063 §7 (stappen); impl§6.2 (resourcetypes) |
| `resource-not-converted` | error | `.failed` (`{{name}}`) | {{name}} is left out of the package: it could not be converted. | See the report of that file for the reason. | ADR 0063 §5 |
| `dependency-dropped` | warning | `{{name}}`, `{{other}}` | {{name}} used {{other}}, which is not in the package. That link is left out. | Open {{name}} and check that it still shows everything, for example a picture or a shared text. | impl§6.1.1; CP 3.0.1-XSD (`dependency`) |
| `usagedata` | info | omgezet | The item statistics were converted to QTI 3.0. | Nothing to do. | info§2.1.3; impl§6.5; resourcetype `qtiusagedata/xml` volgens de XSD (ADR 0015 punt 10) |
| `usagedata` | info | `.empty` | The item statistics file is empty and is kept as it is. | Nothing to do. | info§2.1.3 |
| `usagedata` | warning | `.unknown` | The item statistics are not in a format the editor knows. They are kept as they are. | Nothing to do, unless another program has to read them. | info§2.1.3; impl§6.5 |
| `cat-file-kept` | info | `{{file}}` | {{file}} holds data for the adaptive engine. It is kept as it is. | Nothing to do. | info§2.8.4, info§5.3.1 tot info§5.3.3; impl§6.2.14 |

`{{name}}`, `{{other}}` en `{{file}}` zijn de titel van het document, of anders de bestandsnaam
(woordenlijst regel 4). De resource-identifier verschijnt alleen met Show QTI names.

## Wat bewust niet

- **Geen zinnen per element.** `element-not-converted`, `child-not-allowed` en
  `attribute-not-converted` hebben één algemene zin. De markering op het vel en "Show the original"
  laten zien om welk deel het gaat. Een docentnaam per 2.x-element (238 rijen) levert weinig op.
  Alleen de varianten die nu echt voorkomen, hebben een eigen zin.
- **Geen nieuwe UI-gebaren.** Elke `do`-zin verwijst naar een knop, menu of Properties-label dat al
  bestaat (zie Voorstel voor de inbouw).
- **Geen wijziging aan de omzetter.** De niveaus, de codes en de omzetregels blijven gelijk.

## Open punten

1. **`import.foreign-kept`** staat in `ImportCode` (report.ts), maar geen code geeft hem. Advies aan
   model-dev: haal hem weg, of geef hem waar een element uit een andere namespace blijft staan. Een
   zin voor dat geval: "This part uses markup from outside QTI and was kept as it is." / "Nothing to
   do."
2. **`usagedata` met "A usage-data resource has the type qtiusagedata/xml"** (manifest.ts) komt niet
   voor: `NO_RESOURCE_TYPE` is leeg, want het type gaat via `RESOURCE_TYPES`. Daarom staat het niet in
   de tabel.
3. **De mapping verwijst bij `match-table-converted` naar `info§5.78`.** Dat is InterpolationTable.
   De match table zelf staat in info§5.90. Advies: noem beide in de mappingrij (geen gedragswijziging).
4. Drie plekken waar de spec het gedrag open laat. De tabel zegt bij elk wat de omzetter kiest:
   `default-written` (2.1-informatiemodel tegen XSD), `value-undefined` (2.1 `caseSensitive`) en
   `attribute-not-converted.title` (alleen de XSD beslist).

## Getest

- Elke code in `ImportCode` (report.ts) en elke plek waar een code wordt gegeven (convert.ts,
  convert-test.ts, manifest.ts, package.ts) is langsgelopen op `b469f4d`. 35 codes; 34 krijgen een zin,
  `foreign-kept` is open punt 1.
- Elke spec-paragraaf is opgezocht in `spec/docs/info.html` en `spec/docs/impl.html` (de ankers en
  sectienummers), en de XSD-claims in `imsqti_asiv3p0p1_v1p0.xsd` en `imsqtiv3p0_imscpv1p2_v1p0.xsd`.
- Alle UI-labels waar een `do`-zin naar verwijst, staan op `b469f4d` in de i18n-teksten.
