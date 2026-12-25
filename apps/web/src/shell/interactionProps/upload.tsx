import {
  COMMON_TYPES,
  addType,
  framePrompt,
  removeType,
  typesOf,
  withFramePrompt,
} from '@qti3-editor/editor';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { editorT } from '../editorTexts';
import { CommitTextRow, Row } from '../propsParts';
import { DeleteButton, List, ListRow } from '../panel/lists';
import { ScoringChoice } from './ScoringChoice';
import { Slot, slotted } from '../panel/slots';
import type { PanelSections } from '../panel/sections';
import type { InteractionPropsContext } from '.';
import { AnswerName } from './AnswerName';

const typeName = (mime: string): string => {
  const common = COMMON_TYPES.find((c) => c.mime === mime);
  return common ? `${editorT(`editor.ix.upload.type.${common.name}`)} (${mime})` : mime;
};

/**
 * Properties of the file upload question (overige.md 2.4): the prompt (`qti-prompt`, info§5.109)
 * and the file types students may hand in (`type`, info§5.165.1), the same edits as the rows on the
 * page, so Alt+Q finds them. A prompt with markup is changed on the page; a type that is not one
 * stays in its field with the reason and writes nothing.
 */
export function UploadProperties({ ctx }: { ctx: InteractionPropsContext }) {
  useTranslation();
  const { xml, apply } = ctx;
  const types = typesOf(xml);
  const prompt = framePrompt(xml);
  const [other, setOther] = useState('');
  const [otherBad, setOtherBad] = useState(false);
  const add = (mime: string, shown: string): boolean => {
    const next = addType(xml, mime);
    if (!next.ok) return false;
    apply({
      xml: next.xml,
      step: true,
      announce: editorT('editor.ix.upload.addedType', { type: shown }),
    });
    return true;
  };
  const commitOther = () => {
    if (other.trim() === '') return;
    if (add(other, other.trim())) {
      setOther('');
      setOtherBad(false);
    } else setOtherBad(true);
  };
  return (
    <>
      <Slot id="answer">
        {prompt.plain ? (
          <CommitTextRow
            id="upload.prompt"
            label={editorT('editor.interaction.promptLabel')}
            value={prompt.text}
            onChange={(v) => {
              apply({ xml: withFramePrompt(xml, v), step: true });
            }}
          />
        ) : (
          <Row
            id="upload.prompt"
            label={editorT('editor.interaction.promptLabel')}
            extra={{ hint: editorT('page.props.upload.promptOnPage') }}
          >
            {(f) => <input {...f} type="text" className="qe-input" value={prompt.text} readOnly />}
          </Row>
        )}
        <p className="qe-hint">{editorT('editor.ix.upload.typesTitle')}</p>
        {types.length === 0 ? (
          <p className="qe-empty">{editorT('editor.ix.upload.anyHint')}</p>
        ) : (
          <List label={editorT('editor.ix.upload.typesTitle')}>
            {types.map((mime) => (
              <ListRow key={mime} className="qe-row">
                <span>{typeName(mime)}</span>
                <DeleteButton
                  name={mime}
                  controlId="upload.removeType"
                  label={editorT('editor.ix.upload.deleteType', { type: typeName(mime) })}
                  silent
                  onDelete={() => {
                    apply({
                      xml: removeType(xml, mime),
                      step: true,
                      announce: editorT('editor.ix.upload.typeRemoved', { type: mime }),
                    });
                  }}
                />
              </ListRow>
            ))}
          </List>
        )}
        <Row id="upload.addType" label={editorT('editor.ix.upload.addType')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value=""
              onChange={(e) => {
                const mime = e.target.value;
                if (mime !== '') add(mime, typeName(mime));
              }}
            >
              <option value="">{editorT('page.props.upload.choose')}</option>
              {COMMON_TYPES.filter((c) => !types.includes(c.mime)).map((c) => (
                <option key={c.mime} value={c.mime}>
                  {typeName(c.mime)}
                </option>
              ))}
            </select>
          )}
        </Row>
        <Row
          id="upload.otherType"
          label={editorT('editor.ix.upload.otherTypeLabel')}
          {...(otherBad ? { extra: { error: editorT('editor.ix.upload.notMime') } } : {})}
        >
          {(f) => (
            <input
              {...f}
              type="text"
              className="qe-input"
              value={other}
              aria-invalid={otherBad || undefined}
              onChange={(e) => {
                setOther(e.target.value);
                setOtherBad(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitOther();
                }
              }}
            />
          )}
        </Row>
        <p className="qe-hint">{editorT('page.props.upload.rowsHint')}</p>
      </Slot>
      <Slot id="correct">
        <p className="qe-hint">{editorT('page.props.upload.gives')}</p>
        <ScoringChoice ctx={ctx} />
      </Slot>
      <Slot id="more">
        <AnswerName value={xml.attributes['response-identifier'] ?? ''} />
        <p className="qe-hint">{editorT('page.props.upload.storage')}</p>
      </Slot>
    </>
  );
}

/** Upload in the fixed sections. */
export const uploadSections = (ctx: InteractionPropsContext): PanelSections =>
  slotted(UploadProperties, { ctx }, ['answer', 'correct', 'more']);
