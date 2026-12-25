import type { SearchHit } from '@qti3-editor/ui';
import type { TFunction } from 'i18next';
import { xsdPathsOf } from './controlPaths';
import { CONTROLS, controlLabel, qtiName, type ControlId, type ControlInfo } from './controls';
import { editorT } from './editorTexts';
import { needsPicture, questionName, questionsOfControl } from './searchKinds';
import { SYNONYMS } from './searchSynonyms';
import { tt } from './test/texts';

/** Where the author is, as far as the settings of Alt+Q care. */
export interface SearchPlace {
  /** The element of the question the cursor is in, or `null`. */
  readonly here: string | null;
  /** The node type the cursor is in; `null` when no page is open. */
  readonly nodeType: string | null;
  /** The view of the open document; `null` when nothing is open. */
  readonly view: string | null;
  /** Something is selected on the page. */
  readonly hasSelection: boolean;
}

/** A setting of the question at the cursor ranks before one of the same name that every node has. */
const HERE = 5;
const SCORING = -150;

const elementOf = (path: string): string => {
  const element = path.split('/')[0] ?? '';
  return element === 'qti-position-object-interaction' ? 'qti-position-object-stage' : element;
};

/** The settings as hits of Alt+Q (walkthrough Properties H1, H2): all of them, ranked by place. */
export function propertyHits(t: TFunction, place: SearchPlace): Omit<SearchHit, 'perform'>[] {
  const { here, nodeType, view, hasSelection } = place;
  return (Object.keys(CONTROLS) as ControlId[]).map((id) => {
    const info: ControlInfo = CONTROLS[id];
    const needsQuestion = info.where === 'properties';
    const paths = xsdPathsOf(id);
    const kinds = needsQuestion ? questionsOfControl(id, paths) : null;
    const kind = kinds?.[0] ?? null;
    const otherKind =
      (kinds !== null && here !== null && !kinds.includes(here)) ||
      (needsPicture(id) && nodeType !== null && nodeType !== 'image');
    const ofHere =
      !otherKind &&
      here !== null &&
      ((kinds?.includes(here) ?? false) || paths.some((path) => elementOf(path) === here));
    // Test controls are there only in an open test (ADR 0046); they live on its sheets.
    const available =
      info.where === 'test'
        ? view === 'test'
        : view !== null && (!needsQuestion || hasSelection) && !otherKind;
    const label = controlLabel(info, t);
    const bias = (info.where === 'scoring' ? SCORING : 0) + (ofHere ? HERE : 0);
    return {
      id,
      kind: 'property',
      label: otherKind && kind ? `${label} (${questionName(kind, editorT)})` : label,
      detail:
        info.where === 'scoring'
          ? t('menu.view.scoring')
          : info.where === 'test'
            ? tt('outline')
            : t(info.where === 'item' ? 'props.tabs.item' : 'props.tabs.properties'),
      // Outside a test a setting of the test is found by its own words only: "Replace" in an item
      // must not offer "with-replacement" (web walkthrough 2026-12-25, W-L5).
      qtiNames:
        info.where === 'test' && view !== 'test'
          ? [...(SYNONYMS[id] ?? [])]
          : [qtiName(id), ...paths, ...(SYNONYMS[id] ?? [])],
      disabled: !available,
      ...(bias !== 0 ? { bias } : {}),
      elsewhere: otherKind || (info.where === 'test' && view !== 'test'),
    };
  });
}
