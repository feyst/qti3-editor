import { useState } from 'react';
import { useShell } from './context';
import { editorT } from './editorTexts';
import { focusSoon } from './focus';
import { Row, setAttrs, type Selected } from './propsParts';

/** The size attributes of the page picture are text ("300"). */
const size = (value: unknown): number | null => {
  const n = typeof value === 'string' ? Number.parseInt(value, 10) : Number.NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
};

/**
 * The content of the section General of a picture (properties-opbouw.md section 4): the file, the
 * button that changes it, and the size. With "Keep proportions" a new width or height moves the
 * other one with it.
 */
export function PictureFields({ sel }: { sel: Selected }) {
  const { node, pos, editor } = sel;
  const [keep, setKeep] = useState(true);
  const width = size(node.attrs['width']);
  const height = size(node.attrs['height']);
  const src = typeof node.attrs['src'] === 'string' ? node.attrs['src'] : '';
  const write = (next: 'width' | 'height', raw: string) => {
    const value = raw === '' ? null : Math.max(1, Math.round(Number(raw)));
    if (value !== null && !Number.isFinite(value)) return;
    const patch: Record<string, string | null> = { [next]: value === null ? null : String(value) };
    const other = next === 'width' ? 'height' : 'width';
    if (keep && value !== null && width !== null && height !== null) {
      patch[other] = String(
        Math.max(
          1,
          Math.round(next === 'width' ? (value * height) / width : (value * width) / height),
        ),
      );
    }
    setAttrs(editor, pos, patch);
  };
  return (
    <>
      <Row id="page.picture.file" label={editorT('page.props.picture.file')}>
        {(f) => <input {...f} type="text" className="qe-input" value={src} readOnly />}
      </Row>
      <button
        type="button"
        className="qe-btn"
        data-control-id="page.picture.change"
        onClick={() => {
          editor.run('block.enter');
        }}
      >
        {editorT('page.props.picture.change')}
      </button>
      <Row id="page.picture.width" label={editorT('page.props.picture.width')}>
        {(f) => (
          <input
            {...f}
            type="number"
            min={1}
            className="qe-input"
            value={width ?? ''}
            onChange={(e) => {
              write('width', e.target.value);
            }}
          />
        )}
      </Row>
      <Row id="page.picture.height" label={editorT('page.props.picture.height')}>
        {(f) => (
          <input
            {...f}
            type="number"
            min={1}
            className="qe-input"
            value={height ?? ''}
            onChange={(e) => {
              write('height', e.target.value);
            }}
          />
        )}
      </Row>
      <Row id="page.picture.proportions" label={editorT('page.props.picture.proportions')}>
        {(f) => (
          <input
            {...f}
            type="checkbox"
            className="qe-checkbox"
            checked={keep}
            onChange={(e) => {
              setKeep(e.target.checked);
            }}
          />
        )}
      </Row>
    </>
  );
}

/**
 * The content of the section General of an equation: the button for its dialog. "Read aloud as" is
 * an alternative of the kind "spoken" and stays in the tab Accessibility (Alternatives).
 */
export function EquationFields({ sel }: { sel: Selected }) {
  const { editor } = sel;
  const { controller } = useShell();
  return (
    <>
      <button
        type="button"
        className="qe-btn"
        data-control-id="page.equation.edit"
        onClick={() => {
          editor.run('block.enter');
        }}
      >
        {editorT('page.props.equation.edit')}
      </button>
      {/* A pointer, not a second control: the text to read aloud is an alternative of the kind "spoken". */}
      <button
        type="button"
        className="qe-linkbtn"
        data-pointer="alternatives"
        onClick={() => {
          controller.openProperties('accessibility');
          focusSoon(() =>
            document.querySelector<HTMLElement>(
              'section[data-section-id="a11y-alternatives"] > h3 > button',
            ),
          );
        }}
      >
        {editorT('page.props.equation.readAloud')}
      </button>
    </>
  );
}
