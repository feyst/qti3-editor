import type { ControlInfo } from '../../controls';
import type { LabelTextKey } from './texts';

const c = (xsdPath: string, key: LabelTextKey): ControlInfo => ({
  xsdPath,
  labelKey: `pkgLabel.${key}` as ControlInfo['labelKey'],
  where: 'package',
});

/**
 * Control ids of the label (ADR 0051, variant C). Spread into `CONTROLS` (controls.ts). The labels
 * are the keys of `texts.ts`; the coverage matrix (`spec/coverage/packaging-metadata.json`) refers
 * to these ids. `xsdPath` is the element or attribute the control sets, as the CP 3.0.1 XSD, the LOM
 * profile (`md§2.7`), the CSM schema (`impl§6.4`) and the QTI metadata (`md§2.3`) name it.
 */
export const LABEL_CONTROLS = {
  // the language of the texts: lom:string/@language (one record, a string per language; ADR 0041)
  'label.view': c('lom:string/@language', 'lang.view'),
  'label.nameLanguages': c('lom:general/language', 'lang.gapAction'),
  'label.addPackageLanguages': c('lom:general/language', 'lang.addAll'),
  // you fill in: LOM
  'label.title': c('lom:general/title/string', 'title'),
  'label.language': c('lom:general/language', 'language'),
  'label.description': c('lom:general/description/string', 'description'),
  'label.keywords': c('lom:general/keyword/string', 'keywords'),
  'label.author': c('lom:lifeCycle/contribute/entity', 'author'),
  'label.status': c('lom:lifeCycle/status/value', 'status'),
  'label.kind': c('lom:educational/learningResourceType/value', 'kind'),
  'label.copyright': c('lom:rights/copyrightAndOtherRestrictions/value', 'copyright'),
  'label.rights': c('lom:rights/description/string', 'rights'),
  // the package
  'label.schema': c('imscp:metadata/imscp:schema', 'schema'),
  'label.identifier': c('imscp:manifest/@identifier', 'identifier'),
  // you fill in: QTI metadata
  'label.vendor': c('qtim:qtiMetadata/qtim:toolVendor', 'vendor'),
  'label.interactionKind': c(
    'qtim:qtiMetadata/qtim:portableCustomInteractionContext/qtim:interactionKind',
    'interactionKind',
  ),
  'label.scoredByPerson': c('qtim:qtiMetadata/qtim:scoringMode', 'scoredBy.person'),
  'label.scoredByMachine': c('qtim:qtiMetadata/qtim:scoringMode', 'scoredBy.machine'),
  // more lines
  'label.version': c('lom:lifeCycle/version/string', 'more.version'),
  'label.otherId.catalog': c('lom:general/identifier/catalog', 'more.system'),
  'label.otherId.entry': c('lom:general/identifier/entry', 'more.number'),
  // more lines: one value each (`simpleLines.ts`)
  'label.line.coverage': c('lom:general/coverage/string', 'line.coverage'),
  'label.line.structure': c('lom:general/structure/value', 'line.structure'),
  'label.line.aggregationLevel': c('lom:general/aggregationLevel/value', 'line.aggregationLevel'),
  'label.line.metaSchema': c('lom:metaMetadata/metadataschema', 'line.metaSchema'),
  'label.line.metaLang': c('lom:metaMetadata/language', 'line.metaLang'),
  'label.line.size': c('lom:technical/size', 'line.size'),
  'label.line.location': c('lom:technical/location', 'line.location'),
  'label.line.otherReq': c('lom:technical/otherPlatformRequirements/string', 'line.otherReq'),
  'label.line.install': c('lom:technical/installationRemarks/string', 'line.install'),
  'label.line.duration': c('lom:technical/duration/duration', 'line.duration'),
  'label.line.context': c('lom:educational/context/value', 'line.context'),
  'label.line.time': c('lom:educational/typicalLearningTime/duration', 'line.time'),
  'label.line.eduDescription': c('lom:educational/description/string', 'line.eduDescription'),
  'label.line.eduLanguage': c('lom:educational/language', 'line.eduLanguage'),
  'label.line.interactivityType': c(
    'lom:educational/interactivityType/value',
    'line.interactivityType',
  ),
  'label.line.interactivityLevel': c(
    'lom:educational/interactivityLevel/value',
    'line.interactivityLevel',
  ),
  'label.line.semanticDensity': c('lom:educational/semanticDensity/value', 'line.semanticDensity'),
  'label.line.endUser': c('lom:educational/intendedEndUserRole/value', 'line.endUser'),
  'label.line.age': c('lom:educational/typicalAgeRange/string', 'line.age'),
  'label.line.difficulty': c('lom:educational/difficulty/value', 'line.difficulty'),
  'label.line.cost': c('lom:rights/cost/value', 'line.cost'),
  // more lines: lists of structures (`listLines.tsx`)
  'label.line.contributor.role': c('lom:lifeCycle/contribute/role/value', 'line.contributor.role'),
  'label.line.contributor.name': c('lom:lifeCycle/contribute/entity', 'line.contributor.name'),
  'label.line.contributor.date': c(
    'lom:lifeCycle/contribute/date/dateTime',
    'line.contributor.date',
  ),
  'label.line.contributor.add': c('lom:lifeCycle/contribute', 'list.add'),
  'label.line.contributor.remove': c('lom:lifeCycle/contribute', 'list.remove'),
  'label.line.metaBy.role': c('lom:metaMetadata/contribute/role/value', 'line.metaBy.role'),
  'label.line.metaBy.name': c('lom:metaMetadata/contribute/entity', 'line.metaBy.name'),
  'label.line.metaBy.date': c('lom:metaMetadata/contribute/date/dateTime', 'line.metaBy.date'),
  'label.line.metaBy.add': c('lom:metaMetadata/contribute', 'list.add'),
  'label.line.metaBy.remove': c('lom:metaMetadata/contribute', 'list.remove'),
  'label.line.metaId.catalog': c('lom:metaMetadata/identifier/catalog', 'line.metaId.catalog'),
  'label.line.metaId.entry': c('lom:metaMetadata/identifier/entry', 'line.metaId.entry'),
  'label.line.metaId.add': c('lom:metaMetadata/identifier', 'list.add'),
  'label.line.metaId.remove': c('lom:metaMetadata/identifier', 'list.remove'),
  'label.line.requirement.type': c(
    'lom:technical/requirement/orComposite/type/value',
    'line.requirement.type',
  ),
  'label.line.requirement.name': c(
    'lom:technical/requirement/orComposite/name/value',
    'line.requirement.name',
  ),
  'label.line.requirement.minimumVersion': c(
    'lom:technical/requirement/orComposite/minimumVersion',
    'line.requirement.minimumVersion',
  ),
  'label.line.requirement.maximumVersion': c(
    'lom:technical/requirement/orComposite/maximumVersion',
    'line.requirement.maximumVersion',
  ),
  'label.line.requirement.add': c('lom:technical/requirement', 'list.add'),
  'label.line.requirement.remove': c('lom:technical/requirement', 'list.remove'),
  'label.line.requirement.addPart': c('lom:technical/requirement/orComposite', 'list.addPart'),
  'label.line.requirement.removePart': c(
    'lom:technical/requirement/orComposite',
    'list.removePart',
  ),
  'label.line.relation.kind': c('lom:relation/kind/value', 'line.relation.kind'),
  'label.line.relation.catalog': c(
    'lom:relation/resource/identifier/catalog',
    'line.relation.catalog',
  ),
  'label.line.relation.entry': c('lom:relation/resource/identifier/entry', 'line.relation.entry'),
  'label.line.relation.description': c(
    'lom:relation/resource/description/string',
    'line.relation.description',
  ),
  'label.line.relation.add': c('lom:relation', 'list.add'),
  'label.line.relation.remove': c('lom:relation', 'list.remove'),
  'label.line.annotation.name': c('lom:annotation/entity', 'line.annotation.name'),
  'label.line.annotation.date': c('lom:annotation/date/dateTime', 'line.annotation.date'),
  'label.line.annotation.description': c(
    'lom:annotation/description/string',
    'line.annotation.description',
  ),
  'label.line.annotation.add': c('lom:annotation', 'list.add'),
  'label.line.annotation.remove': c('lom:annotation', 'list.remove'),
  'label.line.classification.purpose': c(
    'lom:classification/purpose/value',
    'line.classification.purpose',
  ),
  'label.line.classification.source': c(
    'lom:classification/taxonPath/source/string',
    'line.classification.source',
  ),
  'label.line.classification.id': c(
    'lom:classification/taxonPath/taxon/id',
    'line.classification.id',
  ),
  'label.line.classification.entry': c(
    'lom:classification/taxonPath/taxon/entry/string',
    'line.classification.entry',
  ),
  'label.line.classification.description': c(
    'lom:classification/description/string',
    'line.classification.description',
  ),
  'label.line.classification.add': c('lom:classification', 'list.add'),
  'label.line.classification.remove': c('lom:classification', 'list.remove'),
  // learning goals: csm
  'label.goal.add': c('csm:labelledGUID', 'goals.add'),
  'label.goal.remove': c('csm:labelledGUID', 'goals.remove'),
  'label.goal.label': c('csm:label', 'goals.label'),
  'label.goal.uri': c('csm:caseItemURI', 'goals.uri'),
  'label.goal.guid': c('csm:GUID', 'goals.guid'),
  'label.goal.provider': c('csm:curriculumStandardsMetadata/@providerId', 'goals.provider'),
  'label.goal.region': c('csm:setOfGUIDs/@region', 'goals.region'),
  'label.goal.version': c('csm:setOfGUIDs/@version', 'goals.version'),
  'label.goal.about': c('csm:curriculumStandardsMetadataSet/@resourceLabel', 'goals.about'),
  'label.goal.part': c('csm:curriculumStandardsMetadataSet/@resourcePartId', 'goals.part'),
  // kept as it arrived, and a label in a file of its own
  'label.kept.remove': c('lom:lom/{##other}', 'kept.remove'),
  'label.bringIn': c('imscp:resource/imscp:dependency', 'external.bring'),
  // label for these n
  'label.many.language': c('lom:general/language', 'many.language'),
  'label.many.author': c('lom:lifeCycle/contribute/entity', 'many.author'),
  'label.many.rights': c('lom:rights/description/string', 'many.rights'),
  'label.many.status': c('lom:lifeCycle/status/value', 'many.status'),
  'label.many.goal': c('csm:label', 'many.goal'),
  'label.many.goalUri': c('csm:caseItemURI', 'many.goalUri'),
} as const;
