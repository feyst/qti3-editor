import {
  customSource,
  foreignAttributes,
  setCustomSource,
  withForeignAttributes,
  type ExtraSetting,
} from '@qti3-editor/editor';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { editorT } from '../editorTexts';
import { ForeignAttributesTable } from '../ForeignAttributesTable';
import { foreignRowRepeated, foreignRowValid } from '../foreignAttributes';
import { Row } from '../propsParts';
import { Slot, slotted } from '../panel/slots';
import type { PanelSections } from '../panel/sections';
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
      <Slot id="general">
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
      </Slot>
      <OtherAttributes ctx={ctx} />
    </>
  );
}

/**
 * "Attributes from other tools" (ADR 0047 section 1 point 2, `qti-custom-interaction/@{##other}*`): the
 * same table as the extra settings of a custom operator. Rows that are not complete yet stay in the
 * table; the element holds the valid ones.
 */
function OtherAttributes({ ctx }: { ctx: InteractionPropsContext }) {
  const { xml, apply } = ctx;
  const fromXml = foreignAttributes(xml);
  const [rows, setRows] = useState<ExtraSetting[]>(fromXml);
  // A change made elsewhere (undo) replaces the table; our own writes come back equal.
  const [seenXml, setSeenXml] = useState(JSON.stringify(fromXml));
  if (JSON.stringify(fromXml) !== seenXml) {
    setSeenXml(JSON.stringify(fromXml));
    setRows(fromXml);
  }
  const valid = rows.every(foreignRowValid) && foreignRowRepeated(rows) < 0;
  const started = rows.some((r) => r.ns !== '' || r.name !== '' || r.value !== '');
  return (
    <Slot id="more">
      <p className="qe-hint">{editorT('page.props.custom.other.hint')}</p>
      <ForeignAttributesTable
        rows={rows}
        className="qe-table"
        problemClass="qe-error"
        srClass="qe-sr-only"
        controlIds={{
          ns: 'custom.otherNs',
          name: 'custom.otherName',
          value: 'custom.otherValue',
          add: 'custom.otherAdd',
          remove: 'custom.otherRemove',
        }}
        problem={started && !valid ? editorT('page.props.custom.other.bad') : undefined}
        problemId="custom-other-problem"
        onChange={(next) => {
          setRows(next);
          // Only a complete table is written; until then the element keeps what it had.
          if (!next.every(foreignRowValid) || foreignRowRepeated(next) >= 0) return;
          const written = withForeignAttributes(xml, next);
          setSeenXml(JSON.stringify(foreignAttributes(written)));
          apply({ xml: written, step: true });
        }}
        texts={{
          caption: editorT('page.props.custom.other.title'),
          ns: editorT('page.props.custom.other.nsLabel'),
          name: editorT('page.props.custom.other.nameLabel'),
          value: editorT('page.props.custom.other.value'),
          actions: editorT('page.props.custom.other.actions'),
          remove: editorT('page.props.custom.other.removeShort'),
          add: editorT('page.props.custom.other.addButton'),
          nsOf: (n) => editorT('page.props.custom.other.nsOf', { n }),
          nameOf: (n) => editorT('page.props.custom.other.nameOf', { n }),
          valueOf: (n) => editorT('page.props.custom.other.valueOf', { n }),
          removeOf: (n) => editorT('page.props.custom.other.removeOf', { n }),
        }}
      />
    </Slot>
  );
}

/** Custom question (old style) in the fixed sections: its source is General, attributes from other tools More. */
export const customSections = (ctx: InteractionPropsContext): PanelSections =>
  slotted(CustomProperties, { ctx }, ['general', 'more']);
