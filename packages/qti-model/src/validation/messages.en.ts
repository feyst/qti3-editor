/**
 * English texts of the validation messages. The model never shows sentences (ADR 0002): a problem
 * carries `messageKey` and `params`; the UI loads this table as its `en` resource (or maps the
 * keys into its own i18n files) and fills `{name}` placeholders from `params`.
 * Keys are `validation.<rule id>.<variant>`; a test keeps this file and the rules in step.
 */
export const validationMessagesEn: Readonly<Record<string, string>> = {
  'validation.EXT-01.not-data-attribute':
    'The attribute "{attribute}" is not allowed here. Extra attributes must start with "data-".',
  'validation.EXT-01.invalid-data-attribute':
    'The attribute name "{attribute}" is not valid: after "data-" use at least one character, without capital letters.',
  'validation.NEST-01.nested':
    'A question ({interaction}) cannot be placed inside another question ({outer}).',
  'validation.MINMAX-01.max-below-min':
    'The maximum number of answers ({max}) is smaller than the minimum ({min}).',
  'validation.MINMAX-02.max-below-min':
    'The maximum number of associations ({max}) is smaller than the minimum ({min}).',
  'validation.MINMAX-03.max-below-min':
    'The maximum number of matches ({max}) is smaller than the minimum ({min}).',
  'validation.MINMAX-04.max-below-min':
    'The maximum number of plays ({max}) is smaller than the minimum ({min}).',
  'validation.MINMAX-04.literal-schematron':
    'A maximum of 0 plays means unlimited, which the specification allows with a minimum of {min}. A validator that applies the Schematron rules literally rejects it.',
  'validation.MINMAX-05.upper-below-lower':
    'The upper bound ({upper}) is smaller than the lower bound ({lower}).',
  'validation.STRID-01.same-as-response':
    'The string identifier "{identifier}" must differ from the response identifier.',
  'validation.BIND-01.undeclared':
    'The response "{identifier}" of this {interaction} is not declared.',
  'validation.IDREF-01.dangling':
    'The value "{id}" of {attribute} does not refer to an element in this file.',
  'validation.IDREF-01.duplicate-id': 'The identifier "{id}" is used more than once in this file.',
  'validation.BIND-02.wrong-base-type':
    'A {interaction} needs a response of type {expected}, but the declaration has type {found}.',
  'validation.BIND-02.wrong-cardinality':
    'A {interaction} needs a response with cardinality {expected}, but the declaration has {found}.',
  'validation.BIND-02.literal-schematron':
    'A record response on a {interaction} is valid, but a validator that applies the Schematron rules literally rejects it unless another string, integer or float response exists.',
  'validation.BIND-03.needs-multiple':
    'With a maximum of {max} this {interaction} needs a response with cardinality multiple, not {found}.',
  'validation.BIND-03.gaps-need-multiple':
    'More than one gap needs a response with cardinality multiple, not {found}.',
  'validation.ORDER-01.min-out-of-range':
    'The minimum number of answers ({min}) must be between 1 and the number of answers ({count}).',
  'validation.ORDER-01.max-out-of-range':
    'The maximum number of answers ({max}) must be between the minimum ({min}) and the number of answers ({count}).',
  'validation.ORDER-01.max-ignored':
    'The maximum number of answers ({max}) is ignored without a minimum: all answers must be ordered.',
  'validation.POS-01.min-below-one': 'The minimum number of answers ({min}) must be at least 1.',
  'validation.STR-01.max-strings-required':
    'A response with cardinality {cardinality} needs a maximum number of strings.',
  'validation.STR-01.min-above-max':
    'The minimum number of strings ({min}) is larger than the maximum ({max}).',
  'validation.HOT-01.default-not-last': 'A hotspot with shape "default" must be the last hotspot.',
  'validation.HOT-01.default-in-graphic-gap-match':
    'A graphic gap match cannot have a hotspot with shape "default".',
  'validation.VOCAB-01.invalid-value':
    'The value "{value}" of {attribute} is not valid: expected {expected}.',
  'validation.COORDS-01.bad-value':
    'The coordinate "{value}" is not a whole number or a percentage.',
  'validation.COORDS-01.wrong-count':
    'The shape "{shape}" needs {expected} coordinates, found {found}.',
  'validation.COORDS-01.percent-in-area-map':
    'Percentages in an area map entry have no defined reference: use pixels.',
  'validation.COORDS-01.poly-not-closed': 'The first and last point of the polygon differ.',
  'validation.COORDS-01.ellipse-deprecated':
    'The shape "ellipse" is deprecated: use "circle" or "poly".',
  'validation.PCI-03.no-module': 'A custom question (PCI) needs a module or question modules.',
  'validation.SCOPE-01.gap-outside-gap-match':
    'A gap can only be used inside a “Drag words into gaps” question.',
  'validation.SCOPE-01.hottext-outside-hottext':
    'Hot text can only be used inside a “Select words in a text” question.',
  'validation.SCOPE-01.hottext-in-hottext': 'Hot text cannot be placed inside other hot text.',
  'validation.ID-01.duplicate':
    'The identifier "{identifier}" is used by more than one answer in this question.',
  'validation.ID-01.clashes-with-variable':
    'The identifier "{identifier}" is also the name of a variable of this item.',
  'validation.SHOW-01.undeclared': 'The {kind} variable "{identifier}" is not declared.',
  'validation.SHOW-01.wrong-base-type':
    'The variable "{identifier}" has type {found}; showing and hiding needs type identifier.',
  'validation.SHOW-01.wrong-cardinality':
    'The variable "{identifier}" has cardinality {found}; showing and hiding needs single or multiple.',
  'validation.SHOW-02.interaction-in-feedback':
    'Feedback ({container}) in a non-adaptive item cannot contain a question.',
  'validation.SHOW-02.interaction-in-template':
    'Text that varies per student ({container}) cannot contain a question.',
  'validation.MEDIA-02.not-an-image':
    'The object has type {type}; the picture of this question must be of an image type.',
  'validation.TEST-10.ref-identifier-differs':
    'The identifier "{ref}" differs from the identifier "{item}" of the item it points to.',
  'validation.PKG-08.duplicate-item-identifier':
    'The item identifier "{identifier}" is also used by {other}; distinct items need distinct identifiers.',
  'validation.TPL-05.ref-not-uri':
    'The parameter refers to "{identifier}", which has type {found}; a REF parameter needs a variable of type uri.',
  'validation.TPL-05.file-in-param':
    'The variable "{identifier}" has type file, which cannot be used in a parameter.',
  'validation.BIND-05.unknown-field':
    '"{field}" is not a field of a text entry record; use stringValue, floatValue, integerValue, leftDigits, rightDigits, ndp, nsf or exponent.',
  'validation.BIND-05.field-type': 'The field {field} has type {expected}, not {found}.',
  'validation.PCI-05.module-not-configured':
    'The module "{module}" is not one of the modules configured for this question.',
  'validation.SHOW-02.interaction-in-rubric': 'Instructions cannot contain a question.',
  'validation.SHOW-02.interaction-in-modal-feedback': 'Pop-up feedback cannot contain a question.',
  'validation.SHOW-02.interaction-in-test-feedback': 'Test feedback cannot contain a question.',
  'validation.ARIA-03.max-below-min':
    'aria-valuemax ({max}) cannot be less than aria-valuemin ({min}).',
  'validation.ARIA-04.mixed-unsupported':
    'aria-checked "mixed" is not supported on role {role}; it is read as false.',
  'validation.Q-01.quote-outside':
    'Quotation marks {position} a q element are added by the browser; leave them out.',
  'validation.Q-01.quote-inside':
    'Quotation marks at the {position} of a q element are added by the browser; leave them out.',
  'validation.DETAILS-01.not-allowed': 'A details element cannot be placed directly in {parent}.',
  'validation.CHILD-01.unexpected-position':
    'The element {child} is not expected at this place inside {parent}; the order of the content is fixed.',
  'validation.PV-01.not-printable':
    'The {kind} variable "{identifier}" cannot be printed: use an outcome or drawn variable.',
  'validation.PV-01.undeclared': 'The variable "{identifier}" is not declared.',
  'validation.RP-01.test-level-expression':
    '{expression} only works in the outcome processing of a test, not in an item.',
  'validation.RUBRIC-01.nested': 'Instructions cannot contain other instructions.',
  'validation.OUTCOME-01.below-minimum':
    'The mastery value ({mastery}) is below the normal minimum ({minimum}).',
  'validation.OUTCOME-01.maximum-not-positive': 'The maximum ({maximum}) must be a positive value.',
  'validation.OUTCOME-01.above-maximum':
    'The mastery value ({mastery}) is above the maximum ({maximum}).',
  'validation.ARIA-01.role-on-source': 'The element "source" cannot have a role.',
  'validation.ARIA-02.role-on-h1':
    'The role "{role}" is not allowed on h1: use heading, tab or presentation.',
  'validation.PCI-01.undeclared': 'The context variable "{identifier}" is not declared.',
  'validation.PCI-02.undeclared': 'The drawn variable "{identifier}" is not declared.',
  'validation.PCI-02.literal-schematron':
    'A drawn variable in a custom question (PCI) is valid, but a validator that applies the Schematron rules literally rejects it.',
  'validation.LABEL-01.missing-tool-name':
    'This item uses labels, so tool-name must be set on the item.',
  'validation.LABEL-01.missing-tool-version':
    'This item uses labels, so tool-version must be set on the item.',
  'validation.DECL-01.duplicate': 'The variable "{identifier}" is declared more than once.',
  'validation.DECL-01.reserved': 'The name "{identifier}" is reserved for a built-in variable.',
  'validation.DECL-02.base-type-required':
    'The variable "{identifier}" has cardinality {cardinality} and needs a base type.',
  'validation.DECL-02.base-type-not-allowed':
    'The variable "{identifier}" has cardinality record and cannot have a base type.',
  'validation.VAL-01.invalid-value': 'The value "{value}" is not a valid {baseType}.',
  'validation.VAL-01.wrong-count':
    'The variable "{identifier}" has cardinality single and needs exactly one value, found {found}.',
  'validation.VAL-01.record-attributes-missing':
    'Every value of the record "{identifier}" needs a field identifier and a base type.',
  'validation.VAL-01.record-attributes-unexpected':
    'Only values of a record have a field identifier and a base type ("{identifier}").',
  'validation.MAP-01.area-mapping-needs-point':
    'An area mapping needs a response of type point, not {baseType}.',
  'validation.MAP-01.mapping-base-type': 'A mapping cannot be used with type {baseType}.',
  'validation.MAP-01.mapping-float':
    'Mapping float values is unreliable because floats are compared exactly.',
  'validation.MAP-01.invalid-map-key': 'The key "{key}" is not a valid {baseType}.',
  'validation.MAP-01.duplicate-map-key': 'The key "{key}" is mapped more than once.',
  'validation.PKG-07.foreign-element':
    'The metadata of the file "{path}" (resource {resource}) contains {element}, which the package schema does not know.',
  'validation.DECL-03.undeclared': 'The variable "{identifier}" is not declared.',
  'validation.DECL-03.not-a-response':
    '"{identifier}" is declared, but not as a response variable; {element} needs a response variable.',
  'validation.DECL-03.no-mapping':
    'The response variable "{identifier}" has no mapping for {element} to use.',
  'validation.RP-02.undeclared': 'The outcome "{identifier}" is not declared.',
  'validation.RP-02.type-mismatch':
    'The outcome "{identifier}" has type {expected}, but the expression gives {found}. Integers and floats are not converted automatically.',
  'validation.RP-02.no-lookup-table':
    'The outcome "{identifier}" has no match table or interpolation table to look up.',
  'validation.RP-02.lookup-input-type':
    'The lookup table of "{identifier}" needs {expected}, but the expression gives {found}.',
  'validation.RP-03.not-boolean': 'The condition must be a single boolean, found {found}.',
  'validation.EXPR-01.operand-count': '{operator} needs {expected} operands, found {found}.',
  'validation.EXPR-01.operand-type':
    'Operand {position} of {operator} must be {expected}, found {found}.',
  'validation.EXPR-01.operand-mismatch':
    'The operands of {operator} must have the same type ({first} and {second}).',
  'validation.EXPR-02.test-level-expression':
    '{expression} only works in the outcome processing of a test, not inside {host}.',
  'validation.EXPR-03.duration-operand':
    '{operator} cannot compare durations: use duration-lt or duration-gte.',
  'validation.EXPR-03.float-operand':
    '{operator} compares floats exactly, which is unreliable: use equal or equal-rounded.',
  'validation.EXPR-04.figures-out-of-range':
    'The number of figures ({figures}) is not allowed with {mode}.',
  'validation.EXPR-04.index-out-of-range': 'The index n ({n}) must be at least 1.',
  'validation.EXPR-04.repeats-out-of-range':
    'The number of repeats ({repeats}) must be at least 1.',
  'validation.EXPR-04.tolerance-count': 'The tolerance has {count} values; give one or two.',
  'validation.EXPR-04.tolerance-negative': 'The tolerance value {value} must be positive.',
  'validation.EXPR-04.tolerance-missing':
    'The tolerance mode is {mode}, so the tolerance must be given.',
  'validation.EXPR-04.regex-anchor':
    'In {attribute}, "^" and "$" are ordinary characters, not anchors: the whole text must match anyway.',
  'validation.RPT-01.no-response':
    'The template "{template}" needs a response declaration named RESPONSE.',
  'validation.RPT-01.no-score': 'The template "{template}" needs a variable for the score.',
  'validation.RPT-01.score-type':
    'The template "{template}" needs the score to be one decimal number.',
  'validation.RPT-01.needs-correct-response':
    'The template "{template}" needs a correct answer on RESPONSE.',
  'validation.RPT-01.needs-mapping': 'The template "{template}" needs a mapping on RESPONSE.',
  'validation.RPT-01.needs-point-area-mapping':
    'The template "{template}" needs RESPONSE to be of type point with an area mapping.',
  'validation.RPT-02.template-and-rules':
    'This response processing has a template and its own rules; only the rules are used.',
  'validation.TPL-01.undeclared': 'The variable "{identifier}" is not declared.',
  'validation.TPL-01.wrong-kind':
    'The variable "{identifier}" is a {found} variable; this rule needs a {expected} variable.',
  'validation.TPL-01.type-mismatch':
    'The variable "{identifier}" has type {expected}, but the expression gives {found}.',
  'validation.TPL-01.template-default-unknown': 'The item has no drawn variable "{identifier}".',
  'validation.TPL-03.nested':
    'A template constraint belongs directly in the rules before the question, not inside {parent}.',
  'validation.TPL-04.not-a-template-variable':
    'A template rule may only read drawn variables; "{identifier}" is a {kind} variable.',
  'validation.INC-02.fragment-problem':
    'The fragment "{fragment}" breaks a rule in the context of this item.',
  'validation.INC-03.wrong-root':
    'The included file "{href}" starts with {root}; in a section it must be an item, a section or a section reference.',
  'validation.INC-01.xpointer': 'The include of "{href}" uses xpointer, which QTI forbids.',
  'validation.INC-01.parse-text':
    'The include of "{href}" asks for parse="text"; QTI fragments are parsed XML.',
  'validation.STIM-02.no-reference':
    'The shared text "{identifier}" is not one of the shared text references of this question.',
  'validation.STIM-02.not-in-item':
    'A place for the shared text "{identifier}" belongs in a question, not here.',
  'validation.AUTH-20.question-element':
    'A shared text cannot hold {element}: it has no answer, score or variables of its own.',
  'validation.TPL-02.undeclared': 'The variable "{name}" used in {attribute} is not declared.',
  'validation.TPL-02.not-single':
    'The variable "{name}" used in {attribute} has cardinality {found}; it must be single.',
  'validation.TPL-02.wrong-base-type':
    'The variable "{name}" used in {attribute} has type {found}; it must be {expected}.',
  'validation.FB-01.never-set':
    'The outcome "{identifier}" is never given a value, so this feedback is never (or always) shown.',
  'validation.FB-01.identifier-never-set':
    'The outcome "{identifier}" is never set to "{shown}", so this feedback is never shown.',
  'validation.ADAPT-01.no-completed':
    'An adaptive item should set completionStatus to "completed" when it is done.',
  'validation.CAT-04.empty-card': 'The card ({support}) in catalog "{catalog-id}" has no content.',
  'validation.CAT-04.empty-entry':
    'An entry of the card ({support}) in catalog "{catalog-id}" has no content: add text or a file.',
  'validation.CAT-01.no-catalog': 'There is no catalog with the id "{id}".',
  'validation.CAT-02.duplicate-support':
    'The support "{support}" occurs on more than one card of this catalog.',
  'validation.CAT-02.multiple-defaults': 'A card can have only one default entry.',
  'validation.CAT-03.file-missing': 'The file "{href}" is not in the package.',
  'validation.CAT-03.not-verifiable': 'The file "{href}" can only be checked inside a package.',
  'validation.SSML-01.not-json': 'The value of data-ssml is not valid JSON.',
  'validation.SSML-01.not-object': 'The value of data-ssml must be a JSON object.',
  'validation.SSML-01.not-object-member': 'In data-ssml, "{key}" must be an object.',
  'validation.SSML-01.unknown-key':
    'In data-ssml, "{key}" is not allowed: use break, phoneme, prosody, say-as or sub.',
  'validation.SSML-01.unknown-field': 'In data-ssml, "{key}" has no field "{field}".',
  'validation.SSML-01.bad-field-value':
    'In data-ssml, the field "{field}" of "{key}" has an invalid value.',
  'validation.SSML-01.missing-field': 'In data-ssml, "{key}" needs the field "{field}".',
  'validation.OUT-01.score-not-float':
    'The outcome {identifier} must be of type float, not {found}.',
  'validation.OUT-01.passed-not-boolean':
    'The outcome PASSED must be of type boolean, not {found}.',
  'validation.OUT-01.passed-not-single':
    'The outcome PASSED must have cardinality single, not {found}.',
  'validation.BIND-04.duplicate':
    'The response "{identifier}" already belongs to another question.',
  'validation.BIND-04.unused': 'The response "{identifier}" is not used by any question or rule.',
  'validation.TIME-01.duration-needs-time-dependent':
    'The duration can only be used in a time-dependent item.',
  'validation.TEST-02.exit-section-at-top':
    'EXIT_SECTION on a section directly in a test part has no enclosing section to leave.',
  'validation.TEST-09.during-feedback':
    'This feedback is set to show during the test, but the test part {element} is submitted all at once: its outcomes only exist after submitting, so the feedback shows at the end.',
  'validation.TEST-09.reads-outcome-before-submission':
    'The {kind} of "{element}" reads an outcome, but a simultaneous test part computes outcomes only after submission, so it sees defaults or values from an earlier part.',
  'validation.TEST-01.nonlinear-ignored':
    '{rule} is ignored in a test part with non-linear navigation.',
  'validation.TEST-02.unknown-target': 'The branch target "{target}" does not exist.',
  'validation.TEST-02.not-forward':
    'The branch target "{target}" is not further on in the test; jumping back is not allowed.',
  'validation.TEST-03.required-exceeds-select':
    'More children are required ({required}) than are selected ({select}).',
  'validation.TEST-03.select-exceeds-children':
    'The selection ({select}) is larger than the number of children ({children}).',
  'validation.TEST-04.duplicate':
    'The identifier "{identifier}" is used more than once in this test.',
  'validation.TEST-04.dot-in-identifier': 'The identifier "{identifier}" cannot contain a dot.',
  'validation.TEST-05.adaptive-in-simultaneous':
    'The adaptive item "{identifier}" cannot be part of a test part with simultaneous submission.',
  'validation.TEST-06.individual-only':
    'The setting {attribute} only works with individual submission and is ignored here.',
  'validation.TEST-06.linear-only':
    'A minimum time only works with linear navigation and is ignored here.',
  'validation.TEST-07.file-missing': 'The file "{href}" is not in the package.',
  'validation.TEST-07.wrong-root': 'The file "{href}" is a {found}, but a {expected} is expected.',
  'validation.TEST-07.unknown-weight': 'There is no weight "{weight}" for this item.',
  'validation.TEST-07.unknown-source-variable': 'The item has no outcome "{identifier}".',
  'validation.STIM-01.duplicate':
    'The shared text reference "{identifier}" is used more than once.',
  'validation.STIM-01.file-missing': 'The shared text file "{href}" is not in the package.',
  'validation.STIM-01.wrong-root': 'The file "{href}" is a {found}, not a shared text.',
  'validation.STIM-01.not-a-resource':
    'The shared text "{href}" is not a resource of its own in the package.',
  'validation.STIM-01.wrong-resource-type':
    'The shared text "{href}" is a resource of type "{type}", not a shared text resource.',
  'validation.PKG-01.referenced-file-missing':
    'This refers to the file "{href}", which is not in the package.',
  'validation.PKG-01.no-manifest': 'The package has no imsmanifest.xml in its root.',
  'validation.PKG-01.nested-manifest': 'The package contains a nested manifest: {path}.',
  'validation.PKG-01.organizations-not-empty':
    'The organizations element of a QTI package must be empty.',
  'validation.PKG-01.file-not-in-resource': 'The file "{path}" is not listed in any resource.',
  'validation.PKG-01.file-missing':
    'The file "{href}" is listed in the manifest but is not in the package.',
  'validation.PKG-01.href-not-in-files': 'The resource href "{href}" is not one of its files.',
  'validation.PKG-01.href-not-xml': 'The resource href "{href}" must point at an XML file.',
  'validation.PKG-02.type-mismatch':
    'The resource type {type} does not fit the file, which has root element {root} (expected {expected}).',
  'validation.PKG-03.unknown-dependency':
    'The dependency "{identifierref}" refers to a resource that does not exist.',
  'validation.PKG-03.undeclared-dependency':
    'This item uses the file "{href}", but the package does not list it with this item, so an importer may not find it.',
  'validation.PKG-06.lom-language-missing':
    'The metadata has no language (general/language), but the content uses: {languages}.',
  'validation.PKG-06.lom-language-incomplete':
    'The metadata does not list these languages that the content uses: {languages}.',
  'validation.PKG-04.identifier-mismatch':
    'The metadata identifier "{metadata}" differs from the identifier of the item ("{document}").',
  'validation.PKG-04.title-mismatch':
    'The metadata title "{metadata}" differs from the title of the document ("{document}").',
  'validation.PKG-05.doctype': 'The document has a DOCTYPE, which is not processed.',
  'validation.PKG-05.unsafe-path':
    'The path "{path}" in the zip file points outside the extraction folder.',
  'validation.TEST-08.empty-section':
    'A section needs at least one item, section or section reference.',
  'validation.LANG-01.conflict':
    'The language "{lang}" (lang) differs from "{xmlLang}" (xml:lang); lang is used.',

  'validation.TABLE-01.col-and-colgroup':
    'A table has either col elements or colgroup elements, not both.',
  'validation.TABLE-01.span-not-positive': 'The span ({span}) must be greater than zero.',
  'validation.TABLE-01.span-with-cols':
    'A colgroup with col elements has no span of its own: put the span on the col elements.',
  'validation.TABLE-02.no-header-cell':
    'The header "{token}" is not the id of a header cell (th) in the same table.',
  'validation.TABLE-02.duplicate-token': 'The header "{token}" is listed more than once.',
  'validation.MEDIA-01.empty-url': 'The {attribute} is empty: give the address of the file.',
  'validation.MEDIA-01.missing-src': 'A source in audio or video needs a src.',
  'validation.TRACK-01.subtitles-without-srclang':
    'Subtitles need the language they are in (srclang).',
  'validation.TRACK-01.default-kind-without-srclang':
    'This track has no kind, so it counts as subtitles, and then it needs the language it is in (srclang).',
  'validation.LANG-02.not-bcp47':
    'The {attribute} "{value}" is not a well-formed language tag (BCP 47), for example "nl" or "en-GB".',
  'validation.BDO-01.missing-dir':
    'A bdo needs a direction: left-to-right (ltr) or right-to-left (rtl).',
  'validation.BDO-01.auto-dir': 'The direction of a bdo is ltr or rtl, not auto.',
  'validation.PAT-01.invalid-regex':
    'The {attribute} is not a valid regular expression (XML Schema syntax): {reason}.',
  'validation.RUBRIC-02.no-view': 'Choose at least one role that sees these instructions.',
  'validation.RUBRIC-02.no-view-nested':
    'No role is chosen for these instructions, so nobody sees them.',
  'validation.DECL-04.unused-outcome':
    'The outcome {identifier} is declared but nothing uses it: delete it, or use it.',
  'validation.DECL-04.unused-template':
    'The drawn variable {identifier} is declared but the rules before the question do not use it, so it always keeps its default: delete it, or use it.',

  'validation.TTS-01.conflict':
    'The read-aloud setting "{value}" does not cover what an enclosing element already turns off ("{ancestor-value}"); the inner content looks as if it is read to that reader.',
  'validation.ALT-01.needs-description':
    'Picture is not described yet. Saved with an empty description; export is blocked until you describe it or mark it decorative.',

  'validation.INLINE-01.min-above-one':
    'The minimum number of answers ({min}) cannot be more than 1 for a dropdown in text.',
  'validation.INLINE-01.required-min-mismatch':
    'required="{required}" and a minimum of {min} contradict each other; the stricter one applies.',

  'validation.AUTH-01.no-correct-response':
    'This {interaction} has no correct answer or points per answer yet, so there is nothing to score against.',
  'validation.AUTH-02.empty-choice': 'This answer is empty: add text or a picture.',
  'validation.AUTH-03.too-few-choices': 'This question needs at least two answers, found {count}.',
  'validation.AUTH-04.single-choice': 'This {interaction} has only one answer.',
  'validation.AUTH-05.score-never-set':
    'The score is declared, but no scoring rules give it a value, so it never changes.',
  'validation.AUTH-06.never-set':
    'The printed variable "{identifier}" never gets a value, so the student sees nothing useful.',
  'validation.AUTH-07.empty-body':
    'There is nothing to show yet: add text, a picture or a question.',
  'validation.AUTH-08.empty-feedback': 'This feedback is empty.',
  'validation.AUTH-09.no-label':
    'This area has no description for screen readers: add a hotspot label.',
  'validation.AUTH-11.too-many-values':
    'The correct answer has {count} values, but a student can give at most {max}.',
  'validation.AUTH-11.too-few-values':
    'The correct answer has {count} values, but a student must give at least {min}.',
  'validation.AUTH-11.match-max-exceeded':
    'The correct answer uses "{identifier}" more than the {max} times it can be used.',
  'validation.AUTH-11.gap-reused': 'The correct answer puts more than one word in gap "{gap}".',
  'validation.AUTH-11.unknown-or-reversed':
    'The correct answer value "{value}" does not match the answers of this {interaction}, or its parts are in the wrong order.',
  'validation.AUTH-12.no-scorer-rubric':
    'This item is scored by a person, but has no instructions for the scorer.',
  'validation.AUTH-13.key-outside-areas':
    'The correct point {point} is not in an area that scores points, so the shown solution scores nothing.',
  'validation.AUTH-14.not-drawn': 'This area is not drawn yet: draw it or delete it.',
  'validation.AUTH-11.required-not-in-key':
    'The {element} "{identifier}" must be paired, but the correct answer does not use it enough.',
  'validation.AUTH-15.gap-without-word': 'The gap "{gap}" has no correct word.',
  'validation.AUTH-16.no-language':
    'This document has no language (xml:lang), so read-aloud and screen readers do not know which language it is in.',
  'validation.AUTH-16.translation-without-language':
    'A translation entry in catalog "{catalog-id}" has no language (xml:lang), so the player cannot choose it.',
  'validation.AUTH-17.fixed-key':
    'The correct answer of "{response}" is fixed, but the question changes per student: every student gets the same correct answer. Set it in the rules before the question.',
  'validation.AUTH-18.shared-visibility':
    'Another answer in a different question has the same identifier "{identifier}" and drawn variable "{template-identifier}", so they are always shown or hidden together.',
  'validation.AUTH-19.media-loops':
    'The {element} file repeats by itself, but the question does not count that as repeating: set "loop" on the question instead of the file.',
  'validation.AUTH-21.conflict':
    'The direction of the answers is set to {attribute} here, but a style says {class}. The setting is used.',
  'validation.AUTH-22.never-true':
    'At this point "{section}" can have earned at most {max} points, so a score of {value} is never reached and this rule never applies.',
  'validation.AUTH-10.document-order-is-answer':
    'The correct order is the same as the order of the answers in the document, so a screen reader reads out the answer.',

  // checkSerializable: the model would not be XSD-valid QTI
  'validation.XSD.unknown-root': 'The root element "{element}" is not a QTI document element.',
  'validation.XSD.missing-attribute': 'The element {element} needs the attribute "{attribute}".',
  'validation.XSD.invalid-enum-value': 'The value "{value}" is not allowed for "{attribute}".',
  'validation.XSD.invalid-boolean': 'The value "{value}" of "{attribute}" is not true or false.',
  'validation.XSD.invalid-integer': 'The value "{value}" of "{attribute}" is not a whole number.',
  'validation.XSD.invalid-number': 'The value "{value}" of "{attribute}" is not a number.',
  'validation.XSD.invalid-identifier':
    'The value "{value}" of "{attribute}" is not a valid identifier.',
  'validation.XSD.invalid-fixed-value':
    'The attribute "{attribute}" must have the value "{expected}".',
  'validation.XSD.unknown-attribute':
    'The element {element} does not have an attribute "{attribute}".',
  'validation.XSD.unexpected-text': 'The element {element} cannot contain text.',
  'validation.XSD.unexpected-child': 'The element {child} is not allowed here, inside {parent}.',
  'validation.XSD.dangling-idref':
    'The value "{value}" of "{attribute}" does not refer to an id in this file (xs:IDREF).',
  'validation.XSD.duplicate-id':
    'The value "{value}" of "{attribute}" is used more than once in this file (xs:ID).',
  'validation.XSD.incomplete-content': 'The element {parent} is missing required content.',
};

/** Replaces `{name}` in a message template with the problem's parameters. */
export function formatMessage(
  problem: {
    readonly messageKey: string;
    readonly params: Readonly<Record<string, string | number>>;
  },
  messages: Readonly<Record<string, string>> = validationMessagesEn,
): string {
  const template = messages[problem.messageKey] ?? problem.messageKey;
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    String(problem.params[name] ?? whole),
  );
}
