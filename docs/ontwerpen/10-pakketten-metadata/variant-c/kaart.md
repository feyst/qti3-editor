# Variant C (stap 10) — kaart: waar zit elk element en attribuut van pakket en metadata

Prototype: [index.html](index.html). Rationale: [rationale.md](rationale.md). Bron voor volledigheid:
[../spec-brief.md](../spec-brief.md) en `spec/coverage/packaging-metadata.json` (117 elementen).

"Etiket" hieronder is in de UI *Label*: de kaart die opent als je een regel van de paklijst openklapt.
"QTI names" is de schakelaar in de werkbalk (ADR 0012); alles wat alleen dan zichtbaar is, staat zo
aangegeven.

## Leeswijzer

| Deel | Waar | Wat erin zit |
|---|---|---|
| **Paklijst** (*Packing list*) | eerste documenttab, `Ctrl+Alt+P`, bovenaan het pakketpaneel | de eigen pagina van het pakket: aankomstverslag, etiket van het pakket, *Not right yet*, *Contents*, *Send it* |
| **Aankomstverslag** (*Arrival report*) | bovenaan de paklijst na openen | *Adapted* · *Kept as it arrived* · *Not right yet*; wegzetten en weer tonen |
| **Not right yet** | paklijst; `F8`; teller in statusbalk en pakketpaneel | elke melding van de validatielaag in gewone taal, met de oplossing als knop ernaast |
| **Contents** | paklijst | één regel per bestand, in vijf groepen; *Find*, *Show …*, vinkjes voor vragen |
| **Regel** | `↑` `↓`; `Enter`/`→` klapt open | naam · wie het gebruikt of wat het gebruikt · toestand |
| **Etiket** (*Label*) | de opengeklapte regel; voor het pakket *Edit the label*; vanuit een vraag `Ctrl+Alt+L` | links *You fill in*, rechts *Filled in automatically*; *Learning goals*; *More lines*; *Kept as it arrived* |
| **Add a line…** | onderaan elk etiket | menu met elke overige LOM-regel, per rubriek |
| **Properties** | rechts | het bestand van de regel met focus; met *QTI names* ook hoe het in het manifest staat |
| **XML** | weergave | op de paklijst: `imsmanifest.xml` zoals het geschreven wordt; op een document: dat bestand |
| **Check and save as zip…** | werkbalk, *Send it*, `Ctrl+Shift+S` | controle vooraf, daarna de keuze en de zip |

## 1. Het pakket (`imscp`)

| Spec | Waar |
|---|---|
| `imscp:manifest` | de paklijst zelf; de editor schrijft het bestand (`writePackage`). XML-weergave toont het. |
| – `@identifier` (xs:ID) | etiket van het pakket › *Identifier* (uit de titel gemaakt; ongeldige of dubbele waarde geweigerd) |
| – `@xml:base` | wordt gelezen en bewaard; de editor schrijft er zelf geen. Properties (QTI names). |
| `imscp:metadata` (manifest) | etiket van het pakket |
| `imscp:schema` | etiket van het pakket › *Kind of package* (Package (usual), Item Bank, Test Bank, Object Bank, Test, Section, Item) |
| `imscp:schemaversion` | *Filled in automatically* › *Version of QTI: 3.0.1* (ADR 0006); de oude waarde staat in het aankomstverslag |
| `imscp:organizations` (leeg, PKG-01) | nooit iets in te vullen; Properties (QTI names) zegt "empty" |
| `imscp:resources` · `@xml:base` | *Contents*; `xml:base` gelezen en bewaard, in het aankomstverslag onder *Kept* |
| `imscp:resource` | een regel van *Contents* (een vraag, toets, gedeelde tekst, of een bestand dat meer dan één vraag gebruikt of nog niets). Ontstaat vanzelf (`addItem`, `addStimulus`, `addTest`, `addResource`, `finalizePackage`). |
| – `@identifier` | gegenereerd (`RES-…`); Properties (QTI names) |
| – `@type` (20 waarden) | volgt voor QTI-documenten uit het rootelement (PKG-02) en is daar niet te kiezen; voor andere bestanden Properties (QTI names) › *type*, een lijst met de twaalf niet-QTI-typen in gewone woorden. De acht QTI-typen: item, test, stimulus als groep van *Contents*; section, resprocessing, rptemplate, outcomes en fragment komen als ze in een pakket zitten onder *Other files* met hun soort in woorden. |
| – de twee oude typenamen (`…responseprocessing…`, `…usagedata…`) | worden herkend; in het aankomstverslag onder *Adapted* |
| – `@href` | het bestand van de regel; loopt mee bij *Rename* (`F2`) en *Move to a folder…* |
| – `@xml:base` | gelezen en bewaard; aankomstverslag *Kept*; Properties (QTI names) |
| `imscp:metadata` (resource) | het etiket van de regel |
| `imscp:file` · `@href` | elk bestand dat een regel gebruikt; de editor houdt het bij. Kolom "uses …" op de regel, *Uses* in Properties, lijst *file* met QTI names. Bestand van één vraag: `file` van die vraag; van meer dan één: eigen regel (ADR 0015). |
| `imscp:metadata` (file) | geen eigen veld; wordt bewaard en in het aankomstverslag onder *Kept* genoemd |
| `imscp:dependency` · `@identifierref` | wie-gebruikt-wie: "used by 3 questions: …" op de regel, de links in de kaart, *Used by*/*Uses* in Properties, *dependency* met QTI names. De editor leidt ze af uit de documenten (`finalizePackage`); een ontbrekende staat na openen onder *Adapted*. |
| `cpext:variant` · `@identifier` · `@identifierref` · `cpext:metadata` | niet te maken (ADR 0009). Uit een 3.0.0-pakket: de regel zegt "another version of …", het aankomstverslag zegt onder *Adapted* per bestand dat de variant bij opslaan verloren gaat (ADR 0015, aanvulling 2026-12-04); de controle bij opslaan noemt onder *Lost in this zip* per bestand de relatie en de kenmerken. |

### Bestanden beheren

| Taak | Waar |
|---|---|
| Toevoegen | *Add files…* (werkbalk, *Contents*, File-menu). Het bestand staat meteen op de lijst als "Not used yet · added just now" en wordt mee opgeslagen (eigen `webcontent`-resource). |
| In een vraag zetten | in de vraag, op het plaatje: *File* (lijst met de plaatjes van het pakket, ongebruikte gemarkeerd); in de bouw ook Insert › Picture |
| Hernoemen | `F2` op de regel of *Rename the file*; extensie staat vast; ongeldige en botsende namen (ook alleen in hoofdletters verschillend) geweigerd met de reden |
| Verplaatsen | *Move to a folder…* in de kaart; bestaande mappen als suggestie |
| Vervangen | *Replace with another file…*; naam en plaats blijven |
| Verwijderen | `Delete` of *Remove…*; als iets het gebruikt eerst de vraag "Remove it and take it out of 3 questions" met de namen; `Ctrl+Z` zet alles terug |
| Document openen | `Ctrl+Enter` op de regel, *Open the question*, of het pakketpaneel |
| Veel regels | groepen klappen dicht boven 40 regels; *Find* op titel of bestandsnaam; *Show*: Not right yet · Not used by anything · Used by more than one · Questions without a learning goal · Drafts; 60 regels per keer |
| Meer vragen tegelijk | vinkje op de regel (`←` vanaf de naam), dan *Label for these n…*: taal, auteur, rechten, status en een leerdoel voor allemaal |

### Wat niet klopt (validatieregels)

| Regel | Hoe het eruitziet | Oplossing ernaast |
|---|---|---|
| PKG-01 bestand in geen enkele resource | "… is in the package, but nothing uses it and it is not on the list." | *Remove it* · *Keep it in the package* |
| PKG-01 verwezen bestand ontbreekt · CAT-03 · STIM-01 · TEST-07 | "‘Spring tide’ shows ‘spring-tide.png’, which is not in the package." Ook als band in de vraag zelf. | *Add the file…* · *Use a file from the package…* · *Take it out of the question* |
| PKG-01 bestand staat in het manifest maar ontbreekt | "… is on the list of the package, but the file is not there." | *Add the file…* · *Take it off the list* |
| PKG-02 type past niet bij rootelement | melding van het model; voor QTI-documenten kiest de editor het type zelf | *Open …* |
| PKG-03 dependency ontbreekt of wijst nergens heen | de editor vult ze aan bij openen (*Adapted*) en bij elke wijziging | – |
| PKG-04 LOM-identifier/-titel wijkt af | kan niet ontstaan: titel is één veld, identifier is automatisch | – |
| PKG-05 onveilig pad, DOCTYPE | aankomstverslag › *Could not be taken in* | – |
| IDREF-01 | als PKG-03 | – |
| elke andere regel (bijv. AUTH-11) | in de woorden van het model, met de titel van de vraag ervoor | *Open the question* |

## 2. QTI-metadata (`qtim:qtiMetadata`, 14 elementen)

Alles staat in het etiket van een vraag onder *Filled in automatically* (geen velden; afgeleid met
`deriveQtiMetadata`, geschreven met `refreshItemMetadata`), behalve de twee die een mens geeft.

| Spec | Waar |
|---|---|
| `itemTemplate` | *Varying values* |
| `timeDependent` | *Time counts* |
| `composite` | *Several questions in one* |
| `interactionType` (22 waarden) | *Kind of question* (in woorden; de waarde zelf met QTI names) |
| `portableCustomInteractionContext` · `customTypeIdentifier` · `interactionKind` | bij een vraag met een PCI onder *Kind of question* (QTI names) |
| `feedbackType` | *Feedback* |
| `solutionAvailable` | *Right answer known* |
| `scoringMode` `responseprocessing` | *Scored by: the question itself* |
| `scoringMode` `human`, `externalmachine` | *You fill in* › *Scored by*: ☐ a person ☐ another system |
| `toolName`, `toolVersion` | *Made with* |
| `toolVendor` | *You fill in* › *Maker of the tool* (≤ 256 tekens) |
| Afwijking tussen metadata en item bij import | aankomstverslag › *Adapted*: "The label of … said things about the question that the question itself does not say" |

## 3. LOM (`lom:lom`, 65 elementen)

Vaste velden staan in *You fill in*; al het andere onder *More lines* › *Add a line…* (menu per
rubriek). Wat het QTI-profiel afraadt (md §2.7) staat onderaan zijn rubriek met "not advised for QTI"
en wordt wel geschreven; komt het binnen, dan staat het als regel in het etiket met dezelfde opmerking.

| Spec | Waar |
|---|---|
| `lom` | het etiket; één record per pakket en per regel |
| `general` | |
| – `identifier` › `catalog`, `entry` | automatisch: *Identifier* (entry = identifier van de vraag). Extra: *Add a line* › *Number in another system* (System, Number) |
| – `title` › `string` | *Title* (is de titel van het document zelf; PKG-04). In een tweede taal een eigen veld. |
| – `language` | *Language* (is `xml:lang` van het document); elke taal van het etiket komt erbij. Elke taal die in het document voorkomt ook (bij het pakket: van elk document, de taal van het pakket eerst; `md§2.7.1.3`, regel PKG-06): meteen in een etiket dat de editor zelf maakte, en in een etiket dat met het pakket binnenkwam pas nadat de auteur de taal instelt of bij *Not right yet* kiest voor *Add the languages the package uses*. Daarna houdt de editor de lijst bij. Staat er nergens een taal, dan wordt er geen geschreven (ADR 0038, aanvulling 2026-12-04). |
| – `description` | *Description* |
| – `keyword` | *Keywords* (komma's) |
| – `coverage` | *Add a line* › *Time, place or culture it is about* |
| – `structure` · `aggregationLevel` (afgeraden) | *Add a line* › *Structure* · *Size of the whole* |
| `lifeCycle` | |
| – `version` | *Add a line* › *Version* |
| – `status` | *Status* (draft · final · revised · unavailable); "draft" ook via *Save anyway* (ADR 0013) |
| – `contribute` › `role`, `entity`, `date` › `dateTime`, `description` | *Author* (rol author). Anderen: *Add a line* › *Also worked on it* (As, Name, Date) |
| `metaMetadata` | |
| – `identifier` | *Add a line* › *Number of this label* |
| – `contribute` (creator, validator) | *Add a line* › *Who filled in this label* |
| – `metadataSchema` | *Add a line* › *Standard this label follows* |
| – `language` | *Add a line* › *Language of this label* |
| `technical` | |
| – `format` | automatisch: *Kind of file* |
| – `size` | *Add a line* › *Size in bytes* (Properties toont de werkelijke grootte) |
| – `location` | *Add a line* › *Web address where it can be found* |
| – `otherPlatformRequirements` | *Add a line* › *What else is needed to use it* |
| – `requirement` › `orComposite` › `type`, `name`, `minimumVersion`, `maximumVersion` (afgeraden) | *Add a line* › *Needs this software* |
| – `installationRemarks` · `duration` (afgeraden) | *Add a line* › *How to install it* · *Playing time* |
| `educational` | |
| – `learningResourceType` | *Kind* (exercise · questionnaire; de twee die QTI toestaat) |
| – `context` | *Add a line* › *Where it is used* |
| – `typicalLearningTime` › `duration` | *Add a line* › *Time a student needs* (minuten) |
| – `description` · `language` | *Add a line* › *How to use it in class* · *Language of the student* |
| – `interactivityType` · `interactivityLevel` · `semanticDensity` · `intendedEndUserRole` · `typicalAgeRange` · `difficulty` (afgeraden) | *Add a line* › *Doing or reading* · *How much the student does* · *How dense the content is* · *Meant for* · *Age of the students* · *Difficulty* |
| `rights` › `copyrightAndOtherRestrictions`, `description`, `cost` | *Copyright applies* · *Rights and licence* · *Add a line* › *Costs money* |
| `relation` › `kind`, `resource` › `identifier`, `description` | *Add a line* › *Belongs with something else* (How: ispartof, haspart, …; System; Number; What it is) |
| `annotation` › `entity`, `date`, `description` | *Add a line* › *Remark* (By, Date, Remark) |
| `classification` › `purpose`, `taxonPath` › `source`, `taxon` › `id`, `entry`; `description`, `keyword` | *Add a line* › *Subject or level in a list* |
| `source` + `value` van elke vocabulaire | een keuzelijst; `source` is altijd `LOMv1.0` |
| `string` · `@language` | *Texts of this label in* [taal] bovenaan het etiket; *Add Nederlands…* voegt een taal toe |
| `@{##other}` en elementen uit een andere namespace | *Kept as it arrived* in het etiket (met *Remove*) en in het aankomstverslag |
| Meertalig: één record per taal | in de UI één etiket per taal (de keuzelijst bovenaan); opgeslagen als één `lom` met per veld een `string` per taal, omdat CP 3.0.1 één `lom` per resource toestaat (ADR 0041) |
| LOM in een eigen bestand (`resourcemetadata/xml`, `resourceextmetadata/xml`, §6) | wordt gelezen: het etiket toont *In a file of its own* met de inhoud en *Bring it into this label*; het bestand staat onder *Other files* als "a label in a file of its own" |

## 4. Curriculum-standaarden (`csm`, 7 elementen)

Etiket › *Learning goals*, voor het pakket en voor elke regel.

| Spec | Waar |
|---|---|
| `curriculumStandardsMetadataSet` | de sectie *Learning goals* |
| – `@resourceLabel`, `@resourcePartId` | *Goals for a part only…* › *Goals are about* · *Part* |
| `curriculumStandardsMetadata` · `@providerId` | per doel *Whose list, region, version…* › *Whose list* |
| `setOfGUIDs` · `@region`, `@version` | daar ook: *Country or region* · *Version of the list* (doelen met dezelfde drie waarden delen één set) |
| `labelledGUID` | één doel (*Add a learning goal*, *Remove this goal*) |
| – `label` | *Goal* |
| – `caseItemURI` | *Web address* (moet met https:// beginnen) |
| – `GUID` (verplicht) | *Code*; leeg gelaten neemt de editor het laatste deel van het adres |

## 5. AfA DRD (`afa`, 18 elementen)

Niet aangeboden (ADR 0015): in CP 3.0.1 alleen uit te drukken in `cpext:variant`, dat 3.0.1 verbiedt.
Uit een 3.0.0-pakket: het aankomstverslag (onder *Adapted*) en de controle bij opslaan (*Lost in this zip*) noemen welke kenmerken er stonden
(`accessMode`, `accessModeAdapted`, `adaptationType`, `adaptationDetail`, `adaptationMediaType`,
`atInteroperable`, `apiInteroperable`, `controlFlexibility`, `displayTransformability`,
`educationalComplexityOfAdaptation`, `educationalLevelOfAdaptation`, `hasAdaptation`, `hazard`,
`isAdaptationOf`, `isFullAdaptationOf`, `isPartialAdaptationOf`, `languageOfAdaptation`: elk als
"naam = waarde") en dat ze bewaard blijven zolang het pakket open is, maar niet in de zip komen.

## 6. Import en export

| Brief | Waar |
|---|---|
| 3.0.0 of 3.0.1 openen | *Open…* (`Ctrl+O`); het prototype biedt drie voorbeeldbestanden in plaats van de systeemdialoog |
| Verslag van wat is aangepast (`upgradeManifest`, ASI-versie, metadata, dependencies) | aankomstverslag › *Adapted* |
| Wat bewaard blijft zonder UI | aankomstverslag › *Kept as it arrived*; in het etiket van de regel zelf |
| Problemen, niet weigeren | aankomstverslag › *Not right yet (n)* springt naar de lijst met oplossingen |
| Onveilige paden, DTD, genest manifest | aankomstverslag › *Could not be taken in* |
| Usage data (`qtiusagedata/xml`) | *Other files*: "results of earlier use · Kept as it is" |
| Los item openen | opent als document; pakketpaneel en titelbalk zeggen "not in a package" |
| Los item als pakket opslaan | *Save as a package…*: alleen een titel; de dialoog zegt wat erin komt; daarna meteen de controle |
| Exporteren | *Check and save as zip…*: XSD + validatielaag over het manifest en elk document (`writePackage`, `validatePackage`, `checkSerializable`) |
| Keuze bij fouten | *Solve it first* (standaard; opent de plek) of *Save anyway*, met het vinkje "Mark … as a draft" (`lom:lifeCycle/status = draft`) |
| Naam van de zip | titel + datum en tijd (ADR 0012) |
| Opslagstatus | statusbalk en *Send it*: "as it arrived" · "Not saved yet" · "Saved as …" · "Changed since it was saved" |
| QTI 2.x-import (§8) | geen UI in deze stap; *Open…* is de plek waar het later bij komt, met hetzelfde aankomstverslag |

## Niet in het prototype (wel in het ontwerp)

- Een eigen `dependency` of `file` met de hand toevoegen voor wat de editor niet kan zien (bijv. een
  module die een PCI laadt): Properties (QTI names) › *Also needs…* met de bestanden van het pakket.
- Een echt zip-bestand inlezen; het prototype opent voorbeeldbestanden. Opslaan schrijft wel een
  echte zip.
- Slepen van bestanden naar het venster (zelfde gevolg als *Add files…*).
