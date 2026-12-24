# Audit van de regels in spec/rules/catalog.json (24-12-2026)

Basis: 173ca68 + model-validatie-stack. 128 regels; per regel: (a) zegt de melding wat er mis is en wat de docent doet, (b) is er een knop of handeling, (c) spec-verwijzing en test.

## Uitkomst
- (a) 120 meldingvarianten zeiden niet wat de docent moet doen en hadden geen knop die dat zegt; er is een korte handeling aan toegevoegd (`messages.en.ts`). Woordkeuze: `vocabulary.test.ts` (W29, W30a, W30b) dekt `validation.*` en `fix.*`.
- (b) Een spec-fout zonder knop had in de kantlijn alleen "Show where" of niets. Nieuw: **Show in XML view**, met de cursor op het element (`e2e/problem-xml.spec.ts`).
- (c) Alle 128 regels hebben een spec-verwijzing en een test (`catalog.test.ts`, `case-coverage.test.ts`). Alleen AUTH-04, AUTH-06 en AUTH-08 verwijzen naar `policy`: dat zijn editorregels (ADR 0022).

- Uit de qti2-corpusdoorloop (ontwerper-a, H3): TEST-10 noemt het item bij zijn titel en zegt het gevolg; soorten waarden in formulemeldingen ("single float") staan in docentwoorden; AUTH-16 zegt niet meer "This document". De knop "Swap the two parts" (AUTH-11) verscheen al bij alle 24 omgedraaide paren in het corpus.

## Grotere punten (niet gedaan)
| Maat | Punt |
|---|---|
| M | Toets- en pakketmeldingen (TEST-02/05/07, PKG-03/05, STIM-01 in het pakket) hebben geen XML-weergave; een knop daarvoor vraagt een XML-weergave voor toets en packing list. |
| M | Meer fixes: SCOPE-01 (gap/hottext verwijderen), SHOW-02 (vraag uit feedback halen), DECL-01 (hernoemen), TABLE-01 (col of colgroup weghalen), PAT-01 (patroon weghalen), STIM-01 en TEST-07 (verwijzing verwijderen), STIM-02. |
| M | "Why" toont ruwe spec-ankers (`bind-3.0.1#SchematronRules, info§5.132#...`); leesbare paragraaftitels zijn vriendelijker. |
| M | Meldingen over onderdelen die alleen in XML bestaan (data-ssml, aria-*, bdo, xpointer, href) houden XML-woorden. |
| M | qti2-corpus H4: "No language is set" (AUTH-16) staat bij 88 van 108 vragen; een handeling op pakketniveau ("Set the language of N items") of de import neemt de taal over. |
| M | qti2-corpus K3: bij een los geopend .xml-bestand zegt PKG-01 "not in the package"; beter "not next to this file". De regel weet niet dat het pakket om één bestand heen is gemaakt. |
| S | Show in XML view zet de cursor bij het element, maar selecteert het niet. In een dev-build (StrictMode) gaat de cursorplaats verloren bij de dubbele mount. |

## Per regel
"was goed": ongewijzigd. "aangevuld (n/m)": n van de m varianten kregen een handeling. Tests: aantal test- en specbestanden dat de regel noemt.

| Regel | Ernst | (a) Melding | (b) Knop of handeling | (c) Spec | Tests |
|---|---|---|---|---|---|
| EXT-01 | error | was goed | knop: lang-to-xml-lang, remove-attribute; anders Show in XML view | bind-3.0.1#SchematronRules (+1) | 7 |
| NEST-01 | error | aangevuld (1/1) | Show in XML view | bind-3.0.1#SchematronRules (+1) | 4 |
| MINMAX-01 | error | was goed | knop: lower-max, raise-min; anders Show in XML view | info§5.30.2#DataCharacteristic_ChoiceInteraction.Attr_max-choices (+1) | 5 |
| MINMAX-02 | error | was goed | knop: lower-max, raise-min; anders Show in XML view | info§5.8#Data_AssociateInteraction (+1) | 4 |
| MINMAX-03 | error | was goed | knop: lower-max, raise-min; anders Show in XML view | info§5.131#Data_SimpleAssociableChoice (+1) | 5 |
| MINMAX-04 | error | was goed | knop: lower-max, raise-min; anders Show in XML view | info§5.92.3#DataCharacteristic_MediaInteraction.Attr_max-plays (+1) | 4 |
| MINMAX-05 | error | was goed | knop: upper-to-lower, lower-to-upper; anders Show in XML view | info§5.134#Data_SliderInteraction (+1) | 4 |
| STRID-01 | error | aangevuld (1/1) | Show in XML view | info§5.162#Data_TextEntryInteraction (+1) | 2 |
| BIND-01 | error | was goed | knop: declare-response; anders Show in XML view | info§5.15.7#DataCharacteristic_BasePromptInteraction.Attr_response-identifier | 8 |
| IDREF-01 | error | aangevuld (1/2) | knop: new-id; anders Show in XML view | info§5.162.1#DataCharacteristic_TextEntryInteraction.Attr_response-identifier | 10 |
| BIND-02 | error | was goed | knop: make-cardinality-single, make-cardinality-multiple, make-type-identifier e.a.; anders Show in XML view | info§5.30#Data_ChoiceInteraction (+1) | 4 |
| BIND-03 | error | was goed | knop: one-choice, make-multiple; anders Show in XML view | info§5.30.2#DataCharacteristic_ChoiceInteraction.Attr_max-choices (+1) | 7 |
| ORDER-01 | error | was goed | knop: fit-min, fit-max, lower-min e.a.; anders Show in XML view | info§5.97.2#DataCharacteristic_OrderInteraction.Attr_min-choices (+1) | 5 |
| POS-01 | error | was goed | knop: min-one; anders Show in XML view | info§5.107.2#DataCharacteristic_PositionObjectInteraction.Attr_min-choices | 4 |
| STR-01 | error | was goed | knop: lower-max, raise-min; anders Show in XML view | info§5.48.6#DataCharacteristic_ExtendedTextInteraction.Attr_max-strings (+1) | 4 |
| HOT-01 | error | was goed | knop: move-to-end; anders Show in XML view | info§5.68#Data_HotspotInteraction (+1) | 7 |
| COORDS-01 | error | was goed | knop: close-polygon; anders Show in XML view | info§7.9#Derived_Coords (+10) | 5 |
| PCI-03 | error | aangevuld (1/1) | Show in XML view | info§5.106.2#DataCharacteristic_PortableCustomInteraction.Attr_module | 2 |
| PCI-05 | warning | aangevuld (1/1) | handeling in de melding | impl§3.7.12.4#h.kcjqymxla265 (+1) | 3 |
| SCOPE-01 | error | aangevuld (3/3) | Show in XML view | info§5.55#Data_Gap (+2) | 3 |
| ID-01 | error | was goed | knop: new-identifier; anders Show in XML view | info§5.132.1#DataCharacteristic_SimpleChoice.Attr_identifier | 7 |
| INC-01 | error | was goed | knop: remove-attribute; anders Show in XML view | info§2.12#Main2p12 (+1) | 4 |
| INC-02 | error | aangevuld (1/1) | Show in XML view | info§2.12#Main2p12 (+1) | 6 |
| INC-03 | error | aangevuld (1/1) | Show in XML view | info§2.12#Main2p12 (+1) | 3 |
| SHOW-01 | error | aangevuld (3/3) | Show in XML view | info§5.49.1#DataCharacteristic_FeedbackBlock.Attr_outcome-identifier (+2) | 3 |
| SHOW-02 | error | aangevuld (5/5) | Show in XML view | info§5.49#Data_FeedbackBlock (+5) | 3 |
| PV-01 | error | aangevuld (2/2) | Show in XML view | info§7.30#Derived_PrintedVariable | 3 |
| RP-01 | error | aangevuld (1/1) | Show in XML view | bind-3.0.1#SchematronRules (+1) | 2 |
| RUBRIC-01 | error | was goed | knop: unwrap; anders Show in XML view | bind-3.0.1#SchematronRules (+1) | 4 |
| RUBRIC-02 | error | aangevuld (1/2) | Show in XML view | info§4.4.11#RootAttribute_AssessmentTest_qti-rubric-block (+3) | 3 |
| OUTCOME-01 | error | was goed | knop: move-into-range, remove-normal-maximum, remove-mastery; anders Show in XML view | info§4.5.9#RootCharacteristic_OutcomeDeclaration.Attr_mastery-value (+2) | 4 |
| ARIA-01 | error | was goed | knop: remove-role; anders Show in XML view | bind-3.0.1#SchematronRules | 4 |
| ARIA-02 | error | was goed | knop: remove-role; anders Show in XML view | bind-3.0.1#SchematronRules | 5 |
| ARIA-03 | error | was goed | knop: max-to-min, min-to-max; anders Show in XML view | info§5.2.31#DataCharacteristic_ARIABase.Attr_aria-valuemax (+1) | 4 |
| ARIA-04 | warning | was goed | knop: make-false | info§5.2.16#DataCharacteristic_ARIABase.Attr_aria-checked | 4 |
| Q-01 | warning | was goed | knop: remove-quotes | info§5.111#Data_Q | 4 |
| PCI-01 | error | aangevuld (1/1) | Show in XML view | bind-3.0.1#SchematronRules (+2) | 2 |
| PCI-02 | error | aangevuld (1/2) | Show in XML view | bind-3.0.1#SchematronRules (+1) | 2 |
| LABEL-01 | error | was goed | knop: set-tool-name, set-tool-version; anders Show in XML view | info§5.20.5#DataCharacteristic_BaseSequenceXBase.Attr_label (+2) | 4 |
| DECL-01 | error | aangevuld (2/2) | Show in XML view | info§5.115.1#DataCharacteristic_ResponseDeclaration.Attr_identifier (+1) | 3 |
| DECL-02 | error | aangevuld (1/2) | knop: remove-base-type; anders Show in XML view | info§5.115.3#DataCharacteristic_ResponseDeclaration.Attr_base-type | 5 |
| DECL-03 | error | aangevuld (3/3) | Show in XML view | info§2.2.2#Variables (+5) | 3 |
| DECL-04 | warning | was goed | knop: remove-declaration | info§4.1.12#RootAttribute_AssessmentItem_qti-outcome-declaration (+3) | 5 |
| VAL-01 | error | aangevuld (4/4) | Show in XML view | info§7.46#Derived_Value (+4) | 3 |
| MAP-01 | error | aangevuld (5/5) | knop: tell-capitals-apart; anders Show in XML view | info§5.88#Data_Mapping (+1) | 5 |
| RP-02 | error | aangevuld (4/4) | Show in XML view | info§5.130#Data_SetValue (+1) | 2 |
| RP-03 | error | aangevuld (1/1) | Show in XML view | info§5.117#Data_ResponseIf (+1) | 2 |
| EXPR-01 | error | aangevuld (3/3) | Show in XML view | info§2.11#Main2p11 (+2) | 2 |
| EXPR-02 | error | aangevuld (1/1) | Show in XML view | info§2.11#Main2p11 (+2) | 4 |
| EXPR-03 | error | was goed | Show in XML view | info§2.11#Main2p11 (+2) | 2 |
| RPT-01 | error | aangevuld (6/6) | Show in XML view | info§2.5.1#RPTemplate (+1) | 7 |
| RPT-02 | warning | was goed | knop: remove-template | info§4.6#Root_ResponseProcessing | 4 |
| TPL-01 | error | aangevuld (4/4) | Show in XML view | info§6.50#Abstract_TemplateRuleGroup (+2) | 5 |
| TPL-02 | error | aangevuld (3/3) | Show in XML view | info§2.7#Main2p7 (+1) | 3 |
| TPL-03 | error | aangevuld (1/1) | Show in XML view | info§5.150#Data_TemplateConstraint | 3 |
| TPL-04 | error | aangevuld (1/1) | Show in XML view | info§6.50#Abstract_TemplateRuleGroup (+4) | 2 |
| TPL-05 | error | aangevuld (2/2) | Show in XML view | info§7.29.2#DerivedCharacteristic_Param.Attr_value | 2 |
| FB-01 | warning | aangevuld (2/2) | handeling in de melding | info§5.93#Data_ModalFeedback (+3) | 8 |
| ADAPT-01 | warning | was goed | knop: complete-after-first-answer | info§2.2.1#Lifecycle (+1) | 5 |
| CAT-01 | error | aangevuld (1/1) | Show in XML view | info§5.20.8#DataCharacteristic_BaseSequenceXBase.Attr_data-catalog-idref (+1) | 5 |
| CAT-02 | error | aangevuld (1/2) | knop: not-default; anders Show in XML view | info§5.26.1#DataCharacteristic_Card.Attr_support (+1) | 5 |
| CAT-03 | error | aangevuld (2/2) | Show in XML view | info§5.26#Data_Card (+1) | 5 |
| CAT-04 | warning | was goed | knop: delete-card, delete-entry | info§5.26#Data_Card (+1) | 6 |
| SSML-01 | error | aangevuld (2/7) | Show in XML view | info§5.20.10#DataCharacteristic_BaseSequenceXBase.Attr_data-ssml | 2 |
| TTS-01 | warning | aangevuld (1/1) | handeling in de melding | info§5.20.9#DataCharacteristic_BaseSequenceXBase.Attr_data-qti-suppress-tts (+1) | 3 |
| OUT-01 | error | was goed | knop: make-float, make-boolean, make-single; anders Show in XML view | info§2.2.2#Variables (+2) | 4 |
| BIND-04 | error | was goed | knop: delete-response; anders Show in XML view | info§2.2.2#Variables (+1) | 6 |
| BIND-05 | warning | aangevuld (1/2) | handeling in de melding | info§2.4.2.2#TextIng (+2) | 2 |
| TIME-01 | error | was goed | knop: make-time-dependent; anders Show in XML view | info§2.2.2#Variables (+1) | 5 |
| TEST-01 | warning | was goed | knop: remove-rule, make-linear | info§2.8.3#Main2p8p3 (+2) | 5 |
| TEST-02 | error | aangevuld (2/3) | tekst (XML-knop alleen in de itemkantlijn) | info§5.23#Data_BranchRule | 3 |
| TEST-03 | error | was goed | knop: select-required, select-all, with-replacement; anders Show in XML view | info§5.129#Data_Selection (+1) | 5 |
| TEST-04 | error | was goed | knop: replace-dot; anders Show in XML view | info§4.4.1#RootCharacteristic_AssessmentTest.Attr_identifier (+1) | 17 |
| TEST-05 | error | aangevuld (1/1) | tekst (XML-knop alleen in de itemkantlijn) | info§5.159.5#DataCharacteristic_TestPart.Attr_submission-mode (+2) | 2 |
| TEST-06 | warning | was goed | knop: remove-attribute, remove-min-time | info§7.19.6#DerivedCharacteristic_ItemSessionControl.Attr_allow-skipping (+1) | 5 |
| TEST-07 | error | aangevuld (4/4) | tekst (XML-knop alleen in de itemkantlijn) | info§5.6.5#DataCharacteristic_AssessmentItemRef.Attr_href (+2) | 7 |
| STIM-01 | error | aangevuld (5/5) | Show in XML view | info§7.6#Derived_AssessmentStimulusRef | 12 |
| STIM-02 | warning | aangevuld (2/2) | handeling in de melding | impl§3.7.7#shared-stimulus (+1) | 3 |
| PKG-01 | error | aangevuld (4/8) | knop: delete-listed-file, list-href, empty-organizations e.a.; anders Show in XML view | impl§6#h.5esb962k7g83 (+1) | 17 |
| PKG-02 | error | was goed | knop: use-found-type; anders Show in XML view | impl§6#h.5esb962k7g83 | 5 |
| PKG-03 | warning | aangevuld (2/2) | handeling in de melding | impl§6#h.5esb962k7g83 | 10 |
| PKG-04 | error | was goed | knop: use-metadata-identifier, use-document-title, use-metadata-title; anders Show in XML view | md§2.7#LOM (+2) | 13 |
| PKG-05 | error | aangevuld (2/2) | tekst (XML-knop alleen in de itemkantlijn) | impl§6.7#h.nc0z5afcuh5p | 4 |
| PKG-06 | warning | was goed | knop: add-languages | md§2.7.1.3#Gen3 (+1) | 6 |
| PKG-07 | error | was goed | knop: remove; anders Show in XML view | impl§6#h.5esb962k7g83 | 3 |
| PKG-08 | warning | was goed | knop: use-ref-identifiers | info§2.2#Main2p2 (+1) | 6 |
| TEST-08 | error | was goed | knop: delete-section; anders Show in XML view | info§2.8#Main2p8 (+3) | 12 |
| TEST-09 | warning | aangevuld (2/2) | handeling in de melding | info§2.8.2#Main2p8p2 (+5) | 4 |
| TEST-10 | warning | was goed | knop: use-item-identifier | info§4.1.1#RootCharacteristic_AssessmentItem.Attr_identifier (+1) | 7 |
| LANG-01 | warning | was goed | knop: use-lang, use-xml-lang | info§5.20.3#DataCharacteristic_BaseSequenceXBase.Attr_lang (+1) | 4 |
| LANG-02 | error | was goed | Show in XML view | info§5.15.3#DataCharacteristic_BasePromptInteraction.Attr_lang (+2) | 2 |
| TABLE-01 | error | aangevuld (1/4) | knop: span-one, remove-span; anders Show in XML view | info§5.142.3#DataAttribute_Table_col (+5) | 5 |
| TABLE-02 | error | was goed | knop: remove-token, remove-duplicate; anders Show in XML view | info§5.140.1#DataCharacteristic_TDH.Attr_headers | 4 |
| MEDIA-01 | error | aangevuld (1/2) | Show in XML view | info§5.9.1#DataCharacteristic_Audio.Attr_src (+4) | 2 |
| MEDIA-02 | error | aangevuld (1/1) | Show in XML view | info§5.44.1#DataAttribute_DrawingInteraction_object (+7) | 2 |
| TRACK-01 | error | was goed | Show in XML view | info§5.163.3#DataCharacteristic_Track.Attr_srclang (+1) | 2 |
| BDO-01 | error | was goed | knop: left-to-right, right-to-left; anders Show in XML view | info§5.11#Data_BDO | 4 |
| PAT-01 | error | aangevuld (1/1) | Show in XML view | info§5.48.4#DataCharacteristic_ExtendedTextInteraction.Attr_pattern-mask (+2) | 2 |
| EXPR-04 | error | was goed | knop: index-one, repeats-one, figures-least e.a.; anders Show in XML view | info§5.47.2#DataCharacteristic_EqualRounded.Attr_figures (+3) | 4 |
| INLINE-01 | error | was goed | knop: min-one, follow-min, follow-required; anders Show in XML view | info§5.74.2#DataCharacteristic_InlineChoiceInteraction.Attr_required (+1) | 4 |
| ALT-01 | error | was goed | knop: save-description, decorative | info§5.69.2#DataCharacteristic_Img.Attr_alt (+1) | 15 |
| AUTH-01 | warning | aangevuld (1/1) | handeling in de melding | info§5.35#Data_CorrectResponse (+1) | 7 |
| AUTH-02 | warning | was goed | knop: remove | info§5.132#Data_SimpleChoice (+2) | 7 |
| AUTH-03 | warning | aangevuld (1/1) | handeling in de melding | info§5.97#Data_OrderInteraction | 4 |
| AUTH-04 | note | aangevuld (1/1) | handeling in de melding | policy (editorregel, geen spec-paragraaf) | 4 |
| AUTH-05 | warning | was goed | knop: mark-scored-by-person | info§4.6#Root_ResponseProcessing (+1) | 5 |
| AUTH-06 | error | was goed | knop: start-at-zero | policy (editorregel, geen spec-paragraaf) | 5 |
| AUTH-07 | error | was goed | handeling in de melding | info§5.79#Data_ItemBody | 5 |
| AUTH-08 | warning | was goed | knop: remove | policy (editorregel, geen spec-paragraaf) | 6 |
| AUTH-09 | warning | was goed | handeling in de melding | info§5.67.6#DataCharacteristic_HotspotChoice.Attr_hotspot-label (+1) | 4 |
| AUTH-10 | warning | aangevuld (1/1) | handeling in de melding | info§5.61#Data_GraphicOrderInteraction (+2) | 5 |
| AUTH-11 | error | aangevuld (6/6) | knop: swap-pair | info§5.115.5#DataAttribute_ResponseDeclaration_qti-correct-response (+8) | 6 |
| AUTH-12 | note | aangevuld (1/1) | handeling in de melding | info§4.5.10#RootCharacteristic_OutcomeDeclaration.Attr_external-scored (+2) | 2 |
| AUTH-13 | warning | aangevuld (1/1) | handeling in de melding | info§5.115.5#DataAttribute_ResponseDeclaration_qti-correct-response (+4) | 2 |
| AUTH-14 | error | was goed | handeling in de melding | info§4.1.9#RootCharacteristic_AssessmentItem.Attr_dataExtension (+5) | 4 |
| AUTH-15 | warning | aangevuld (1/1) | handeling in de melding | info§5.57#Data_GapMatchInteraction (+1) | 4 |
| AUTH-16 | warning | was goed | knop: set-language | info§4.1.4#RootCharacteristic_AssessmentItem.Attr_language (+2) | 7 |
| AUTH-17 | warning | was goed | handeling in de melding | info§2.7#Main2p7 (+2) | 3 |
| AUTH-18 | warning | aangevuld (1/1) | handeling in de melding | info§5.132.4#DataCharacteristic_SimpleChoice.Attr_show-hide (+2) | 2 |
| AUTH-19 | warning | was goed | knop: loop-question, remove-loop | info§5.92.4#DataCharacteristic_MediaInteraction.Attr_loop (+2) | 4 |
| AUTH-20 | warning | aangevuld (1/1) | handeling in de melding | info§5.137#Data_StimulusBody (+1) | 3 |
| AUTH-21 | warning | was goed | knop: use-orientation-attribute | info§5.30.4#DataCharacteristic_ChoiceInteraction.Attr_orientation (+2) | 4 |
| AUTH-22 | warning | aangevuld (1/1) | handeling in de melding | info§5.23#Data_BranchRule | 5 |
| AUTH-23 | warning | aangevuld (1/1) | handeling in de melding | info§5.140#Data_TDH | 4 |
| AUTH-24 | warning | was goed | handeling in de melding | info§5.42#Data_Details | 3 |
| VOCAB-01 | warning | was goed | handeling in de melding | vocab§1.2.11.1#data-attribute-data-qti-media-player-controls (+3) | 2 |
| DETAILS-01 | error | was goed | knop: wrap-in-div, move-after-block; anders Show in XML view | info§5.42#Data_Details (+3) | 6 |
| CHILD-01 | error | was goed | knop: move-templates-to-end; anders Show in XML view | info§5.76#Data_InteractionMarkup (+1) | 6 |
