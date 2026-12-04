# Variant B (stap 10) — kaart: waar zit elk element en attribuut

Prototype: [index.html](index.html). Rationale: [rationale.md](rationale.md). Bron en tests:
[bron/](bron/). Volledigheid volgt [spec-brief.md](../spec-brief.md)
(`spec/coverage/packaging-metadata.json`: 117 elementen; imscp 11, lom 65, qtim 14, afa 18, csm 7,
cpext 2).

**Klikbaar** = zit in het prototype en is getest in `bron/paths.mjs`. **Automatisch** = de editor
schrijft het, de docent ziet het onder *Automatic* en kan het niet wijzigen. **Bewaard** = gelezen
en ongewijzigd weggeschreven, niet in de UI. **Ontwerp** = de plek staat vast, niet uitgewerkt.

## Leeswijzer

Het pakket is een document met een **File-tab zoals in Word** (*backstage*). Die vult het hele
venster.
- **Info**: links de tegels *Compatibility mode* (3.0.0-pakket), *Check package* en *Links to files*,
  rechts *Properties* van het pakket.
- **Open**: een pakket (.zip) of een los item (.xml).
- **Save as**: vooraf een controle met *Fix it first* / *Save anyway*.
- **Check package**: de problemen van het hele pakket.

De eigenschappen van een vraag staan in het paneel *Properties*. Wat de editor zelf schrijft, staat
onder het slot *Automatic*.

| Waar | Wat |
|---|---|
| Titelbalk | Naam van het pakket, met *[Compatibility Mode]* (3.0.0, nog niet opgeslagen) of *[Single question]* (los item) |
| *File* (Alt+F) | Info, Open, Save as, Check package; Esc of *Back* sluit |
| Werkbalk | *Add files…* (Ctrl+Shift+A), *Insert picture…*, *Links to files…*, *Check package*, *QTI names* |
| Links: *Package* | Filter; groepen *Questions*, *Shared texts*, *Pictures and media* met aantallen (dicht bij meer dan 50 documenten); per bestand de status: "used by 3 questions", "not used", "not used yet", "not found". F2 hernoemt, Delete verwijdert (alleen als niets het gebruikt) |
| Midden | Het vel van de vraag; een ontbrekend plaatje staat er rood met *Links to files…* |
| Statusbalk | *Page* / *Files* (tabel met alle bestanden, filter, "Needs attention") / *Package structure* (het manifest, alleen op verzoek) |
| Problems | Alles uit `validatePackage`, met een knop waar een oplossing is |

## Het pakket (`imscp`, CP 3.0.1)

| Spec | Waar | Status |
|---|---|---|
| zip met `imsmanifest.xml` in de root | *Save as › QTI package (.zip)* (fflate, `zipPackage`); *Open* pakt uit (`unzipPackage`, `readPackage`) | Klikbaar |
| `manifest/@identifier` | *Info › Automatic › Identifier* (bij een los item `MAN-<item>`) | Automatisch |
| `manifest/@xml:base`, `resources/@xml:base`, `resource/@xml:base` | Gelezen (het model lost paden ermee op) | Bewaard |
| `metadata/schema` | Altijd `QTI Package` (*Info › Automatic › Kind*) | Automatisch |
| `metadata/schemaversion` | 3.0.1 bij opslaan; een 3.0.0-pakket opent in *Compatibility mode* en wordt bij opslaan 3.0.1 (`upgradeManifest`, ADR 0006) | Klikbaar |
| `organizations` (leeg) | Altijd leeg geschreven; een gevulde: melding bij openen (PKG-01) | Automatisch |
| `resource/@identifier` | Door de editor (`RES-q1`) | Automatisch |
| `resource/@type` (20 typen) | Afgeleid van het bestand: item, stimulus, toets, `webcontent` voor media. IG-spellingen worden XSD-spellingen (PKG-02), in het verslag "Updated when you save" | Automatisch |
| `resource/@href` | Pad van het document; volgt bij hernoemen | Automatisch |
| `file/@href` | Volgt bij hernoemen en verplaatsen (*Rename or move…*); `finalizePackage` maakt media `file` van het item dat ze gebruikt | Klikbaar |
| `file/metadata` | Gelezen | Bewaard |
| `dependency/@identifierref` | Item → stimulus en item → gedeelde media (eigen `webcontent`), bijgehouden na elke wijziging (`finalizePackage`, ADR 0015) | Automatisch |
| `cpext:variant`, `cpext:metadata` | Gelezen; bij opslaan weggelaten (3.0.1 verbiedt het, ADR 0009); het verslag zegt het onder *Left out when you save*, de bestanden blijven | Klikbaar (verslag) |
| XSD-bestanden meeverpakken (`controlfile`) | Niet (spec-brief §1) | — |

## Bestanden: toevoegen, hernoemen, verplaatsen, ongebruikt, ontbrekend

| Wat | Waar | Status |
|---|---|---|
| Toevoegen | *Add files…*: in het pakket als eigen `webcontent`-resource, status **not used yet** (geen probleem) | Klikbaar |
| In een vraag zetten | *Insert picture…*: kiest uit het pakket, vraagt een beschrijving (`alt`) | Klikbaar |
| Hernoemen / verplaatsen | F2 of *Links to files › Rename or move…*: naam en map; "3 questions use it: q1, q3, q5. Their links change with it." Weigert een naam die alleen in hoofdletters verschilt (zip is hoofdlettergevoelig) | Klikbaar |
| Ontbrekend (PKG-01, PKG-03, CAT-03, STIM-01) | Rood op het vel en in *Links to files* ("Not found"). *Point to another file…* stelt eerst dezelfde naam met andere hoofdletters voor; *Add the file…* | Klikbaar |
| Ongebruikt | *Links to files*: "Not used", met *Remove from package* (bestand en lege resource weg) of *Keep* ("Not used · kept"). Een bestand dat een AfA-alternatief was, zegt dat | Klikbaar |
| Verwijderen in het paneel | Delete; geweigerd zolang een vraag het gebruikt | Klikbaar |
| Onveilige paden, DOCTYPE (PKG-05) | Bij openen overgeslagen en gemeld (`readPackage`) | Ontwerp (geen voorbeeld) |

## QTI-metadata (`qtim:qtiMetadata`, per item)

Gegenereerd bij opslaan (`refreshItemMetadata`, ADR 0015 punt 3). In *Properties › Automatic*.

| Spec | Waar | Status |
|---|---|---|
| `itemTemplate`, `timeDependent`, `composite`, `interactionType`*, `portableCustomInteractionContext` (`customTypeIdentifier`, `interactionKind`), `feedbackType`, `solutionAvailable`, `toolName`, `toolVersion` | *Automatic*: Kind of question, Depends on time, Feedback, Has a correct answer (PCI/template als die er zijn) | Automatisch |
| `scoringMode` `responseprocessing` | *Automatic › Scored by* | Automatisch |
| `scoringMode` `human`, `externalmachine` | *Who made it, and other scoring › Also scored by: A person / Another program* | Klikbaar (in model; geschreven bij opslaan) |
| `toolVendor` | *Who made it… › Made by (organisation)* | Klikbaar |
| Afwijking bij import | Verslag: "q3: the stored description says otherwise (depends on time, kind of question, made with “OldTool”). It is written again from the question when you save." | Klikbaar |

## LOM (`lom:lom`, per manifest en per resource; één record, ADR 0041)

| Spec | Waar | Status |
|---|---|---|
| `general/identifier/entry` | *Automatic › Identifier* (= item-identifier, PKG-04) | Automatisch |
| `general/title` | Item: *Title* (schrijft `title` van het item én de LOM-string in de taal van het item). Pakket: *Info › Title*. Andere talen: *Show all properties › In other languages* (een `string` per taal) | Klikbaar |
| `general/language` | Item: *Language* (= `xml:lang` + LOM). Pakket: *Content language* (ADR 0038: nieuwe items krijgen hem; *Set to English* bij een item zonder taal) | Klikbaar |
| `general/description` | *Show all properties › Description* | Klikbaar |
| `general/keyword` | *Keywords* (komma's), per taal | Klikbaar |
| `lifeCycle/contribute` (role author, entity vCard) | *Author* | Klikbaar |
| `rights/copyrightAndOtherRestrictions`, `rights/description` | *Copyright* (Not said / Yes / No) en *Rights* | Klikbaar |
| `technical/format` | *Automatic › Format* (`text/x-imsqti-item-xml`) | Automatisch |
| `educational/learningResourceType` | Ontwerp: *Show all properties › Kind of resource* met alleen *exercise* / *questionnaire* (`md§2.7`) | Ontwerp |
| `general/coverage`, `structure`, `aggregationLevel`; `lifeCycle/version`, `status`, andere rollen, `date`; `metaMetadata/*`; `technical/size`, `location`, `requirement/*`, `installationRemarks`, `otherPlatformRequirements`, `duration`; overige `educational/*`; `rights/cost`; `relation/*` (`kind`, `resource`, `identifier`, `description`); `annotation/*`; `classification/*` (`purpose`, `taxonPath`, `source`, `taxon`, `id`, `entry`) | Niet in de UI (het profiel raadt de meeste af). Gelezen en ongewijzigd geschreven; *Kept from the original* noemt ze ("LOM classification") | Bewaard |
| Eigen elementen in LOM (andere namespace) | Zelfde: "school:reviewStatus" | Bewaard |
| Meerdere records via `resourcemetadata/xml` | Gelezen en in die vorm bewaard (ADR 0041 punt 3) | Ontwerp |

## Leerdoelen (`csm`, per manifest en per resource)

| Spec | Waar | Status |
|---|---|---|
| `curriculumStandardsMetadataSet` › `curriculumStandardsMetadata` (`@providerId` "CASE") › `setOfGUIDs` › `labelledGUID` | *Learning goals › Add learning goal…* (vraag) en *Info › Learning goals* (pakket) | Klikbaar |
| `label` | *Goal* | Klikbaar |
| `caseItemURI` | *CASE address (URI)*; als link in de lijst | Klikbaar |
| `GUID`! | *Identifier (GUID)*, uit de URI gehaald, aan te passen | Klikbaar |
| `@resourceLabel`, `@resourcePartId`, `setOfGUIDs/@region`, `@version` | Gelezen en bewaard; niet in de UI | Bewaard |

## AfA DRD (`afa:*`, 18 elementen)

Alleen in `cpext:variant` (spec-brief open punt 1). Gelezen uit 3.0.0. Het verslag zegt dat ze bij
opslaan wegvallen, want 3.0.1 kan ze niet bevatten (ADR 0009, ADR 0015). Het bestand van het
alternatief blijft, met in *Links to files* de uitleg "Was an alternative version of q2 (AfA)".
Status: **Klikbaar (verslag)**, niet bewerkbaar.

## Import, export, los item

| Wat | Waar | Status |
|---|---|---|
| 3.0.0 openen | *File › Open*; verslag *Updated when you save* / *Left out when you save* / *Kept as it is* / *Problems*; niets geweigerd | Klikbaar |
| 3.0.1 openen | Zelfde, zonder compatibility mode (bank met 200 vragen) | Klikbaar |
| Los item openen | *Open › Photosynthesis 1.xml*: *[Single question]*; *Info*: "A single question … Save it as a package" | Klikbaar |
| Los item als pakket | *Save as › QTI package (.zip)*: manifest met resource, QTI-metadata en LOM (`createPackage`, `addItem`) | Klikbaar |
| Controle vooraf | *Save as*: "1 error in the package" met *Fix it first* (naar de vraag, met de oplossing in Problems) of *Save anyway*; alleen warnings: *Before you save* | Klikbaar |
| XSD bij opslaan | In de app (platformlaag); in het prototype in de tests (`validate.mjs`, `validate-xerces.mjs`) | Ontwerp |
| Usage data, resultaten | Gelezen en bewaard | Bewaard |

## Controle (Problems en *Check package*)

| Regel | Voorbeeld | Oplossing |
|---|---|---|
| PKG-01 | "items/q7.xml refers to ../images/graph.png, which is not in the package"; "images/Graph.png is not listed in any resource" | *Links to files…* (Point to / Add); de editor maakt het manifest daarna compleet |
| PKG-03 | Ontbrekende dependency | Automatisch bij de volgende wijziging (`finalizePackage`) |
| PKG-04 | "The metadata title “Bees 5” differs from the title of the document" | *Use the question's title “Bees 5 · Wings”* |
| AUTH-16 | "This document has no language" | *Set language: English* (de inhoudstaal van het pakket) |
| AUTH-02 e.a. | Uit de validatielaag, zoals elders | Zoals in stap 2–9 |
| PKG-02, PKG-05, STIM-01, TEST-07, CAT-03, IDREF-01 | Zelfde lijst | Ontwerp (geen voorbeeld in deze pakketten) |

## Schaal

De bank met 200 vragen, 10 gedeelde teksten en 150 plaatjes opent met drie dichte groepen en hun
aantallen. Een open groep toont er 60, daarna "…and n more". *View › Files* toont een tabel van 120
rijen ("Showing 120 of 360"), met filter en *Needs attention*.
