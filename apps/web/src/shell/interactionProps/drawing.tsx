import { pictureOf, setPicture, setStoredAs, storedAs, type StoredAs } from '@qti3-editor/editor';
import { PropertySection } from '@qti3-editor/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { editorT } from '../editorTexts';
import { Row, TextRow } from '../propsParts';
import { ScoringChoice } from './ScoringChoice';
import type { InteractionPropsContext } from '.';

const digits = (v: string) => v.replaceAll(/\D/g, '');

/** Properties of the drawing question (overige.md 2.3). */
export function DrawingProperties({ ctx }: { ctx: InteractionPropsContext }) {
  useTranslation();
  const { xml, apply } = ctx;
  const pic = pictureOf(xml);
  // The description is a draft until it is not empty: an empty one is refused (ALT-01).
  const [draft, setDraft] = useState<string | null>(null);
  const change = (patch: Partial<typeof pic>) => {
    const next = setPicture(xml, patch);
    if (next.ok) apply({ xml: next.xml });
    else apply({ xml, announce: editorT('editor.ix.dialog.drawing.needsDescription') });
  };
  return (
    <>
      <PropertySection title={editorT('page.props.choice.howAnswer')} count={1}>
        <p className="qe-hint">{editorT('page.props.drawing.tools')}</p>
      </PropertySection>
      <PropertySection title={editorT('page.props.choice.correct')} count={1} defaultOpen={false}>
        <p className="qe-hint">{editorT('page.props.drawing.gives')}</p>
        <ScoringChoice ctx={ctx} />
      </PropertySection>
      <PropertySection title={editorT('page.props.pairs.look')} count={4} defaultOpen={false}>
        <TextRow
          id="drawing.picture"
          label={editorT('page.props.drawing.picture')}
          value={pic.src}
          onChange={(v) => {
            change({ src: v });
          }}
        />
        <TextRow
          id="drawing.description"
          label={editorT('page.props.description')}
          value={draft ?? pic.description}
          {...((draft ?? pic.description).trim() === ''
            ? { hint: editorT('editor.ix.dialog.drawing.needsDescription') }
            : {})}
          onChange={(v) => {
            setDraft(v);
            if (v.trim() !== '') {
              change({ description: v });
              setDraft(null);
            }
          }}
        />
        <Row id="drawing.storedAs" label={editorT('page.props.drawing.storedAs')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={storedAs(xml)}
              onChange={(e) => {
                apply({ xml: setStoredAs(xml, e.target.value as StoredAs), step: true });
              }}
            >
              {(['img', 'picture', 'object'] as const).map((v) => (
                <option key={v} value={v}>
                  {editorT(`page.props.drawing.as.${v}`)}
                </option>
              ))}
            </select>
          )}
        </Row>
        <TextRow
          id="drawing.width"
          label={editorT('page.props.media.width')}
          value={pic.width}
          onChange={(v) => {
            change({ width: digits(v) });
          }}
        />
        <TextRow
          id="drawing.height"
          label={editorT('page.props.media.height')}
          value={pic.height}
          onChange={(v) => {
            change({ height: digits(v) });
          }}
        />
      </PropertySection>
      <PropertySection
        title={editorT('page.props.choice.answerVariable')}
        count={1}
        defaultOpen={false}
      >
        <p className="qe-hint">
          {editorT('page.props.choice.answerName')}: {xml.attributes['response-identifier'] ?? ''}
        </p>
        <p className="qe-hint">{editorT('page.props.drawing.storage')}</p>
      </PropertySection>
    </>
  );
}
