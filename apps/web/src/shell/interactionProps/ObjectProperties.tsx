import {
  fallbackOf,
  isLength,
  isMimeType,
  setFallback,
  setObjectAttr,
  type PageEditor,
} from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import { PropertySection } from '@qti3-editor/ui';
import { useTranslation } from 'react-i18next';
import { editorT } from '../editorTexts';
import { Row, TextRow, setAttrs, type Selected } from '../propsParts';
import { CheckedRow } from './CheckedRow';
import { ObjectParams } from './ObjectParams';

/** Takes the object away; the paragraph it stood alone in goes too (ADR 0049 section 1). */
export function removeObject(editor: PageEditor, pos: number): void {
  const { state } = editor.view;
  const node = state.doc.nodeAt(pos);
  if (!node) return;
  const $pos = state.doc.resolve(pos);
  const parent = $pos.parent;
  const alone =
    parent.type.name === 'paragraph' &&
    parent.childCount === 1 &&
    $pos.node($pos.depth - 1).childCount > 1;
  const tr = alone
    ? state.tr.delete($pos.before(), $pos.after())
    : state.tr.delete(pos, pos + node.nodeSize);
  editor.view.dispatch(tr.scrollIntoView());
  editor.focus();
}

/** Properties of the embedded object on the page (ADR 0049 section 1): the same fields as its dialog. */
export function ObjectProperties({ sel, xml }: { sel: Selected; xml: XmlElement }) {
  useTranslation();
  const { editor, pos } = sel;
  const set = (next: XmlElement) => {
    setAttrs(editor, pos, { xml: next });
  };
  const fallback = fallbackOf(xml);
  return (
    <>
      <PropertySection title={editorT('page.props.object.title')} count={5}>
        <p className="qe-hint">{editorT('page.props.object.hint')}</p>
        <TextRow
          id="object.file"
          label={editorT('page.props.object.file')}
          value={xml.attributes['data'] ?? ''}
          onChange={(v) => {
            set(setObjectAttr(xml, 'data', v));
          }}
        />
        <CheckedRow
          id="object.type"
          label={editorT('page.props.object.type')}
          value={xml.attributes['type'] ?? ''}
          valid={isMimeType}
          optional={false}
          error={editorT('page.props.object.typeNeeded')}
          hint={editorT('page.props.object.typeHint')}
          onCommit={(v) => {
            set(setObjectAttr(xml, 'type', v));
          }}
        />
        <CheckedRow
          id="object.width"
          label={editorT('page.props.object.width')}
          value={xml.attributes['width'] ?? ''}
          valid={isLength}
          error={editorT('page.props.object.lengthBad')}
          onCommit={(v) => {
            set(setObjectAttr(xml, 'width', v));
          }}
        />
        <CheckedRow
          id="object.height"
          label={editorT('page.props.object.height')}
          value={xml.attributes['height'] ?? ''}
          valid={isLength}
          error={editorT('page.props.object.lengthBad')}
          onCommit={(v) => {
            set(setObjectAttr(xml, 'height', v));
          }}
        />
        {fallback.simple ? (
          <TextRow
            id="object.fallback"
            label={editorT('page.props.object.fallback')}
            value={fallback.text}
            onChange={(v) => {
              set(setFallback(xml, v));
            }}
          />
        ) : (
          <Row id="object.fallback" label={editorT('page.props.object.fallback')}>
            {(f) => (
              <>
                <input {...f} type="text" className="qe-input" value="" readOnly />
                <p className="qe-hint">{editorT('page.props.object.fallbackKept')}</p>
              </>
            )}
          </Row>
        )}
        <button
          type="button"
          className="qe-btn"
          data-control-id="object.remove"
          onClick={() => {
            removeObject(editor, pos);
          }}
        >
          {editorT('page.props.object.remove')}
        </button>
      </PropertySection>
      <ObjectParams
        object={xml}
        onChange={(next) => {
          set(next);
        }}
      />
    </>
  );
}
