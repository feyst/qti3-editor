# Spec-brief ontwerpstap 10 — pakketten en metadata

Spec-kant van de brief, door de `qti-spec-analist` (2026-11-26). Bron: CP 3.0.1-profiel-XSD met
QTI Metadata 3.0, LOM 1.3.2 (loose), CSM en AfA DRD (zie [bronnen.md](../../bronnen.md)),
Implementation Guide `impl` §6, Metadata-specificatie `md` §2.7. Volledige lijst:
`spec/coverage/packaging-metadata.json` (117 elementen: imscp 11, lom 65, qtim 14, afa 18, csm 7,
cpext 2). Regel-id's verwijzen naar [validatieregels.md](../../validatieregels.md). Besluiten:
ADR 0006 (CP 3.0.1 schrijven), ADR 0009 (geen varianten schrijven).

## 1. Het pakket

Een QTI-pakket is een **zip** met precies één `imsmanifest.xml` in de root, zonder geneste
manifests; elk ander bestand staat in een resource; `organizations` is leeg (`impl§6#h.5esb962k7g83`,
PKG-01).

```
imscp:manifest  @identifier! (xs:ID)  @xml:base
  imscp:metadata         imscp:schema  imscp:schemaversion  csm:curriculumStandardsMetadataSet?  lom:lom?
  imscp:organizations    (leeg)
  imscp:resources  @xml:base
    imscp:resource  @identifier! (xs:ID)  @type!  @href  @xml:base
      imscp:metadata?    qtim:qtiMetadata?  csm:curriculumStandardsMetadataSet?  lom:lom?
      imscp:file+  @href!          (met optioneel imscp:metadata: vrije elementen andere namespace)
      imscp:dependency*  @identifierref! (IDREF naar een resource)
      (cpext:variant: in 3.0.1 niet toegestaan, ADR 0009)
```

- `imscp:schema`: `QTI Package`, `QTI Test Bank`, `QTI Item Bank`, `QTI Object Bank`, `QTI Test`,
  `QTI Section`, `QTI Item` (in de praktijk vrijwel altijd `QTI Package`).
- `imscp:schemaversion`: in CP 3.0.1 alleen `3.0.1` (het Implementation Guide zegt nog "MUST be
  3.0.0"; ADR 0006 kiest 3.0.1).

**Resource-typen** (20, CP 3.0.1): `imsqti_item_xmlv3p0`, `imsqti_test_xmlv3p0`,
`imsqti_section_xmlv3p0`, `imsqti_stimulus_xmlv3p0`, `imsqti_resprocessing_xmlv3p0`,
`imsqti_rptemplate_xmlv3p0`, `imsqti_outcomes_xmlv3p0`, `imsqti_fragment_xmlv3p0`, `webcontent`,
`associatedcontent/learning-application-resource`, `imslti_xmlv1p1`, `imsltia_xmlv1p0`,
`controlfile`, `resourcemetadata/xml`, `resourceextmetadata/xml`, `qtiusagedata/xml`, `pls`,
`css2`, `css3`, `extension`. Het type past bij het rootelement (PKG-02).

**Afhankelijkheden** (PKG-03): een toets heeft een dependency op elk item, een item op elke stimulus
en eventueel op gedeelde media (een `webcontent`-resource); niet-gedeelde media kunnen ook als
`file` in de itemresource. Elk bestand waar inhoud naar verwijst (`img/@src`, `object/@data`,
`qti-stylesheet/@href`, catalog-bestanden, PCI-modules, companion materials) moet zo bereikbaar zijn.

Valkuilen:
- Het Implementation Guide noemt `imsqti_responseprocessing_xmlv3p0` en
  `imsqti_usagedata_xmlv3p0`; de XSD heeft `imsqti_resprocessing_xmlv3p0` en `qtiusagedata/xml`.
  Schrijven volgens de XSD, beide herkennen (PKG-02).
- Resource- en manifest-identifiers zijn XSD-ID's: uniek in het manifest, geen spaties, niet met
  een cijfer beginnen.
- `href`'s zijn relatief aan het manifest (of `xml:base`); in het zip-bestand gelden `/` als
  scheidingsteken en hoofdlettergevoeligheid, ook als de editor op Windows draait.
- XSD-bestanden mee verpakken mag (`controlfile`), maar ze horen volgens `impl` §6 niet als losse
  resource te worden beschreven; dat spreekt het bestaan van het type tegen. Advies: niet meeverpakken.
- **Beveiliging bij import**: geen DTD's of externe entiteiten (XXE, `impl` §6.7) en geen zip-paden
  buiten de uitpakmap (PKG-05).

## 2. QTI-metadata (`qtim:qtiMetadata`, per resource)
specRef `md§2.3#RootClasses`. Kinderen in vaste volgorde, allemaal optioneel:
`itemTemplate` (boolean), `timeDependent` (boolean), `composite` (boolean),
`interactionType*` (22 waarden: `choiceInteraction`, …, `portableCustomInteraction`),
`portableCustomInteractionContext?` (`customTypeIdentifier`, `interactionKind`),
`feedbackType` (`adaptive`, `nonadaptive`, `none`), `solutionAvailable` (boolean),
`scoringMode*` (`human`, `externalmachine`, `responseprocessing`), `toolName`, `toolVersion`,
`toolVendor` (≤ 256 tekens).

Valkuil: vrijwel alles hiervan is **af te leiden uit het item** (time-dependent, interacties,
feedback, template, correct response, tool-name). Handmatig invullen leidt tot tegenspraak; de
editor hoort het te genereren (open punt 3).

## 3. LOM (`lom:lom`, per manifest en per resource)
IEEE LOM 1.3.2 "loose" (65 elementen: general, lifeCycle, metaMetadata, technical, educational,
rights, relation, annotation, classification). Het QTI-profiel (`md§2.7#LOM`) legt vast of raadt aan:
- `general/identifier` bevat een entry gelijk aan het identifier van item/toets; `general/title`
  gelijk aan de `title` (PKG-04); `general/language` per gebruikte taal.
- `technical/format`: minstens `text/x-imsqti-item-xml`, `text/x-imsqti-test-xml` of `application/xml`.
- `educational/learningResourceType`: met de LOM-vocabulaire alleen `exercise` of `questionnaire`
  (niet `self assessment` of `exam`).
- Niet aanbevolen: `general/structure`, `aggregationLevel`, `technical/requirement`,
  `installationRemarks`, `duration`, en in educational `interactivityType`, `interactivityLevel`,
  `semanticDensity`, `intendedEndUserRole`, `typicalAgeRange`, `difficulty`.
- Meertalige metadata: liever één record per taal (`metaMetadata/language`) dan per veld meerdere talen.
- `relation/kind` met `ispartof`/`haspart` voor fragmenten.
- Waarden met een vocabulaire hebben `source` + `value` (bijv. `LOMv1.0` / `Final`).

## 4. Curriculum-standaarden (CSM / CASE)
`csm:curriculumStandardsMetadataSet` (`@resourceLabel`, `@resourcePartId`) →
`csm:curriculumStandardsMetadata+` (`@providerId`) → `csm:setOfGUIDs+` (`@region`, `@version`) →
`csm:labelledGUID+` met `csm:label?`, `csm:caseItemURI?`, `csm:GUID`. Op manifest en resource.
specRef `impl§6.4#h.efymfq62blg8`. Koppelt een item aan leerdoelen (bijv. CASE-URI's).

## 5. AfA DRD (toegankelijkheidskenmerken van een resource)
`afa:accessForAllResource` met o.a. `accessMode`, `accessModeAdapted`, `adaptationType`, `hazard`
(flashing, sound, olfactoryHazard, motionSimulation), `displayTransformability`, `isAdaptationOf`,
`languageOfAdaptation` (vaste vocabulaires plus `ext:`-waarden). specRef `impl§5#h.gio2zmx6d5zb`.

Valkuil: in zowel CP 3.0.0 als 3.0.1 zit AfA DRD **alleen** in `cpext:metadata` binnen
`cpext:variant`. Omdat CP 3.0.1 varianten niet toestaat (ADR 0009), is AfA DRD in een 3.0.1-manifest
niet uit te drukken (open punt 1).

## 6. Externe metadata
Resource-metadata mag ook in een eigen XML-bestand staan (resource-type `resourcemetadata/xml` of
`resourceextmetadata/xml`, via een dependency), in plaats van in het manifest; het
Implementation Guide raadt aan per resource één van beide te gebruiken (`impl` §6.3). De editor moet
beide kunnen lezen.

## 7. Import en export
- **Export**: alles uit ADR 0006 (CP 3.0.1, ASI 3.0.1), gegenereerde QTI-metadata, LOM met ten
  minste identifier/title/format, dependencies compleet; daarna XSD + validatielaag over elk bestand.
- **Import**: zowel 3.0.0 als 3.0.1 (ADR 0006); onbekende maar geldige delen (extensies, LOM-velden
  die de UI niet kent, variant-bestanden) bewaren; problemen in de problemenlijst, niet weigeren
  zolang het pakket leesbaar is.
- **Los item zonder pakket** (alleen een XML-bestand) moet ook kunnen; bij opslaan als pakket maakt
  de editor het manifest.
- Usage data (`qtiusagedata/xml`) en resultaatrapporten vallen buiten de editor; lezen en bewaren.

## 8. QTI 2.x-import later inpasbaar houden
De opdrachtgever wil QTI 2.1/2.2-import later (ADR 0001). Wat het model daarvoor niet mag
onmogelijk maken, volgens de migratiegids (`migr` §1.1) en de verschillen die we kennen:
- QTI 3 hernoemt elementen naar `qti-`-prefix en kebab-case (`choiceInteraction` →
  `qti-choice-interaction`), attributen naar kebab-case zonder prefix (`timeDependent` →
  `time-dependent`); **waarden** blijven camelCase (`directedPair`). Het interne model moet dus op
  QTI 3-begrippen gebaseerd zijn, met een vertaallaag bij import, niet op QTI 3-tagnamen.
- APIP `accessibilityInfo`/inclusion orders zijn in QTI 3 catalogs (andere richting van verwijzen:
  van de inhoud naar de catalog). Het catalogmodel moet verwijzingen vanuit de inhoud kennen.
- QTI 2.x kent geen context-declaraties, geen catalogs en geen shared vocabulary, maar wel o.a.
  `responseProcessing`-templates onder andere URL's en `templateDefault`/`variableMapping` met
  dezelfde betekenis.
- De QTI 2.2-XSD's staan nog niet in `spec/sources.json`; voor de importstap zijn een eigen
  inventaris en mappingtabel nodig (open punt 4).

## Validatieregels die deze stap raakt
PKG-01 t/m PKG-05, STIM-01, TEST-07, CAT-03, IDREF-01 (dependency/@identifierref).

## Open punten
Alle open punten hieronder zijn besloten volgens het advies in [ADR 0015](../../besluiten/0015-spec-onduidelijkheden-ronde-3.md).
1. **AfA DRD in CP 3.0.1 is niet uit te drukken** (alleen via `cpext:variant`, dat 3.0.1 verbiedt).
   Advies: lezen en bewaren uit 3.0.0-pakketten, niet aanbieden in de UI, uitzondering in de
   dekkingsmatrix (zoals de match tables, met een nieuwe ADR) en op de vragenlijst voor 1EdTech.
2. **`schemaversion` 3.0.0 versus 3.0.1.** Het Implementation Guide eist 3.0.0, de CP 3.0.1-XSD
   staat alleen 3.0.1 toe. Advies: volgens ADR 0006 3.0.1 schrijven; bij lezen beide accepteren.
3. **QTI-metadata genereren of bewerken.** Advies: de editor genereert `qtiMetadata` bij elke
   export uit het item (alleen `toolVendor` en eventueel `scoringMode` human/externalmachine
   handmatig), en meldt bij import afwijkingen tussen metadata en item als waarschuwing.
4. **QTI 2.x-inventaris.** Advies: als de import aan de beurt is, QTI 2.2-XSD's aan
   `spec/sources.json` toevoegen en met dezelfde generator een 2.2-inventaris plus mappingtabel
   2.2 → 3.0 maken; nu alleen het model zo houden dat de vertaallaag mogelijk blijft (§8).
5. **Media als `file` of als eigen `webcontent`-resource.** Beide geldig. Advies: gedeelde media
   (door meer dan één item gebruikt) als eigen resource met dependencies, overige als `file` van het
   item.
