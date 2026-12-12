import {
  customSource,
  foreignAttributeProblem,
  foreignAttributes,
  removeForeignAttribute,
  setCustomSource,
  setForeignAttribute,
} from '@qti3-editor/editor';
import { PropertySection } from '@qti3-editor/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { editorT } from '../editorTexts';
import { Row, TextRow } from '../propsParts';
import type { InteractionPropsContext } from '.';

/**
 * Properties of the old custom interaction (ADR 0047 section 1): the deprecation note and the
 * source field. The content has to be well-formed XML; when it is not, the row names the line and
 * the item keeps what it had. The class is in the shared attributes.
 */
export function CustomProperties({ ctx }: { ctx: InteractionPropsContext }) {
  useTranslation();
  const { xml, apply } = ctx;
  const source = customSource(xml);
  const [draft, setDraft] = useState(source);
  const [seen, setSeen] = useState(source);
  const [bad, setBad] = useState<{ line: number | null } | null>(null);
  // A new value from outside (undo, another object) replaces the draft.
  if (seen !== source) {
    setSeen(source);
    setDraft(source);
    setBad(null);
  }
  const error = bad
    ? bad.line === null
      ? editorT('page.props.custom.sourceBadNoLine')
      : editorT('page.props.custom.sourceBad', { line: bad.line })
    : null;
  return (
    <>
      <PropertySection title={editorT('page.props.custom.title')} count={1}>
        <p className="qe-hint">{editorT('page.props.custom.readOnly')}</p>
        <Row
          id="custom.source"
          label={editorT('page.props.custom.source')}
          extra={error ? { error } : { hint: editorT('page.props.custom.sourceHint') }}
        >
          {(f) => (
            <textarea
              {...f}
              className="qe-input qe-ix-source"
              rows={8}
              spellCheck={false}
              value={draft}
              onChange={(e) => {
                const next = e.target.value;
                setDraft(next);
                const result = setCustomSource(xml, next);
                if (result.ok) {
                  setBad(null);
                  setSeen(customSource(result.xml));
                  apply({ xml: result.xml });
                } else setBad({ line: result.line });
              }}
            />
          )}
        </Row>
      </PropertySection>
      <OtherAttributes ctx={ctx} />
    </>
  );
}

/** "Attributes from other tools" (ADR 0047 section 1 point 2): `##other` attributes with their namespace. */
function OtherAttributes({ ctx }: { ctx: InteractionPropsContext }) {
  const { xml, apply } = ctx;
  const rows = foreignAttributes(xml);
  const [draft, setDraft] = useState({ prefix: '', ns: '', name: '', value: '' });
  const problem = foreignAttributeProblem(xml, draft);
  const started = draft.prefix !== '' || draft.ns !== '' || draft.name !== '';
  const shown = started && problem !== null ? editorT(`page.props.custom.other.${problem}`) : null;
  return (
    <PropertySection
      title={editorT('page.props.custom.other.title')}
      count={rows.length}
      defaultOpen={rows.length > 0}
    >
      <p className="qe-hint">{editorT('page.props.custom.other.hint')}</p>
      {rows.length === 0 ? (
        <p className="qe-empty">{editorT('page.props.custom.other.none')}</p>
      ) : null}
      {rows.map((a) => (
        <fieldset className="qe-group" key={a.qname}>
          <legend>{a.qname}</legend>
          <p className="qe-hint">{a.ns}</p>
          <TextRow
            id="custom.otherValue"
            label={editorT('page.props.custom.other.value')}
            value={a.value}
            onChange={(v) => {
              apply({ xml: setForeignAttribute(xml, { ...a, value: v }) });
            }}
          />
          <button
            type="button"
            className="qe-btn"
            data-control-id="custom.otherRemove"
            onClick={() => {
              apply({ xml: removeForeignAttribute(xml, a.qname), step: true });
            }}
          >
            {editorT('page.props.custom.other.remove', { name: a.qname })}
          </button>
        </fieldset>
      ))}
      <fieldset className="qe-group">
        <legend>{editorT('page.props.custom.other.add')}</legend>
        <TextRow
          id="custom.otherPrefix"
          label={editorT('page.props.custom.other.prefixLabel')}
          value={draft.prefix}
          onChange={(v) => {
            setDraft({ ...draft, prefix: v });
          }}
        />
        <TextRow
          id="custom.otherNs"
          label={editorT('page.props.custom.other.nsLabel')}
          value={draft.ns}
          onChange={(v) => {
            setDraft({ ...draft, ns: v });
          }}
        />
        <TextRow
          id="custom.otherName"
          label={editorT('page.props.custom.other.nameLabel')}
          value={draft.name}
          onChange={(v) => {
            setDraft({ ...draft, name: v });
          }}
        />
        <TextRow
          id="custom.otherNewValue"
          label={editorT('page.props.custom.other.value')}
          value={draft.value}
          onChange={(v) => {
            setDraft({ ...draft, value: v });
          }}
        />
        {shown ? (
          <p role="alert" className="qe-error">
            {shown}
          </p>
        ) : null}
        <button
          type="button"
          className="qe-btn"
          data-control-id="custom.otherAdd"
          disabled={problem !== null}
          onClick={() => {
            apply({ xml: setForeignAttribute(xml, draft), step: true });
            setDraft({ prefix: '', ns: '', name: '', value: '' });
          }}
        >
          {editorT('page.props.custom.other.addButton')}
        </button>
      </fieldset>
    </PropertySection>
  );
}
