import { templateVariables, withAttr } from '@qti3-editor/editor';
import { rp, type XmlElement } from '@qti3-editor/qti-model';
import { PropertySection } from '@qti3-editor/ui';
import { useShellState } from '../context';
import { editorT } from '../editorTexts';
import { Row, setAttrs, TextRow, type Selected } from '../propsParts';
import { activeDoc } from '../store';
import { drawsOf } from './drawsStore';
import { saysOf } from './says';

const DECIMALS = /^%\.(\d+)f$/;

/**
 * Properties of a field in the text (ADR 0045; `qti-printed-variable`, info 5.110): which variable,
 * how many decimals, and the rest of its attributes under More. The example under the format is the
 * value of the first draw, printed by the engine.
 */
export function FieldProperties({ sel }: { sel: Selected }) {
  const doc = useShellState((s) => activeDoc(s));
  const { node, pos, editor } = sel;
  const xml = node.attrs['xml'] as XmlElement | null;
  if (!xml || !doc) return null;
  const item = editor.currentItem();
  const variables = templateVariables(item.root);
  const attr = (name: string) => xml.attributes[name] ?? '';
  const set = (name: string, value: string) => {
    setAttrs(editor, pos, { xml: withAttr(xml, name, value === '' ? null : value) });
  };
  const format = attr('format');
  const decimals = DECIMALS.exec(format)?.[1] ?? '';
  const first = drawsOf(doc.id, item)[0];
  const example = first
    ? (rp.renderPrintedVariable(xml, (id) => first.values[id]).text ?? '')
    : null;
  const known = variables.some((v) => v.id === attr('identifier'));
  return (
    <>
      <PropertySection title={editorT('template.field.title')} count={3}>
        <Row id="template.field.variable" label={editorT('template.field.variable')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={attr('identifier')}
              onChange={(e) => {
                set('identifier', e.target.value);
              }}
            >
              {known ? null : <option value={attr('identifier')}>{attr('identifier')}</option>}
              {variables.map((v) => (
                <option key={v.id} value={v.id}>
                  {editorT('template.value.existing', { name: v.id, says: saysOf(v) })}
                </option>
              ))}
            </select>
          )}
        </Row>
        <Row
          id="template.field.decimals"
          label={editorT('template.field.decimals')}
          extra={{ hint: editorT('template.field.decimalsHint') }}
        >
          {(f) => (
            <input
              {...f}
              type="number"
              min={0}
              max={10}
              className="qe-input"
              value={decimals}
              onChange={(e) => {
                const n = e.target.value.replaceAll(/\D/g, '');
                set('format', n === '' ? '' : `%.${String(Math.min(10, Number(n)))}f`);
              }}
            />
          )}
        </Row>
        <TextRow
          id="template.field.format"
          label={editorT('template.field.format')}
          value={format}
          hint={
            example === null
              ? editorT('template.field.formatHint')
              : editorT('template.field.example', { value: example })
          }
          onChange={(v) => {
            set('format', v);
          }}
        />
      </PropertySection>
      <PropertySection title={editorT('template.field.more')} count={5} defaultOpen={false}>
        <Row id="template.field.powerForm" label={editorT('template.field.powerForm')}>
          {(f) => (
            <input
              {...f}
              type="checkbox"
              className="qe-checkbox"
              checked={attr('power-form') === 'true'}
              onChange={(e) => {
                set('power-form', e.target.checked ? 'true' : '');
              }}
            />
          )}
        </Row>
        <TextRow
          id="template.field.base"
          label={editorT('template.field.base')}
          value={attr('base')}
          hint={editorT('template.field.orVariable')}
          onChange={(v) => {
            set('base', v.trim());
          }}
        />
        <TextRow
          id="template.field.index"
          label={editorT('template.field.index')}
          value={attr('index')}
          hint={editorT('template.field.orVariable')}
          onChange={(v) => {
            set('index', v.trim());
          }}
        />
        <TextRow
          id="template.field.delimiter"
          label={editorT('template.field.delimiter')}
          value={attr('delimiter')}
          onChange={(v) => {
            set('delimiter', v);
          }}
        />
        <TextRow
          id="template.field.field"
          label={editorT('template.field.field')}
          value={attr('field')}
          onChange={(v) => {
            set('field', v.trim());
          }}
        />
        <TextRow
          id="template.field.mappingIndicator"
          label={editorT('template.field.mappingIndicator')}
          value={attr('mapping-indicator')}
          onChange={(v) => {
            set('mapping-indicator', v);
          }}
        />
      </PropertySection>
    </>
  );
}
