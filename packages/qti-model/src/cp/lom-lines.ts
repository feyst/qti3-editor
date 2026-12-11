import { LOM_VOCABULARIES } from './lom-extra';
import type { LomFields } from './metadata';

/**
 * The lines of a label, by LOM category: which field of {@link LomFields} holds each one, how it is
 * shaped and which vocabulary it takes (ADR 0051 §2; variant C kaart §3). The label builds its
 * *Add a line…* menu from this table instead of keeping its own list.
 *
 * `notAdvised`: the QTI profile advises against the element (md§2.7.1 `structure`, `aggregationLevel`;
 * md§2.7.4 `requirement`, `installationRemarks`, `duration`; md§2.7.5 `interactivityType`,
 * `interactivityLevel`, `semanticDensity`, `intendedEndUserRole`, `typicalAgeRange`, `difficulty`).
 * Such a line is still writable; it is offered last, with the remark.
 */
export type LomCategoryName =
  | 'general'
  | 'lifeCycle'
  | 'metaMetadata'
  | 'technical'
  | 'educational'
  | 'rights'
  | 'relation'
  | 'annotation'
  | 'classification';

/** The shape of the value of a line, so a form can pick a control. */
export type LomLineValue =
  | 'text' // one plain string
  | 'texts' // a list of plain strings
  | 'localised' // one text per language
  | 'localisedList' // a list of texts per language
  | 'keywords'
  | 'vocabulary' // one value of a vocabulary
  | 'vocabularies' // several values of a vocabulary
  | 'boolean'
  | 'duration' // ISO 8601
  | 'language' // a language tag
  | 'languages'
  | 'identifiers' // catalog + entry
  | 'names' // formatted names
  | 'contributors'
  | 'requirements'
  | 'classifications'
  | 'annotations'
  | 'relations';

export interface LomLine {
  /** Stable key of the line; the names of the label's lines. */
  readonly key: string;
  readonly category: LomCategoryName;
  /** The LOM element it writes, as `category/element`. */
  readonly element: string;
  /** The member of {@link LomFields} that holds it. */
  readonly field: keyof LomFields;
  readonly value: LomLineValue;
  /** The vocabulary (a key of `LOM_VOCABULARIES`) for `vocabulary` and `vocabularies`. */
  readonly vocabulary?: keyof typeof LOM_VOCABULARIES;
  /** More than one may be written (md§2.7 gives the count; the XSD allows any). */
  readonly many: boolean;
  /** Not advised for QTI; the md paragraph. */
  readonly notAdvised?: string;
  /** Shown on the label itself, not under *Add a line…*. */
  readonly common?: true;
}

const line = (
  key: string,
  category: LomCategoryName,
  element: string,
  field: keyof LomFields,
  value: LomLineValue,
  many: boolean,
  extra: Partial<Pick<LomLine, 'vocabulary' | 'notAdvised' | 'common'>> = {},
): LomLine => ({ key, category, element, field, value, many, ...extra });

export const LOM_LINES: readonly LomLine[] = [
  line('title', 'general', 'general/title', 'title', 'localised', false, { common: true }),
  line('language', 'general', 'general/language', 'languages', 'languages', true, { common: true }),
  line('description', 'general', 'general/description', 'description', 'localised', false, {
    common: true,
  }),
  line('keywords', 'general', 'general/keyword', 'keywords', 'keywords', true, { common: true }),
  line('coverage', 'general', 'general/coverage', 'coverage', 'localisedList', true),
  line('otherId', 'general', 'general/identifier', 'identifiers', 'identifiers', true),
  line('structure', 'general', 'general/structure', 'structure', 'vocabulary', false, {
    vocabulary: 'structure',
    notAdvised: 'md§2.7.1',
  }),
  line(
    'aggregationLevel',
    'general',
    'general/aggregationLevel',
    'aggregationLevel',
    'vocabulary',
    false,
    {
      vocabulary: 'aggregationLevel',
      notAdvised: 'md§2.7.1',
    },
  ),
  line('author', 'lifeCycle', 'lifeCycle/contribute', 'authors', 'names', true, { common: true }),
  line('status', 'lifeCycle', 'lifeCycle/status', 'status', 'vocabulary', false, {
    vocabulary: 'status',
    common: true,
  }),
  line('version', 'lifeCycle', 'lifeCycle/version', 'version', 'localised', false),
  line('contributor', 'lifeCycle', 'lifeCycle/contribute', 'contributors', 'contributors', true),
  line(
    'metaId',
    'metaMetadata',
    'metaMetadata/identifier',
    'metadataIdentifiers',
    'identifiers',
    true,
  ),
  line(
    'metaBy',
    'metaMetadata',
    'metaMetadata/contribute',
    'metadataContributors',
    'contributors',
    true,
    {
      vocabulary: 'roleMetaMetadata',
    },
  ),
  line(
    'metaSchema',
    'metaMetadata',
    'metaMetadata/metadataschema',
    'metadataSchemas',
    'texts',
    true,
  ),
  line('metaLang', 'metaMetadata', 'metaMetadata/language', 'metadataLanguage', 'language', false),
  line('format', 'technical', 'technical/format', 'format', 'text', false),
  line('size', 'technical', 'technical/size', 'size', 'text', false),
  line('location', 'technical', 'technical/location', 'locations', 'texts', true),
  line(
    'otherReq',
    'technical',
    'technical/otherPlatformRequirements',
    'otherPlatformRequirements',
    'localised',
    false,
  ),
  line('requirement', 'technical', 'technical/requirement', 'requirements', 'requirements', true, {
    notAdvised: 'md§2.7.4',
  }),
  line(
    'install',
    'technical',
    'technical/installationRemarks',
    'installationRemarks',
    'localised',
    false,
    {
      notAdvised: 'md§2.7.4',
    },
  ),
  line('duration', 'technical', 'technical/duration', 'duration', 'duration', false, {
    notAdvised: 'md§2.7.4',
  }),
  line(
    'kind',
    'educational',
    'educational/learningResourceType',
    'learningResourceType',
    'vocabulary',
    false,
    {
      vocabulary: 'learningResourceType',
      common: true,
    },
  ),
  line('context', 'educational', 'educational/context', 'context', 'vocabularies', true, {
    vocabulary: 'context',
  }),
  line('time', 'educational', 'educational/typicalLearningTime', 'learningTime', 'duration', false),
  line(
    'eduDescription',
    'educational',
    'educational/description',
    'educationalDescription',
    'localised',
    false,
  ),
  line(
    'eduLanguage',
    'educational',
    'educational/language',
    'educationalLanguages',
    'languages',
    true,
  ),
  line(
    'interactivityType',
    'educational',
    'educational/interactivityType',
    'interactivityType',
    'vocabulary',
    false,
    {
      vocabulary: 'interactivityType',
      notAdvised: 'md§2.7.5',
    },
  ),
  line(
    'interactivityLevel',
    'educational',
    'educational/interactivityLevel',
    'interactivityLevel',
    'vocabulary',
    false,
    {
      vocabulary: 'interactivityLevel',
      notAdvised: 'md§2.7.5',
    },
  ),
  line(
    'semanticDensity',
    'educational',
    'educational/semanticDensity',
    'semanticDensity',
    'vocabulary',
    false,
    {
      vocabulary: 'semanticDensity',
      notAdvised: 'md§2.7.5',
    },
  ),
  line(
    'endUser',
    'educational',
    'educational/intendedEndUserRole',
    'endUserRoles',
    'vocabularies',
    true,
    {
      vocabulary: 'intendedEndUserRole',
      notAdvised: 'md§2.7.5',
    },
  ),
  line('age', 'educational', 'educational/typicalAgeRange', 'ageRanges', 'localisedList', true, {
    notAdvised: 'md§2.7.5',
  }),
  line('difficulty', 'educational', 'educational/difficulty', 'difficulty', 'vocabulary', false, {
    vocabulary: 'difficulty',
    notAdvised: 'md§2.7.5',
  }),
  line(
    'copyright',
    'rights',
    'rights/copyrightAndOtherRestrictions',
    'copyright',
    'boolean',
    false,
    {
      common: true,
    },
  ),
  line('rights', 'rights', 'rights/description', 'rights', 'localised', false, { common: true }),
  line('cost', 'rights', 'rights/cost', 'cost', 'boolean', false),
  line('relation', 'relation', 'relation', 'relations', 'relations', true),
  line('annotation', 'annotation', 'annotation', 'annotations', 'annotations', true),
  line(
    'classification',
    'classification',
    'classification',
    'classifications',
    'classifications',
    true,
  ),
];

/** The line for a LOM element (`category/element`), the first that names it. */
export const lomLineFor = (element: string): LomLine | undefined =>
  LOM_LINES.find((l) => l.element === element);
