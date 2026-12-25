/**
 * English texts of the validation messages. The model never shows sentences (ADR 0002): a problem
 * carries `messageKey` and `params`; the UI loads this table as its `en` resource (or maps the
 * keys into its own i18n files) and fills `{name}` placeholders from `params`.
 * Keys are `validation.<rule id>.<variant>`; a test keeps this file and the rules in step.
 */
export const validationMessagesEn: Readonly<Record<string, string>> = {
  'validation.MEDIA-03.deprecated-object':
    'This picture is included in an old way that some players do not show well. Use a picture instead.',
  'validation.EXT-01.not-data-attribute':
    'The XML holds a setting "{attribute}" that does not exist here. A setting of your own must have a name that starts with "data-".',
  'validation.EXT-01.invalid-data-attribute':
    'The attribute name "{attribute}" is not valid: after "data-" use at least one character, without capital letters.',
  'validation.NEST-01.nested':
    'A question ({interaction}) cannot be placed inside another question ({outer}). Move one of them out of the other.',
  'validation.MINMAX-01.max-below-min':
    'The maximum number of answers ({max}) is smaller than the minimum ({min}).',
  'validation.MINMAX-02.max-below-min':
    'The maximum number of pairs ({max}) is smaller than the minimum ({min}).',
  'validation.MINMAX-03.max-below-min':
    'The maximum number of times this can be used ({max}) is smaller than the minimum ({min}).',
  'validation.MINMAX-04.max-below-min':
    'The maximum number of plays ({max}) is smaller than the minimum ({min}).',
  'validation.MINMAX-04.literal-schematron':
    'A maximum of 0 plays means unlimited, which the specification allows with a minimum of {min}. A validator that applies the 1EdTech check rules literally rejects it.',
  'validation.MINMAX-05.upper-below-lower':
    'The highest value ({upper}) is lower than the lowest value ({lower}).',
  'validation.STRID-01.same-as-response':
    'The variable for the typed text "{identifier}" must differ from the answer variable of the question. Change one of the two names.',
  'validation.BIND-01.undeclared':
    'The answer variable "{identifier}" of this question ({interaction}) does not exist in the item.',
  'validation.IDREF-01.dangling':
    'The link "{id}" ({attribute}) points at something that is not in this file. Point it at something that exists, or take it off.',
  'validation.IDREF-01.duplicate-id': 'The identifier "{id}" is used more than once in this file.',
  'validation.BIND-02.wrong-base-type':
    'This question ({interaction}) needs an answer variable that holds {expected}, but the variable holds {found}.',
  'validation.BIND-02.wrong-cardinality':
    'This question ({interaction}) needs an answer variable with room for {expected}, but the variable has room for {found}.',
  'validation.BIND-02.literal-schematron':
    'An answer variable with fields on this question ({interaction}) is valid, but a validator that applies the 1EdTech check rules literally rejects it unless the item has another answer variable with text or a number.',
  'validation.BIND-03.needs-multiple':
    'With a maximum of {max} this question ({interaction}) needs room for several values in its answer variable, not {found}.',
  'validation.BIND-03.gaps-need-multiple':
    'With more than one gap the answer variable needs room for several values, not {found}.',
  'validation.ORDER-01.min-out-of-range':
    'The minimum number of answers ({min}) must be between 1 and the number of answers ({count}).',
  'validation.ORDER-01.max-out-of-range':
    'The maximum number of answers ({max}) must be between the minimum ({min}) and the number of answers ({count}).',
  'validation.ORDER-01.max-ignored':
    'The maximum number of answers ({max}) is ignored without a minimum: all answers must be ordered.',
  'validation.POS-01.min-below-one': 'The minimum number of answers ({min}) must be at least 1.',
  'validation.STR-01.max-strings-required':
    'An answer variable with room for {cardinality} needs a maximum number of texts.',
  'validation.STR-01.min-above-max':
    'The minimum number of texts ({min}) is larger than the maximum ({max}).',
  'validation.HOT-01.default-not-last':
    'The area that covers the whole picture (shape "default") must be the last area.',
  'validation.HOT-01.default-in-graphic-gap-match':
    'In “Drag pictures onto a picture” no area can cover the whole picture (shape "default"). Draw an area instead.',
  'validation.VOCAB-01.invalid-value':
    'The setting {attribute} cannot be "{value}". It can be: {expected}.',
  'validation.COORDS-01.bad-value':
    'The outline of an area holds "{value}", which is not a whole number or a percentage.',
  'validation.COORDS-01.wrong-count':
    'An area with shape "{shape}" needs {expected} numbers for its outline, found {found}.',
  'validation.COORDS-01.percent-in-area-map':
    'An area that gives points cannot be measured in percentages. Use pixels.',
  'validation.COORDS-01.poly-not-closed':
    'The outline of this area is not closed: its first and last point differ.',
  'validation.COORDS-01.ellipse-deprecated':
    'The area shape "ellipse" is out of date and some players leave it out. Use a circle or a polygon.',
  'validation.PCI-03.no-module':
    'This custom question has no module, so it cannot run. Add a module in Properties.',
  'validation.SCOPE-01.gap-outside-gap-match':
    'A gap can only be used inside a “Drag words into gaps” question. Move it into such a question, or delete it.',
  'validation.SCOPE-01.hottext-outside-hottext':
    'A selectable word only works in a “Select words in a text” question. Move it into such a question, or delete it.',
  'validation.SCOPE-01.hottext-in-hottext':
    'A selectable word cannot hold another selectable word. Delete one of the two.',
  'validation.ID-01.duplicate':
    'The identifier "{identifier}" is used by more than one answer in this question.',
  'validation.ID-01.clashes-with-variable':
    'The identifier "{identifier}" is also the name of a variable of this item.',
  'validation.SHOW-01.undeclared':
    'The {kind} variable "{identifier}" does not exist in this item. Choose one that exists. For a pop-up, change "Feedback variable" under "Pop-ups after submitting" below the page; for other feedback, select it and change "Shown when" in Properties.',
  'validation.SHOW-01.wrong-base-type':
    'The variable "{identifier}" holds {found}; showing and hiding needs a variable that holds answer codes. Choose another variable. For a pop-up, change "Feedback variable" under "Pop-ups after submitting" below the page; for other feedback, select it and change "Shown when" in Properties.',
  'validation.SHOW-01.wrong-cardinality':
    'The variable "{identifier}" has room for {found}; showing and hiding needs room for one value or several values. Choose another variable. For a pop-up, change "Feedback variable" under "Pop-ups after submitting" below the page; for other feedback, select it and change "Shown when" in Properties.',
  'validation.SHOW-02.interaction-in-feedback':
    'Feedback ({container}) in a non-adaptive item cannot contain a question. Move the question out of the feedback.',
  'validation.SHOW-02.interaction-in-template':
    'Text that varies per student ({container}) cannot contain a question. Move the question out of this text.',
  'validation.MEDIA-02.not-an-image':
    'The picture of this question is a file of type {type}, which is not a picture. Choose a picture.',
  'validation.TEST-10.ref-identifier-differs':
    'The test calls the item "{title}" "{ref}", but the item calls itself "{item}", so results may not be matched to it.',
  'validation.PKG-08.duplicate-item-identifier':
    'This item has the same identifier "{identifier}" as {other}; every item needs its own.',
  'validation.TPL-05.ref-not-uri':
    'This setting takes its value from "{identifier}", which holds {found}, but it needs a web address. Use another variable.',
  'validation.TPL-05.file-in-param':
    'The variable "{identifier}" holds a file, which a setting of an object cannot use. Use another variable.',
  'validation.BIND-05.unknown-field':
    '"{field}" is not a field of the typed answer; use stringValue, floatValue, integerValue, leftDigits, rightDigits, ndp, nsf or exponent.',
  'validation.BIND-05.field-type':
    'The field {field} holds {expected}, not {found}. Choose another field.',
  'validation.PCI-05.module-not-configured':
    'The module "{module}" is not in the list of modules of this question. Add it to that list, or choose a module from it.',
  'validation.SHOW-02.interaction-in-rubric':
    'Instructions cannot contain a question. Move the question out of the instructions.',
  'validation.SHOW-02.interaction-in-modal-feedback':
    'Pop-up feedback cannot contain a question. Move the question out of the pop-up.',
  'validation.SHOW-02.interaction-in-test-feedback':
    'Test feedback cannot contain a question. Move the question into an item of the test.',
  'validation.ARIA-03.max-below-min':
    'The highest value ({max}) is lower than the lowest value ({min}). Change one of the two.',
  'validation.ARIA-04.mixed-unsupported':
    '"Partly checked" is not possible here ({role}); it is read as not checked.',
  'validation.Q-01.quote-outside':
    'The browser adds quotation marks {position} a quotation itself. Leave them out.',
  'validation.Q-01.quote-inside':
    'The browser adds quotation marks at the {position} of a quotation itself. Leave them out.',
  'validation.DETAILS-01.not-allowed':
    'A details block cannot be placed directly in this part: {parent}.',
  'validation.CHILD-01.unexpected-position':
    'A {child} is not expected at this place inside {parent}; the order of the content is fixed.',
  'validation.PV-01.not-printable':
    'The {kind} variable "{identifier}" cannot be shown in the text: use a result or a drawn value. Choose another one.',
  'validation.PV-01.undeclared':
    'The variable "{identifier}" does not exist in this item. Choose one that exists.',
  'validation.RP-01.test-level-expression':
    '{expression} only works in the score rules of a test, not in an item. Take it out of the score rules of this item.',
  'validation.RUBRIC-01.nested': 'Instructions cannot contain other instructions.',
  'validation.OUTCOME-01.below-minimum':
    'The pass mark ({mastery}) is below the minimum ({minimum}).',
  'validation.OUTCOME-01.maximum-not-positive': 'The maximum ({maximum}) must be a positive value.',
  'validation.OUTCOME-01.above-maximum':
    'The pass mark ({mastery}) is above the maximum ({maximum}).',
  'validation.ARIA-01.role-on-source': 'A media source cannot have a role.',
  'validation.ARIA-02.role-on-h1':
    'The role "{role}" is not allowed on a main heading (h1): use heading, tab or presentation.',
  'validation.PCI-01.undeclared':
    'The value from outside "{identifier}" does not exist in this item. Choose one that exists.',
  'validation.PCI-02.undeclared':
    'The drawn value "{identifier}" does not exist in this item. Choose one that exists.',
  'validation.PCI-02.literal-schematron':
    'A drawn value in a custom question is valid, but a validator that applies the 1EdTech check rules literally rejects it.',
  'validation.LABEL-01.missing-tool-name':
    'This item uses labels, so "Made with (tool)" must be set in the item properties.',
  'validation.LABEL-01.missing-tool-version':
    'This item uses labels, so "Tool version" must be set in the item properties.',
  'validation.DECL-01.duplicate':
    'The variable "{identifier}" is defined more than once. Give one of them another name.',
  'validation.DECL-01.reserved':
    'The name "{identifier}" is reserved for a built-in variable. Give it another name.',
  'validation.DECL-02.base-type-required':
    'The variable "{identifier}" has room for {cardinality}, so it must say what kind of value it holds. Choose the kind of value.',
  'validation.DECL-02.base-type-not-allowed':
    'The variable "{identifier}" holds fields, so it cannot have one kind of value for all of them.',
  'validation.VAL-01.invalid-value':
    '"{value}" does not fit a variable that holds {baseType}. Correct the value.',
  'validation.VAL-01.wrong-count':
    'The variable "{identifier}" holds one value, but {found} are given. Keep one value.',
  'validation.VAL-01.record-attributes-missing':
    'Every value of the variable with fields "{identifier}" needs a field name and a kind of value. Add them to each value.',
  'validation.VAL-01.record-attributes-unexpected':
    'Only values of a variable with fields have a field name and a kind of value ("{identifier}"). Take them off.',
  'validation.MAP-01.area-mapping-needs-point':
    'Points per area needs an answer that is a point on a picture, not {baseType}. Use points per answer instead.',
  'validation.MAP-01.mapping-base-type':
    'Points per answer do not work when the answer holds {baseType}. Delete the points per answer.',
  'validation.MAP-01.mapping-float':
    'Points per answer for numbers with decimals are unreliable, because these numbers are compared exactly. Score this answer with a rule instead.',
  'validation.MAP-01.invalid-map-key':
    'The answer "{key}" in the points per answer does not fit a question that asks for {baseType}. Correct the answer, or delete its points.',
  'validation.MAP-01.duplicate-map-key':
    'The answer "{key}" has points more than once. Keep one of them.',
  'validation.PKG-07.foreign-element':
    'The packing list has extra information about the file "{path}" ({element}) that the package format does not know.',
  'validation.DECL-03.undeclared':
    'The variable "{identifier}" does not exist in this item. Add it, or use another one. The variables are on the "Variables" tab of the Scoring view.',
  'validation.DECL-03.not-a-response':
    '"{identifier}" exists, but it is not an answer variable; {element} needs an answer variable. Choose an answer variable there.',
  'validation.DECL-03.no-mapping':
    'The answer variable "{identifier}" has no points per answer for {element} to use. Give points to the answers.',
  'validation.RP-02.undeclared':
    'The result "{identifier}" does not exist in this item. Choose one that exists.',
  'validation.RP-02.type-mismatch':
    'The result "{identifier}" holds {expected}, but the formula gives {found}. Whole numbers and numbers with decimals are not converted automatically. Change the formula, or the kind of the result.',
  'validation.RP-02.no-lookup-table':
    'The result "{identifier}" has no conversion table to look up. Add a conversion table, or do not look it up.',
  'validation.RP-02.lookup-input-type':
    'The conversion table of "{identifier}" needs {expected}, but the formula gives {found}. Change the formula.',
  'validation.RP-03.not-boolean':
    'The condition must give one yes or no, found {found}. Change the condition.',
  'validation.EXPR-01.operand-count':
    '{operator} needs {expected} inputs, found {found}. Add or delete inputs. Rules are on the "Rules" tab of the Scoring view, or under "Test score rules" in a test; a jump or condition has "Edit…" in the test outline.',
  'validation.EXPR-01.operand-type':
    'Input {position} of {operator} must be {expected}, found {found}. Change that input. Rules are on the "Rules" tab of the Scoring view, or under "Test score rules" in a test; a jump or condition has "Edit…" in the test outline.',
  'validation.EXPR-01.operand-mismatch':
    'The inputs of {operator} must hold the same kind of value ({first} and {second}). Change one of them. Rules are on the "Rules" tab of the Scoring view, or under "Test score rules" in a test; a jump or condition has "Edit…" in the test outline.',
  'validation.EXPR-02.test-level-expression':
    'The formula part "{expression}" only works in the score rules of a test, not inside {host}. Move it to the score rules of the test.',
  'validation.EXPR-03.duration-operand':
    '{operator} cannot compare times. Use DURATIONLT (shorter than) or DURATIONGTE (at least as long as).',
  'validation.EXPR-03.float-operand':
    '{operator} compares numbers with decimals exactly, so a tiny difference already counts. Use EQUAL with a tolerance, or EQUALROUNDED.',
  'validation.EXPR-04.figures-out-of-range':
    'The number of figures ({figures}) is not allowed with {mode}.',
  'validation.EXPR-04.index-out-of-range': 'The position n ({n}) must be at least 1.',
  'validation.EXPR-04.repeats-out-of-range':
    'The number of repeats ({repeats}) must be at least 1.',
  'validation.EXPR-04.tolerance-count': 'The tolerance must be one or two values; it has {count}.',
  'validation.EXPR-04.tolerance-negative': 'The tolerance value {value} must be positive.',
  'validation.EXPR-04.tolerance-missing':
    'With the tolerance mode "{mode}" you must fill in the tolerance.',
  'validation.EXPR-04.regex-anchor':
    'In the pattern ({attribute}), "^" and "$" are read as ordinary characters. Leave them out: the whole answer must match the pattern anyway.',
  'validation.RPT-01.no-response':
    'The scoring "{template}" needs the standard answer variable of the question, which this item does not have. Choose other scoring, or write your own rules.',
  'validation.RPT-01.no-score':
    'The scoring "{template}" needs a variable for the score. Add a result for the score.',
  'validation.RPT-01.score-type':
    'The scoring "{template}" needs the score to be one number with decimals. Change the kind of value of the score.',
  'validation.RPT-01.needs-correct-response':
    'The scoring "{template}" needs a correct answer for the question. Give the correct answer.',
  'validation.RPT-01.needs-mapping':
    'The scoring "{template}" needs points per answer for the question. Give points to the answers.',
  'validation.RPT-01.needs-point-area-mapping':
    'The scoring "{template}" needs a question that takes a point on a picture, with points per area. Choose other scoring.',
  'validation.RPT-02.template-and-rules':
    'This scoring has both standard scoring and its own rules; only the rules are used.',
  'validation.TPL-01.undeclared':
    'The variable "{identifier}" does not exist in this item. Choose one that exists.',
  'validation.TPL-01.wrong-kind':
    'The variable "{identifier}" is a {found} variable; this rule needs a {expected} variable. Choose another variable.',
  'validation.TPL-01.type-mismatch':
    'The variable "{identifier}" holds {expected}, but the formula gives {found}. Change the formula, or the kind of the variable.',
  'validation.TPL-01.template-default-unknown':
    'The item has no drawn value "{identifier}". Choose one that exists.',
  'validation.TPL-03.nested':
    'A condition for the draw belongs directly in the rules before the question, not inside {parent}. Move it there.',
  'validation.TPL-04.not-a-template-variable':
    'A rule before the question may only read drawn values; "{identifier}" is a {kind} variable. Choose a drawn value.',
  'validation.INC-02.fragment-problem':
    'The included file "{fragment}" causes a problem when it is used in this item. Open that file to solve it.',
  'validation.INC-03.wrong-root':
    'The included file "{href}" is of the wrong kind ({root}); in a section it must be an item, a section or a section reference. Include another file.',
  'validation.INC-01.xpointer':
    'Only a part of the file "{href}" is included, which is not allowed. Include the whole file.',
  'validation.INC-01.parse-text':
    'The file "{href}" is included as plain text, so its content does not show as it should. Include it as XML.',
  'validation.STIM-02.no-reference':
    'The shared text "{identifier}" is not one of the shared texts of this item. Choose a shared text of this item, or delete the place.',
  'validation.STIM-02.not-in-item':
    'A place for the shared text "{identifier}" belongs in a question, not here. Move it into a question, or delete it.',
  'validation.AUTH-20.question-element':
    'A shared text cannot hold {element}: it has no answer, score or variables of its own. Move it into an item.',
  'validation.TPL-02.undeclared':
    'The variable "{name}" used in {attribute} does not exist in this item. Choose one that exists.',
  'validation.TPL-02.not-single':
    'The variable "{name}" used in {attribute} has room for {found}; it must hold one value. Choose another variable.',
  'validation.TPL-02.wrong-base-type':
    'The variable "{name}" used in {attribute} holds {found}; it must hold {expected}. Choose another variable.',
  'validation.FB-01.never-set':
    'The result "{identifier}" never gets a value, so this feedback is never (or always) shown. Set it in the score rules, or change when the feedback is shown.',
  'validation.FB-01.identifier-never-set':
    'The result "{identifier}" is never set to "{shown}", so this feedback is never shown. Set it in the score rules, or change when the feedback is shown.',
  'validation.ADAPT-01.no-completed':
    'An adaptive item should record in its scoring rules when the student is done.',
  'validation.CAT-04.empty-card':
    'The accessibility support "{support}" ("{catalog-id}") is empty. Give it content, or delete it.',
  'validation.CAT-04.empty-entry':
    'One entry of the accessibility support "{support}" ("{catalog-id}") is empty: add text or a file.',
  'validation.CAT-01.no-catalog':
    'This text links to accessibility support ("{id}") that does not exist. Add the support, or take the link off.',
  'validation.CAT-02.duplicate-support':
    'The accessibility support "{support}" is added twice to the same text. Keep one of the two.',
  'validation.CAT-02.multiple-defaults':
    'Only one entry of an accessibility support can be the default.',
  'validation.CAT-03.file-missing':
    'The file "{href}" is not in the package. Add the file to the package, or choose another one.',
  'validation.CAT-03.not-verifiable':
    'The file "{href}" can only be checked inside a package. Save the item in a package to check it.',
  'validation.SSML-01.not-json':
    'The read-aloud markup cannot be read: it is not valid JSON. Correct it, or take it off.',
  'validation.SSML-01.not-object':
    'The read-aloud markup cannot be read: it must be a JSON object. Correct it, or take it off.',
  'validation.SSML-01.not-object-member': 'In the read-aloud markup, "{key}" must be an object.',
  'validation.SSML-01.unknown-key':
    'In the read-aloud markup, "{key}" is not allowed: use break, phoneme, prosody, say-as or sub.',
  'validation.SSML-01.unknown-field': 'In the read-aloud markup, "{key}" has no field "{field}".',
  'validation.SSML-01.bad-field-value':
    'In the read-aloud markup, the field "{field}" of "{key}" has an invalid value.',
  'validation.SSML-01.missing-field':
    'In the read-aloud markup, "{key}" needs the field "{field}".',
  'validation.OUT-01.score-not-float':
    'The result "{identifier}" must hold a number with decimals, not {found}.',
  'validation.OUT-01.passed-not-boolean': 'The pass/fail result must hold yes or no, not {found}.',
  'validation.OUT-01.passed-not-single': 'The pass/fail result must hold one value, not {found}.',
  'validation.BIND-04.duplicate':
    'The answer variable "{identifier}" already belongs to another question.',
  'validation.BIND-04.unused':
    'The answer variable "{identifier}" is not used by any question or rule.',
  'validation.TIME-01.duration-needs-time-dependent':
    'The duration can only be used in a time-dependent item.',
  'validation.TEST-02.exit-section-at-top':
    'A jump to the end of the section has no section to leave here: this section is directly in a test part. Select the part, section or question with this jump in the test outline: under "Conditions and jumps" you can delete it, or select the jump itself and choose "Edit…".',
  'validation.TEST-09.during-feedback':
    'This feedback is set to show during the test, but the test part {element} is submitted all at once: its results only exist after submitting, so the feedback shows at the end. Show it at the end, or submit the part item by item.',
  'validation.TEST-09.reads-outcome-before-submission':
    'The {kind} of "{element}" reads a result, but a test part that is submitted all at once works out its results only after submitting, so it sees starting values or values from an earlier part. Submit the part item by item, or delete the rule.',
  'validation.TEST-01.nonlinear-ignored':
    '{rule} has no effect in a test part where students are free to go back (Nonlinear).',
  'validation.TEST-02.unknown-target':
    'The jump target "{target}" does not exist. Choose another target. Select the part, section or question with this jump in the test outline: under "Conditions and jumps" you can delete it, or select the jump itself and choose "Edit…".',
  'validation.TEST-02.part-target':
    'The jump target "{target}" is a part of the test. A question or section can only jump to a question or section further on in the same part. Choose another target, or jump to the end of this part. Select the part, section or question with this jump in the test outline: under "Conditions and jumps" you can delete it, or select the jump itself and choose "Edit…".',
  'validation.TEST-02.other-part':
    'The jump target "{target}" is in another part of the test. A question or section can only jump within its own part. Choose a target in the same part, or set the jump on the part itself. Select the part, section or question with this jump in the test outline: under "Conditions and jumps" you can delete it, or select the jump itself and choose "Edit…".',
  'validation.TEST-02.needs-part':
    'The jump target "{target}" is not a part of the test. A part of the test can only jump to another part. Choose a later part. Select the part, section or question with this jump in the test outline: under "Conditions and jumps" you can delete it, or select the jump itself and choose "Edit…".',
  'validation.TEST-02.not-forward':
    'The jump target "{target}" is not further on in the test; jumping back is not allowed. Choose a target further on. Select the part, section or question with this jump in the test outline: under "Conditions and jumps" you can delete it, or select the jump itself and choose "Edit…".',
  'validation.TEST-03.required-exceeds-select':
    'More parts must be included ({required}) than are selected ({select}).',
  'validation.TEST-03.select-exceeds-children':
    'The selection ({select}) is larger than the number of parts ({children}).',
  'validation.TEST-04.duplicate':
    'The identifier "{identifier}" is used more than once in this test.',
  'validation.TEST-04.dot-in-identifier': 'The identifier "{identifier}" cannot contain a dot.',
  'validation.TEST-05.adaptive-in-simultaneous':
    'The adaptive item "{identifier}" cannot be in a test part that is submitted all at the end. Move it to a part where students submit per item.',
  'validation.TEST-06.individual-only':
    'The setting {attribute} only works when students submit per item. It is ignored here.',
  'validation.TEST-06.linear-only':
    'A minimum time only works in a test part where students cannot go back (Linear). It is ignored here.',
  'validation.TEST-07.file-missing':
    'The file "{href}" is not in the package. Add the file to the package, or delete the reference.',
  'validation.TEST-07.wrong-root':
    'The file "{href}" is a {found}, but a {expected} is expected. Refer to another file.',
  'validation.TEST-07.unknown-weight':
    'There is no weight "{weight}" for this item. Choose a weight that exists, or add it to the item in the test.',
  'validation.TEST-07.unknown-source-variable':
    'The item has no result "{identifier}". Choose a result the item has.',
  'validation.STIM-01.duplicate':
    'The shared text "{identifier}" is linked more than once. Delete one of the links.',
  'validation.STIM-01.file-missing':
    'The shared text file "{href}" is not in the package. Add the file to the package, or delete the link.',
  'validation.STIM-01.wrong-root':
    'The file "{href}" is a {found}, not a shared text. Link a shared text instead.',
  'validation.STIM-01.not-a-resource':
    'The shared text "{href}" has no entry of its own in the packing list. Add it to the packing list as a shared text.',
  'validation.STIM-01.wrong-resource-type':
    'The packing list has "{href}" as "{type}", not as a shared text. Change its type in the packing list.',
  'validation.PKG-01.referenced-file-missing':
    'This refers to the file "{href}", which is not in the package. Add the file to the package, or choose another one.',
  'validation.PKG-01.external-base':
    'The address links start from ("{base}") is outside the package, so the files under it are not read from the package. Point it at a folder in the package, or take it off.',
  'validation.PKG-01.no-manifest':
    'The package has no imsmanifest.xml in its root. Add an imsmanifest.xml file to the root of the package.',
  'validation.PKG-01.nested-manifest':
    'The package contains a nested packing list: {path}. Delete it, or open it as a package of its own.',
  'validation.PKG-01.organizations-not-empty':
    'The packing list has a table of contents, which a QTI package may not have.',
  'validation.PKG-01.file-not-in-resource':
    'The file "{path}" is in the package but not in the packing list.',
  'validation.PKG-01.file-missing':
    'The file "{href}" is listed in the packing list but is not in the package.',
  'validation.PKG-01.href-not-in-files':
    'The packing list names "{href}" as the main file of an entry, but does not list it among the files of that entry.',
  'validation.PKG-01.href-not-xml':
    'The main file of an entry in the packing list, "{href}", must be an XML file. Point it at the XML file.',
  'validation.PKG-02.type-mismatch':
    'The type in the packing list does not fit the file. Listed: {type}. In the file: {root}. Expected: {expected}.',
  'validation.PKG-03.unknown-dependency':
    'The packing list says that a file needs "{identifierref}", but has no entry with that name. Delete that line from the packing list.',
  'validation.PKG-03.undeclared-dependency':
    'This item uses the file "{href}", but the package does not list it with this item, so an importer may not find it. Add the file to this item in the packing list.',
  'validation.PKG-06.lom-language-missing':
    'The packing list gives no language, but the content uses: {languages}.',
  'validation.PKG-06.lom-language-incomplete':
    'The packing list does not name these languages that the content uses: {languages}.',
  'validation.PKG-04.identifier-mismatch':
    'The identifier in the packing list ("{metadata}") differs from the identifier of the file ("{document}").',
  'validation.PKG-04.title-mismatch':
    'The name in the packing list ("{metadata}") differs from the title of the file ("{document}").',
  'validation.PKG-05.doctype':
    'The document has a DOCTYPE, which is not processed. Take the DOCTYPE out of the file.',
  'validation.PKG-05.unsafe-path':
    'The path "{path}" in the zip file points outside the extraction folder. Make the zip file again without this path.',
  'validation.TEST-08.empty-section':
    'A section needs at least one item, section or section reference.',
  'validation.LANG-01.conflict':
    'This text is marked with two languages, "{lang}" and "{xmlLang}", and the first one is used. Choose the language again to solve this.',

  'validation.TABLE-01.cell-span-not-positive':
    'This cell spans {value} {unit}. It is shown as a cell of one {one}, and a player may show it differently.',
  'validation.TABLE-01.col-and-colgroup':
    'This table describes its columns both one by one (col) and in groups (colgroup). Delete one of the two kinds.',
  'validation.TABLE-01.span-not-positive': 'The span ({span}) must be greater than zero.',
  'validation.TABLE-01.span-with-cols':
    'A group of columns that lists its columns cannot also say how many it spans. Set that number on the separate columns.',
  'validation.TABLE-02.no-header-cell':
    'A cell refers to the header "{token}", but no header cell in this table has that name.',
  'validation.TABLE-02.duplicate-token': 'The header "{token}" is listed more than once.',
  'validation.MEDIA-01.empty-url':
    'A file address ({attribute}) is empty. Give the address of the file.',
  'validation.MEDIA-01.missing-src':
    'A part of this audio or video has no file address. Give the address of the file.',
  'validation.TRACK-01.subtitles-without-srclang': 'Subtitles need the language they are in.',
  'validation.TRACK-01.default-kind-without-srclang':
    'This text track has no kind, so it counts as subtitles, and then it needs the language it is in.',
  'validation.LANG-02.not-bcp47':
    'The {attribute} "{value}" is not a language code. Write it like "nl" or "en-GB".',
  'validation.BDO-01.missing-dir':
    'This piece of text with its own reading direction has none: choose left to right or right to left.',
  'validation.BDO-01.auto-dir':
    'This piece of text with its own reading direction must be left to right or right to left, not automatic.',
  'validation.PAT-01.invalid-regex':
    'The pattern for the answer ({attribute}) cannot be read: {reason}. Correct the pattern, or take it off.',
  'validation.RUBRIC-02.no-view': 'Choose at least one role that sees these instructions.',
  'validation.RUBRIC-02.no-view-nested':
    'No role is chosen for these instructions, so nobody sees them. Choose at least one role.',
  'validation.DECL-04.unused-outcome':
    'The result {identifier} exists but nothing uses it: delete it, or use it.',
  'validation.DECL-04.unused-template':
    'The drawn value {identifier} exists but the rules before the question do not use it, so it always keeps its starting value: delete it, or use it.',

  'validation.TTS-01.conflict':
    'A part around this text already switches read-aloud off for "{ancestor-value}", but the setting here ("{value}") does not, so the text looks as if it is read to that student. Change one of the two settings.',
  'validation.ALT-01.needs-description':
    'Picture is not described yet. Saved with an empty description; export is blocked until you describe it or mark it decorative.',

  'validation.INLINE-01.min-above-one':
    'The minimum number of answers ({min}) cannot be more than 1 for a dropdown in text.',
  'validation.INLINE-01.required-min-mismatch':
    'The setting "answer required" ({required}) and a minimum of {min} contradict each other; the stricter one applies.',

  'validation.AUTH-01.no-correct-response':
    'This question ({interaction}) has no correct answer or points per answer yet, so there is nothing to score against. Give the correct answer.',
  'validation.AUTH-02.empty-choice': 'This answer is empty: add text or a picture.',
  'validation.AUTH-03.too-few-choices':
    'This question needs at least two answers, found {count}. Add an answer.',
  'validation.AUTH-04.single-choice':
    'This question ({interaction}) has only one answer. Add more answers.',
  'validation.AUTH-05.score-never-set':
    'The item has a score, but no scoring rules give it a value, so it never changes.',
  'validation.AUTH-05.scored-by-person':
    'A person scores this question, but the score is not marked as given outside the item, so it looks as if it never gets a value.',
  'validation.AUTH-06.never-set':
    'The value shown in the text ("{identifier}") never gets a value, so the student sees nothing useful.',
  'validation.AUTH-07.empty-body':
    'There is nothing to show yet: add text, a picture or a question.',
  'validation.AUTH-08.empty-feedback': 'This feedback is empty.',
  'validation.AUTH-09.no-label':
    'This area has no description for screen readers: add a label for the area.',
  'validation.AUTH-11.too-many-values':
    'The correct answer has more values ({count}) than a student can give ({max}). Change the correct answer.',
  'validation.AUTH-11.too-few-values':
    'The correct answer has fewer values ({count}) than a student must give ({min}). Change the correct answer.',
  'validation.AUTH-11.match-max-exceeded':
    'The correct answer uses "{identifier}" more than the {max} times it can be used. Change the correct answer.',
  'validation.AUTH-11.gap-reused':
    'The correct answer puts more than one word in gap "{gap}". Change the correct answer.',
  'validation.AUTH-11.unknown-or-reversed':
    'The correct answer value "{value}" does not match the answers of this question ({interaction}), or its parts are in the wrong order. Give the correct answer again.',
  'validation.AUTH-12.no-scorer-rubric':
    'This item is scored by a person, but has no instructions for the scorer. Add instructions for the scorer.',
  'validation.AUTH-13.key-outside-areas':
    'The correct point {point} is not in an area that scores points, so the shown solution scores nothing. Move the point, or change the areas.',
  'validation.AUTH-14.not-drawn': 'This area is not drawn yet: draw it or delete it.',
  'validation.AUTH-11.required-not-in-key':
    'The {element} "{identifier}" must be paired, but the correct answer does not use it enough. Change the correct answer.',
  'validation.AUTH-15.gap-without-word':
    'The gap "{gap}" has no correct word. Mark its correct word.',
  'validation.AUTH-23.empty-header-cell':
    'This header cell is empty. A screen reader then has no name for the cells it heads. Give it a short text.',
  'validation.AUTH-24.question-in-caption':
    'This question is inside a caption; players may not show it. Move it into the text.',
  'validation.AUTH-16.no-language':
    'No language is set, so read-aloud and screen readers do not know which language this is in.',
  'validation.AUTH-16.translation-without-language':
    'A translation entry in catalog "{catalog-id}" has no language, so the player cannot choose it.',
  'validation.AUTH-17.fixed-key':
    'The correct answer of "{response}" is fixed, but the question changes per student: every student gets the same correct answer. Set it in the rules before the question.',
  'validation.AUTH-18.shared-visibility':
    'Another answer in a different question has the same identifier "{identifier}" and drawn value "{template-identifier}", so they are always shown or hidden together. Change one of the two.',
  'validation.AUTH-19.media-loops':
    'The {element} file repeats by itself, but the question does not count that as repeating: set "loop" on the question instead of the file.',
  'validation.AUTH-21.conflict':
    'The direction of the answers is set to {attribute} here, but a style says {class}. The setting is used.',
  'validation.AUTH-22.never-true':
    'At this point "{section}" can have earned at most {max} points, so a score of {value} is never reached and this rule never applies. Change the score in the rule.',
  'validation.AUTH-10.document-order-is-answer':
    'The correct order is the same as the order of the answers in the document, so a screen reader reads out the answer. Change the order of the answers, or shuffle them.',

  // checkSerializable: the model would not be XSD-valid QTI
  'validation.XSD.unknown-root': 'This is not a QTI file: it starts with "{element}".',
  'validation.XSD.missing-attribute': 'In the XML, {element} is missing the setting "{attribute}".',
  'validation.XSD.invalid-enum-value': 'The value "{value}" is not allowed for "{attribute}".',
  'validation.XSD.invalid-boolean': 'The value "{value}" of "{attribute}" is not true or false.',
  'validation.XSD.invalid-integer': 'The value "{value}" of "{attribute}" is not a whole number.',
  'validation.XSD.invalid-number': 'The value "{value}" of "{attribute}" is not a number.',
  'validation.XSD.invalid-identifier':
    '"{value}" is not a valid name for "{attribute}". Start with a letter and use no spaces.',
  'validation.XSD.invalid-fixed-value': 'The setting "{attribute}" can only be "{expected}".',
  'validation.XSD.invalid-pattern':
    'The value "{value}" of "{attribute}" is not written as it should be.',
  'validation.XSD.invalid-uri': 'The value "{value}" of "{attribute}" is not a valid address.',
  'validation.XSD.unknown-attribute':
    'In the XML, {element} has a setting "{attribute}" that does not exist.',
  'validation.XSD.unexpected-text':
    'In the XML, {element} holds loose text, which is not possible there.',
  'validation.XSD.unexpected-child':
    'In the XML, {child} stands inside {parent}, where it cannot be.',
  'validation.XSD.dangling-idref':
    'The link "{value}" ({attribute}) points at something that is not in this file.',
  'validation.XSD.duplicate-id':
    'The value "{value}" of "{attribute}" is used more than once in this file.',
  'validation.XSD.incomplete-content': 'In the XML, {parent} is missing something it must contain.',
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
  return template.replace(/\{([\w-]+)\}/g, (whole, name: string) =>
    String(problem.params[name] ?? whole),
  );
}
