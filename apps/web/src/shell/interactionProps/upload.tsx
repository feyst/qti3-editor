import { COMMON_TYPES, typesOf } from '@qti3-editor/editor';
import { PropertySection } from '@qti3-editor/ui';
import { useTranslation } from 'react-i18next';
import { editorT } from '../editorTexts';
import { ScoringChoice } from './ScoringChoice';
import type { InteractionPropsContext } from '.';

/** Properties of the file upload question (overige.md 2.4). The list is a mirror of the rows. */
export function UploadProperties({ ctx }: { ctx: InteractionPropsContext }) {
  useTranslation();
  const { xml } = ctx;
  const types = typesOf(xml);
  return (
    <>
      <PropertySection title={editorT('page.props.choice.howAnswer')} count={types.length}>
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
      </PropertySection>
      <PropertySection title={editorT('page.props.choice.correct')} count={1} defaultOpen={false}>
        <p className="qe-hint">{editorT('page.props.upload.gives')}</p>
        <ScoringChoice ctx={ctx} />
      </PropertySection>
      <PropertySection
        title={editorT('page.props.choice.answerVariable')}
        count={1}
        defaultOpen={false}
      >
        <p className="qe-hint">
          {editorT('page.props.choice.answerName')}: {xml.attributes['response-identifier'] ?? ''}
        </p>
        <p className="qe-hint">{editorT('page.props.upload.storage')}</p>
      </PropertySection>
    </>
  );
}
