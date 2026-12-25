# Validatieregels bovenop de XSD

> Gegenereerd uit `spec/rules/catalog.json` met `node spec/tools/render-rules.mjs`. Niet met
> de hand bewerken; pas de catalogus aan. Besluit: [ADR 0007](besluiten/0007-schematron-regels.md).

XSD-validatie (`spec/tools/validate.mjs`) controleert structuur en datatypen. De regels
hieronder komen daar bovenop. Ze zijn afgeleid van de Schematron-regels die in de ASI
3.0.1-XSD zijn ingebed (die geen XSD-validator uitvoert), gecorrigeerd waar ze iets anders
testen dan bedoeld, en aangevuld met eisen uit de klassebeschrijvingen van het Information
Model die de XSD niet afdwingt, plus XSD-eisen die libxml2 niet controleert (IDREF). De bron
staat per regel. De eisen staan in eigen woorden; de normatieve tekst staat achter de `specRef`.

Ernst: **error**: Spec-regel: het document schendt een normatieve eis. Auteursregel: het item is voor de kandidaat echt kapot. Opslaan gaat door; export en Check package blokkeren (ADR 0013). **warning**: Toegestaan volgens de letter van de spec, maar vrijwel zeker niet bedoeld, slecht ondersteund of nog niet af. Blokkeert niets. **note**: Hint: geldig en mogelijk bedoeld, maar vaak onvoltooid. Blokkeert niets.

Categorie: **spec**: Volgt uit de spec (XSD, Information Model, Implementation Guide of ingebedde Schematron); specRef wijst de eis aan. **authoring**: Editorbeleid, geen spec-eis (ADR 0013, 0022): onvoltooid of onbruikbaar werk voor F8 en Check. Id-prefix AUTH- (ALT-01 hoort er ook bij). specRef wijst een onderbouwende paragraaf aan, of is "policy". **preview**: Preview-signaal (laag 3): gemeld door de engine tijdens Try it of de preview, niet door validate(). Staat in "signals", niet in "rules"; de ernst volgt dezelfde schaal. FB-01 is zowel regel als signaal (feedback-not-shown) en staat alleen bij de regels.

## Overzicht

| Id | Regel | Context | Categorie | Ernst | Correctie |
|---|---|---|---|---|---|
| [EXT-01](#ext-01) | Extra attributen alleen als data-* | Alle 130 elementen met een @data-*-rij in de dekkingsmatrix (wildcard extensi… | spec | error | aangevuld |
| [NEST-01](#nest-01) | Geen interactie binnen een interactie | Alle 22 interactie-elementen (qti-*-interaction). | spec | error | typfout |
| [MINMAX-01](#minmax-01) | max-choices niet kleiner dan min-choices | qti-choice-interaction, qti-order-interaction, qti-hottext-interaction, qti-h… | spec | error | – |
| [MINMAX-02](#minmax-02) | max-associations niet kleiner dan min-associations | qti-associate-interaction, qti-match-interaction, qti-gap-match-interaction, … | spec | error | – |
| [MINMAX-03](#minmax-03) | match-max niet kleiner dan match-min | qti-simple-associable-choice, qti-gap-text, qti-gap-img, qti-associable-hotspot | spec | error | – |
| [MINMAX-04](#minmax-04) | max-plays niet kleiner dan min-plays | qti-media-interaction | spec | error | uitzondering-toegevoegd |
| [MINMAX-05](#minmax-05) | upper-bound niet kleiner dan lower-bound | qti-slider-interaction | spec | error | – |
| [STRID-01](#strid-01) | string-identifier is niet de response-identifier | qti-text-entry-interaction, qti-extended-text-interaction | spec | error | – |
| [BIND-01](#bind-01) | response-identifier verwijst naar een response-declaratie | Alle 22 interacties (response-identifier is overal verplicht in de XSD). | spec | error | – |
| [IDREF-01](#idref-01) | Elke IDREF(S) verwijst naar een bestaande ID | IDREF: data-catalog-idref, aria-activedescendant, aria-errormessage, aria-det… | spec | error | validatorgat |
| [BIND-02](#bind-02) | Base-type en cardinality passen bij de interactie | Alle interacties in de tabel bindings. | spec | error | binding |
| [BIND-03](#bind-03) | Meer dan één keuze vraagt multiple | qti-choice-interaction, qti-hottext-interaction, qti-hotspot-interaction, qti… | spec | error | – |
| [ORDER-01](#order-01) | Deelselectie bij ordenen blijft binnen het aantal keuzes | qti-order-interaction, qti-graphic-order-interaction | spec | error | – |
| [POS-01](#pos-01) | min-choices bij position object | qti-position-object-interaction | spec | error | – |
| [STR-01](#str-01) | max-strings bij meerdere tekstantwoorden | qti-extended-text-interaction | spec | error | – |
| [HOT-01](#hot-01) | Default-hotspot alleen als laatste, nooit bij graphic gap match | qti-hotspot-choice, qti-associable-hotspot | spec | error | – |
| [COORDS-01](#coords-01) | coords passen bij shape | qti-hotspot-choice, qti-associable-hotspot, qti-area-map-entry, qti-media-int… | spec | error | tegenstrijdigheid |
| [PCI-03](#pci-03) | PCI heeft een module of interaction-modules | qti-portable-custom-interaction | spec | error | – |
| [PCI-05](#pci-05) | Module van een PCI staat in de resolutieconfiguratie | qti-portable-custom-interaction in een pakket | spec | warning | – |
| [SCOPE-01](#scope-01) | Gaps en hottexts alleen in hun eigen interactie | qti-gap, qti-hottext | spec | error | – |
| [ID-01](#id-01) | Identifiers van keuzes zijn uniek | qti-simple-choice, qti-simple-associable-choice, qti-inline-choice, qti-gap, … | spec | error | – |
| [INC-01](#inc-01) | Een include volgt QTI: geen xpointer, alleen XML | xi:include in items, stimuli, tests, secties en fragmenten | spec | error | opmerking |
| [INC-02](#inc-02) | Ingevoegde inhoud klopt in de context van het document | xi:include in items, stimuli, toetsen en secties (ook in response- en outcome… | spec | error | – |
| [INC-03](#inc-03) | Een include in een sectie levert een sectiedeel | xi:include als kind van qti-assessment-section, in een toets of in een sectie… | spec | error | – |
| [SHOW-01](#show-01) | Zichtbaarheid hangt aan een passende variabele | qti-feedback-block, qti-feedback-inline, qti-modal-feedback (outcome-identifi… | spec | error | – |
| [SHOW-02](#show-02) | Geen interacties in feedback (niet-adaptief), template-content, rubric blocks, modal feedback en test feedback | qti-feedback-block, qti-feedback-inline, qti-template-block, qti-template-inl… | spec | error | – |
| [PV-01](#pv-01) | Printed variable toont een outcome- of templatevariabele | qti-printed-variable | spec | error | – |
| [RP-01](#rp-01) | Geen toetsniveau-expressies in item-response-processing | qti-assessment-item/qti-response-processing (en alle nakomelingen). | spec | error | – |
| [RUBRIC-01](#rubric-01) | Rubric blocks nesten niet | qti-rubric-block (item, sectie, toets). | spec | error | – |
| [RUBRIC-02](#rubric-02) | Instructies zijn voor minstens één rol | qti-rubric-block (toets, test part, sectie, item) | spec | error | opmerking |
| [OUTCOME-01](#outcome-01) | mastery-value ligt tussen normal-minimum en normal-maximum; normal-maximum is positief | qti-outcome-declaration | spec | error | opmerking |
| [ARIA-01](#aria-01) | Geen role op source | source | spec | error | – |
| [ARIA-02](#aria-02) | Beperkte role op h1 | h1 | spec | error | opmerking |
| [ARIA-03](#aria-03) | aria-valuemax niet kleiner dan aria-valuemin | elk element met aria-valuemin en aria-valuemax | spec | error | – |
| [ARIA-04](#aria-04) | aria-checked='mixed' niet op radio, menuitemradio of switch | elk element met aria-checked | spec | warning | opmerking |
| [Q-01](#q-01) | Geen aanhalingstekens rond of in q | q | spec | warning | opmerking |
| [PCI-01](#pci-01) | Contextvariabele van een PCI bestaat | qti-portable-custom-interaction/qti-context-variable | spec | error | – |
| [PCI-02](#pci-02) | Templatevariabele van een PCI bestaat | qti-portable-custom-interaction/qti-template-variable | spec | error | attribuutnaam |
| [LABEL-01](#label-01) | label vraagt tool-name en tool-version | qti-item-body en zijn nakomelingen met @label, behalve qti-printed-variable e… | spec | error | – |
| [DECL-01](#decl-01) | Variabele-identifiers zijn uniek en niet gereserveerd | qti-context-declaration, qti-response-declaration, qti-outcome-declaration, q… | spec | error | – |
| [DECL-02](#decl-02) | Base-type hoort bij de cardinality | alle vier soorten declaraties | spec | error | – |
| [DECL-03](#decl-03) | Expressies verwijzen naar een gedeclareerde variabele | qti-variable, qti-default, qti-correct, qti-map-response, qti-map-response-po… | spec | error | – |
| [DECL-04](#decl-04) | Variabele wordt nergens gebruikt | qti-outcome-declaration en qti-template-declaration in qti-assessment-item | spec | warning | opmerking |
| [VAL-01](#val-01) | Waarden passen bij de declaratie | qti-correct-response, qti-default-value (in alle declaraties) | spec | error | – |
| [MAP-01](#map-01) | Mapping en area-mapping passen bij het base-type | qti-mapping, qti-area-mapping, qti-map-entry | spec | error | – |
| [RP-02](#rp-02) | Regels schrijven naar een passende variabele | qti-set-outcome-value, qti-lookup-outcome-value | spec | error | – |
| [RP-03](#rp-03) | Voorwaarden zijn boolean | qti-response-if, qti-response-else-if, qti-outcome-if, qti-outcome-else-if, q… | spec | error | – |
| [EXPR-01](#expr-01) | Operanden van expressies hebben het juiste type | alle 64 expressies (content set set-11) en qti-sum (set-18) | spec | error | – |
| [EXPR-02](#expr-02) | Toetsexpressies alleen in outcome processing | qti-response-processing, qti-template-processing, qti-template-default, qti-p… | spec | error | opmerking |
| [EXPR-03](#expr-03) | Vergelijken van floats en durations | qti-match, qti-member, qti-contains, qti-delete; qti-response-processing/@tem… | spec | error | – |
| [RPT-01](#rpt-01) | Standaardtemplate vraagt de vaste namen | qti-response-processing met @template | spec | error | – |
| [RPT-02](#rpt-02) | Template én eigen regels | qti-response-processing | spec | warning | – |
| [TPL-01](#tpl-01) | Templateregels schrijven naar de juiste soort variabele | qti-set-template-value, qti-set-correct-response, qti-set-default-value, qti-… | spec | error | – |
| [TPL-02](#tpl-02) | Variabelereferentie in operatorattributen | operatorattributen van type IntegerOrVariableRef, FloatOrVariableRef, StringO… | spec | error | – |
| [TPL-03](#tpl-03) | Template-constraint alleen direct in template processing | qti-template-constraint in qti-template-processing van een item | spec | error | opmerking |
| [TPL-04](#tpl-04) | Templateregels lezen alleen templatevariabelen | qti-variable, qti-map-response, qti-map-response-point en variabeleverwijzing… | spec | error | opmerking |
| [TPL-05](#tpl-05) | Parameter met REF krijgt een uri-variabele | param (in object) met @value gelijk aan de identifier van een qti-template-de… | spec | error | – |
| [FB-01](#fb-01) | Feedback is te zien | qti-modal-feedback, qti-feedback-block, qti-feedback-inline, qti-test-feedback | spec | warning | – |
| [ADAPT-01](#adapt-01) | Adaptief item zet completionStatus | qti-assessment-item[@adaptive='true'] | spec | warning | – |
| [CAT-01](#cat-01) | data-catalog-idref wijst naar een catalog | elk element met @data-catalog-idref | spec | error | – |
| [CAT-02](#cat-02) | Eén kaart per support, één default per kaart | qti-catalog, qti-card | spec | error | – |
| [CAT-03](#cat-03) | Bestanden van een kaart staan in het pakket | qti-file-href, qti-resource-icon | spec | error | – |
| [CAT-04](#cat-04) | Kaart zonder inhoud | qti-card, qti-card-entry | spec | warning | – |
| [SSML-01](#ssml-01) | data-ssml bevat geldige JSON volgens het data-ssml-model | elk element met @data-ssml | spec | error | – |
| [TTS-01](#tts-01) | Voorleesinstelling spreekt die van een voorouder tegen | elementen met data-qti-suppress-tts in qti-assessment-item en qti-assessment-… | spec | warning | – |
| [OUT-01](#out-01) | Vaste outcome-namen hebben een vast type | qti-outcome-declaration met identifier SCORE, MAXSCORE of PASSED | spec | error | opmerking |
| [BIND-04](#bind-04) | Eén interactie per responsevariabele | alle interacties, qti-response-declaration | spec | error | – |
| [BIND-05](#bind-05) | Velden van een record-antwoord bij tekstinvoer | qti-value[@field-identifier] in qti-correct-response en qti-default-value van… | spec | warning | – |
| [TIME-01](#time-01) | duration alleen in tijdsafhankelijke items | qti-variable[@identifier='duration'] in items; ITEM.duration in outcome proce… | spec | error | – |
| [TEST-01](#test-01) | Pre-conditions en branch rules alleen bij lineair | qti-pre-condition, qti-branch-rule in sections en item-refs | spec | warning | – |
| [TEST-02](#test-02) | Branch target bestaat en wijst vooruit | qti-branch-rule | spec | error | – |
| [TEST-03](#test-03) | Selectie past bij het aantal kinderen | qti-selection in qti-assessment-section | spec | error | – |
| [TEST-04](#test-04) | Identifiers in een toets zijn uniek en zonder punt | qti-test-part, qti-assessment-section, qti-assessment-section-ref, qti-assess… | spec | error | – |
| [TEST-05](#test-05) | Geen adaptieve items in simultane test parts | qti-assessment-item-ref in qti-test-part[@submission-mode='simultaneous'] | spec | error | – |
| [TEST-06](#test-06) | Instellingen die alleen bij individual gelden | qti-item-session-control, qti-time-limits | spec | warning | – |
| [TEST-07](#test-07) | Verwijzingen in een toets komen uit | qti-assessment-item-ref, qti-assessment-section-ref, qti-assessment-stimulus-… | spec | error | – |
| [STIM-01](#stim-01) | Stimulusreferentie | qti-assessment-stimulus-ref | spec | error | – |
| [STIM-02](#stim-02) | Een stimulusplaatsing wijst naar een stimulusreferentie | elementen met @data-stimulus-idref in qti-assessment-item, qti-assessment-sti… | spec | warning | – |
| [PKG-01](#pkg-01) | Manifest-basisregels | imscp:manifest, imscp:resource, imscp:file; relatieve verwijzingen in de QTI-… | spec | error | – |
| [PKG-02](#pkg-02) | Resource-type past bij de inhoud | imscp:resource | spec | error | tegenstrijdigheid |
| [PKG-03](#pkg-03) | Afhankelijkheden zijn compleet | imscp:dependency, imscp:resource | spec | warning | opmerking |
| [PKG-04](#pkg-04) | Identifier in metadata en item stemmen overeen | lom:general/lom:identifier, lom:general/lom:title in de resource-metadata | spec | error | – |
| [PKG-05](#pkg-05) | Veilig importeren | import van elk XML-bestand en elk zip-bestand | spec | error | opmerking |
| [PKG-06](#pkg-06) | Taal in de LOM-metadata ontbreekt of is onvolledig | lom:lom in manifest/metadata en in resource/metadata | spec | warning | – |
| [PKG-07](#pkg-07) | Vreemd element in de metadata van een bestand | imscp:file/imscp:metadata in het manifest | spec | error | opmerking |
| [PKG-08](#pkg-08) | Items in een pakket hebben verschillende identifiers | qti-assessment-item-documenten van verschillende resources in één pakket | spec | warning | – |
| [TEST-08](#test-08) | Geen lege secties | qti-assessment-section | spec | error | – |
| [TEST-09](#test-09) | Uitkomsten tijdens een simultaan test part | qti-pre-condition, qti-branch-rule onder qti-assessment-item-ref of qti-asses… | spec | warning | – |
| [TEST-10](#test-10) | Identifier van een item-ref is die van het item | qti-assessment-item-ref met een href die naar een item in het pakket wijst | spec | warning | – |
| [LANG-01](#lang-01) | lang en xml:lang spreken elkaar niet tegen | de 117 elementen met zowel lang als xml:lang | spec | warning | – |
| [LANG-02](#lang-02) | Taalcode is een BCP 47-tag | @lang, @xml:lang (alle elementen in item, stimulus, toets en sectie) en track… | spec | error | – |
| [TABLE-01](#table-01) | Kolommen in een tabel | table, col, colgroup | spec | error | opmerking |
| [TABLE-02](#table-02) | Kopcellen van een cel bestaan | td/@headers, th/@headers | spec | error | – |
| [MEDIA-01](#media-01) | Mediabron is niet leeg | audio, video, source (in audio of video), track | spec | error | – |
| [MEDIA-02](#media-02) | Achtergrond als object is een afbeelding | object als kind van qti-drawing-interaction, qti-select-point-interaction, qt… | spec | error | – |
| [MEDIA-03](#media-03) | Geen object als afbeelding van een grafische interactie | object als kind van qti-hotspot-interaction, qti-graphic-gap-match-interactio… | spec | warning | – |
| [TRACK-01](#track-01) | Ondertiteling heeft een taal | track | spec | error | – |
| [BDO-01](#bdo-01) | Tekstrichting van bdo is ltr of rtl | bdo | spec | error | opmerking |
| [PAT-01](#pat-01) | Patroon is een geldige reguliere expressie | qti-text-entry-interaction/@pattern-mask, qti-extended-text-interaction/@patt… | spec | error | – |
| [EXPR-04](#expr-04) | Verboden attribuutwaarden in expressies | qti-round-to, qti-equal-rounded, qti-index, qti-repeat, qti-pattern-match/@pa… | spec | error | – |
| [INLINE-01](#inline-01) | required en min-choices bij inline choice | qti-inline-choice-interaction | spec | error | – |
| [ALT-01](#alt-01) | Afbeelding nog niet beschreven | img (ook in picture, qti-gap-img en als achtergrond van grafische interacties) | authoring | error | – |
| [AUTH-01](#auth-01) | Interactie zonder juist antwoord | qti-choice-interaction, qti-order-interaction, qti-associate-interaction, qti… | authoring | warning | – |
| [AUTH-02](#auth-02) | Lege keuze | qti-simple-choice, qti-simple-associable-choice, qti-inline-choice, qti-gap-t… | authoring | warning | – |
| [AUTH-03](#auth-03) | Volgorde met één keuze | qti-order-interaction, qti-graphic-order-interaction | authoring | warning | – |
| [AUTH-04](#auth-04) | Keuze-interactie met één keuze | qti-choice-interaction, qti-inline-choice-interaction, qti-hottext-interactio… | authoring | note | – |
| [AUTH-05](#auth-05) | SCORE zonder berekening | qti-assessment-item met qti-outcome-declaration[@identifier='SCORE'] | authoring | warning | – |
| [AUTH-06](#auth-06) | Getoonde outcome wordt nooit berekend | qti-printed-variable | authoring | error | – |
| [AUTH-07](#auth-07) | Lege item body of stimulus body | qti-item-body, qti-stimulus-body | authoring | error | – |
| [AUTH-08](#auth-08) | Lege feedback | qti-modal-feedback, qti-feedback-block, qti-feedback-inline, qti-test-feedback | authoring | warning | – |
| [AUTH-09](#auth-09) | Gebied zonder beschrijving | qti-hotspot-choice, qti-associable-hotspot | authoring | warning | – |
| [AUTH-10](#auth-10) | Documentvolgorde verraadt de juiste volgorde | qti-graphic-order-interaction; qti-order-interaction[not(@shuffle='true') or … | authoring | warning | – |
| [AUTH-11](#auth-11) | Sleutel past niet binnen de grenzen | qti-correct-response van de responsvariabele van een interactie | authoring | error | – |
| [AUTH-12](#auth-12) | Menselijk gescoord zonder aanwijzing voor de beoordelaar | qti-assessment-item met qti-outcome-declaration[@external-scored='human'] | authoring | note | – |
| [AUTH-13](#auth-13) | Juist punt valt buiten de scoringsgebieden | qti-response-declaration[@base-type='point'] met qti-correct-response en qti-… | authoring | warning | – |
| [AUTH-14](#auth-14) | Gebied nog niet getekend | qti-hotspot-choice, qti-associable-hotspot, qti-select-point-interaction, qti… | authoring | error | – |
| [AUTH-15](#auth-15) | Gap zonder juist woord | qti-gap in qti-gap-match-interaction | authoring | warning | – |
| [AUTH-16](#auth-16) | Taal ontbreekt | qti-assessment-item, qti-assessment-stimulus; qti-card-entry in qti-card[@sup… | authoring | note | – |
| [AUTH-17](#auth-17) | Vaste sleutel in een variërende vraag | qti-response-declaration met qti-correct-response in een qti-assessment-item … | authoring | warning | – |
| [AUTH-18](#auth-18) | Keuzes in verschillende vragen delen een zichtbaarheidsschakelaar | qti-simple-choice, qti-simple-associable-choice, qti-inline-choice, qti-gap, … | authoring | warning | – |
| [AUTH-19](#auth-19) | Het mediabestand loopt, de vraag niet | audio[@loop], video[@loop] binnen qti-media-interaction | authoring | warning | – |
| [AUTH-20](#auth-20) | Vraagelementen in een gedeelde tekst | nakomelingen van qti-stimulus-body | authoring | warning | – |
| [AUTH-21](#auth-21) | Richting van de keuzes: attribuut en klasse zeggen iets anders | qti-choice-interaction en qti-order-interaction met een orientation-attribuut… | authoring | warning | – |
| [AUTH-22](#auth-22) | Een sprongregel of voorwaarde op een sectiescore die op dat punt niet gehaald kan worden | qti-branch-rule en qti-pre-condition met een van de vormen lt\|lte\|gt\|gte\|equa… | authoring | warning | – |
| [AUTH-23](#auth-23) | Kopcel zonder tekst | th (ook in geneste tabellen; elke tabel apart) | authoring | warning | – |
| [AUTH-24](#auth-24) | Vraag in een bijschrift | qti-*-interaction met caption of figcaption als voorouder | authoring | warning | – |
| [VOCAB-01](#vocab-01) | Waarden van de mediaspeler-attributen | qti-media-interaction/@data-qti-media-player-controls, -pause-delay, -pause-d… | spec | warning | – |
| [DETAILS-01](#details-01) | details alleen waar flow-inhoud mag | details (ASI 3.0.1). | spec | error | opmerking |
| [CHILD-01](#child-01) | Kinderen in de volgorde en aantallen van het contentmodel | Elk element in de ASI-namespace waarvan het contentmodel een volgorde of maxi… | spec | error | opmerking |

### Preview-signalen

Geen regels van `validate()`: de engine meldt ze tijdens Try it en de preview (laag 3), in
dezelfde problemenlijst en met dezelfde ernst. FB-01 is zowel regel als signaal.

| Id | Signaal | Context | Categorie | Ernst | Correctie |
|---|---|---|---|---|---|
| [PREV-01](#prev-01) | Template-constraint niet te halen | qti-template-processing/qti-template-constraint | preview | warning | – |
| [PREV-02](#prev-02) | SCORE is leeg na de poging | qti-outcome-declaration[@identifier="SCORE"] | preview | warning | – |
| [PREV-03](#prev-03) | Niet voor te vertonen | qti-custom-operator, qti-custom-interaction, qti-portable-custom-interaction | preview | note | – |

## EXT-01

**Extra attributen alleen als data-*.** Op elementen die vrije extensie-attributen toelaten mogen naast de in de XSD gedeclareerde attributen alleen attributen staan waarvan de naam met "data-" begint, daarna minstens één teken heeft, geen namespace heeft, XML-geldig is en geen hoofdletters bevat.

- Context: Alle 130 elementen met een @data-*-rij in de dekkingsmatrix (wildcard extensionAnyTypeLax.Attr).
- Controle: `voor elk attribuut zonder namespace dat niet in de XSD voor dit element staat: naam matcht ^data-[^A-Z]+$ (en is een geldige XML-naam).`
- Categorie: spec
- Ernst: error
- specRef: `bind-3.0.1#SchematronRules`, `info§4.1.9#RootCharacteristic_AssessmentItem.Attr_dataExtension`
- Bron: schematron:RULESET_ROOTELEMENT_DATAEXTENSIONRULES, schematron:RULESET_GLOBALELEMENT_DATAEXTENSIONRULES, schematron:RULESET_LOCALELEMENT_DATAEXTENSIONRULES
- **Correctie (aangevuld):** De Schematron controleert alleen het voorvoegsel "data-". De eisen "minstens één teken na het koppelteken" en "geen hoofdletters" komen uit de beschrijving van dataExtension in het Information Model en zijn toegevoegd.

## NEST-01

**Geen interactie binnen een interactie.** Een interactie-element mag nergens binnen een ander interactie-element staan, ook niet via prompt, keuzes of andere inhoud. De XSD laat dat structureel wel toe.

- Context: Alle 22 interactie-elementen (qti-*-interaction).
- Controle: `geen enkel element waarvan de naam eindigt op "-interaction" heeft een voorouder waarvan de naam eindigt op "-interaction".`
- Categorie: spec
- Ernst: error
- specRef: `bind-3.0.1#SchematronRules`, `info§5.132#Data_SimpleChoice`
- Bron: schematron:RULE_SET_INTERACTION_01A ... RULE_SET_INTERACTION_20A
- **Correctie (typfout):** De twintig bronpatronen bevatten elf verschillende typfouten in elementnamen (o.a. qti-ordeer-interaction, qti-uploadd-interaction, qi-gap-match-interaction, qti-inloine-choice-interaction) en daardoor per interactie ontbrekende combinaties; de context van patroon 20A heet qti-custom-interation en vuurt nooit. De bedoeling ("interacties nesten niet") is eenduidig en voor alle interacties gelijk; wij toetsen die uniform.

## MINMAX-01

**max-choices niet kleiner dan min-choices.** Als max-choices niet 0 is (0 = geen bovengrens), mag het niet kleiner zijn dan min-choices.

- Context: qti-choice-interaction, qti-order-interaction, qti-hottext-interaction, qti-hotspot-interaction, qti-graphic-order-interaction, qti-select-point-interaction, qti-position-object-interaction
- Controle: `@max-choices = 0 or @max-choices >= @min-choices (met de XSD-defaults als het attribuut ontbreekt).`
- Categorie: spec
- Ernst: error
- specRef: `info§5.30.2#DataCharacteristic_ChoiceInteraction.Attr_max-choices`, `bind-3.0.1#SchematronRules`
- Bron: schematron:RULE_SET_INTERACTION_02B, 04B, 05B, 06B, 07B, 08B, 09B

## MINMAX-02

**max-associations niet kleiner dan min-associations.** Als max-associations niet 0 is (0 = geen bovengrens), mag het niet kleiner zijn dan min-associations.

- Context: qti-associate-interaction, qti-match-interaction, qti-gap-match-interaction, qti-graphic-associate-interaction
- Controle: `@max-associations = 0 or @max-associations >= @min-associations.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.8#Data_AssociateInteraction`, `bind-3.0.1#SchematronRules`
- Bron: schematron:RULE_SET_INTERACTION_10B, 11B, 12B, 18B

## MINMAX-03

**match-max niet kleiner dan match-min.** Als match-max niet 0 is (0 = onbeperkt koppelbaar), mag het niet kleiner zijn dan match-min.

- Context: qti-simple-associable-choice, qti-gap-text, qti-gap-img, qti-associable-hotspot
- Controle: `@match-max = 0 or @match-max >= @match-min.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.131#Data_SimpleAssociableChoice`, `bind-3.0.1#SchematronRules`
- Bron: schematron:RULE_SET_INTERACTION-RELATED_1, _2, _3, _4

## MINMAX-04

**max-plays niet kleiner dan min-plays.** Als max-plays niet 0 is (0 = onbeperkt, de default), mag het niet kleiner zijn dan min-plays.

- Context: qti-media-interaction
- Controle: `@max-plays = 0 or @max-plays >= @min-plays.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.92.3#DataCharacteristic_MediaInteraction.Attr_max-plays`, `bind-3.0.1#SchematronRules`
- Bron: schematron:RULE_SET_INTERACTION_13B
- **Correctie (uitzondering-toegevoegd):** De bronregel kent de uitzondering voor 0 niet en keurt daardoor max-plays="0" min-plays="1" af, terwijl het Information Model 0 als "geen limiet" definieert.

## MINMAX-05

**upper-bound niet kleiner dan lower-bound.** De bovengrens van een slider mag niet kleiner zijn dan de ondergrens.

- Context: qti-slider-interaction
- Controle: `@upper-bound >= @lower-bound.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.134#Data_SliderInteraction`, `bind-3.0.1#SchematronRules`
- Bron: schematron:RULE_SET_INTERACTION_14B

## STRID-01

**string-identifier is niet de response-identifier.** Als een tekstinteractie een string-identifier heeft, moet die naar een andere variabele wijzen dan de response-identifier.

- Context: qti-text-entry-interaction, qti-extended-text-interaction
- Controle: `not(@string-identifier = @response-identifier).`
- Categorie: spec
- Ernst: error
- specRef: `info§5.162#Data_TextEntryInteraction`, `bind-3.0.1#SchematronRules`
- Bron: schematron:RULE_SET_INTERACTION_01B, 03B

## BIND-01

**response-identifier verwijst naar een response-declaratie.** De response-identifier van een interactie moet de identifier zijn van een qti-response-declaration in hetzelfde item.

- Context: Alle 22 interacties (response-identifier is overal verplicht in de XSD).
- Controle: `@response-identifier = //qti-assessment-item/qti-response-declaration/@identifier.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.15.7#DataCharacteristic_BasePromptInteraction.Attr_response-identifier`
- Bron: info-model

## IDREF-01

**Elke IDREF(S) verwijst naar een bestaande ID.** Elk attribuut van XSD-type xs:IDREF of xs:IDREFS moet (elk van) zijn waarde(n) als xs:ID in hetzelfde document hebben. ID's zijn de id-attributen van elementen én de identifier van qti-response-declaration; die delen één naamruimte en moeten samen uniek zijn.

- Context: IDREF: data-catalog-idref, aria-activedescendant, aria-errormessage, aria-details, qti-text-entry-interaction/@response-identifier en @string-identifier, qti-outcome-declaration/@variable-identifier-ref. IDREFS: aria-describedby, aria-labelledby, aria-controls, aria-owns, aria-flowto.
- Controle: `voor elk xs:IDREF-attribuut en elk token van een xs:IDREFS-attribuut: waarde ∈ { alle xs:ID-waarden in het document }.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.162.1#DataCharacteristic_TextEntryInteraction.Attr_response-identifier`
- Bron: xsd
- **Correctie (validatorgat):** Dit is een gewone XSD-eis (ID/IDREF-integriteit). Xerces controleert hem, libxml2 (onze validate.mjs) niet: libxml2 meldt dubbele ID's wel, maar ontbrekende IDREF-doelen niet. Daarom staat hij hier, zodat de validatielaag hem afdekt.

## BIND-02

**Base-type en cardinality passen bij de interactie.** De response-declaratie waarnaar een interactie verwijst moet het base-type en de cardinality hebben die bij dat interactietype horen (zie tabel bindings).

- Context: Alle interacties in de tabel bindings.
- Controle: `zoek de qti-response-declaration met identifier = @response-identifier van déze interactie; base-type en cardinality moeten in de toegestane combinaties voor dit interactietype vallen.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.30#Data_ChoiceInteraction`, `info§2.4#Main2p4`
- Bron: schematron:RULE_SET_INTERACTION_01B, 15B, 16B, 17B, 18B, 19B, info-model
- **Correctie (binding):** De bronregels testen of er ergens in het document een declaratie met het juiste base-type bestaat, niet of de declaratie van deze interactie klopt; en ze controleren de cardinality niet. Wij koppelen aan de eigen response-identifier en nemen base-type én cardinality uit de klassebeschrijvingen van het Information Model. Bij text-entry en extended-text met record-cardinality geldt de base-type-eis niet (de velden zijn dan vastgelegd).

| Interactie | base-type | cardinality | Extra | specRef |
|---|---|---|---|---|
| `qti-choice-interaction` | identifier | single, multiple | max-choices > 1 of 0 vereist multiple; max-choices = 1 met multiple mag. | `info§5.30.2#DataCharacteristic_ChoiceInteraction.Attr_max-choices` |
| `qti-order-interaction` | identifier | ordered |  | `info§2.4.1.2#OrderInt` |
| `qti-associate-interaction` | pair | single, multiple |  | `info§5.8#Data_AssociateInteraction` |
| `qti-match-interaction` | directedPair | single, multiple |  | `info§5.89#Data_MatchInteraction` |
| `qti-gap-match-interaction` | directedPair | single, multiple |  | `info§5.57#Data_GapMatchInteraction` |
| `qti-inline-choice-interaction` | identifier | single |  | `info§5.74#Data_InlineChoiceInteraction` |
| `qti-text-entry-interaction` | string, integer, float | single, record |  | `info§5.162#Data_TextEntryInteraction` |
| `qti-extended-text-interaction` | string, integer, float | single, multiple, ordered, record |  | `info§5.48#Data_ExtendedTextInteraction` |
| `qti-hottext-interaction` | identifier | single, multiple |  | `info§5.66#Data_HotTextInteraction` |
| `qti-hotspot-interaction` | identifier | single, multiple |  | `info§5.68#Data_HotspotInteraction` |
| `qti-select-point-interaction` | point | single, multiple |  | `info§5.128#Data_SelectPointInteraction` |
| `qti-graphic-order-interaction` | identifier | ordered |  | `info§5.61#Data_GraphicOrderInteraction` |
| `qti-graphic-associate-interaction` | pair | single, multiple |  | `info§5.59#Data_GraphicAssociateInteraction` |
| `qti-graphic-gap-match-interaction` | directedPair | multiple |  | `info§5.60#Data_GraphicGapMatchInteraction` |
| `qti-position-object-interaction` | point | single, multiple |  | `info§5.107#Data_PositionObjectInteraction` |
| `qti-slider-interaction` | integer, float | single |  | `info§5.134#Data_SliderInteraction` |
| `qti-media-interaction` | integer | single |  | `info§5.92#Data_MediaInteraction` |
| `qti-drawing-interaction` | file | single |  | `info§5.44#Data_DrawingInteraction` |
| `qti-upload-interaction` | file | single |  | `info§5.165#Data_UploadInteraction` |
| `qti-end-attempt-interaction` | boolean | single |  | `info§5.45#Data_EndAttemptInteraction` |

## BIND-03

**Meer dan één keuze vraagt multiple.** Staat de bovengrens van een interactie (max-choices of max-associations) op 0 (onbeperkt) of op meer dan 1, dan moet de gekoppelde response-declaratie cardinality multiple hebben (bij order/graphic-order: ordered). Een gap-match met meer dan één gap vraagt ook multiple.

- Context: qti-choice-interaction, qti-hottext-interaction, qti-hotspot-interaction, qti-select-point-interaction, qti-position-object-interaction (max-choices); qti-associate-interaction, qti-match-interaction, qti-gap-match-interaction, qti-graphic-associate-interaction (max-associations); qti-gap-match-interaction (aantal qti-gap)
- Controle: `(@max-choices|@max-associations) ∈ {0} ∪ [2,∞) ⇒ cardinality(gekoppelde declaratie) = multiple; count(.//qti-gap) > 1 ⇒ multiple.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.30.2#DataCharacteristic_ChoiceInteraction.Attr_max-choices`, `info§5.57#Data_GapMatchInteraction`
- Bron: info-model, schematron:RULE_SET_SPECIFIC_CLASS_RESPONSEDEC

## ORDER-01

**Deelselectie bij ordenen blijft binnen het aantal keuzes.** Bij order en graphic-order geldt: als min-choices gezet is, is het minstens 1 en niet meer dan het aantal keuzes; max-choices is niet kleiner dan min-choices en niet groter dan het aantal keuzes. Zonder min-choices moeten alle keuzes geordend worden en wordt max-choices genegeerd.

- Context: qti-order-interaction, qti-graphic-order-interaction
- Controle: `@min-choices ⇒ 1 ≤ @min-choices ≤ count(keuzes); @max-choices ⇒ @max-choices ≥ @min-choices en ≤ count(keuzes); geen @min-choices maar wel @max-choices ⇒ waarschuwing (wordt genegeerd).`
- Categorie: spec
- Ernst: error
- specRef: `info§5.97.2#DataCharacteristic_OrderInteraction.Attr_min-choices`, `info§5.61.1#DataCharacteristic_GraphicOrderInteraction.Attr_min-choices`
- Bron: info-model

## POS-01

**min-choices bij position object.** Als min-choices op een position-object-interactie gezet is, is het minstens 1.

- Context: qti-position-object-interaction
- Controle: `@min-choices ⇒ @min-choices ≥ 1.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.107.2#DataCharacteristic_PositionObjectInteraction.Attr_min-choices`
- Bron: info-model

## STR-01

**max-strings bij meerdere tekstantwoorden.** Is een extended-text-interactie gekoppeld aan een container (multiple of ordered), dan is max-strings verplicht; min-strings mag niet groter zijn dan max-strings.

- Context: qti-extended-text-interaction
- Controle: `cardinality ∈ {multiple, ordered} ⇒ @max-strings aanwezig; @min-strings ≤ @max-strings.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.48.6#DataCharacteristic_ExtendedTextInteraction.Attr_max-strings`, `info§5.48.7#DataCharacteristic_ExtendedTextInteraction.Attr_min-strings`
- Bron: info-model

## HOT-01

**Default-hotspot alleen als laatste, nooit bij graphic gap match.** Een hotspot met shape default moet de laatste hotspot van de interactie zijn. In een graphic-gap-match-interactie mag geen default-hotspot voorkomen.

- Context: qti-hotspot-choice, qti-associable-hotspot
- Controle: `@shape='default' ⇒ geen volgende hotspot-sibling; ancestor qti-graphic-gap-match-interaction ⇒ @shape ≠ 'default'.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.68#Data_HotspotInteraction`, `info§5.60#Data_GraphicGapMatchInteraction`
- Bron: info-model

## COORDS-01

**coords passen bij shape.** Het aantal waarden in coords hoort bij de shape: rect 4 (links, boven, rechts, onder), circle 3 (middelpunt x, y, straal), ellipse 4 (middelpunt x, y, horizontale en verticale straal; verouderd), poly een even aantal van minstens 6 waarbij het eerste en laatste punt gelijk horen te zijn. Elke waarde is een geheel getal of een percentage. Procenten in qti-area-map-entry zijn XSD-geldig, maar de spec definieert niet waartegen ze gelden (de puntrespons is in pixels van de afbeelding): waarschuwing; de editor schrijft daar alleen pixels (ADR 0030).

- Context: qti-hotspot-choice, qti-associable-hotspot, qti-area-map-entry, qti-media-interaction/@coords
- Controle: `aantal en vorm van de komma-gescheiden waarden per @shape; poly met ongelijk eerste/laatste punt ⇒ waarschuwing; shape ellipse ⇒ waarschuwing (verouderd, gebruik circle of poly). qti-area-map-entry met een %-waarde ⇒ waarschuwing.`
- Categorie: spec
- Ernst: error
- specRef: `info§7.9#Derived_Coords`, `info§8.29#Enumerated_ShapeEnum`, `info§5.67.5#DataCharacteristic_HotspotChoice.Attr_coords`, `info§5.7.6#DataCharacteristic_AssociableHotspot.Attr_coords`, `info§7.4.2#DerivedCharacteristic_AreaMapEntry.Attr_coords`, `info§5.75.2#DataCharacteristic_Inside.Attr_coords`, `info§5.92.5#DataCharacteristic_MediaInteraction.Attr_coords`, `info§5.67.4#DataCharacteristic_HotspotChoice.Attr_shape`, `info§5.7.5#DataCharacteristic_AssociableHotspot.Attr_shape`, `info§7.4.1#DerivedCharacteristic_AreaMapEntry.Attr_shape`, `info§5.75.1#DataCharacteristic_Inside.Attr_shape`
- Bron: info-model
- **Correctie (tegenstrijdigheid):** Voor shape default zegt het Information Model dat er geen coördinaten gegeven horen te worden, maar coords is in de XSD verplicht en het patroon eist minstens drie waarden. Om XSD-geldig te blijven schrijft de editor bij default coords die het hele beeld beslaan (0,0,100%,100%) en negeert ze bij het lezen.

## PCI-03

**PCI heeft een module of interaction-modules.** Een portable custom interaction heeft óf het attribuut module, óf een qti-interaction-modules-kind (of beide).

- Context: qti-portable-custom-interaction
- Controle: `@module or qti-interaction-modules.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.106.2#DataCharacteristic_PortableCustomInteraction.Attr_module`, `info§5.106.3#DataAttribute_PortableCustomInteraction_qti-interaction-modules`, `info§5.77#Data_InteractionModules`
- Bron: info-model

## PCI-05

**Module van een PCI staat in de resolutieconfiguratie.** 'The value of the module attribute (or the qti-interaction-modules element) MUST be the name of an AMD module defined in the module resolution configuration' (impl §3.7.12.4). Alleen te controleren als de configuratie in het pakket staat; anders geen melding.

- Context: qti-portable-custom-interaction in een pakket
- Controle: `namen = ids van qti-interaction-module-kinderen ∪ sleutels van 'paths' in de resolutieconfiguratie (primary-configuration/secondary-configuration van qti-interaction-modules, of modules/module_resolution.js) voor zover die in het pakket staat en leesbaar is; @module ∉ namen ⇒ warning 'module-not-configured' (parameter: module). Geen configuratie te lezen ⇒ geen melding.`
- Categorie: spec
- Ernst: warning
- specRef: `impl§3.7.12.4#h.kcjqymxla265`, `info§5.106#Data_PortableCustomInteraction`
- Bron: impl

## SCOPE-01

**Gaps en hottexts alleen in hun eigen interactie.** qti-gap mag alleen binnen een qti-gap-match-interaction staan en qti-hottext alleen binnen een qti-hottext-interaction. De XSD staat ze in gewone lopende tekst toe. Een qti-hottext 'must not contain any nested interactions or other hottext areas' (info §6.15.3); ook genest via span is dat XSD-geldig (nagerekend met libxml2, 2026-12-11), dus deze regel vangt het, en NEST-01 vangt interacties.

- Context: qti-gap, qti-hottext
- Controle: `qti-gap ⇒ ancestor qti-gap-match-interaction; qti-hottext ⇒ ancestor qti-hottext-interaction; qti-hottext bevat geen qti-hottext.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.55#Data_Gap`, `info§5.65#Data_HotText`, `info§6.15.3#AbstractAttribute_FlowGroup_qti-hottext`
- Bron: info-model

## ID-01

**Identifiers van keuzes zijn uniek.** De identifier van een keuze, gap, hottext of hotspot mag niet gelijk zijn aan die van een andere keuze in dezelfde interactie of aan de identifier van een itemvariabele.

- Context: qti-simple-choice, qti-simple-associable-choice, qti-inline-choice, qti-gap, qti-gap-text, qti-gap-img, qti-hottext, qti-hotspot-choice, qti-associable-hotspot
- Controle: `identifier uniek binnen de interactie en ∉ { identifiers van response-, outcome-, template- en context-declaraties }.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.132.1#DataCharacteristic_SimpleChoice.Attr_identifier`
- Bron: info-model

## INC-01

**Een include volgt QTI: geen xpointer, alleen XML.** 'For the purposes of this specification, when using an XML binding, the xpointer mechanism defined by the XInclude specification MUST NOT be used. Also, all included fragments must be treated as parsed xml' (info §2.12). De XInclude-XSD staat xpointer en parse="text" wel toe, dus de XSD-validatie meldt ze niet. Een gelezen include met een van beide blijft verliesvrij staan (ADR 0013), met deze melding en Remove van het attribuut (ADR 0019, aanvulling 2026-12-05). De editor schrijft zelf nooit xpointer of parse.

- Context: xi:include in items, stimuli, tests, secties en fragmenten
- Controle: `xi:include met @xpointer ⇒ error 'xpointer' (parameter: href); xi:include met @parse = 'text' ⇒ error 'parse-text' (parameter: href). @parse = 'xml' of afwezig is goed.`
- Categorie: spec
- Ernst: error
- specRef: `info§2.12#Main2p12`, `info§6.4.23#AbstractAttribute_BlockGroup_include`
- Bron: info-model
- **Correctie (opmerking):** XSD-geldig (XInclude.xsd: xpointer optioneel, parse xml|text); alleen de QTI-spec verbiedt het. Fix: Remove van het attribuut; bij xpointer kan de include daarna naar een ander deel wijzen, dus de auteur kiest zelf of het fragmentbestand klopt.

## INC-02

**Ingevoegde inhoud klopt in de context van het document.** 'When including externally defined fragments the content of the fragment must satisfy the requirements of the specification in the context of the item in which it is being included. For example, interactions included from fragments must be correctly bound to response variables declared in the items' (info §2.12). ADR 0019 (aanvulling 2026-12-05, punt 6) besliste al hoe: Checkup controleert het document met de includes gevolgd.

- Context: xi:include in items, stimuli, toetsen en secties (ook in response- en outcome-regels)
- Controle: `Volg de includes met resolveIncludes (packages/qti-model/src/xinclude.ts) en voer de XSD-validatie en de overige catalogusregels uit op het gevolgde document. Een melding op een knoop die uit een fragment komt, wordt gemeld op het xi:include-element met de oorspronkelijke regel-id en severity, plus parameter fragment (href). Een include die niet te volgen is (onbekend bestand, kring, xpointer, parse=text) krijgt de melding van het model of INC-01, niet deze regel. Fragmenten zelf worden niet los gecontroleerd.`
- Categorie: spec
- Ernst: error
- specRef: `info§2.12#Main2p12`, `info§6.4.23#AbstractAttribute_BlockGroup_include`
- Bron: info-model, editor (ADR 0019)

## INC-03

**Een include in een sectie levert een sectiedeel.** Een fragment mag staan waar een sectionPart mag staan, en 'the instance of include is treated as if it was actually an instance of the root element of the fragment referred to by the href' (info §2.12). Een xi:include als kind van een sectie moet dus wijzen naar een bestand waarvan het root-element een sectiedeel is: qti-assessment-item-ref, qti-assessment-section of qti-assessment-section-ref (info §4.2.15). De spec zegt dit niet letterlijk; het volgt uit die twee zinnen (ADR 0058). De XSD kijkt niet in het ingevoegde bestand en INC-02 draait op het gevolgde document alleen de catalogusregels, niet de XSD; zonder deze regel ziet Checkup een verkeerd fragment niet. Geen automatische fix: de auteur kiest een ander bestand of haalt de include weg. Stil bij een include die niet te volgen is (geen of onbekende href: PKG-01 en het model; xpointer of parse="text": INC-01), bij een los document zonder pakket, en als de root van het bestand zelf een xi:include is (QTI zegt daar niets over; ADR 0058).

- Context: xi:include als kind van qti-assessment-section, in een toets of in een sectiebestand
- Controle: `bestand van href (relatief aan het document) gevonden ∧ root ∉ {qti-assessment-item-ref, qti-assessment-section, qti-assessment-section-ref} in de ASI-namespace ∧ root ≠ xi:include ⇒ error 'wrong-root' (parameters: href, root = lokale naam van het root-element).`
- Categorie: spec
- Ernst: error
- specRef: `info§2.12#Main2p12`, `info§4.2.15#RootAttribute_AssessmentSection_sectionPart`
- Bron: info-model, editor (ADR 0058)

## SHOW-01

**Zichtbaarheid hangt aan een passende variabele.** outcome-identifier van feedback verwijst naar een outcome-declaratie met base-type identifier en cardinality single of multiple; template-identifier van template-content en van keuzes verwijst naar een template-declaratie met base-type identifier en cardinality single of multiple.

- Context: qti-feedback-block, qti-feedback-inline, qti-modal-feedback (outcome-identifier); qti-template-block, qti-template-inline en alle keuzes met template-identifier
- Controle: `declaratie bestaat ∧ base-type = identifier ∧ cardinality ∈ {single, multiple}.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.49.1#DataCharacteristic_FeedbackBlock.Attr_outcome-identifier`, `info§5.145.1#DataCharacteristic_TemplateBlock.Attr_template-identifier`, `info§5.132.3#DataCharacteristic_SimpleChoice.Attr_template-identifier`
- Bron: info-model

## SHOW-02

**Geen interacties in feedback (niet-adaptief), template-content, rubric blocks, modal feedback en test feedback.** Feedback in een niet-adaptief item (adaptive niet true) en template-blocks/-inlines mogen geen interactie bevatten, direct of indirect. Ook rubric blocks ('must not contain interactions but may contain template blocks', info §5.120, §2.8.6), modal feedback ('must not contain any interactions', info §5.93) en test feedback ('must not contain an interaction object, either directly or indirectly', info §5.157) bevatten geen interactie; daar geldt geen uitzondering voor adaptieve items. De XSD laat interacties via div toe, dus de schemacontrole meldt ze niet.

- Context: qti-feedback-block, qti-feedback-inline, qti-template-block, qti-template-inline, qti-rubric-block (item en toets), qti-modal-feedback, qti-test-feedback
- Controle: `feedback: ancestor-item @adaptive != 'true' ⇒ geen nakomeling *-interaction; template-block/-inline: nooit een nakomeling *-interaction. qti-rubric-block ⇒ geen nakomeling *-interaction: variant 'interaction-in-rubric'; qti-modal-feedback ⇒ variant 'interaction-in-modal-feedback'; qti-test-feedback ⇒ variant 'interaction-in-test-feedback'.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.49#Data_FeedbackBlock`, `info§5.145#Data_TemplateBlock`, `info§5.120#Data_RubricBlock`, `info§2.8.6#Main2p8p6`, `info§5.93#Data_ModalFeedback`, `info§5.157#Data_TestFeedback`
- Bron: info-model

## PV-01

**Printed variable toont een outcome- of templatevariabele.** qti-printed-variable verwijst naar een gedeclareerde outcome- of templatevariabele, nooit naar een responsevariabele.

- Context: qti-printed-variable
- Controle: `@identifier ∈ outcome- ∪ template-declaraties (item) of testvariabelen (test).`
- Categorie: spec
- Ernst: error
- specRef: `info§7.30#Derived_PrintedVariable`
- Bron: info-model

## RP-01

**Geen toetsniveau-expressies in item-response-processing.** In de response processing van een item mogen qti-outcome-minimum, qti-outcome-maximum en qti-test-variables niet voorkomen; die werken alleen op toetsniveau.

- Context: qti-assessment-item/qti-response-processing (en alle nakomelingen).
- Controle: `geen nakomeling qti-outcome-minimum, qti-outcome-maximum of qti-test-variables.`
- Categorie: spec
- Ernst: error
- specRef: `bind-3.0.1#SchematronRules`, `info§2.11#Main2p11`
- Bron: schematron:RULE_SET_GENERAL_1

## RUBRIC-01

**Rubric blocks nesten niet.** Een qti-rubric-block mag geen ander qti-rubric-block bevatten, op welke diepte ook.

- Context: qti-rubric-block (item, sectie, toets).
- Controle: `geen nakomeling qti-rubric-block.`
- Categorie: spec
- Ernst: error
- specRef: `bind-3.0.1#SchematronRules`, `info§5.120#Data_RubricBlock`
- Bron: schematron:RULE_SET_RUBRICBLOCK

## RUBRIC-02

**Instructies zijn voor minstens één rol.** Voor de rubric block van een toets en een test part: 'You must include at least one of the following actors in the view attribute: author, candidate, proctor, scorer, testConstructor, tutor' (info §4.4.11, §5.159.11). De XSD maakt view verplicht, maar als xs:list zonder minLength, dus view="" is XSD-geldig (nagerekend met libxml2). Voor de rubric block van een item en een sectie herhaalt de spec die zin niet; view heeft daar multipliciteit [1] en 'The views in which the rubric block's content are to be shown' (info §5.120.2). Een lege lijst betekent dat niemand de inhoud ziet. Daar is het een warning: de spec verbiedt het niet met zoveel woorden.

- Context: qti-rubric-block (toets, test part, sectie, item)
- Controle: `normalize-space(@view) = '' ⇒ onder qti-assessment-test of qti-test-part: error 'no-view'; onder qti-assessment-section of in een item: warning 'no-view-nested'.`
- Categorie: spec
- Ernst: error
- specRef: `info§4.4.11#RootAttribute_AssessmentTest_qti-rubric-block`, `info§5.159.11#DataAttribute_TestPart_qti-rubric-block`, `info§5.160.1#DataCharacteristic_TestRubricBlock.Attr_view`, `info§5.120.2#DataCharacteristic_RubricBlock.Attr_view`
- Bron: info-model
- **Correctie (opmerking):** Fix: view = candidate (de gebruikelijke waarde). De editor schrijft view altijd met minstens één rol.

## OUTCOME-01

**mastery-value ligt tussen normal-minimum en normal-maximum; normal-maximum is positief.** Als mastery-value gezet is, mag die niet onder normal-minimum en niet boven normal-maximum liggen (voor zover die gezet zijn). Daarnaast: 'normal-maximum … must be a positive value' (info §4.5.7, impl §3.5). Het datatype is NonNegativeDouble, dus 0 is XSD-geldig: de spec spreekt zichzelf tegen. Daarom is normal-maximum = 0 een waarschuwing. Met 0 kan een score niet genormaliseerd worden.

- Context: qti-outcome-declaration
- Controle: `not(@mastery-value < @normal-minimum) and not(@mastery-value > @normal-maximum). @normal-maximum = 0 ⇒ warning 'maximum-not-positive' (item en toets).`
- Categorie: spec
- Ernst: error
- specRef: `info§4.5.9#RootCharacteristic_OutcomeDeclaration.Attr_mastery-value`, `bind-3.0.1#SchematronRules`, `info§4.5.7#RootCharacteristic_OutcomeDeclaration.Attr_normal-maximum`
- Bron: schematron:RULE_SET_SPECIFIC_CLASS_OUTCOMEDEC
- **Correctie (opmerking):** Een afwezige normal-minimum is geen 0: de XSD-default 0.0 bepaalt alleen geldigheid, de tekst (info§4.5.8) geeft geen default en noemt het minimum optioneel en mogelijk negatief. De schematron-assert not(@mastery-value < @normal-minimum) slaat zonder het attribuut niet aan. Zonder normal-minimum dus geen below-minimum-melding (lead, 2026-12-19).

## ARIA-01

**Geen role op source.** Het element source mag geen role-attribuut hebben.

- Context: source
- Controle: `count(@role) = 0.`
- Categorie: spec
- Ernst: error
- specRef: `bind-3.0.1#SchematronRules`
- Bron: schematron:RULE_SET_ARIA_ROLES_1

## ARIA-02

**Beperkte role op h1.** Een h1 mag alleen role heading, tab of presentation hebben (of geen role).

- Context: h1
- Controle: `not(@role) or @role = ('heading', 'tab', 'presentation').`
- Categorie: spec
- Ernst: error
- specRef: `bind-3.0.1#SchematronRules`
- Bron: schematron:RULE_SET_ARIA_ROLES_1
- **Correctie (opmerking):** De spec beperkt alleen h1, niet h2-h6. Wij breiden de regel niet uit; de editor kan voor h2-h6 wel dezelfde keuzes aanbieden (ontwerpkeuze).

## ARIA-03

**aria-valuemax niet kleiner dan aria-valuemin.** 'Authors MUST ensure the value of aria-valuemax is greater than or equal to the value of aria-valuemin' (info §5.2.31), en omgekeerd voor aria-valuemin (info §5.2.32). De XSD typeert beide als xs:decimal, maar vergelijkt ze niet. De editor biedt ze aan via Properties › Attributes (shared-dekking ARIABase).

- Context: elk element met aria-valuemin en aria-valuemax
- Controle: `@aria-valuemin en @aria-valuemax beide aanwezig ∧ number(@aria-valuemax) < number(@aria-valuemin) ⇒ error.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.2.31#DataCharacteristic_ARIABase.Attr_aria-valuemax`, `info§5.2.32#DataCharacteristic_ARIABase.Attr_aria-valuemin`
- Bron: info-model

## ARIA-04

**aria-checked='mixed' niet op radio, menuitemradio of switch.** 'The mixed value is not supported on radio, menuitemradio, switch or any element that inherits from these in the taxonomy, and user agents MUST treat a mixed value as equivalent to false for those roles' (info §5.2.16). De eis rust op de user agent; voor de auteur betekent het dat 'mixed' daar niet overkomt. Daarom is het een warning. De XSD staat 'mixed' op elk element toe.

- Context: elk element met aria-checked
- Controle: `@aria-checked = 'mixed' ∧ @role ∈ {radio, menuitemradio, switch} ⇒ warning. Andere rollen die in de ARIA-taxonomie van deze rollen erven, kent QTI niet als aparte rol; die worden niet gecontroleerd.`
- Categorie: spec
- Ernst: warning
- specRef: `info§5.2.16#DataCharacteristic_ARIABase.Attr_aria-checked`
- Bron: info-model
- **Correctie (opmerking):** Fix: aria-checked = false (de waarde waarmee de user agent 'mixed' toch al vervangt).

## Q-01

**Geen aanhalingstekens rond of in q.** 'Quotation punctuation (such as quotation marks) that is quoting the contents of the tag must not appear immediately before, after, or inside q tags; they will be inserted into the rendering by the user agent' (info §5.111). De XSD kan tekst rond een element niet controleren. Het is een warning, omdat de controle op tekens werkt: een apostrof of aanhalingsteken dat niet citeert, is niet te onderscheiden. De andere twee zinnen van §5.111 (de inhoud moet een citaat zijn; geen q voor ironie) zijn inhoudelijk en niet te controleren.

- Context: q
- Controle: `Het laatste teken van de tekst direct vóór q, het eerste teken direct ná q, of het eerste of laatste teken binnen q is een aanhalingsteken (" “ ” „ ‘ ’ ‚ « » ‹ ›) ⇒ warning.`
- Categorie: spec
- Ernst: warning
- specRef: `info§5.111#Data_Q`
- Bron: info-model
- **Correctie (opmerking):** Fix: de aanhalingstekens rond of in q weghalen.

## PCI-01

**Contextvariabele van een PCI bestaat.** Een qti-context-variable in een PCI verwijst naar QTI_CONTEXT of naar een qti-context-declaration van het item.

- Context: qti-portable-custom-interaction/qti-context-variable
- Controle: `@identifier = 'QTI_CONTEXT' or @identifier = //qti-assessment-item/qti-context-declaration/@identifier.`
- Categorie: spec
- Ernst: error
- specRef: `bind-3.0.1#SchematronRules`, `info§4.1.10#RootAttribute_AssessmentItem_qti-context-declaration`, `info§5.34#Data_ContextDeclaration`
- Bron: schematron:RULE_SET_INTERACTION_20B

## PCI-02

**Templatevariabele van een PCI bestaat.** Een qti-template-variable in een PCI verwijst via template-identifier naar een qti-template-declaration van het item.

- Context: qti-portable-custom-interaction/qti-template-variable
- Controle: `@template-identifier = //qti-assessment-item/qti-template-declaration/@identifier.`
- Categorie: spec
- Ernst: error
- specRef: `bind-3.0.1#SchematronRules`, `info§7.38#Derived_TemplateUniqueIDRef`
- Bron: schematron:RULE_SET_INTERACTION_20B
- **Correctie (attribuutnaam):** De bronregel test @templateIdentifier; dat attribuut bestaat niet (het heet template-identifier), waardoor elke PCI met een qti-template-variable faalt.

## LABEL-01

**label vraagt tool-name en tool-version.** Gebruikt een item het label-attribuut van de inhoudselementen (BaseSequence*, BasePromptInteraction, ItemBody), dan moeten tool-name en tool-version op qti-assessment-item gezet zijn. Niet bedoeld: het label van qti-assessment-item en qti-assessment-stimulus zelf (leesbare naam), van qti-digital-material (ItemFileInfo: beschrijving van het bestand) en van qti-printed-variable (tooltip); die hebben elk een eigen definitie zonder deze eis. Ook niet: label op track; daar is het de zichtbare naam van het tekstspoor in de ondertitelkeuze (impl §3.7.9.3), niet een auteurslabel (ADR 0024).

- Context: qti-item-body en zijn nakomelingen met @label, behalve qti-printed-variable en track; qti-digital-material valt erbuiten
- Controle: `//qti-item-body/descendant-or-self::*[@label][not(self::qti-printed-variable or self::track)] ⇒ /qti-assessment-item/@tool-name and /qti-assessment-item/@tool-version.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.20.5#DataCharacteristic_BaseSequenceXBase.Attr_label`, `info§5.17.5#DataCharacteristic_BaseSequenceEmpty.Attr_label`, `impl§3.7.9.3#audio-and-video-tracks`
- Bron: info-model, impl

## DECL-01

**Variabele-identifiers zijn uniek en niet gereserveerd.** Alle variabelen van een item (context-, response-, outcome- en templatedeclaraties) delen één naamruimte: een identifier komt maar één keer voor. De namen completionStatus, numAttempts en duration zijn gereserveerd voor ingebouwde variabelen, en QTI_CONTEXT voor de ingebouwde contextvariabele.

- Context: qti-context-declaration, qti-response-declaration, qti-outcome-declaration, qti-template-declaration
- Controle: `identifiers onderling uniek; ∉ {completionStatus, numAttempts, duration, QTI_CONTEXT}.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.115.1#DataCharacteristic_ResponseDeclaration.Attr_identifier`, `info§5.34#Data_ContextDeclaration`
- Bron: info-model

## DECL-02

**Base-type hoort bij de cardinality.** Een variabele met cardinality single, multiple of ordered heeft een base-type; een variabele met cardinality record heeft er geen.

- Context: alle vier soorten declaraties
- Controle: `@cardinality = 'record' ⇔ not(@base-type).`
- Categorie: spec
- Ernst: error
- specRef: `info§5.115.3#DataCharacteristic_ResponseDeclaration.Attr_base-type`
- Bron: info-model

## DECL-03

**Expressies verwijzen naar een gedeclareerde variabele.** Een expressie leest alleen variabelen die gedeclareerd zijn of ingebouwd zijn: 'All variables must be declared except for the built-in session variables' (info §2.2.2). qti-variable en qti-default verwijzen naar een context-, response-, outcome- of templatedeclaratie van het item, of naar een ingebouwde variabele (completionStatus, numAttempts, duration, QTI_CONTEXT). qti-correct, qti-map-response en qti-map-response-point verwijzen naar een response-declaratie; qti-map-response vereist daarin een qti-mapping en qti-map-response-point een qti-area-mapping ('the associated mapping, which must have been declared', info §7.22). In een toets: een identifier zonder punt in qti-variable of qti-default verwijst naar een context- of outcomedeclaratie van de toets, naar duration of naar QTI_CONTEXT (info §2.2.2.1); een identifier met een punt (itemref.VAR, itemref.n.VAR, ook bij qti-correct) valt onder TEST-07 en wordt hier niet gecontroleerd. Andere verwijzingen hebben al een eigen regel en worden hier niet nog eens gemeld: response-identifier (BIND-01), outcome-identifier en template-identifier op inhoud (SHOW-01), qti-printed-variable (PV-01), qti-set-outcome-value en qti-lookup-outcome-value (RP-02), template-regels (TPL-01), variabelen in operatorattributen (TPL-02), PCI (PCI-01, PCI-02).

- Context: qti-variable, qti-default, qti-correct, qti-map-response, qti-map-response-point in qti-template-processing, qti-template-constraint, qti-response-processing (incl. fragmenten), qti-outcome-processing, qti-pre-condition en qti-branch-rule
- Controle: `item: @identifier ∈ declaraties ∪ {completionStatus, numAttempts, duration, QTI_CONTEXT} (qti-variable, qti-default) ⇒ anders 'undeclared'; qti-correct/qti-map-response/qti-map-response-point: @identifier ∈ response-declaraties ⇒ anders 'undeclared' of 'not-a-response' (wel gedeclareerd, andere soort); qti-map-response ⇒ declaratie heeft qti-mapping, qti-map-response-point ⇒ qti-area-mapping, anders 'no-mapping'. toets: identifier zonder '.' ∈ toetsdeclaraties ∪ {duration, QTI_CONTEXT}, anders 'undeclared'. Parameters: identifier, element.`
- Categorie: spec
- Ernst: error
- specRef: `info§2.2.2#Variables`, `info§7.47.1#DerivedCharacteristic_Variable.Attr_identifier`, `info§7.12.1#DerivedCharacteristic_Default.Attr_identifier`, `info§7.10.1#DerivedCharacteristic_Correct.Attr_identifier`, `info§7.22.1#DerivedCharacteristic_MapResponse.Attr_identifier`, `info§2.11.1.6#ExpMapResponsePoint`
- Bron: info-model

## DECL-04

**Variabele wordt nergens gebruikt.** 'Outcome variables are only relevant within the parent Item and so every declared variable must be referenced in the corresponding outcomes processing' (info §4.1.12); hetzelfde voor templatevariabelen en template processing (info §4.1.13). In een item is 'outcomes processing' de response processing. De XSD dwingt dit niet af. Warning in plaats van error: een ongebruikte variabele houdt alleen haar default en breekt niets; in het officiële corpus hebben 120 outcome-declaraties in 314 items geen verwijzing in de response processing, waarvan 108 SCORE, MAXSCORE of FEEDBACK*. Uitgezonderd, om één oorzaak één melding te houden en om bekende praktijk niet te bestraffen: SCORE (AUTH-05 meldt SCORE zonder berekening), outcomes die elders in het item gelezen worden (feedback, printed variable, template-content: dan melden FB-01, AUTH-06 of SHOW-01 wat ontbreekt), outcomes met external-scored (de waarde komt van buiten, info §4.5.10) en MAXSCORE. Die laatste uitzondering is een eigen keuze: de spec noemt MAXSCORE nergens als uitzondering, maar de officiële voorbeelden declareren hem vaak zonder hem te zetten.

- Context: qti-outcome-declaration en qti-template-declaration in qti-assessment-item
- Controle: `outcome: identifier ∉ {SCORE, MAXSCORE}, geen @external-scored, en de identifier komt nergens in het item voor buiten de declaratie (geen qti-variable/@identifier, qti-set-outcome-value/@identifier, qti-lookup-outcome-value/@identifier, outcome-identifier, qti-printed-variable/@identifier, template-identifier, variabeleverwijzing in een attribuut of {X} in een patroon), ⇒ warning 'unused-outcome' (parameter: identifier). Verwijzen telt in de hele response processing, ook lezen (qti-variable) en niet alleen zetten. Bij qti-response-processing/@template tellen daarnaast de outcomes waarnaar het standaardtemplate verwijst als gebruikt: match_correct, map_response en map_response_point en CC2_match verwijzen naar SCORE; CC2_map_response naar SCORE, MAXSCORE en FEEDBACK; CC2_match_basic naar SCORE, MAXSCORE en FEEDBACKBASIC (spec/rptemplates). Een onbekend template (een andere URI) ⇒ geen 'unused-outcome' voor dat item, want wat het template leest is onbekend. template: identifier komt niet voor in qti-template-processing (zelfde soorten verwijzingen) ⇒ warning 'unused-template' (parameter: identifier). Ook als de variabele wel in de item body staat (template-block, template-inline, printed variable, template-identifier): info §4.1.13 eist een verwijzing in template processing, en zonder die verwijzing houdt de variabele altijd haar default. De melding zegt dat.`
- Categorie: spec
- Ernst: warning
- specRef: `info§4.1.12#RootAttribute_AssessmentItem_qti-outcome-declaration`, `info§4.1.13#RootAttribute_AssessmentItem_qti-template-declaration`, `info§4.5#Root_OutcomeDeclaration`, `info§5.151#Data_TemplateDeclaration`
- Bron: info-model
- **Correctie (opmerking):** Fix: Remove declaration, alleen als de identifier ook niet in een toets van het pakket voorkomt (ITEM.X of test-variables); anders alleen de melding. Een toets kan een outcome van het item lezen; het item kan dat niet zien.

## VAL-01

**Waarden passen bij de declaratie.** De qti-value's in qti-correct-response en qti-default-value moeten geldige waarden van het base-type zijn; bij single precies één waarde; de volgorde telt alleen bij ordered. Bij record heeft elke qti-value een field-identifier en een base-type; buiten record horen die attributen er niet.

- Context: qti-correct-response, qti-default-value (in alle declaraties)
- Controle: `lexicale vorm per base-type (identifier = NCName, pair/directedPair = twee identifiers, point = twee gehele getallen, boolean = true/false, …); single ⇒ count(qti-value) = 1; record ⇔ @field-identifier en @base-type op elke qti-value.`
- Categorie: spec
- Ernst: error
- specRef: `info§7.46#Derived_Value`, `info§5.35#Data_CorrectResponse`, `info§8.13#Enumerated_BaseTypeEnum`, `info§5.115.3#DataCharacteristic_ResponseDeclaration.Attr_base-type`, `info§7.46.2#DerivedCharacteristic_Value.Attr_base-type`
- Bron: info-model

## MAP-01

**Mapping en area-mapping passen bij het base-type.** qti-area-mapping mag alleen in een declaratie met base-type point. qti-mapping is niet bedoeld voor base-type file of duration en, door de onnauwkeurigheid van vergelijken, af te raden voor float. Elke map-key moet een geldige waarde van het base-type zijn en mag niet dubbel voorkomen.

- Context: qti-mapping, qti-area-mapping, qti-map-entry
- Controle: `qti-area-mapping ⇒ ../@base-type = 'point'; qti-mapping ⇒ ../@base-type ∉ {file, duration} (float ⇒ waarschuwing); map-key's uniek (bij case-sensitive=false hoofdletterongevoelig).`
- Categorie: spec
- Ernst: error
- specRef: `info§5.88#Data_Mapping`, `info§5.115#Data_ResponseDeclaration`
- Bron: info-model

## RP-02

**Regels schrijven naar een passende variabele.** qti-set-outcome-value en qti-lookup-outcome-value schrijven naar een gedeclareerde outcomevariabele; de expressie heeft hetzelfde base-type en dezelfde cardinality als die variabele (geen automatische omzetting tussen integer en float). qti-lookup-outcome-value vereist dat de outcome een lookup table heeft; bij een match table moet de expressie integer zijn, bij een interpolation table integer, float of duration.

- Context: qti-set-outcome-value, qti-lookup-outcome-value
- Controle: `@identifier ∈ outcome-declaraties; type(expressie) = type(outcome); lookup ⇒ outcome heeft qti-match-table of qti-interpolation-table.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.130#Data_SetValue`, `info§5.87#Data_LookupOutcomeValue`
- Bron: info-model

## RP-03

**Voorwaarden zijn boolean.** De expressie in een response-, outcome- of template-if/else-if, in qti-template-constraint, in pre-conditions en in branch rules is een enkele boolean.

- Context: qti-response-if, qti-response-else-if, qti-outcome-if, qti-outcome-else-if, qti-template-if, qti-template-else-if, qti-template-constraint, qti-pre-condition, qti-branch-rule
- Controle: `effectief base-type = boolean, cardinality = single.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.117#Data_ResponseIf`, `info§5.150#Data_TemplateConstraint`
- Bron: info-model

## EXPR-01

**Operanden van expressies hebben het juiste type.** Elke operator stelt eisen aan base-type en cardinality van zijn operanden (zie de tabel in de spec-brief van stap 4). Een expressie die daar niet aan voldoet is ongeldig, ook al laat de XSD elke expressie toe.

- Context: alle 64 expressies (content set set-11) en qti-sum (set-18)
- Controle: `statische typecontrole per operator volgens info §2.11.`
- Categorie: spec
- Ernst: error
- specRef: `info§2.11#Main2p11`, `info§5.94#Data_NumericLogic1toMany`, `info§5.85#Data_LogicPair`
- Bron: info-model

## EXPR-02

**Toetsexpressies alleen in outcome processing.** qti-number-correct, -incorrect, -presented, -responded, -selected, qti-outcome-minimum, qti-outcome-maximum en qti-test-variables mogen alleen in outcome processing van een toets voorkomen, niet in response of template processing.

- Context: qti-response-processing, qti-template-processing, qti-template-default, qti-pre-condition, qti-branch-rule
- Controle: `geen van deze elementen als nakomeling.`
- Categorie: spec
- Ernst: error
- specRef: `info§2.11#Main2p11`, `info§7.27#Derived_Number`, `info§5.102#Data_OutcomeProcessing`
- Bron: info-model, schematron:RULE_SET_GENERAL_1
- **Correctie (opmerking):** Uitbreiding van RP-01: de Schematron controleert alleen drie van de acht, en alleen in item-RP.

## EXPR-03

**Vergelijken van floats en durations.** qti-match, qti-member, qti-contains en qti-delete horen niet op float-waarden (waarschuwing) en mogen niet op duration (fout). Voor getallen is qti-equal of qti-equal-rounded bedoeld, voor tijdsduren qti-duration-lt/-gte. Dat geldt ook voor de standaardtemplates die een qti-match zijn (match_correct, CC2_match, CC2_match_basic): met een RESPONSE van base-type float geven ze dezelfde waarschuwing, want een berekende sleutel met afrondingsstaart (1.05 × 3 = 3.1500000000000004) scoort dan 0 voor het goede antwoord. De editor schrijft voor float de vorm afgerond (ADR 0029 §2d).

- Context: qti-match, qti-member, qti-contains, qti-delete; qti-response-processing/@template
- Controle: `base-type operanden = duration ⇒ fout; = float ⇒ waarschuwing. template ∈ {match_correct, CC2_match, CC2_match_basic} ∧ RESPONSE base-type float ⇒ waarschuwing (operator qti-match); duration ⇒ fout.`
- Categorie: spec
- Ernst: error
- specRef: `info§2.11#Main2p11`, `info§5.85#Data_LogicPair`, `info§2.5.1#RPTemplate`
- Bron: info-model, ontwerp 6 (ADR 0029 §2d)

## RPT-01

**Standaardtemplate vraagt de vaste namen.** Een item dat een standaard-RP-template gebruikt, heeft een response-declaratie RESPONSE en een outcome SCORE (float, single). match_correct vraagt een correct-response op RESPONSE; map_response een mapping; map_response_point base-type point met een area-mapping. Een template werkt dus maar voor één interactie.

- Context: qti-response-processing met @template
- Controle: `template ∈ {match_correct, map_response, map_response_point, CC2_*} ⇒ RESPONSE en SCORE(float, single) gedeclareerd + de eis per template.`
- Categorie: spec
- Ernst: error
- specRef: `info§2.5.1#RPTemplate`, `info§4.6.1#RootCharacteristic_ResponseProcessing.Attr_template`
- Bron: info-model

## RPT-02

**Template én eigen regels.** Als qti-response-processing zowel een template-attribuut als eigen regels bevat, gelden de eigen regels. De editor moet dit niet zo opslaan zonder dat de auteur het weet.

- Context: qti-response-processing
- Controle: `@template and * ⇒ waarschuwing.`
- Categorie: spec
- Ernst: warning
- specRef: `info§4.6#Root_ResponseProcessing`
- Bron: info-model

## TPL-01

**Templateregels schrijven naar de juiste soort variabele.** qti-set-template-value schrijft naar een templatevariabele, qti-set-correct-response naar een responsevariabele, qti-set-default-value naar een response- of outcomevariabele; het type van de expressie past bij die variabele. qti-template-default (op toetsniveau) wijst naar een templatevariabele van het item.

- Context: qti-set-template-value, qti-set-correct-response, qti-set-default-value, qti-template-default
- Controle: `doelvariabele bestaat, is van de juiste soort en heeft hetzelfde base-type en dezelfde cardinality als de expressie.`
- Categorie: spec
- Ernst: error
- specRef: `info§6.50#Abstract_TemplateRuleGroup`, `info§5.152#Data_TemplateDefault`, `info§5.130#Data_SetValue`
- Bron: info-model

## TPL-02

**Variabelereferentie in operatorattributen.** Attributen die een getal of variabelenaam accepteren (bijv. min/max van qti-random-integer, figures, n van qti-index, number-repeats, min/max van qti-any-n) moeten, als er een naam staat, verwijzen naar een template- of outcomevariabele met het passende base-type en single cardinality. Bij string-attributen (pattern van qti-pattern-match) staat de naam tussen accolades: {naam}.

- Context: operatorattributen van type IntegerOrVariableRef, FloatOrVariableRef, StringOrVariableRef
- Controle: `naam ⇒ variabele bestaat, single, base-type integer/float/string volgens het attribuut.`
- Categorie: spec
- Ernst: error
- specRef: `info§2.7#Main2p7`, `info§5.47.2#DataCharacteristic_EqualRounded.Attr_figures`
- Bron: info-model

## TPL-03

**Template-constraint alleen direct in template processing.** qti-template-constraint staat alleen als direct kind van qti-template-processing: 'A qti-template-constraint may occur anywhere as a child of qti-template-processing. It may not be used as a child of any other element' (info §5.150). De XSD staat hem ook toe in qti-template-if, qti-template-else-if en qti-template-else (TemplateIfDType, TemplateElseDType); de spec is hier strenger. Een ingelezen geneste constraint blijft verliesvrij staan (ADR 0013) en krijgt deze melding; de editor zet zelf nooit een constraint in een tak (spec-brief stap 6 §4).

- Context: qti-template-constraint in qti-template-processing van een item
- Controle: `voor elke qti-template-constraint c: parent(c) ≠ qti-template-processing ⇒ error 'nested' op c (parameter: parent = lokale naam van de ouder).`
- Categorie: spec
- Ernst: error
- specRef: `info§5.150#Data_TemplateConstraint`
- Bron: info-model
- **Correctie (opmerking):** XSD-geldig (nagerekend met libxml2: constraint in qti-template-if is geldig); alleen de spec verbiedt het. Herstel door de auteur: de constraint naar het topniveau verplaatsen, direct na de buitenste qti-template-condition.

## TPL-04

**Templateregels lezen alleen templatevariabelen.** Een expressie in template processing leest alleen de waarden van templatevariabelen: 'An expression used in a qti-template-rule must not refer to the value of a response variable or outcome variable. It may only refer to the values of the template variables' (info §6.50). Dat geldt voor de voorwaarden van qti-template-if/-else-if, de expressie van qti-template-constraint en van qti-set-template-value, qti-set-correct-response en qti-set-default-value. qti-variable met een response-, outcome- of contextvariabele (ook QTI_CONTEXT) of een ingebouwde variabele (completionStatus, numAttempts, duration) is dus fout, net als qti-map-response en qti-map-response-point (die lezen de waarde van een response). Hetzelfde geldt voor een verwijzing in een attribuut van het type IntegerOrVariableRef, FloatOrVariableRef of StringOrVariableRef (bijv. qti-random-integer/@max="SCORE", {X} in qti-pattern-match/@pattern): die wordt 'replaced with the value of a template or outcome variable' (info §9.3.1, §9.3.3, §9.3.4), en in template processing is alleen een templatevariabele toegestaan (aanvulling 2026-12-11). De XSD dwingt dit niet af. Niet gemeld: qti-correct en qti-default; die lezen de sleutel of de default van een variabele, niet 'the value', en de spec zegt daar niets over (open punt, spec-brief stap 6 §4). Een niet-gedeclareerde identifier meldt DECL-03, niet deze regel (één oorzaak, één melding).

- Context: qti-variable, qti-map-response, qti-map-response-point en variabeleverwijzingen in attributen (*OrVariableRef) binnen qti-template-processing van een item (ook in qti-template-condition en qti-template-constraint)
- Controle: `voor elke qti-variable in qti-template-processing: identifier is een qti-template-declaration ⇒ goed; is een response-, outcome- of context-declaratie of ingebouwde variabele (completionStatus, numAttempts, duration, QTI_CONTEXT) ⇒ error 'not-a-template-variable' (parameters: identifier, kind = response | outcome | context | builtin); niet gedeclareerd ⇒ niets (DECL-03). qti-map-response/qti-map-response-point in qti-template-processing ⇒ error 'not-a-template-variable' met kind = response. Attribuutverwijzingen: dezelfde attributen als TPL-02 (qti-random-integer min/max/step, qti-random-float min/max, qti-any-n min/max, qti-equal-rounded/qti-round-to figures, qti-index n, qti-repeat number-repeats) en elke {X} in qti-pattern-match/@pattern, binnen qti-template-processing: waarde is geen getal en verwijst naar een response-, outcome- of context-declaratie of ingebouwde variabele ⇒ error 'not-a-template-variable' (parameters: identifier, kind) met attribute = het attribuut; niet gedeclareerd ⇒ niets (TPL-02 meldt dat).`
- Categorie: spec
- Ernst: error
- specRef: `info§6.50#Abstract_TemplateRuleGroup`, `info§9.3.3#Union_IntegerOrVariableRef`, `info§9.3.1#Union_FloatOrVariableRef`, `info§9.3.4#Union_StringOrVariableRef`, `info§5.156#Data_TemplateProcessing`
- Bron: info-model
- **Correctie (opmerking):** Nagelopen in het officiële corpus: 20 items met template processing, geen enkele verwijzing naar een niet-templatevariabele (ook niet in attributen, nagerekend 2026-12-11); error is dus niet te streng. De editor weigert zulke verwijzingen al bij het typen (templateFormulaViolations in rp/template-rules.ts, plak 2 van ADR 0045); de regel vangt binnengekomen bestanden. Die helper meldt ook qti-correct/qti-default als advies; de regel niet.

## TPL-05

**Parameter met REF krijgt een uri-variabele.** Een param-waarde die de naam is van een templatevariabele met param-variable=true wordt vervangen door de waarde van die variabele. 'If the valuetype is REF the template variable must be of base-type uri' en 'Values of base-type file cannot be used in parameter expansion' (info §7.29.2).

- Context: param (in object) met @value gelijk aan de identifier van een qti-template-declaration met @param-variable = true
- Controle: `@valuetype = 'REF' ∧ base-type(declaratie) ≠ uri ⇒ error 'ref-not-uri'; base-type(declaratie) = file ⇒ error 'file-in-param' (parameter: variabele).`
- Categorie: spec
- Ernst: error
- specRef: `info§7.29.2#DerivedCharacteristic_Param.Attr_value`
- Bron: info-model

## FB-01

**Feedback is te zien.** Feedback die aan een outcome hangt waaraan in de response processing nooit een waarde wordt toegekend, of aan een identifier die nooit wordt gezet, verschijnt nooit (show) of altijd (hide). De editor waarschuwt.

- Context: qti-modal-feedback, qti-feedback-block, qti-feedback-inline, qti-test-feedback
- Controle: `er bestaat een set-outcome-value/lookup-outcome-value op outcome-identifier die identifier kan opleveren (statische benadering). Tijdens de preview meldt de engine hetzelfde dynamisch (signaal feedback-not-shown) voor feedback die na de gedane pogingen niet zichtbaar werd.`
- Categorie: spec
- Ernst: warning
- specRef: `info§5.93#Data_ModalFeedback`, `info§5.49#Data_FeedbackBlock`, `info§5.52#Data_FeedbackInline`, `info§5.157#Data_TestFeedback`
- Bron: info-model

## ADAPT-01

**Adaptief item zet completionStatus.** Een adaptief item (adaptive=true) hoort de ingebouwde outcome completionStatus op completed te zetten zodra de cyclus klaar is; anders bepaalt alleen de delivery engine wanneer het stopt.

- Context: qti-assessment-item[@adaptive='true']
- Controle: `de response processing bevat een set-outcome-value op completionStatus met waarde completed.`
- Categorie: spec
- Ernst: warning
- specRef: `info§2.2.1#Lifecycle`, `info§4.1.7#RootCharacteristic_AssessmentItem.Attr_adaptive`
- Bron: info-model

## CAT-01

**data-catalog-idref wijst naar een catalog.** data-catalog-idref wijst naar het id van een qti-catalog in hetzelfde item (of dezelfde stimulus), niet naar een willekeurig element.

- Context: elk element met @data-catalog-idref
- Controle: `//qti-catalog[@id = current()/@data-catalog-idref] bestaat.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.20.8#DataCharacteristic_BaseSequenceXBase.Attr_data-catalog-idref`, `info§5.28#Data_Catalog`
- Bron: info-model

## CAT-02

**Eén kaart per support, één default per kaart.** Binnen één catalog komt elke support maar op één qti-card voor. Binnen een kaart heeft hoogstens één qti-card-entry default="true".

- Context: qti-catalog, qti-card
- Controle: `support-waarden uniek per catalog; count(qti-card-entry[@default='true']) ≤ 1.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.26.1#DataCharacteristic_Card.Attr_support`, `info§5.27.2#DataCharacteristic_CardEntry.Attr_default`
- Bron: info-model

## CAT-03

**Bestanden van een kaart staan in het pakket.** qti-file-href op kaarten en companion materials, en qti-resource-icon, verwijzen naar bestanden die in het contentpakket zitten.

- Context: qti-file-href, qti-resource-icon
- Controle: `relatieve href ⇒ bestand in het pakket (bij een los item: waarschuwing).`
- Categorie: spec
- Ernst: error
- specRef: `info§5.26#Data_Card`, `info§5.80#Data_ItemFileInfo`
- Bron: info-model

## CAT-04

**Kaart zonder inhoud.** Een kaart "contains dormant HTML content or a resource reference for a specific support" (info §5.26); een card entry is "a content container" die een eigen resource levert (info §5.27). De XSD laat een lege qti-card en een lege qti-card-entry toe (qti-html-content en qti-file-href zijn beide optioneel), maar dan heeft de kandidaat met die support niets. Warning: in strijd met de klassebeschrijving, niet met de XSD. Een catalog zonder kaart is al een XSD-fout (CatalogDType: qti-card minOccurs 1); een qti-file-href naar een ontbrekend bestand valt onder CAT-03.

- Context: qti-card, qti-card-entry
- Controle: `inhoud(x) = x heeft een qti-file-href met niet-lege waarde, of een qti-html-content met een element of niet-witruimte-tekst. qti-card zonder qti-card-entry en zonder inhoud ⇒ warning "empty-card" (parameters: catalog-id, support); qti-card-entry zonder inhoud ⇒ warning "empty-entry" (parameters: catalog-id, support, en xml:lang of data-*-onderscheid indien aanwezig).`
- Categorie: spec
- Ernst: warning
- specRef: `info§5.26#Data_Card`, `info§5.27#Data_CardEntry`
- Bron: info-model, frontend-a11y-check

## SSML-01

**data-ssml bevat geldige JSON volgens het data-ssml-model.** De waarde van data-ssml is een JSON-object met hoogstens de sleutels break, phoneme, prosody, say-as en sub, elk met de velden uit het data-ssml-model (o.a. sub.alias verplicht, phoneme.alphabet ipa of x-sampa).

- Context: elk element met @data-ssml
- Controle: `JSON.parse slaagt en het object voldoet aan het JSON-schema van de data-ssml-specificatie.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.20.10#DataCharacteristic_BaseSequenceXBase.Attr_data-ssml`
- Bron: info-model, data-ssml 1.0

## TTS-01

**Voorleesinstelling spreekt die van een voorouder tegen.** "Sub-elements should NOT contradict higher-level elements on whether the content should be read or not read out loud" (info §5.20.9, gelijk in §5.15.10–§5.21.9). Elke waarde van data-qti-suppress-tts zet voorlezen uit voor een soort lezer (info §8.34): computer-read-aloud, screen-reader, of all (beide). Een waarde om voorlezen weer aan te zetten bestaat niet. Lezing (de spec definieert "contradict" niet voor deze deelwaarden): onderdrukking erft; een nakomeling spreekt tegen als zijn waarde niet alle lezers dekt die een voorouder al onderdrukt, want dan suggereert hij dat die lezer de inhoud wel voorleest. Een nakomeling die meer onderdrukt (screen-reader onder computer-read-aloud wordt samen all; all onder één lezer) is een verfijning, geen tegenspraak. Warning: should NOT.

- Context: elementen met data-qti-suppress-tts in qti-assessment-item en qti-assessment-stimulus
- Controle: `lezers(all) = {computer-read-aloud, screen-reader}, lezers(v) = {v} anders. A = vereniging van lezers(v) over alle voorouders met een bekende waarde. Element met bekende waarde v en A ⊄ lezers(v) ⇒ warning "conflict" op het element, attribuut data-qti-suppress-tts (parameters: value = v, ancestor-value = A als waarde: all als A beide bevat). Onbekende waarden: niet beoordeeld (XSD). Een element zonder attribuut erft en geeft geen melding. Per document; een stimulus erft niets van het item.`
- Categorie: spec
- Ernst: warning
- specRef: `info§5.20.9#DataCharacteristic_BaseSequenceXBase.Attr_data-qti-suppress-tts`, `info§8.34#Enumerated_SuppressTTSEnum`
- Bron: info-model, editor (ADR 0043, 0048)

## OUT-01

**Vaste outcome-namen hebben een vast type.** Wordt een outcome SCORE of MAXSCORE genoemd, dan is die float; PASSED is boolean. De namen zelf zijn een aanbeveling, het type bij die namen een eis.

- Context: qti-outcome-declaration met identifier SCORE, MAXSCORE of PASSED
- Controle: `SCORE/MAXSCORE ⇒ base-type float; PASSED ⇒ base-type boolean (cardinality single).`
- Categorie: spec
- Ernst: error
- specRef: `info§2.2.2#Variables`, `info§4.5#Root_OutcomeDeclaration`, `info§4.5.3#RootCharacteristic_OutcomeDeclaration.Attr_base-type`
- Bron: info-model
- **Correctie (opmerking):** Officiële voorbeelden declareren SCORE soms als integer. Blijft een fout (MUST in info §2.2.2.3); bij import biedt de editor aan het type naar float om te zetten en controleert dan de regels die SCORE zetten (integer-expressies vragen qti-integer-to-float).

## BIND-04

**Eén interactie per responsevariabele.** Een responsevariabele hoort bij precies één interactie; twee interacties met dezelfde response-identifier zijn niet toegestaan. Een responsevariabele zonder interactie is wel toegestaan (bijv. string-identifier) maar verdient een waarschuwing als hij nergens wordt gebruikt.

- Context: alle interacties, qti-response-declaration
- Controle: `response-identifiers van interacties onderling uniek.`
- Categorie: spec
- Ernst: error
- specRef: `info§2.2.2#Variables`, `info§5.115#Data_ResponseDeclaration`
- Bron: info-model

## BIND-05

**Velden van een record-antwoord bij tekstinvoer.** Een text-entry of extended-text-interactie met een response van record cardinality levert de velden stringValue (string), floatValue (float), integerValue, leftDigits, rightDigits, ndp, nsf en exponent (alle integer) (info §2.4.2.2). §5.48 en §5.162 noemen 'stringValue, floatValue, etc.' en verwijzen daarmee naar die lijst. Lezing van de spec-analist: de lijst in §2.4.2.2 is volledig. Omdat de klassebeschrijving 'etc.' zegt, is een ander veld een waarschuwing en geen error.

- Context: qti-value[@field-identifier] in qti-correct-response en qti-default-value van een record-responsedeclaratie die aan qti-text-entry-interaction of qti-extended-text-interaction gekoppeld is; qti-field-value/@field-identifier in de response processing op zo'n variabele
- Controle: `field-identifier ∉ {stringValue, floatValue, integerValue, leftDigits, rightDigits, ndp, nsf, exponent} ⇒ warning 'unknown-field'; base-type van de qti-value past niet bij het veld ⇒ warning 'field-type'.`
- Categorie: spec
- Ernst: warning
- specRef: `info§2.4.2.2#TextIng`, `info§5.48#Data_ExtendedTextInteraction`, `info§5.162#Data_TextEntryInteraction`
- Bron: info-model

## TIME-01

**duration alleen in tijdsafhankelijke items.** De ingebouwde variabele duration van een item mag alleen in expressies worden gebruikt als het item time-dependent="true" heeft.

- Context: qti-variable[@identifier='duration'] in items; ITEM.duration in outcome processing
- Controle: `verwijzing naar duration ⇒ item @time-dependent = 'true'.`
- Categorie: spec
- Ernst: error
- specRef: `info§2.2.2#Variables`, `info§4.1.8#RootCharacteristic_AssessmentItem.Attr_time-dependent`
- Bron: info-model

## TEST-01

**Pre-conditions en branch rules alleen bij lineair.** Pre-conditions en branch rules werken alleen in test parts met navigation-mode linear; in nonlinear worden ze genegeerd. Op test parts zelf werken ze altijd.

- Context: qti-pre-condition, qti-branch-rule in sections en item-refs
- Controle: `voorouder qti-test-part/@navigation-mode = 'nonlinear' ⇒ waarschuwing.`
- Categorie: spec
- Ernst: warning
- specRef: `info§2.8.3#Main2p8p3`, `info§5.23#Data_BranchRule`, `info§5.86#Data_LogicSingle`
- Bron: info-model

## TEST-02

**Branch target bestaat en wijst vooruit.** Het target van een branch rule is EXIT_SECTION, EXIT_TESTPART, EXIT_TEST, of de identifier van een item-ref of section verderop in dezelfde test part (bij item/section), of van een andere test part (bij een test part). Terugspringen (cycli) mag niet. EXIT_SECTION in een branch rule op een sectie verlaat de omvattende sectie (ADR 0037); staat die sectie direct in het test part, dan is er niets om te verlaten: warning (gebruik EXIT_TESTPART of een sectie als target). De spec laat 'current section' hier open.

- Context: qti-branch-rule
- Controle: `target ∈ {EXIT_SECTION, EXIT_TESTPART, EXIT_TEST} ∪ identifiers die in documentvolgorde ná de huidige komen binnen dezelfde test part (of andere test parts). Branch rule op een qti-assessment-section die direct in qti-test-part staat met target EXIT_SECTION ⇒ warning.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.23#Data_BranchRule`
- Bron: info-model

## TEST-03

**Selectie past bij het aantal kinderen.** select is niet kleiner dan het aantal kinderen met required="true", en niet groter dan het aantal kinderen tenzij with-replacement="true". Een subsectie telt als één kind.

- Context: qti-selection in qti-assessment-section
- Controle: `count(required kinderen) ≤ @select; @with-replacement != 'true' ⇒ @select ≤ count(kinderen).`
- Categorie: spec
- Ernst: error
- specRef: `info§5.129#Data_Selection`, `info§4.2.2#RootCharacteristic_AssessmentSection.Attr_required`
- Bron: info-model

## TEST-04

**Identifiers in een toets zijn uniek en zonder punt.** Identifiers van test parts, sections, section-refs en item-refs zijn uniek in de toets. Een punt in een identifier is gereserveerd voor prefixen (ITEM.SCORE) en hoort niet in deze identifiers.

- Context: qti-test-part, qti-assessment-section, qti-assessment-section-ref, qti-assessment-item-ref
- Controle: `identifiers uniek binnen de toets (incl. via section-refs ingevoegde sections); geen '.' in de identifier.`
- Categorie: spec
- Ernst: error
- specRef: `info§4.4.1#RootCharacteristic_AssessmentTest.Attr_identifier`, `info§5.6#Data_AssessmentItemRef`
- Bron: info-model

## TEST-05

**Geen adaptieve items in simultane test parts.** Adaptieve items passen niet in een test part met submission-mode simultaneous.

- Context: qti-assessment-item-ref in qti-test-part[@submission-mode='simultaneous']
- Controle: `geraadpleegd item ⇒ @adaptive != 'true'.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.159.5#DataCharacteristic_TestPart.Attr_submission-mode`, `info§2.2.1#Lifecycle`, `info§2.8.2#Main2p8p2`
- Bron: info-model

## TEST-06

**Instellingen die alleen bij individual gelden.** allow-skipping en validate-responses hebben alleen effect in test parts met submission-mode individual; min-time op sections en item-refs alleen bij navigation-mode linear.

- Context: qti-item-session-control, qti-time-limits
- Controle: `anders ⇒ waarschuwing (instelling wordt genegeerd).`
- Categorie: spec
- Ernst: warning
- specRef: `info§7.19.6#DerivedCharacteristic_ItemSessionControl.Attr_allow-skipping`, `info§7.40.1#DerivedCharacteristic_TimeLimits.Attr_min-time`
- Bron: info-model

## TEST-07

**Verwijzingen in een toets komen uit.** href van item-refs, section-refs en stimulus-refs wijst naar een bestand in het pakket met het juiste root-element (item, section, stimulus). weight-identifier in expressies wijst naar een qti-weight van het betreffende item-ref; variable-mapping en template-default wijzen naar variabelen die in het item bestaan.

- Context: qti-assessment-item-ref, qti-assessment-section-ref, qti-assessment-stimulus-ref, qti-weight, qti-variable-mapping, qti-template-default
- Controle: `bestand bestaat in pakket en root klopt; identifiers bestaan in het gerefereerde item.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.6.5#DataCharacteristic_AssessmentItemRef.Attr_href`, `info§7.5#Derived_AssessmentSectionRef`, `info§7.48#Derived_VariableMapping`
- Bron: info-model

## STIM-01

**Stimulusreferentie.** De identifiers van qti-assessment-stimulus-ref binnen een item zijn uniek; href wijst naar een document met qti-assessment-stimulus als root (in het pakket als eigen resource). Eén oorzaak, één melding: een ontbrekend bestand is alleen 'file-missing'; een bestand dat geen stimulus is, alleen 'wrong-root'; een stimulus zonder eigen resource alleen 'not-a-resource' (dan meldt PKG-01 het bestand niet als 'file-not-in-resource' en PKG-03 geen afhankelijkheid).

- Context: qti-assessment-stimulus-ref
- Controle: `identifiers uniek; doel heeft root qti-assessment-stimulus.`
- Categorie: spec
- Ernst: error
- specRef: `info§7.6#Derived_AssessmentStimulusRef`
- Bron: info-model

## STIM-02

**Een stimulusplaatsing wijst naar een stimulusreferentie.** De plaats van een gedeelde tekst in het item body wordt vastgelegd met een element met data-stimulus-idref, "a reference to the identifier of the shared stimulus" (impl§3.7.7). De waarde is de identifier van een qti-assessment-stimulus-ref in hetzelfde item, niet die van de stimulus zelf. Het attribuut staat niet in de XSD; het is een vrij data-*-attribuut (EXT-01), dus IDREF-01 ziet het niet. Een plaatsing zonder ref kan de player niet vullen. De spec gebruikt geen MUST, dus een warning (ADR 0015 correctie 2026-12-05). class="qti-shared-stimulus" is best practice en wordt niet gecontroleerd.

- Context: elementen met @data-stimulus-idref in qti-assessment-item, qti-assessment-stimulus en qti-assessment-test
- Controle: `in een item: @data-stimulus-idref ∉ { qti-assessment-stimulus-ref/@identifier van dat item } ⇒ warning 'no-reference' (parameter: identifier). In een stimulus of toets: elk @data-stimulus-idref ⇒ warning 'not-in-item' (parameter: identifier), want daar is geen stimulus-ref. Een lege waarde telt als niet gevonden.`
- Categorie: spec
- Ernst: warning
- specRef: `impl§3.7.7#shared-stimulus`, `info§7.6#Derived_AssessmentStimulusRef`
- Bron: impl, editor (ADR 0015, 0040, 0050)

## PKG-01

**Manifest-basisregels.** Precies één imsmanifest.xml in de root van het zip-bestand, zonder geneste manifests; organizations is leeg; elk bestand in het pakket (behalve het manifest) staat in een resource; elke QTI-resource verwijst met href naar één XML-bestand dat ook als file in de resource staat; elk bestand waar een QTI-document in het pakket naar verwijst (relatief pad), bestaat in het pakket. Uitgezonderd bij dat laatste: item-, section- en stimulus-refs (TEST-07, STIM-01), qti-file-href en qti-resource-icon (CAT-03), en primary-path van een qti-interaction-module met fallback-path: dat pad mag onbereikbaar zijn (info §7.17.3); dan moet fallback-path bestaan (ADR 0025). Een bestand waar een stimulus-ref naar wijst en dat in geen enkele resource staat, wordt door STIM-01 gemeld, niet ook als file-not-in-resource.

- Context: imscp:manifest, imscp:resource, imscp:file; relatieve verwijzingen in de QTI-documenten van het pakket
- Controle: `zip-root bevat imsmanifest.xml; alle zip-entries ∈ file/@href; resource/@href ∈ resource/file/@href; relatieve verwijzing uit een document ⇒ bestand ∈ zip-entries (behalve de genoemde uitzonderingen).`
- Categorie: spec
- Ernst: error
- specRef: `impl§6#h.5esb962k7g83`, `info§7.17.3#DerivedCharacteristic_InteractionModule.Attr_fallback-path`
- Bron: impl, info-model

## PKG-02

**Resource-type past bij de inhoud.** Het type van een resource past bij het root-element van het bestand (imsqti_item_xmlv3p0 voor qti-assessment-item, …_test_ voor qti-assessment-test, …_section_, …_stimulus_, …_rptemplate_/…_resprocessing_ voor qti-response-processing, …_outcomes_ voor qti-outcome-declaration).

- Context: imscp:resource
- Controle: `type ↔ namespace + root van resource/@href.`
- Categorie: spec
- Ernst: error
- specRef: `impl§6#h.5esb962k7g83`
- Bron: impl, editor (impl§1.3)
- **Correctie (tegenstrijdigheid):** Het Implementation Guide noemt imsqti_responseprocessing_xmlv3p0 en voor usage data imsqti_usagedata_xmlv3p0; de CP 3.0.1-XSD kent alleen imsqti_resprocessing_xmlv3p0 en qtiusagedata/xml. De editor schrijft de XSD-waarden en herkent beide bij lezen. Ernst: keuze van de editor (impl§6 is niet normatief, impl§1.3).

## PKG-03

**Afhankelijkheden zijn compleet.** Elk bestand waar een resource naar verwijst, staat in die resource als file of is bereikbaar via een dependency op een resource die het bevat. dependency/@identifierref wijst naar een bestaande resource. Een verwijzing naar een bestand dat wel elders in het manifest staat maar zonder dependency, is een waarschuwing: het Implementation Guide noemt een dependency een mogelijkheid ('can be used'), geen eis. Een verwezen bestand dat niet in het pakket staat, valt niet onder deze regel maar onder PKG-01 (fout), TEST-07, STIM-01 of CAT-03 (ADR 0025). Een stimulus-ref naar een bestand dat geen stimulus is of geen eigen stimulus-resource heeft, valt onder STIM-01.

- Context: imscp:dependency, imscp:resource
- Controle: `externe verwijzing naar een bestand in het pakket ⇒ eigen file of via dependency bereikbaar (anders warning); identifierref bestaat (IDREF).`
- Categorie: spec
- Ernst: warning
- specRef: `impl§6#h.5esb962k7g83`
- Bron: impl
- **Correctie (opmerking):** Na toetsing aan het officiële corpus (veel pakketten zonder dependencies) teruggebracht van error naar warning; de editor schrijft bij export wel altijd volledige dependencies (ADR 0015).

## PKG-04

**Identifier in metadata en item stemmen overeen.** Staat in de resource-metadata (LOM general/identifier) een identifier voor het item of de toets, dan is die gelijk aan de identifier van het item resp. de toets ('When the test resource has metadata supplied in the QTI content package, the unique identifier supplied in that metadata MUST be the same as for the qti-assessment-test instance', info §4.4.1; voor items info §4.1.1). Een LOM-titel is gelijk aan de title van het item of de toets.

- Context: lom:general/lom:identifier, lom:general/lom:title in de resource-metadata
- Controle: `gelijkheid met item/test @identifier resp. @title.`
- Categorie: spec
- Ernst: error
- specRef: `md§2.7#LOM`, `info§4.1.1#RootCharacteristic_AssessmentItem.Attr_identifier`, `info§4.4.1#RootCharacteristic_AssessmentTest.Attr_identifier`
- Bron: info-model, md-bind

## PKG-05

**Veilig importeren.** Bij het inlezen van XML uit een pakket worden externe entiteiten en DTD's niet verwerkt (XXE), en paden in het zip-bestand mogen niet buiten de uitpakmap wijzen (zip-slip).

- Context: import van elk XML-bestand en elk zip-bestand
- Controle: `parser zonder DTD/externe entiteiten; genormaliseerde paden binnen de doelmap.`
- Categorie: spec
- Ernst: error
- specRef: `impl§6.7#h.nc0z5afcuh5p`
- Bron: impl, editor (impl§1.3)
- **Correctie (opmerking):** XXE staat in impl §6.7; zip-slip is een algemene beveiligingseis die wij toevoegen. Ernst: keuze van de editor (impl§6 is niet normatief, impl§1.3).

## PKG-06

**Taal in de LOM-metadata ontbreekt of is onvolledig.** Een LOM-record in het manifest heeft in general/language één waarde voor elke taal die het bijbehorende item, de toets of de verzameling (het pakket) gebruikt: 'There must be one value for each of the languages referred to by the language attributes on the associated assessmentItem, test or object bank and its bodyElements' (md §2.7.1.3). Voor een resource-LOM zijn dat de xml:lang-waarden in het bestand van die resource; voor de manifest-LOM de xml:lang-waarden van alle items, toetsen en stimuli in het pakket. xml:lang="" telt niet (ADR 0016). Talen worden vergeleken zonder onderscheid in hoofdletters (BCP 47). Geen melding als er geen LOM-record is: metadata is optioneel, en de taal wordt nooit geraden (ADR 0038). Warning: de metadata is aanvullend, het item zelf draagt zijn taal (AUTH-16).

- Context: lom:lom in manifest/metadata en in resource/metadata
- Controle: `talen T = verzameling niet-lege xml:lang-waarden (root en nakomelingen) van het bijbehorende document (resource-LOM) of van alle QTI-documenten in het pakket (manifest-LOM); L = waarden van lom general/language. lom aanwezig ∧ T ≠ ∅ ∧ L = ∅ ⇒ warning 'lom-language-missing'; T ⊄ L (hoofdletterongevoelig) ⇒ warning 'lom-language-incomplete' (parameter: de ontbrekende talen).`
- Categorie: spec
- Ernst: warning
- specRef: `md§2.7.1.3#Gen3`, `md§2.7#LOM`
- Bron: md-bind, editor (ADR 0038, 0041)

## PKG-07

**Vreemd element in de metadata van een bestand.** imscp:file/imscp:metadata (FileMetadataDType) laat alleen elementen uit een andere namespace dan die van CP toe, met processContents="strict": 'the namespace for the imported element must be defined in the instance, and the schema must be imported' (CP 3.0.1-XSD, grpStrict.any). Een element is dus alleen geldig als het schema van zijn namespace in de CP-XSD geïmporteerd is: LOM, CSM, QTI-metadata of CP-extensie. Een element zonder namespace, uit de CP-namespace zelf of uit een andere namespace maakt het manifest XSD-ongeldig. De editor bewaart zo'n element verliesvrij en gooit het nooit stil weg; de auteur haalt het weg (ADR 0051 herstel 4, aanvulling ADR 0013 van 2026-12-05).

- Context: imscp:file/imscp:metadata in het manifest
- Controle: `voor elk element-kind e van resource/file/metadata: namespace(e) = ∅ of namespace(e) ∉ {LOM, CSM, QTI-metadata, CP-extensie} ⇒ error 'foreign-element' op e (parameters: resource = resource/@identifier, path = file/@href, element = {ns}local). Een element uit een geïmporteerde namespace dat daar niet als globaal element bestaat, valt hier buiten: dat meldt de XSD-validatie zelf.`
- Categorie: spec
- Ernst: error
- specRef: `impl§6#h.5esb962k7g83`
- Bron: xsd (cp-3.0.1: FileMetadataDType, grpStrict.any: xs:any namespace="##other" processContents="strict"), editor (ADR 0051, 0013)
- **Correctie (opmerking):** Een gewone XSD-eis: libxml2 en Xerces melden beide de fout (nagerekend: 'No matching global element declaration available, but demanded by the strict wildcard' / cvc-complex-type.2.4.c). De regel staat hier zodat de melding per element de fix Remove krijgt en Export en Check package blokkeren; Save niet (ADR 0013).

## PKG-08

**Items in een pakket hebben verschillende identifiers.** 'It is sometimes desirable to have several different items that appear the same to the candidate but which are scored differently. In this specification, these are distinct items by definition and must therefore have distinct identifiers' (info §2.2). De spec zegt niet binnen welke verzameling (pakket, itembank); de editor controleert het pakket. Daarom een waarschuwing.

- Context: qti-assessment-item-documenten van verschillende resources in één pakket
- Controle: `twee verschillende bestanden met root qti-assessment-item en gelijke @identifier ⇒ warning 'duplicate-item-identifier' (parameters: identifier, andere bestand). Hetzelfde bestand twee keer gerefereerd telt niet.`
- Categorie: spec
- Ernst: warning
- specRef: `info§2.2#Main2p2`, `info§4.1.1#RootCharacteristic_AssessmentItem.Attr_identifier`
- Bron: info-model

## TEST-08

**Geen lege secties.** Een sectie bevat minstens één item-ref, sectie of section-ref. De XSD staat een lege sectie toe; het Information Model niet.

- Context: qti-assessment-section
- Controle: `count(qti-assessment-item-ref | qti-assessment-section | qti-assessment-section-ref | xi:include) ≥ 1.`
- Categorie: spec
- Ernst: error
- specRef: `info§2.8#Main2p8`, `info§4.2#Root_AssessmentSection`, `info§5.6#Data_AssessmentItemRef`, `info§7.5#Derived_AssessmentSectionRef`
- Bron: info-model

## TEST-09

**Uitkomsten tijdens een simultaan test part.** In een test part met submission-mode simultaneous lopen response en outcome processing pas als het part is ingeleverd (info §2.8.2, §2.9). Een qti-pre-condition of qti-branch-rule op een qti-assessment-item-ref of qti-assessment-section binnen dat part die een uitkomst leest (qti-variable, qti-test-variables, qti-number-*, qti-outcome-minimum/-maximum), ziet dus nog de defaults of waarden uit een eerder part, niet de punten van dit part. Warning: een variabele die alleen uit een eerder part komt, klopt wel. Pre-conditions en branch rules op het test part zelf vallen erbuiten; die zien de punten wel. In nonlinear parts geldt TEST-01 (ADR 0036). Tweede geval (ADR 0046, aanvulling 2026-12-05 punt 4): qti-test-feedback met access="during" in een test part met submission-mode simultaneous. 'During' betekent 'directly following outcome processing' (info §5.157.1), maar in zo'n part kan dat pas na het inleveren van het part en 'feedback cannot be seen during the test' (info §5.159.5); de feedback werkt dan als atEnd. Warning, geen error: het document is geldig. Test feedback op toetsniveau valt erbuiten: bij meer parts kan outcome processing tussen de parts lopen.

- Context: qti-pre-condition, qti-branch-rule onder qti-assessment-item-ref of qti-assessment-section in qti-test-part[@submission-mode='simultaneous']; qti-test-feedback[@access='during'] als kind van qti-test-part[@submission-mode='simultaneous']
- Controle: `(1) expressie bevat qti-variable, qti-test-variables, qti-number-correct/-incorrect/-presented/-responded/-selected, qti-outcome-minimum of qti-outcome-maximum ⇒ warning 'reads-outcome-before-submission'. (2) qti-test-feedback/@access = 'during' en de ouder is een qti-test-part met submission-mode 'simultaneous' ⇒ warning 'during-feedback' op de qti-test-feedback.`
- Categorie: spec
- Ernst: warning
- specRef: `info§2.8.2#Main2p8p2`, `info§2.8.3#Main2p8p3`, `info§5.159.5#DataCharacteristic_TestPart.Attr_submission-mode`, `info§5.157.1#DataCharacteristic_TestFeedback.Attr_access`, `info§5.23#Data_BranchRule`, `info§5.86#Data_LogicSingle`
- Bron: info-model, editor (ADR 0046)

## TEST-10

**Identifier van een item-ref is die van het item.** 'When an Item is referenced using a qti-assessment-item-ref the values of the two identifier characteristics MUST be the same' (info §4.1.1). Elders eist de spec een unieke identifier per verwijzing (TEST-04), dus een item dat twee keer in de toets staat kan niet aan beide voldoen. ADR 0015 punt 8: afwijken mag met een waarschuwing; bij een tweede opname van hetzelfde item een eigen identifier.

- Context: qti-assessment-item-ref met een href die naar een item in het pakket wijst
- Controle: `@identifier ≠ identifier van het item waar @href naar wijst ⇒ warning 'ref-identifier-differs' (parameters: ref, item). Geen melding als hetzelfde item (zelfde opgeloste href) meer dan eens in de toets staat en een andere ref van dat item de identifier van het item draagt. Href niet op te lossen: TEST-07.`
- Categorie: spec
- Ernst: warning
- specRef: `info§4.1.1#RootCharacteristic_AssessmentItem.Attr_identifier`, `info§5.6#Data_AssessmentItemRef`
- Bron: info-model, editor (ADR 0015)

## LANG-01

**lang en xml:lang spreken elkaar niet tegen.** Heeft een element zowel lang als xml:lang, dan horen ze dezelfde waarde te hebben. De spec zegt niet welke wint; de editor gebruikt lang (ADR 0016).

- Context: de 117 elementen met zowel lang als xml:lang
- Controle: `@lang and @xml:lang ⇒ @lang = @xml:lang.`
- Categorie: spec
- Ernst: warning
- specRef: `info§5.20.3#DataCharacteristic_BaseSequenceXBase.Attr_lang`, `info§5.20.4#DataCharacteristic_BaseSequenceXBase.Attr_language`
- Bron: info-model

## LANG-02

**Taalcode is een BCP 47-tag.** lang en xml:lang: 'Its value must be a valid [BCP 47] language tag, or the empty string' (info §5.15.3/§5.15.4 en dezelfde zin bij elke klasse met lang). srclang op track: 'The value must be a valid [BCP 47] language tag' (info §5.163.3), hier zonder lege waarde. De XSD controleert lang en srclang niet (xs:normalizedString). xml:lang krijgt alleen xs:language of leeg; dat is ruimer dan BCP 47 (nagerekend: 'abcdefgh-x' is XSD-geldig, 'en_US' en 'en-' niet). Getoetst wordt alleen of de tag goed gevormd is volgens de syntaxis van BCP 47 (RFC 5646 §2.1, inclusief privégebruik x-… en de grandfathered tags). Of de subtags in het IANA-register staan ('valid' in BCP 47) controleert de regel niet: dat vraagt het register, en de spec zegt niet welke versie. Dat is een bewuste beperking, geen lezing van de spec.

- Context: @lang, @xml:lang (alle elementen in item, stimulus, toets en sectie) en track/@srclang
- Controle: `@lang of @xml:lang niet leeg en niet goed gevormd volgens RFC 5646 §2.1 ⇒ error 'not-bcp47' (parameters: attribute, value); niet melden als de XSD-validatie het al meldt (xml:lang buiten xs:language). track/@srclang leeg of niet goed gevormd ⇒ error 'not-bcp47'.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.15.3#DataCharacteristic_BasePromptInteraction.Attr_lang`, `info§5.20.3#DataCharacteristic_BaseSequenceXBase.Attr_lang`, `info§5.163.3#DataCharacteristic_Track.Attr_srclang`
- Bron: info-model

## TABLE-01

**Kolommen in een tabel.** 'If a table directly contains a col then it must not contain any colgroup elements' en omgekeerd (info §5.142.3, §5.142.4). col: 'The tag may have a span content attribute specified, whose value must be a valid non-negative integer greater than zero' (info §5.31). colgroup: 'If the colgroup element contains no col elements, then the element may have a span content attribute specified, whose value must be a valid non-negative integer greater than zero' (info §5.32), dus geen span naast col-kinderen. td/th: rowspan en colspan zijn Int zonder beschreven betekenis voor < 1 (info §5.140.5, §5.140.6); XSD xs:int, dus een warning (ADR 0066). De XSD staat col* gevolgd door colgroup* toe en span is xs:int. Nagerekend met libxml2 (2026-12-11): XSD-geldig, dus de XSD-validatie meldt het niet.

- Context: table, col, colgroup
- Controle: `table met een kind col én een kind colgroup ⇒ error 'col-and-colgroup'; col/@span of colgroup/@span ≤ 0 ⇒ error 'span-not-positive' (parameter: span); colgroup met @span én een col-kind ⇒ error 'span-with-cols'; td/th met @colspan < 1 of @rowspan < 1 ⇒ warning 'cell-span-not-positive' (parameters: value, unit = columns | rows, one = column | row; XSD-geldig, de spec laat de betekenis open; ADR 0066).`
- Categorie: spec
- Ernst: error
- specRef: `info§5.142.3#DataAttribute_Table_col`, `info§5.142.4#DataAttribute_Table_colgroup`, `info§5.31#Data_Col`, `info§5.32#Data_ColGroup`, `info§5.140.5#DataCharacteristic_TDH.Attr_rowspan`, `info§5.140.6#DataCharacteristic_TDH.Attr_colspan`
- Bron: info-model
- **Correctie (opmerking):** Fix voor span: Remove span (dan 1). Voor col en colgroup samen kiest de auteur; geen automatische fix.

## TABLE-02

**Kopcellen van een cel bestaan.** td/th @headers: 'an unordered set of unique space-separated tokens that are case-sensitive, each of which must have the value of an ID of a 'th' tag taking part in the same table as the 'td' or 'th' tag' (info §5.140.1). In de XSD is headers een lijst van NCNames, geen IDREFS, dus IDREF-01 en Xerces zien het niet. Nagerekend met libxml2 (2026-12-11): XSD-geldig, dus de XSD-validatie meldt het niet.

- Context: td/@headers, th/@headers
- Controle: `voor elk token van @headers: geen th met @id = token waarvan de dichtstbijzijnde voorouder table dezelfde is als die van de cel ⇒ error 'no-header-cell' (parameter: token); dubbel token ⇒ error 'duplicate-token' (parameter: token).`
- Categorie: spec
- Ernst: error
- specRef: `info§5.140.1#DataCharacteristic_TDH.Attr_headers`
- Bron: info-model

## MEDIA-01

**Mediabron is niet leeg.** audio/@src, video/@src: 'The attribute, if present, must contain a valid non-empty URL potentially surrounded by spaces' (info §5.9.1, §5.166.1); video/@poster idem (info §5.166.9); track/@src: 'must be a valid non-empty URL … This attribute must be present' (info §5.163.2); source/@src: 'must be a valid non-empty URL … This characteristic must be present' (info §5.135.1). De XSD (URLDType = xs:normalizedString) staat een lege waarde toe, en source/@src is daar optioneel. Tegenspraak in de spec: source in picture gebruikt srcset en heeft geen src (HTML), en de officiële voorbeelden doen dat ook (4 keer). De regel eist src daarom alleen bij source in audio of video. img/@src en object/@data vallen erbuiten: de spec eist daar geen niet-lege waarde (info §5.69.1, §5.96.1). Nagerekend met libxml2 (2026-12-11): XSD-geldig, dus de XSD-validatie meldt het niet.

- Context: audio, video, source (in audio of video), track
- Controle: `@src of @poster aanwezig met normalize-space = '' op audio, video, source, track ⇒ error 'empty-url' (parameter: attribute); source in audio/video zonder @src ⇒ error 'missing-src'.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.9.1#DataCharacteristic_Audio.Attr_src`, `info§5.166.1#DataCharacteristic_Video.Attr_src`, `info§5.166.9#DataCharacteristic_Video.Attr_poster`, `info§5.163.2#DataCharacteristic_Track.Attr_src`, `info§5.135.1#DataCharacteristic_Source.Attr_src`
- Bron: info-model

## MEDIA-02

**Achtergrond als object is een afbeelding.** Wordt de afbeelding van een grafische interactie als object gegeven, dan 'must be of an image type, as specified by the type attribute' (info §5.44.1 drawing, §5.128.3 select point, §6.18.1 graphic associate, §6.19.1 graphic gap match, §6.20.1 graphic order, §6.22.1 hotspot). De XSD eist alleen een MIME-type. Het gebruik van object is daar bovendien afgeraden (img of picture), maar dat is geen fout.

- Context: object als kind van qti-drawing-interaction, qti-select-point-interaction, qti-graphic-associate-interaction, qti-graphic-gap-match-interaction, qti-graphic-order-interaction, qti-hotspot-interaction
- Controle: `not(starts-with(lower-case(@type), 'image/')) ⇒ error 'not-an-image' (parameter: type).`
- Categorie: spec
- Ernst: error
- specRef: `info§5.44.1#DataAttribute_DrawingInteraction_object`, `info§5.128.3#DataAttribute_SelectPointInteraction_object`, `info§6.18.1#AbstractAttribute_GraphicAssociateInteractionSelection_object`, `info§6.19.1#AbstractAttribute_GraphicGapMatchInteractionSelection_object`, `info§6.20.1#AbstractAttribute_GraphicOrderInteractionSelection_object`, `info§6.22.1#AbstractAttribute_HotspotInteractionSelection_object`, `info§5.96#Data_Object`, `info§5.96.2#DataCharacteristic_Object.Attr_type`
- Bron: info-model

## MEDIA-03

**Geen object als afbeelding van een grafische interactie.** Een object als afbeelding van een grafische interactie of gap-img is deprecated in QTI 3.0.1: gebruik img of picture (info §5.68.5, §5.60.7, §5.61.4, §5.128.3, §5.108.3, §5.107.4, §5.56.10; graphic associate alleen impl §3.2). De XSD staat het nog toe (choice object | img | picture), dus warning. Een object elders in de tekst is niet deprecated.

- Context: object als kind van qti-hotspot-interaction, qti-graphic-gap-match-interaction, qti-graphic-order-interaction, qti-graphic-associate-interaction, qti-select-point-interaction, qti-position-object-interaction, qti-position-object-stage, qti-gap-img
- Controle: `object met een image-type (of zonder type) ⇒ warning 'deprecated-object'. Fix 'use-picture' alleen bij een image-type en alleen tekst als inhoud: img met src, alt, width en height.`
- Categorie: spec
- Ernst: warning
- specRef: `info§5.68.5#DataAttribute_HotspotInteraction_imageSelection`, `info§5.60.7#DataAttribute_GraphicGapMatchInteraction_imageSelection`, `info§5.61.4#DataAttribute_GraphicOrderInteraction_imageSelection`, `info§5.128.3#DataAttribute_SelectPointInteraction_object`, `info§5.108.3#DataAttribute_PositionObjectStage_imageSelection`, `info§5.107.4#DataAttribute_PositionObjectInteraction_object`, `info§5.56.10#DataAttribute_GapImg_object`, `info§5.96#Data_Object`, `impl§3.2`
- Bron: info-model, impl

## TRACK-01

**Ondertiteling heeft een taal.** srclang: 'This attribute must be present if the tag's kind attribute is in the subtitles state' (info §5.163.3). De XSD maakt srclang optioneel. Welke state een track zonder kind heeft, zegt de spec niet: de tabel waarnaar info §5.163.1 verwijst ontbreekt. In HTML is dat subtitles. Daarom bij een ontbrekende kind een warning en geen error. Nagerekend met libxml2 (2026-12-11): XSD-geldig, dus de XSD-validatie meldt het niet.

- Context: track
- Controle: `@kind = 'subtitles' en geen @srclang ⇒ error 'subtitles-without-srclang'; geen @kind en geen @srclang ⇒ warning 'default-kind-without-srclang'. Een lege of slecht gevormde srclang meldt LANG-02.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.163.3#DataCharacteristic_Track.Attr_srclang`, `info§5.163.1#DataCharacteristic_Track.Attr_kind`
- Bron: info-model

## BDO-01

**Tekstrichting van bdo is ltr of rtl.** 'Authors must specify the dir attribute on this tag, with the value ltr to specify a left-to-right override and with the value rtl to specify a right-to-left override. The auto value must not be specified.' (info §5.11). De XSD laat dir weg toe met default auto en staat dir="auto" toe. Nagerekend met libxml2 (2026-12-11): XSD-geldig, dus de XSD-validatie meldt het niet.

- Context: bdo
- Controle: `bdo zonder @dir ⇒ error 'missing-dir'; @dir = 'auto' ⇒ error 'auto-dir'.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.11#Data_BDO`
- Bron: info-model
- **Correctie (opmerking):** Geen automatische fix: de richting kiest de auteur (ltr of rtl).

## PAT-01

**Patroon is een geldige reguliere expressie.** pattern-mask: 'The regular expression language used is defined in Appendix F of [XSCHEMA, 01]' (info §5.48.4, §5.162.5); qti-pattern-match/@pattern idem (info §5.104.1). De XSD geeft beide als string, dus een ongeldige expressie is XSD-geldig. Met een ongeldige expressie kan een player de geldigheid van een antwoord (pattern-mask) of de waarde van pattern-match niet bepalen. Toetsen tegen de XSD-regexsyntaxis, niet tegen die van JavaScript (^ en $ zijn letterlijk, \i \c, tekenklasse-aftrekking [a-z-[aeiou]]). EXPR-04 blijft gaan over ^ en $ als waarschuwing.

- Context: qti-text-entry-interaction/@pattern-mask, qti-extended-text-interaction/@pattern-mask, qti-pattern-match/@pattern
- Controle: `waarde is geen geldige reguliere expressie volgens XML Schema Part 2 Appendix F ⇒ error 'invalid-regex' (parameters: attribute, reason). qti-pattern-match/@pattern die als geheel één variabeleverwijzing is ({X}): niet toetsen (TPL-02).`
- Categorie: spec
- Ernst: error
- specRef: `info§5.48.4#DataCharacteristic_ExtendedTextInteraction.Attr_pattern-mask`, `info§5.162.5#DataCharacteristic_TextEntryInteraction.Attr_pattern-mask`, `info§5.104.1#DataCharacteristic_PatternMatch.Attr_pattern`
- Bron: info-model

## EXPR-04

**Verboden attribuutwaarden in expressies.** Letterlijke attribuutwaarden die de spec uitsluit zijn ongeldig: figures 0 of negatief bij significantFigures en negatief bij decimalPlaces (qti-round-to, qti-equal-rounded), n kleiner dan 1 bij qti-index, number-repeats kleiner dan 1 bij qti-repeat. Een ^ of $ in pattern of pattern-mask is een waarschuwing: in XML Schema-regex zijn het gewone tekens (ADR 0018). Bij qti-equal: 'If the tolerance mode is absolute or relative then the tolerance must be specified. The tolerance consists of two positive numbers, t0 and t1 … If only one value is given it is used for both' (info §5.46.2); de XSD maakt tolerance optioneel.

- Context: qti-round-to, qti-equal-rounded, qti-index, qti-repeat, qti-pattern-match/@pattern, @pattern-mask, qti-equal
- Controle: `letterlijke waarden binnen het toegestane bereik; '^' of '$' in een patroon ⇒ waarschuwing. qti-equal: @tolerance-mode ∈ {absolute, relative} ∧ ¬@tolerance ⇒ error 'tolerance-missing'; meer dan twee waarden in @tolerance ⇒ error 'tolerance-count'; een letterlijke negatieve waarde ⇒ error 'tolerance-negative' (een waarde in accolades valt onder TPL-02).`
- Categorie: spec
- Ernst: error
- specRef: `info§5.47.2#DataCharacteristic_EqualRounded.Attr_figures`, `info§5.72#Data_Index`, `info§2.11#Main2p11`, `info§5.46.2#DataCharacteristic_Equal.Attr_tolerance`
- Bron: info-model

## INLINE-01

**required en min-choices bij inline choice.** min-choices is bij een inline choice hoogstens 1 (de respons is altijd single). required="true" en min-choices="1" betekenen hetzelfde; staan ze tegenstrijdig (de ene eist een keuze, de andere niet), dan is dat een waarschuwing en geldt de strengste (ADR 0020).

- Context: qti-inline-choice-interaction
- Controle: `@min-choices ≤ 1 (error); (@required='true') = (@min-choices ≥ 1) anders warning.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.74.2#DataCharacteristic_InlineChoiceInteraction.Attr_required`, `info§5.74.3#DataCharacteristic_InlineChoiceInteraction.Attr_min-choices`
- Bron: info-model

## ALT-01

**Afbeelding nog niet beschreven.** Een afbeelding met data-qte-needs-description="true" heeft nog geen beschrijving: de editor bewaart haar als alt="" met dit markeerattribuut (ADR 0013, 0019). alt="" betekent voor hulpmiddelen 'decoratief', dus zo'n item mag niet naar een player. Fout, blokkeert export; opslaan gaat door. Zodra de auteur een beschrijving geeft of 'decoratief' kiest, verdwijnt het attribuut. Het attribuut zelf is geldig (img staat data-* toe, EXT-01) en hoort tot het editor-voorvoegsel data-qte-.

- Context: img (ook in picture, qti-gap-img en als achtergrond van grafische interacties)
- Controle: `@data-qte-needs-description = 'true' ⇒ error; bij export mag geen data-qte-needs-description in de uitvoer staan.`
- Categorie: authoring
- Ernst: error
- specRef: `info§5.69.2#DataCharacteristic_Img.Attr_alt`, `info§4.1.9#RootCharacteristic_AssessmentItem.Attr_dataExtension`
- Bron: editor (ADR 0013, 0019)

## AUTH-01

**Interactie zonder juist antwoord.** Een automatisch te scoren interactie heeft in haar response-declaratie geen qti-correct-response, qti-mapping of qti-area-mapping, dus er is niets om tegen te scoren. Geldige QTI: de correct response is optioneel. Niet als uitgeschreven response processing zelf de sleutel bevat: een conditie die de respons vergelijkt met iets anders dan qti-correct en een numerieke outcome zet (SCORE of een deelscore onder een eigen naam), een numerieke outcome die zelf zo'n vergelijking is, of (bij een adaptief item) elke zulke vergelijking. Niet voor interacties die naar hun aard handmatig of niet gescoord worden (extended text, upload, drawing, media, end attempt, custom, PCI). Bij een RP-template zonder correct response geldt RPT-01 (error) en niet deze regel.

- Context: qti-choice-interaction, qti-order-interaction, qti-associate-interaction, qti-match-interaction, qti-gap-match-interaction, qti-inline-choice-interaction, qti-hottext-interaction, qti-text-entry-interaction, qti-hotspot-interaction, qti-select-point-interaction, qti-graphic-order-interaction, qti-graphic-associate-interaction, qti-graphic-gap-match-interaction, qti-position-object-interaction, qti-slider-interaction
- Controle: `declaratie van @response-identifier zonder qti-correct-response, qti-mapping en qti-area-mapping ⇒ warning.`
- Categorie: authoring
- Ernst: warning
- specRef: `info§5.35#Data_CorrectResponse`, `info§5.115#Data_ResponseDeclaration`
- Bron: editor (ADR 0013, 0022)

## AUTH-02

**Lege keuze.** Een keuze zonder inhoud. Inhoud is: tekst na witruimte, of een img, picture, object, m:math, audio, video, svg, xi:include of qti-printed-variable, op welke diepte ook; dus ook binnen qti-template-inline of qti-template-block (een template-element zonder zulke inhoud telt niet). Een keuze die alleen een printed variable toont (bijvoorbeeld de uitkomst van a × b) is dus niet leeg. De kandidaat ziet een leeg antwoord. Niet voor elementen die per definitie leeg zijn (qti-gap, qti-hotspot-choice, qti-associable-hotspot). Dezelfde maatstaf als AUTH-07 en AUTH-08; interacties kunnen in een keuze niet voorkomen. Of een template-element voor een bepaalde templatewaarde verborgen is, toetst deze regel niet.

- Context: qti-simple-choice, qti-simple-associable-choice, qti-inline-choice, qti-gap-text, qti-hottext
- Controle: `normalize-space(.) = '' en geen descendant img, picture, object, m:math, audio, video, svg, xi:include of qti-printed-variable ⇒ warning.`
- Categorie: authoring
- Ernst: warning
- specRef: `info§5.132#Data_SimpleChoice`, `info§5.131#Data_SimpleAssociableChoice`, `info§7.30#Derived_PrintedVariable`
- Bron: editor (ADR 0013, 0022)

## AUTH-03

**Volgorde met één keuze.** Een order- of graphic-order-interactie met minder dan twee keuzes: er valt niets te ordenen en elke respons is triviaal. De XSD vraagt er minstens één. Warning, geen error: de kandidaat kan het item wel afronden.

- Context: qti-order-interaction, qti-graphic-order-interaction
- Controle: `count(qti-simple-choice | qti-hotspot-choice) < 2 ⇒ warning.`
- Categorie: authoring
- Ernst: warning
- specRef: `info§5.97#Data_OrderInteraction`
- Bron: editor (ADR 0013, 0022)

## AUTH-04

**Keuze-interactie met één keuze.** Een choice-, inline-choice-, hottext- of hotspot-interactie met één keuze. Kan bedoeld zijn (bijvoorbeeld één vinkje 'Ik ga akkoord'), dus alleen een hint. Een max-choices boven het aantal keuzes valt onder BIND-03/MINMAX.

- Context: qti-choice-interaction, qti-inline-choice-interaction, qti-hottext-interaction, qti-hotspot-interaction
- Controle: `aantal keuzes = 1 ⇒ note.`
- Categorie: authoring
- Ernst: note
- specRef: `policy`
- Bron: editor (ADR 0013, 0022)

## AUTH-05

**SCORE zonder berekening.** Het item declareert een outcome SCORE, heeft geen qti-response-processing en SCORE heeft geen external-scored. SCORE houdt dan altijd zijn defaultwaarde. Met external-scored (human of externalMachine) wordt de score buiten het item gezet; dan geen melding.

- Context: qti-assessment-item met qti-outcome-declaration[@identifier='SCORE']
- Controle: `not(qti-response-processing) and not(SCORE/@external-scored) ⇒ warning. Meldingsvariant scored-by-person: alle interacties zijn extended-text, drawing of upload (een persoon scoort); fix: external-scored="human" zetten.`
- Categorie: authoring
- Ernst: warning
- specRef: `info§4.6#Root_ResponseProcessing`, `info§4.5.10#RootCharacteristic_OutcomeDeclaration.Attr_external-scored`
- Bron: editor (ADR 0013, 0022)

## AUTH-06

**Getoonde outcome wordt nooit berekend.** Een qti-printed-variable toont aan de kandidaat een outcome die nergens een waarde krijgt: geen qti-set-outcome-value of qti-lookup-outcome-value in de response processing (of een RP-template dat hem zet, zoals SCORE bij de standaardtemplates), geen default-value en geen external-scored. De kandidaat ziet dan altijd 0 of niets. Error: blokkeert export.

- Context: qti-printed-variable
- Controle: `outcome @identifier wordt nergens gezet, heeft geen qti-default-value en geen @external-scored ⇒ error.`
- Categorie: authoring
- Ernst: error
- specRef: `policy`
- Bron: editor (ADR 0013, 0022)

## AUTH-07

**Lege item body of stimulus body.** De item body of stimulus body heeft geen zichtbare inhoud: geen tekst na witruimte, geen interactie, geen qti-printed-variable, geen img, picture, object, m:math, audio, video, svg, xi:include (op welke diepte ook, ook binnen template-elementen). De XSD vraagt minstens één blok, dus de editor bewaart een lege p. Voor de kandidaat is er niets: error, blokkeert export.

- Context: qti-item-body, qti-stimulus-body
- Controle: `normalize-space(.) = '' and geen interactie, qti-printed-variable of img, picture, object, m:math, audio, video, svg, xi:include ⇒ error.`
- Categorie: authoring
- Ernst: error
- specRef: `info§5.79#Data_ItemBody`
- Bron: editor (ADR 0013, 0022)

## AUTH-08

**Lege feedback.** Feedback zonder inhoud (geen tekst na witruimte en geen img, picture, object, m:math, audio, video, svg, xi:include, interactie of qti-printed-variable). Verschijnt als leeg vak of lege melding. Een feedbackblok met alleen een interactie (zoals een end-attempt-knop 'Show Solution') is niet leeg; dezelfde maatstaf als AUTH-07. Of de feedback ooit verschijnt, is FB-01.

- Context: qti-modal-feedback, qti-feedback-block, qti-feedback-inline, qti-test-feedback
- Controle: `inhoud leeg ⇒ warning.`
- Categorie: authoring
- Ernst: warning
- specRef: `policy`
- Bron: editor (ADR 0013, 0022)

## AUTH-09

**Gebied zonder beschrijving.** Een qti-hotspot-choice of qti-associable-hotspot heeft geen hotspot-label (en ook geen aria-label of aria-labelledby). hotspot-label is in de spec optioneel, maar is de alternatieve tekst van het gebied en moet 'in the same way as alternative text for img' behandeld worden; zonder label is het gebied voor een schermlezer naamloos (WCAG 1.1.1). Geen error zoals ALT-01: het item werkt voor de meeste kandidaten wel. 'Hidden hotspots' (waarvoor het label genegeerd wordt) definieert de spec niet nader; de regel maakt geen uitzondering.

- Context: qti-hotspot-choice, qti-associable-hotspot
- Controle: `not(@hotspot-label != '' or @aria-label != '' or @aria-labelledby) ⇒ warning.`
- Categorie: authoring
- Ernst: warning
- specRef: `info§5.67.6#DataCharacteristic_HotspotChoice.Attr_hotspot-label`, `info§5.7.7#DataCharacteristic_AssociableHotspot.Attr_hotspot-label`
- Bron: editor (ADR 0022), ontwerp 3b

## AUTH-10

**Documentvolgorde verraadt de juiste volgorde.** Bij een volgorde-interactie waarvan de aangeboden volgorde vastligt, is de juiste volgorde gelijk aan de documentvolgorde van de keuzes. Die documentvolgorde is de lees- en tabvolgorde voor toetsenbord en schermlezer, en bij order zonder shuffle ook de beginstand op het scherm; de kandidaat krijgt het antwoord dan voorgezegd. Geldt voor qti-graphic-order-interaction (heeft geen shuffle) en qti-order-interaction met shuffle afwezig of false (default false), of met shuffle true terwijl elke keuze fixed='true' heeft (dan schudt er niets, info §5.97.1). Alleen bij een juiste volgorde van minstens twee keuzes. De visuele positie van gebieden op de afbeelding valt erbuiten: die hoort vaak bij de vraag zelf. Geen melding als de interactie data-qte-keep-order='true' heeft: de auteur heeft de volgorde bewust gehouden (ADR 0030).

- Context: qti-graphic-order-interaction; qti-order-interaction[not(@shuffle='true') or not(qti-simple-choice[not(@fixed='true')])]
- Controle: `correct-response van de gekoppelde responsvariabele = v1..vk met k ≥ 2 en v1..vk = de eerste k keuze-identifiers in documentvolgorde ⇒ warning. Niet als @data-qte-keep-order='true'.`
- Categorie: authoring
- Ernst: warning
- specRef: `info§5.61#Data_GraphicOrderInteraction`, `info§5.97.1#DataCharacteristic_OrderInteraction.Attr_shuffle`, `info§5.132.2#DataCharacteristic_SimpleChoice.Attr_fixed`
- Bron: editor (ADR 0022), ontwerp 3b

## AUTH-11

**Sleutel past niet binnen de grenzen.** De qti-correct-response van een interactie is een antwoord dat de kandidaat met die interactie niet kan geven, omdat het buiten de grenzen valt. (a) Keuze-interacties (choice, hottext, hotspot, order, graphic order): het aantal waarden is groter dan max-choices (als die niet 0 is) of kleiner dan min-choices. Default van max-choices: 1 bij choice, hottext en hotspot; bij order en graphic order alleen toetsen als het attribuut er staat. (b) Associatie-interacties (associate, match, gap match, graphic associate, graphic gap match): het aantal paren is groter dan max-associations (als die niet 0 is) of kleiner dan min-associations; of een keuze komt in meer paren voor dan haar match-max (als die niet 0 is); of bij gap match krijgt één gap meer dan één keuze ('Each gap can have at most one choice associated with it', info §5.57). Bij graphic gap match mag een gebied wél meerdere keuzes krijgen en mag hetzelfde paar herhaald worden ('Unlike the simple gapMatchInteraction, each gap can have several choices associated with it', info §5.60); daar begrenst alleen match-max van qti-associable-hotspot en van de gap-keuze. (c) Elke waarde verwijst naar keuzes van die interactie, en een gericht paar (directedPair) loopt van bron naar doel: bij gap match en graphic gap match is de bron een qti-gap-text of qti-gap-img en het doel een qti-gap of qti-associable-hotspot ('The choices represent the source of the pairing and the gaps ... the targets', info §5.57, §5.60); bij match is de bron een keuze uit de eerste qti-simple-match-set en het doel uit de tweede (ADR 0020 §2). Een omgekeerd paar of een onbekende identifier kan de kandidaat niet geven. (d) Een element dat gekoppeld móet worden, ontbreekt in de sleutel: een qti-gap met required='true' (info §5.55.5), of een qti-gap-text, qti-gap-img, qti-associable-hotspot of qti-simple-associable-choice met match-min ≥ 1 die in minder paren voorkomt dan match-min (info §5.58.6, §5.7.9, §5.131.7). De kandidaat moet die koppelen om een geldig antwoord te geven, dus de sleutel zelf is geen geldig antwoord. Uitzondering: ontbreekt max-associations bij gap match, dan geldt als bovengrens het aantal gaps; ontbreekt het bij graphic gap match, dan geen bovengrens uit max-associations (alleen match-max). Niet de default 1 (ADR 0026). De spec eist niet letterlijk dat de sleutel haalbaar is, maar noemt hem 'the only possible value of the response variable to be considered correct' of een optimale waarde (info §5.115.5). Error volgens ADR 0022: bij match_correct kan geen kandidaat het item goed hebben, en de getoonde oplossing kan de kandidaat niet geven.

- Context: qti-correct-response van de responsvariabele van een interactie
- Controle: `aantal waarden ∉ [min, max] (max 0 = onbegrensd) ⇒ error; per keuze- of gebied-identifier: aantal paren > match-max (≠ 0) ⇒ error; gap match (niet graphic gap match): gap-identifier meer dan eens ⇒ error. Waarde met onbekende keuze-identifier of omgekeerd directedPair ⇒ error. Gap met required='true' of keuze/gebied met match-min ≥ 1 te weinig in de sleutel ⇒ error.`
- Categorie: authoring
- Ernst: error
- specRef: `info§5.115.5#DataAttribute_ResponseDeclaration_qti-correct-response`, `info§5.30.2#DataCharacteristic_ChoiceInteraction.Attr_max-choices`, `info§5.8.2#DataCharacteristic_AssociateInteraction.Attr_max-associations`, `info§5.131.6#DataCharacteristic_SimpleAssociableChoice.Attr_match-max`, `info§5.57#Data_GapMatchInteraction`, `info§5.60#Data_GraphicGapMatchInteraction`, `info§5.55.5#DataCharacteristic_Gap.Attr_required`, `info§5.7.9#DataCharacteristic_AssociableHotspot.Attr_match-min`, `info§5.35#Data_CorrectResponse`
- Bron: editor (ADR 0022, 0026), ontwerp 3a

## AUTH-12

**Menselijk gescoord zonder aanwijzing voor de beoordelaar.** Een item heeft een outcome-declaratie met external-scored='human', maar de item body bevat geen qti-rubric-block waarvan view 'scorer' bevat. De beoordelaar krijgt dan in het item geen beoordelingscriteria. Geen spec-eis: external-scored zegt alleen dat een mens de waarde zet (info §4.5.10), en het voorbeeld van de Implementation Guide bij External Scoring heeft ook geen rubric. Daarom een note (ADR 0022: hint die ook bedoeld kan zijn, bijvoorbeeld als de criteria in het scoringssysteem staan). De editor schrijft een eigen aanwijzing als qti-rubric-block met use='scoring' en view='scorer'; beide attributen zijn verplicht (info §5.120.1, §5.120.2).

- Context: qti-assessment-item met qti-outcome-declaration[@external-scored='human']
- Controle: `∃ qti-outcome-declaration[@external-scored='human'] ∧ ¬∃ qti-item-body//qti-rubric-block[contains(concat(' ',@view,' '),' scorer ')] ⇒ note.`
- Categorie: authoring
- Ernst: note
- specRef: `info§4.5.10#RootCharacteristic_OutcomeDeclaration.Attr_external-scored`, `info§5.120.2#DataCharacteristic_RubricBlock.Attr_view`, `info§5.120.1#DataCharacteristic_RubricBlock.Attr_use`
- Bron: editor (ADR 0022), ontwerp 3c

## AUTH-13

**Juist punt valt buiten de scoringsgebieden.** Bij een responsvariabele met base-type point en zowel qti-correct-response als qti-area-mapping ligt een punt uit de correct response niet in een gebied met mapped-value > 0. Telt bij overlap het eerste gebied dat het punt bevat (info §7.4, ADR 0018), dan moet dát gebied een positieve waarde hebben. De getoonde oplossing levert dan geen punten op. Niet te controleren (en dus geen melding) als de coords van het gebied procenten bevatten (COORDS-01, ADR 0030). Warning: de kandidaat kan het item gewoon maken; alleen de oplossing klopt niet.

- Context: qti-response-declaration[@base-type='point'] met qti-correct-response en qti-area-mapping (select point, position object)
- Controle: `∀ punt p in correct-response: eerste qti-area-map-entry die p bevat heeft mapped-value > 0; anders warning.`
- Categorie: authoring
- Ernst: warning
- specRef: `info§5.115.5#DataAttribute_ResponseDeclaration_qti-correct-response`, `info§7.4#Derived_AreaMapEntry`, `info§5.5#Data_AreaMapping`, `info§5.35#Data_CorrectResponse`, `info§7.4.2#DerivedCharacteristic_AreaMapEntry.Attr_coords`
- Bron: editor (ADR 0022, 0030), ontwerp 3b

## AUTH-14

**Gebied nog niet getekend.** Een gebied is als plaatshouder bewaard omdat de auteur het nog niet getekend heeft (ADR 0013): op qti-hotspot-choice of qti-associable-hotspot staat data-qte-not-drawn='true'; bij select point en position object, waar qti-area-map-entry geen data-* toelaat, staat op de interactie data-qte-not-drawn met de 1-gebaseerde posities van de plaatshouder-entries in de qti-area-mapping (spatiegescheiden). De plaatshoudercoördinaten zijn geldig maar betekenisloos. Error zoals ALT-01: blokkeert export, opslaan gaat door. Bij export mag geen data-qte-not-drawn in de uitvoer staan.

- Context: qti-hotspot-choice, qti-associable-hotspot, qti-select-point-interaction, qti-position-object-interaction met @data-qte-not-drawn
- Controle: `@data-qte-not-drawn aanwezig (≠ 'false', ≠ '') ⇒ error.`
- Categorie: authoring
- Ernst: error
- specRef: `info§4.1.9#RootCharacteristic_AssessmentItem.Attr_dataExtension`, `info§7.9#Derived_Coords`, `info§5.67#Data_HotspotChoice`, `info§5.7#Data_AssociableHotspot`, `info§5.128#Data_SelectPointInteraction`, `info§5.107#Data_PositionObjectInteraction`
- Bron: editor (ADR 0013, 0022, 0030), ontwerp 3b

## AUTH-15

**Gap zonder juist woord.** Een qti-gap-match-interaction heeft een sleutel (qti-correct-response, of een qti-mapping met een map-entry met mapped-value > 0), maar een qti-gap komt daarin nergens als doel voor. Die gap telt nooit mee en de getoonde oplossing laat hem leeg; meestal is het woord vergeten. Warning (onvoltooid; geldige QTI). Geen melding als het item helemaal geen sleutel heeft (dan AUTH-01), en geen melding als de gap required='true' heeft (dan AUTH-11, error). Niet voor qti-graphic-gap-match-interaction: daar zijn gebieden zonder keuze een gewoon ontwerp (afleiders; elk gebied mag nul of meer keuzes krijgen, info §5.60); een gebied met match-min ≥ 1 valt onder AUTH-11.

- Context: qti-gap in qti-gap-match-interaction
- Controle: `sleutel aanwezig ∧ gap-identifier komt niet voor als tweede waarde van een directedPair in qti-correct-response of in een map-key met mapped-value > 0 ∧ ¬@required='true' ⇒ warning (parameters: gap, interaction).`
- Categorie: authoring
- Ernst: warning
- specRef: `info§5.57#Data_GapMatchInteraction`, `info§5.55.5#DataCharacteristic_Gap.Attr_required`
- Bron: editor (ADR 0022), ontwerp 3a

## AUTH-16

**Taal ontbreekt.** Een qti-assessment-item of qti-assessment-stimulus zonder xml:lang heeft geen taal: voorlezen, schermlezers en de keuze van een vertaling weten dan niet welke taal de inhoud is. QTI eist het niet (language [0..1], info §4.1.4 en §4.3.4; geen default); dit is een editorregel (ADR 0038). Geen taal op item of stimulus is een note (tip): na openen of omzetten geldt het vaak voor alle bestanden tegelijk, en de packing list biedt één knop voor allemaal. Blokkeert export niet. xml:lang="" is een bewuste keuze 'onbekend' (ADR 0016) en geeft geen melding. Tweede geval: een qti-card-entry zonder xml:lang in een qti-card met support='keyword-translation'; de player kan zo'n vertaling niet kiezen (entries onderscheiden zich met xml:lang, info §5.27.1). Bij andere supports geen melding, want daar mogen data-*-attributen het onderscheid maken. Elementen in het item zonder lang/xml:lang erven de taal en geven geen melding.

- Context: qti-assessment-item, qti-assessment-stimulus; qti-card-entry in qti-card[@support='keyword-translation']
- Controle: `root (item of stimulus) zonder @xml:lang ⇒ note 'no-language'; qti-card-entry zonder @xml:lang (en zonder xml:lang op een voorouder binnen de kaart) met ouder qti-card[@support='keyword-translation'] ⇒ warning 'translation-without-language' (parameter: catalog-id).`
- Categorie: authoring
- Ernst: note
- specRef: `info§4.1.4#RootCharacteristic_AssessmentItem.Attr_language`, `info§4.3.4#RootCharacteristic_AssessmentStimulus.Attr_language`, `info§5.27.1#DataCharacteristic_CardEntry.Attr_language`
- Bron: editor (ADR 0038), ontwerp 7

## AUTH-17

**Vaste sleutel in een variërende vraag.** Een template-item trekt willekeurige waarden en toont ze in de vraag, maar een responsevariabele heeft een vaste qti-correct-response die template processing niet zet, en de response processing leest geen templatevariabele. Elke clone krijgt dan dezelfde sleutel terwijl de vraag verandert (info §2.7: een clone verschilt alleen in de templatewaarden; de sleutel per clone zet qti-set-correct-response). Geldige QTI; editorregel (ADR 0044 §1), warning. Geen melding als een sleutel van het type identifier, pair of directedPair een keuze noemt die een berekende templatevariabele toont (een waarde die template processing uit andere templatevariabelen afleidt; in MathML mi of ci alleen als de declaratie math-variable = true heeft, info §2.3.3): de keuze verandert mee, haar identifier niet. Geen melding bij een sleutel als qti-mapping of qti-area-mapping, en niet zonder willekeur in de template processing.

- Context: qti-response-declaration met qti-correct-response in een qti-assessment-item met qti-template-processing
- Controle: `template processing bevat qti-random, qti-random-integer of qti-random-float (elke diepte) ∧ de vraag toont een templatevariabele (qti-printed-variable naar een templatedeclaratie, een templatedeclaratie met math-variable of param-variable = true, of een qti-template-block/-inline) ∧ R heeft qti-correct-response ∧ geen qti-set-correct-response met identifier R ∧ de response processing (een RP-template telt als leeg) bevat geen qti-variable en geen variabele-referentie in een attribuut naar een templatedeclaratie ⇒ warning 'fixed-key' (parameter: response).`
- Categorie: authoring
- Ernst: warning
- specRef: `info§2.7#Main2p7`, `info§6.50.5#AbstractAttribute_TemplateRuleGroup_qti-set-correct-response`, `info§5.35#Data_CorrectResponse`
- Bron: editor (ADR 0044), ontwerp 6

## AUTH-18

**Keuzes in verschillende vragen delen een zichtbaarheidsschakelaar.** Twee of meer keuzes in verschillende interacties hebben dezelfde identifier en dezelfde template-identifier. Zichtbaarheid vergelijkt de templatevariabele alleen met de identifier van de keuze (info §5.132.4), dus die keuzes zijn altijd samen zichtbaar of samen verborgen. Geldige QTI: hergebruik van keuze-identifiers over interacties komt voor in de voorbeelden van 1EdTech, en ID-01 geldt per interactie (ADR 0044 §2). Editorregel, warning.

- Context: qti-simple-choice, qti-simple-associable-choice, qti-inline-choice, qti-gap, qti-gap-text, qti-gap-img, qti-hottext, qti-hotspot-choice, qti-associable-hotspot
- Controle: `groepeer keuze-elementen met @template-identifier op (identifier, template-identifier); een groep met elementen uit ≥ 2 verschillende interacties ⇒ warning 'shared-visibility' op elk element (parameters: identifier, template-identifier).`
- Categorie: authoring
- Ernst: warning
- specRef: `info§5.132.4#DataCharacteristic_SimpleChoice.Attr_show-hide`, `info§5.132.3#DataCharacteristic_SimpleChoice.Attr_template-identifier`, `info§5.132.1#DataCharacteristic_SimpleChoice.Attr_identifier`
- Bron: editor (ADR 0044), ontwerp 6

## AUTH-19

**Het mediabestand loopt, de vraag niet.** qti-media-interaction/@loop zet continu afspelen aan, "subject to max-plays" (info §5.92.4; default false). Een audio of video in de interactie kan ook een eigen HTML-loop hebben (info §5.9.6, §5.166.6). Hoe die twee samengaan, zegt de spec niet. Staat loop op het mediabestand en niet op de interactie, dan spreken de twee elkaar tegen: de interactie zegt niet herhalen, het bestand wel, en het is onduidelijk of max-plays de herhalingen telt. De ene player volgt het bestand, de andere de interactie. Editorregel (ADR 0032, 0049): warning, blokkeert niets.

- Context: audio[@loop], video[@loop] binnen qti-media-interaction
- Controle: `audio of video met @loop = "true" of "loop" (XSD-enumeratie true|false|loop, die het HTML-booleanattribuut vertaalt; "false" telt als uit) als nakomeling van qti-media-interaction waarvan @loop ontbreekt of false/0 is (xs:boolean, default false) ⇒ warning "media-loops" op het audio/video-element (parameter: element = audio|video). Snelle oplossingen: (1) loop op de interactie zetten en van het bestand halen; (2) loop van het bestand halen. De editor schrijft zelf nooit loop="false" op audio/video (een HTML-player leest elke aanwezige loop als aan); hij laat het attribuut weg.`
- Categorie: authoring
- Ernst: warning
- specRef: `info§5.92.4#DataCharacteristic_MediaInteraction.Attr_loop`, `info§5.9.6#DataCharacteristic_Audio.Attr_loop`, `info§5.166.6#DataCharacteristic_Video.Attr_loop`
- Bron: editor (ADR 0032, 0049), dekkingsaudit

## AUTH-20

**Vraagelementen in een gedeelde tekst.** StimulusBodyDType weigert interacties, feedback, template-elementen en printed variables alleen op het hoogste niveau; genest in een div of p zijn ze XSD-geldig, en info§5.137 noemt interacties in de stimulus body. Een stimulus declareert geen variabelen, en de spec zegt niet waaraan zulke elementen binden. De editor biedt ze in een gedeelde tekst niet aan (ADR 0050 herstel 7); gelezen materiaal wordt bewaard en krijgt deze warning (ADR 0015 correctie 2026-12-05). Blokkeert niets.

- Context: nakomelingen van qti-stimulus-body
- Controle: `elk element in de QTI-namespace onder qti-stimulus-body met lokale naam die eindigt op '-interaction' (ook qti-custom-interaction en qti-portable-custom-interaction), of gelijk aan qti-feedback-block, qti-feedback-inline, qti-template-block, qti-template-inline, qti-printed-variable, qti-rubric-block ⇒ warning 'question-element' op het buitenste zulke element (parameter: element = lokale naam); geneste vraagelementen daarbinnen niet apart melden. Op het hoogste niveau is het al een XSD-fout; dan niet ook deze melding.`
- Categorie: authoring
- Ernst: warning
- specRef: `info§5.137#Data_StimulusBody`, `info§4.3#Root_AssessmentStimulus`
- Bron: editor (ADR 0015, 0050), XSD StimulusBodyDType

## AUTH-21

**Richting van de keuzes: attribuut en klasse zeggen iets anders.** qti-choice-interaction/@orientation en qti-order-interaction/@orientation zijn "a hint to rendering systems that the choices have an inherent vertical or horizontal interpretation" (info §5.30.4, §5.97.4). De klassen qti-orientation-horizontal en qti-orientation-vertical zeggen hetzelfde via de vocabulary (vocab §1.2.1). De spec zegt niet welke van de twee wint als ze elkaar tegenspreken; de ene speler volgt het attribuut, de andere de klasse. Editorbesluit (ADR 0011): de editor houdt ze bij schrijven gelijk, bij lezen wint het attribuut, en een afwijkende klasse wordt gemeld. Warning: blokkeert niets.

- Context: qti-choice-interaction en qti-order-interaction met een orientation-attribuut en een qti-orientation-*-klasse
- Controle: `attribuut orientation = horizontal of vertical (andere waarden: XSD) én class bevat precies één van qti-orientation-horizontal / qti-orientation-vertical die een andere richting zegt dan het attribuut ⇒ warning "conflict" op de interactie, attribuut class (parameters: attribute = de waarde van orientation, class = de richting van de klasse). Een klasse zonder attribuut, een attribuut zonder klasse en beide gelijk: geen melding. Bevat class beide richtingen, dan telt de laatste in het class-attribuut (de editor schrijft er één). Snelle oplossing: de klasse aan het attribuut aanpassen ("Use the orientation attribute").`
- Categorie: authoring
- Ernst: warning
- specRef: `info§5.30.4#DataCharacteristic_ChoiceInteraction.Attr_orientation`, `info§5.97.4#DataCharacteristic_OrderInteraction.Attr_orientation`, `vocab§1.2.1.4#h.wwbbogz9iw9r`
- Bron: editor (ADR 0011), dekkingsaudit

## AUTH-22

**Een sprongregel of voorwaarde op een sectiescore die op dat punt niet gehaald kan worden.** Een branch rule (info§5.23) of pre-condition (qti-pre-condition, alleen in de XSD) die de score van een sectie vergelijkt met een getal, kan nooit waar worden als de sectie op dat punt minder punten kan hebben opgebracht dan het getal vraagt: de regel doet dan nooit iets en de auteur merkt dat pas in de toets. De spec zegt niets over zulke regels; dit is editorbeleid (ADR 0013, 0037). Warning: blokkeert niets.

- Context: qti-branch-rule en qti-pre-condition met een van de vormen lt|lte|gt|gte|equal(qti-variable, qti-base-value) op de sectiescore-uitkomst SCORE_<sectie> (ADR 0037 §2)
- Controle: `S = sectie waarvan de variabele de score is (rp/section-score: sectionOfScoreOutcome). Bereikbaar maximum M = som van de normal-maximum van SCORE van de items van S die op het regelpunt al beantwoord kunnen zijn: bij een branch rule de items tot en met de eigenaar, bij een pre-condition de items vóór de eigenaar; met qti-selection select=n tellen alleen de n hoogste. Een item zonder bekende normal-maximum, een gewicht (qti-weight, weight-identifier), een sectie-ref of een ontbrekend itembestand maakt M onbekend: dan geen melding. gt waar M <= waarde, gte waar M < waarde, equal waar M < waarde (en waarde >= 0) ⇒ warning "never-true" op de regel (parameters: rule = branch-rule|pre-condition, section = titel of identifier, value, max = M). lt en lte worden niet beoordeeld.`
- Categorie: authoring
- Ernst: warning
- specRef: `info§5.23#Data_BranchRule`
- Bron: editor (ADR 0013, ADR 0037), walkthrough 2026-12-19 (H9)

## AUTH-23

**Kopcel zonder tekst.** Een kopcel (th) zonder tekst geeft hulpmiddelen geen naam voor de cellen eronder of ernaast. Dit is GEEN spec-eis en GEEN WCAG-eis: info§5.140 (TDH) en de XSD (TDHDType is mixed, zonder minimum) staan een lege th toe, en impl, guide en vocab zeggen er niets over. WCAG 2.2 heeft geen succescriterium dat tekst in een th vraagt (1.3.1 gaat over het vastleggen van structuur). De regel volgt de best practice van axe-core: 'empty-table-header' ("Ensure table headers have discernible text"), met in axe-core 4.14.1 alleen de tags cat.name-role-value en best-practice, zonder wcag-tag. Editorbeleid (lead, 2026-12-22, walkthrough tabellen H5). Uitzondering: de linkerbovencel van een tabel met zowel kolom- als rijkoppen is vaak met reden leeg (de hoek boven de rijkoppen). Warning: blokkeert niets.

- Context: th (ook in geneste tabellen; elke tabel apart)
- Controle: `tekst(th) = th heeft niet-witruimte-tekst in een afstammeling, of een img met niet-lege @alt, of een math-element, of een niet-lege @aria-label, of een @aria-labelledby. Een th zonder tekst(th) ⇒ warning 'empty-header-cell'. Uitzondering, geen melding: de th is de eerste cel van de eerste rij van zijn tabel (eerste tr in thead, anders de eerste tr van de tabel), en die rij bevat nog een th, en een andere rij van dezelfde tabel begint met een th. Geen automatische fix: de auteur typt de kop, of maakt er een gewone cel van (td).`
- Categorie: authoring
- Ernst: warning
- specRef: `info§5.140#Data_TDH`
- Bron: editor (best practice, axe empty-table-header), walkthrough 2026-12-22 (H5)

## AUTH-24

**Vraag in een bijschrift.** Een interactie (qti-*-interaction) in een caption of figcaption. De XSD staat het toe (caption en figcaption nemen flow-inhoud, asi§5.42), maar een speler toont een bijschrift niet noodzakelijk als plek om te antwoorden. Editorbeleid (ADR 0068 punt 3): de editor biedt het niet aan, een import kan het bevatten. Warning: blokkeert niets.

- Context: qti-*-interaction met caption of figcaption als voorouder
- Controle: `Een element met een naam die op -interaction eindigt in de QTI-namespace en met een voorouder caption of figcaption ⇒ warning 'question-in-caption' op de interactie (één per interactie). Geen automatische fix: de docent verplaatst de vraag naar de tekst.`
- Categorie: authoring
- Ernst: warning
- specRef: `info§5.42#Data_Details`
- Bron: editor (ADR 0068 punt 3), lead 2026-12-23

## VOCAB-01

**Waarden van de mediaspeler-attributen.** De vier attributen uit de shared vocabulary voor qti-media-interaction hebben een vast waardebereik (vocab §1.2.11): data-qti-media-player-controls is een of meer van none, default, play, rewind, captions, audioDescription (hoofdlettergevoelig), gescheiden door witruimte; none en default staan alleen. data-qti-media-player-pause-delay is een aantal seconden ≥ 0; data-qti-media-player-pause-duration een aantal seconden > 0; data-qti-media-player-pause-count een geheel getal > 0 ('an integer > 0', §1.2.11.4). De spec laat open of controls één waarde of een lijst is ("which specific controls you wish to display") en of seconden decimalen mogen hebben; wij accepteren een lijst en decimalen, de editor schrijft hele seconden. Warning en geen error: de XSD kent de attributen niet (alleen als data-*, EXT-01) en een player negeert een waarde die hij niet kent. Een onbekende waarde uit een geopend bestand blijft staan. De vormen zonder data- uit de koppen van §1.2.11.2–4 zijn geen attributen (EXT-01).

- Context: qti-media-interaction/@data-qti-media-player-controls, -pause-delay, -pause-duration, -pause-count
- Controle: `controls: tokens ⊆ {none, default, play, rewind, captions, audioDescription}, ≥ 1 token, none/default alleen; pause-delay: decimaal ≥ 0; pause-duration: decimaal > 0; pause-count: geheel getal ≥ 1. Anders warning.`
- Categorie: spec
- Ernst: warning
- specRef: `vocab§1.2.11.1#data-attribute-data-qti-media-player-controls`, `vocab§1.2.11.2#data-attribute-qti-media-player-pause-delay`, `vocab§1.2.11.3#data-attribute-qti-media-player-pause-duration`, `vocab§1.2.11.4#data-attribute-qti-media-player-pause-count`
- Bron: vocab

## DETAILS-01

**details alleen waar flow-inhoud mag.** Een details-element mag alleen staan in een ouder waarvan het XSD-contentmodel details bevat (flow-inhoud: div, li, td, th, dd, blockquote, figure, section en de andere HTML5-secties, qti-prompt, qti-simple-choice, qti-simple-associable-choice, qti-interaction-markup, qti-html-content, en qti-content-body van modal feedback, test feedback, rubric- en template-blocks). Direct in qti-item-body, qti-stimulus-body, de qti-content-body van een qti-feedback-block, qti-gap-match-interaction en qti-hottext-interaction is het XSD-ongeldig: die staan alleen blokinhoud toe, en details hoort bij FlowContentModel, niet bij de blokgroep. Ook in p en in inline-elementen is details ongeldig.

- Context: details (ASI 3.0.1).
- Controle: `het contentmodel van het XSD-type van de ouder (bij qti-content-body: het type dat bij zijn ouder hoort) bevat details niet. Toetsen met allowsChild(parent, 'details') van qti-model (uit de XSD, ADR 0055 §5), niet met een vaste lijst in de code.`
- Categorie: spec
- Ernst: error
- specRef: `info§5.42#Data_Details`, `info§5.79#Data_ItemBody`, `info§5.137#Data_StimulusBody`, `info§5.50#Data_FeedbackContentBody`
- Bron: xsd (ASI 3.0.1: DetailsDType staat in de flow-contentmodellen, niet in ItemBodyDType, StimulusBodyDType, FeedbackContentBodyDType, GapMatchInteractionDType en HotTextInteractionDType), info-model (Details: parent FlowContentModel), editor (ADR 0055 §5)
- **Correctie (opmerking):** De oplossing 'Put it in a section' (ADR 0055 §5: wikkelt in een div) is geldig in alle vijf blok-ouders: div staat in hun contentmodel en details staat in DivDType (nagerekend met libxml2: details direct in qti-item-body en in de content-body van een feedback-block ongeldig, in een div daarbinnen geldig). Bied hem alleen aan als div in de ouder mag; in p of een inline-element mag div ook niet; de oplossing daar is 'Move after the paragraph' (besluit lead): de details komt als zelfstandig blok direct na de p (bij een inline-element: na het blok waarin het staat), zoals de insert-regel 'na het blok'. Staat die p in een ouder die details niet toestaat (qti-item-body, qti-stimulus-body, de content-body van een feedback-block, gap-match of hottext; precies de vijf blok-ouders), dan komt de details na de p in een div, anders is het resultaat opnieuw XSD-ongeldig. In al die ouders mag div.

## CHILD-01

**Kinderen in de volgorde en aantallen van het contentmodel.** De kind-elementen van een QTI-element staan in een volgorde en in aantallen die het XSD-contentmodel van het type van de ouder toestaat (xs:sequence-volgorde, minOccurs, maxOccurs). Voorbeeld: in qti-interaction-markup (InteractionMarkupDType) komt eerst de flow-inhoud en daarna pas template* (info§5.76: kinderen flowStaticGroup, dan template); een template vóór een div is XSD-ongeldig ('Element div: This element is not expected. Expected is ( template )'). Andere vaste volgordes die de editor zelf schrijft: summary als eerste kind van details (DetailsDType), caption, col, colgroup, thead, tbody|tr, tfoot in table (TableDType), source* vóór img in picture (PictureDType), source* vóór track* in audio en video (AudioDType/VideoDType; die hebben geen andere inhoud), qti-label vóór de qti-inline-choice-elementen (InlineChoiceInteractionDType), en de kinderen van qti-portable-custom-interaction (modules, markup, template-variable, context-variable, stylesheet, catalog-info).

- Context: Elk element in de ASI-namespace waarvan het contentmodel een volgorde of maximum vastlegt; in elk geval qti-interaction-markup, details, table, picture, audio, video, qti-inline-choice-interaction en qti-portable-custom-interaction.
- Controle: `alle element-kinderen zijn elk afzonderlijk toegestaan (allowsChild(ouder, kind) is waar voor elk kind) en toch is acceptsChildren(pad van de ouder, namen van de kinderen in documentvolgorde) onwaar ⇒ error. Een kind dat op zich al niet in de ouder mag, meldt deze regel niet: dat is aan de specifieke regel (bijv. DETAILS-01, NEST-01, RUBRIC-01) of aan de XSD-controle, zodat er geen dubbele melding komt. Kinderen in een andere namespace onder een lax-wildcard (qti-interaction-markup, template, PCI-modules) tellen niet mee. Ontbrekende verplichte kinderen (minOccurs) meldt de regel alleen als het element niet net door de editor is aangemaakt en nog leeg is (onvoltooid werk is voor de AUTH-regels).`
- Categorie: spec
- Ernst: error
- specRef: `info§5.76#Data_InteractionMarkup`, `info§5.76.2#DataAttribute_InteractionMarkup_template`
- Bron: xsd (ASI 3.0.1: xs:sequence in InteractionMarkupDType, DetailsDType, TableDType, PictureDType, AudioDType, VideoDType, InlineChoiceInteractionDType, PortableCustomInteractionDType en de andere typen met een vaste volgorde), info-model (InteractionMarkup: children flowStaticGroup, template)
- **Correctie (opmerking):** Fix alleen voor template in qti-interaction-markup: 'Move templates to the end' zet alle template-elementen, in hun eigen volgorde, achter de laatste andere kind van de markup; dat is altijd geldig, omdat template* het laatste deel van de sequence is en template geen attributen heeft (TemplateDType). Voor de andere volgordes geen automatische fix: de melding noemt de verwachte volgorde uit allowedChildren(ouder). Nagerekend met libxml2 (validateQti): markup met div en daarna template geldig; template vóór div ongeldig; template met een id ongeldig (TemplateDType heeft geen attributen, dat is een attribuutfout en valt niet onder deze regel).

## PREV-01

**Template-constraint niet te halen.** Een qti-template-constraint die onwaar (of NULL) blijft laat template processing opnieuw beginnen tot hij waar is of het maximum aantal iteraties is bereikt; de spec noemt dat maximum maar geen getal. Daarna gelden de defaults uit de declaraties en gaat de verwerking door met de volgende regel. De editor stopt na 100 pogingen (ADR 0014) en meldt dat de voorwaarde in de praktijk niet te halen is; de getoonde waarden komen dan uit de defaults.

- Context: qti-template-processing/qti-template-constraint
- Controle: `tijdens het trekken: na policy.maxTemplateAttempts (100) herstarts nog steeds een onware constraint; per constraint het aantal keer dat hij faalde.`
- Categorie: preview
- Ernst: warning
- specRef: `info§5.150#Data_TemplateConstraint`, `info§2.7.3`
- Bron: info-model, editor (ADR 0014)

## PREV-02

**SCORE is leeg na de poging.** SCORE is na de gedane pogingen NULL. Een numerieke outcome zonder default begint op 0 en wordt daarop teruggezet (info§2.2.2.3; info§2.5 zegt "or NULL if no default", ADR 0033 volgt §2.2.2.3). NULL ontstaat dus alleen als de response processing NULL toekent (bijvoorbeeld een som met een NULL-operand of een qti-null) of als SCORE geen numerieke base-type heeft. Een player toont dan geen score; de editor waarschuwt.

- Context: qti-outcome-declaration[@identifier="SCORE"]
- Controle: `tijdens de preview: de waarde van SCORE is NULL na het einde van de poging(en).`
- Categorie: preview
- Ernst: warning
- specRef: `info§2.2.2.3`, `info§2.5`
- Bron: info-model, editor (ADR 0014, 0033)

## PREV-03

**Niet voor te vertonen.** Een qti-custom-operator is een extensiemechanisme zonder vastgelegde betekenis; de engine kan hem niet uitvoeren en rekent met NULL. Een qti-custom-interaction (deprecated, eigen aan een afnamesysteem) kan de preview niet tonen, en een qti-portable-custom-interaction alleen als de module te laden is. De preview zegt dat deze delen niet te beoordelen zijn; dat is geen fout in het item.

- Context: qti-custom-operator, qti-custom-interaction, qti-portable-custom-interaction
- Controle: `tijdens de preview: het item bevat een qti-custom-operator of een qti-custom-interaction, of een PCI waarvan de module (qti-interaction-modules) niet te laden is (canLoadModule).`
- Categorie: preview
- Ernst: note
- specRef: `info§5.37#Data_CustomOperator`, `info§2.11.3.2`, `info§5.36#Data_CustomInteraction`, `info§5.106#Data_PortableCustomInteraction`, `info§7.17#Derived_InteractionModule`
- Bron: info-model, impl (§3.2.22), editor (ADR 0014, 0047)

## Weggelaten bronregels

- schematron:RULE_SET_SPECIFIC_CLASS_RESPONSEDEC (regel 1, context qti-inline-choice-interaction): Test @max-choices op qti-inline-choice-interaction, dat dat attribuut niet heeft; de regel kan nooit vuren. De bedoelde eis (inline choice is altijd single cardinality) zit in BIND-02.
- schematron:RULE_SET_SPECIFIC_CLASS_RESPONSEDEC (regel 2, context qti-choice-interaction): Niet verwijderd maar opgegaan in BIND-02 (extra-eis bij qti-choice-interaction).
