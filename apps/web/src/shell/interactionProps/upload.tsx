import { COMMON_TYPES, typesOf } from '@qti3-editor/editor';
import { useTranslation } from 'react-i18next';
import { editorT } from '../editorTexts';
import { ScoringChoice } from './ScoringChoice';
import { Slot, slotted } from '../panel/slots';
import type { PanelSections } from '../panel/sections';
import type { InteractionPropsContext } from '.';

/** Properties of the file upload question (overige.md 2.4). The list is a mirror of the rows. */
export function UploadProperties({ ctx }: { ctx: InteractionPropsContext }) {
  useTranslation();
  const { xml } = ctx;
  const types = typesOf(xml);
  return (
    <>
      <Slot id="answer">
        <p className="qe-hint">{editorT('editor.ix.upload.typesTitle')}</p>
        {types.length === 0 ? (
          <p className="qe-empty">{editorT('editor.ix.upload.anyHint')}</p>
        ) : (
          <ul className="qe-list">
            {types.map((mime) => (
              <li key={mime}>
                {COMMON_TYPES.find((c) => c.mime === mime)
                  ? `${editorT(`editor.ix.upload.type.${COMMON_TYPES.find((c) => c.mime === mime)?.name ?? ''}`)} (${mime})`
                  : mime}
              </li>
            ))}
          </ul>
        )}
        <p className="qe-hint">{editorT('page.props.upload.rowsHint')}</p>
      </Slot>
      <Slot id="correct">
        <p className="qe-hint">{editorT('page.props.upload.gives')}</p>
        <ScoringChoice ctx={ctx} />
      </Slot>
      <Slot id="more">
        <p className="qe-hint">
          {editorT('page.props.choice.answerName')}: {xml.attributes['response-identifier'] ?? ''}
        </p>
        <p className="qe-hint">{editorT('page.props.upload.storage')}</p>
      </Slot>
    </>
  );
}

/** Upload in the fixed sections. */
export const uploadSections = (ctx: InteractionPropsContext): PanelSections =>
  slotted(UploadProperties, { ctx }, ['answer', 'correct', 'more']);
