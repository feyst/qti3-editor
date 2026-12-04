# Kaart — stap 10 pakketten en metadata, variant D "The register"

Waar elke optie uit de brief en de spec-brief zit. "Gebouwd" = klikbaar in `index.html` en getest
(`bron/run10*.mjs`); "beschreven" = plek vastgelegd, niet in het prototype; "verwijzing" = hoort bij een
andere stap.

## De drie plekken
1. **Het register** (tab *Register*): een kruistabel. De eerste rij is het pakket zelf, daarna een rij per
   bestand, plus een rode rij voor elk bestand waarnaar verwezen wordt maar dat er niet is. Kolommen: Name,
   Kind, Title, Language, Keywords, Learning goals, Used by, State. Enter of F2 wijzigt een cel, Shift+pijl
   neemt meer rijen mee, Ctrl+D maakt gelijk aan de rij erboven, Delete haalt weg.
2. **Weergaven** (paneel links, *Show*): Everything, Items, Tests, Shared texts, Pictures and media, Other
   files · Not used, Missing, With problems, Added today, elk met een aantal; erboven een filter op naam of
   titel.
3. **Het verslag** (tab *Report*, Ctrl+Shift+R): wat openen en opslaan deden.

Properties (rechts) toont van de gekozen rij het hele etiket. De manifest is nergens een rij; *View › Show the
manifest* en Properties › *In the package list* tonen hem alleen op verzoek, alleen-lezen.

## 1. Het pakket (spec-brief §1)

| Onderdeel | Waar | Stand |
|---|---|---|
| zip met één `imsmanifest.xml`, `organizations` leeg | de editor schrijft de manifest; nooit een rij, nooit handwerk | gebouwd (engine `createPackage`, `writePackage`) |
| `manifest/@identifier` (xs:ID) | afgeleid van de bestandsnaam bij *Save as a package*; begint hij met een cijfer, dan met `p-` ervoor | gebouwd |
| `manifest/@xml:base`, `resources/@xml:base`, `resource/@xml:base` | gelezen en toegepast door de engine; de editor schrijft ze niet zelf | gelezen (engine); niet in het voorbeeld |
| `imscp:schema` | Properties van de pakketrij › *Automatic* › *Kind of package*: "QTI Package". De andere zes waarden (Test Bank, Item Bank, Object Bank, Test, Section, Item) als keuzelijst daar | "QTI Package" gebouwd; keuzelijst beschreven |
| `imscp:schemaversion` | altijd 3.0.1 (ADR 0006); Properties › *Automatic* › *Version*; statusbalk "QTI 3.0.1" | gebouwd |
| `resource` (`@identifier`, `@type`, `@href`), `file`, `dependency` | door de editor: bij toevoegen, hernoemen, verwijderen en bij opslaan (`finalizePackage`). Te zien in Properties › *In the package list* (dicht) | gebouwd |
| de 20 resource-typen | het type volgt het bestand: item, test, stimulus, `webcontent` voor media. Kolom *Kind* zegt het in gewone woorden. Overige typen (`controlfile`, `pls`, `css2/3`, LTI, `extension`, …) worden gelezen, als *Other file* of *Data* getoond en ongewijzigd bewaard | item, stimulus, webcontent, usage data gebouwd; rest beschreven |
| typenamen van het Implementation Guide (PKG-02) | bij openen omgezet naar de XSD-naam; het verslag noemt het | gebouwd |
| `cpext:variant` (ADR 0009) | zie §5 | gebouwd |
| bestanden toevoegen | *Add files…* (werkbalk, Package-menu): plaatje naar `media/`, stylesheet naar `styles/`. Het bestand krijgt meteen een eigen ingang in de pakketlijst: "Not used yet" is een toestand, geen probleem | gebouwd |
| hernoemen | **F2** op de rij: nieuwe naam; de dialoog zegt wie het bestand gebruikt. Alle verwijzingen en de manifest lopen mee (`renameFile`) | gebouwd |
| verplaatsen | dezelfde dialoog, veld *Folder* | gebouwd |
| namen in een zip | geweigerd met reden: spaties, `\ / : * ? " < > \|`, een naam die bestaat, een naam die alleen in hoofdletters verschilt | gebouwd |
| verwijderen | **Delete** in de kolom Name (ook voor meer rijen). Is het bestand in gebruik, dan vraagt de dialoog: ook uit die bestanden halen, of laten staan met een probleem | gebouwd |
| nieuw item, nieuwe toets | Package › *New item* / *New test* | verwijzing (stap 1, 2, 8) |
| een item, toets of gedeelde tekst openen om te bewerken | Enter op de rij opent het document in een tab (ADR 0012) | beschreven (dit prototype heeft geen item-editor) |
| beveiliging bij import (PKG-05: DTD, zip-paden) | de engine slaat onveilige paden over; het verslag noemt ze onder *Problems* | engine; niet in het voorbeeld |
| XSD's meeverpakken | niet (advies spec-brief) | — |

## 2. QTI-metadata (`qtim:qtiMetadata`, spec-brief §2)

Properties van een item › **Automatic**: een grijs blok met het label "automatic", zonder invoervelden.

| Element | Waar | Stand |
|---|---|---|
| `itemTemplate`, `timeDependent`, `composite`, `interactionType*`, `feedbackType`, `solutionAvailable`, `scoringMode` responseprocessing, `toolName`, `toolVersion` | *Automatic*: Template item, Time dependent, More than one question, Kind of question, Feedback, Solution available, Scored by, Made with. Uit het item afgeleid (`deriveQtiMetadata`), bij elke wijziging en bij opslaan opnieuw geschreven | gebouwd |
| `portableCustomInteractionContext` | *Automatic* › Kind of question, bij een PCI | engine; niet in het voorbeeld |
| `scoringMode` human, externalmachine | onder het blok: *Also scored by* › A person / Another program | gebouwd |
| `toolVendor` | onder het blok: *Maker of the tool* | gebouwd |
| afwijking tussen metadata en item bij import | verslag › *Labels that say something else than the item* (tabel: wat, etiket zei, item zegt); Problems met *Use what the item says*; bij opslaan schrijft de editor wat het item zegt | gebouwd |

## 3. LOM (spec-brief §3, ADR 0041)

Voor het pakket (eerste rij) en voor elke resource (elke rij met een ingang).

| Element | Waar | Stand |
|---|---|---|
| `general/identifier`, `general/title`, `technical/format` | *Automatic*: volgen het bestand (PKG-04) | gebouwd |
| `general/title` van het pakket of van een mediabestand | kolom *Title*; Properties › About › Title | gebouwd |
| titel van item, toets, gedeelde tekst | kolom *Title*: het `title`-attribuut van het bestand; het etiket volgt | gebouwd |
| `general/language` | kolom *Language*: `xml:lang` van het bestand; het etiket volgt. Voor het pakket: *Content language* = eerste waarde, de andere talen van de bestanden komen er vanzelf bij (ADR 0038) | gebouwd |
| item zonder taal (AUTH-16) | Problems: *Set language: English* (de inhoudstaal van het pakket) | gebouwd |
| `general/description` | Properties › About › Description | gebouwd |
| `general/keyword` | kolom *Keywords* (met komma's); Ctrl+D naar meer rijen | gebouwd |
| `lifeCycle/contribute` (author) | Properties › Made by and rights › Authors | gebouwd |
| `lifeCycle/status`, `lifeCycle/version` | idem › Status (Draft, Final, Revised, Not available), Version | gebouwd |
| `rights/copyrightAndOtherRestrictions`, `rights/description` | idem › Copyright (vinkje), Licence or terms | gebouwd |
| `educational/learningResourceType` | idem › Kind of material: alleen Exercise of Questionnaire | gebouwd |
| waarden met vocabulaire (`source` + `value`) | door de engine geschreven (`LOMv1.0`) | gebouwd |
| meertalig | Properties › *Add a label in another language…*; daarna kiest *Label in* de taal. Eén `lom:lom`, per veld een `string` per taal (ADR 0041) | gebouwd |
| externe LOM-bestanden (`resourcemetadata/xml`, één record per taal) | gelezen en per taal getoond, blijven in die vorm (ADR 0041 §3) | engine (`readLomRecords`, `setExternalLom`); niet in het voorbeeld |
| niet aanbevolen velden (structure, aggregationLevel, requirement, typicalAgeRange, difficulty, …), `metaMetadata`, `relation`, `annotation`, `classification` | geen veld. Staan ze in een geopend pakket, dan Properties › *Kept as it is* en het verslag; ongewijzigd terug | bewaren gebouwd |

## 4. Leerdoelen (CSM / CASE, spec-brief §4)

| Element | Waar | Stand |
|---|---|---|
| `curriculumStandardsMetadataSet` op resource en manifest | kolom *Learning goals* (aantal en eerste doel); Enter: *Add a learning goal*; ook voor meer rijen tegelijk en met Ctrl+D | gebouwd |
| `labelledGUID/label` | dialoog › What it says | gebouwd |
| `caseItemURI` | dialoog › Web address of the goal; iets anders dan een adres wordt geweigerd | gebouwd |
| `GUID` | het laatste deel van het adres | gebouwd |
| `@providerId` | dialoog › Whose curriculum | gebouwd |
| `setOfGUIDs/@region`, `@version`, `@resourceLabel`, `@resourcePartId` | dialoog › *More* | beschreven; gelezen waarden blijven bewaard |
| doel weghalen | Properties › Learning goals › Remove; Delete in de cel maakt leeg | gebouwd |

## 5. AfA DRD en varianten (spec-brief §5, ADR 0009, ADR 0015 met aanvullingen)

| Onderdeel | Waar | Stand |
|---|---|---|
| lezen uit een 3.0.0-pakket | in het geheugen; verslag › *Cannot be stored in QTI 3.0.1* met de waarden (taal van de aanpassing, is een aanpassing van, …) | gebouwd |
| melding per resource | Problems, soort *Note*: "This package has a language/accessibility variant (AfA DRD)… it is lost when you save." | gebouwd |
| de bestanden van de variant | gewone rijen; blijven in het pakket | gebouwd |
| bij opslaan | geen `cpext:variant`, geen DRD; het opslagverslag › *Not in the saved package* noemt per bestand wat vervalt | gebouwd |
| geen stille uitwijk | niets naar `file/metadata`, LOM of `data-*` | gebouwd (getest op de manifest) |
| "Add as a catalog card…" voor een variant die een los bestand is (audio, braille) | knop in het opslagverslag bij zo'n variant; de auteur kiest de support | beschreven (het voorbeeld heeft een taalvariant: daar wordt niets aangeboden) |
| DRD aanbieden in de UI | niet (ADR 0015) | — |

## 6. Externe metadata, usage data (spec-brief §6, §7)
Gelezen, getoond als *Data* of in *Kept as it is*, ongewijzigd opgeslagen. Het voorbeeld heeft `usage/stats.xml`
(`imsqti_usagedata_xmlv3p0` → `qtiusagedata/xml`). — gebouwd

## 7. Ongebruikt en ontbrekend (brief punt 2)

| Geval | Zichtbaar | Oplossing | Stand |
|---|---|---|---|
| bestand dat niets gebruikt en dat geen resource noemt (PKG-01) | State "1 error", Used by "Not used", weergave *Not used*, Problems | *Keep it* (eigen ingang; blijft "Not used", geen probleem meer) of *Remove it* | gebouwd |
| bestand net toegevoegd | label "new", Used by "Not used yet", weergave *Added today*; geen probleem | later in een vraag zetten | gebouwd |
| verwijzing naar een bestand dat er niet is (PKG-01) | rode rij "Missing · 1 item needs it", weergave *Missing*, Problems | Enter: *Add the file* / *Use a picture that is in the package* / *Take it out of ‹item›* | gebouwd |
| dependency ontbreekt (PKG-03) | Problems (waarschuwing) | *Complete the package list*; bij opslaan gebeurt het vanzelf | gebouwd |
| STIM-01, CAT-03 | Problems; zelfde rode rij voor het ontbrekende bestand | zelfde dialoog; details stap 9 en 7 | rij gebouwd; eigen oplossingen verwijzing |
| TEST-07, IDREF-01 | Problems | stap 8 | verwijzing |
| talen van het pakket onvolledig (PKG-06) | Problems | *Add to the label of the package*; bij opslaan vanzelf | gebouwd |

## 8. Importeren en exporteren (spec-brief §7)

| Onderdeel | Waar | Stand |
|---|---|---|
| 3.0.0 of 3.0.1 openen | File › Open (Ctrl+O); het verslag opent vanzelf | gebouwd |
| wat is aangepast (`upgradeManifest`, ASI-schema) | verslag › *Brought up to date* | gebouwd |
| wat bewaard blijft zonder UI | verslag › *Kept as it is, without a screen for it* | gebouwd |
| wat niet kan | verslag › *Cannot be stored in QTI 3.0.1* | gebouwd |
| problemen, niet weigeren | verslag › *Problems (n)* met *Show the problems*; het pakket is open | gebouwd |
| pakket dat niet te lezen is (geen manifest, kapotte XML) | melding in de dialoog Open met de reden | beschreven |
| los item openen | File › Open: een nieuw pakket "Untitled package · Not saved yet"; het verslag legt uit wat dat betekent | gebouwd |
| als pakket opslaan | Ctrl+S: *Save as a package* vraagt alleen een bestandsnaam | gebouwd |
| opslaan met controle vooraf | Ctrl+S: op een kopie de pakketlijst compleet maken, etiketten genereren, CP 3.0.1 schrijven, dan de regelcatalogus over elk bestand | gebouwd (de XSD-controle zelf draait in de test, zie rationale) |
| keuze bij fouten | dialoog *Check before saving*: n fouten, elk bij naam; **Solve it first** (standaard: niets opgeslagen, Problems open, focus op de eerste fout) of **Save anyway** | gebouwd |
| opslagverslag | *‹naam› saved*: controle, wat de editor schreef, wat niet in het pakket zit | gebouwd |
| QTI 2.x-import (spec-brief §8) | File › Open herkent later ook 2.x; het verslag heeft daar de rubriek "Translated from QTI 2.2" voor | beschreven |

## 9. Schaal (brief punt 6)
Voorbeeld *school-bank.zip*: 200 items, 10 gedeelde teksten, 150 plaatjes. Weergaven met aantallen, filter op
naam of titel, sorteren op elke kolom, Shift+pijl / Ctrl+Shift+End en Enter voor veel rijen tegelijk (taal van
200 items in één handeling, één Ctrl+Z terug). — gebouwd. Groeperen per map en kolommen kiezen: beschreven.

## Toetsen
Ctrl+O openen · Ctrl+S opslaan · Ctrl+Shift+R verslag · in het register: pijlen, Shift+pijl meer rijen,
Home/End, Ctrl+Home/End, PageUp/PageDown, Enter cel wijzigen, F2 hernoemen of verplaatsen, Ctrl+D gelijk aan
erboven, Delete leegmaken of (kolom Name) verwijderen · F6 / Shift+F6 langs de gebieden · Alt+F/E/V/P menu ·
Ctrl+Z / Ctrl+Y · in een dialoog: Enter bevestigt, Esc sluit, pijlen kiezen.
