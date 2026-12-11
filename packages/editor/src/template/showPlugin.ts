import { rp, type XmlElement } from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { showValue } from './draws';
import { conditionalChoices, shownWith } from './visibility';

type Value = rp.Value;
type Translate = (key: string, params?: Record<string, string | number>) => string;

/**
 * "Show draw n" on the page (ADR 0045): the fields show the values of one draw instead of their
 * names, an interaction says what the correct answer is in that draw and which answers are not
 * there, and a text that is not shown in the draw is marked. Decorations only: the document and the
 * QTI stay as they are, and typing goes on as usual.
 */
export interface ShownDraw {
  /** The number of the column in Draws, from 1. */
  n: number;
  values: Readonly<Record<string, Value>>;
  correct: Readonly<Record<string, Value>>;
}

export const templateShowKey = new PluginKey<ShownDraw | null>('qtiTemplateShow');

/** The value a field shows in the draw; read by the node view of `printed_variable`. */
export const shownTextOf = (decorations: readonly Decoration[]): string | null => {
  for (const d of decorations) {
    const text = (d.spec as { qeShown?: unknown }).qeShown;
    if (typeof text === 'string') return text;
  }
  return null;
};

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

const choicesIn = (xml: XmlElement): XmlElement[] =>
  xml.children.filter(
    (c): c is XmlElement => c.kind === 'element' && c.attributes['identifier'] !== undefined,
  );

/**
 * The correct answer of a draw as the author knows it: the letter of an answer of a multiple-choice
 * question, else the value as a student sees it.
 */
export function describeCorrect(interaction: XmlElement | undefined, value: Value): string {
  if (value === null) return '';
  if (interaction?.name === 'qti-choice-interaction' && value.cardinality !== 'record') {
    const choices = choicesIn(interaction).filter((c) => c.name === 'qti-simple-choice');
    const ids = value.cardinality === 'single' ? [value.value] : value.value;
    return ids
      .map((id) => {
        const at = choices.findIndex((c) => c.attributes['identifier'] === id);
        return at < 0 ? String(id) : (LETTERS[at] ?? String(at + 1));
      })
      .join(', ');
  }
  return showValue(value);
}

/** The answers of an interaction that are not there with these values, as letters or names. */
export function hiddenChoices(
  interaction: XmlElement,
  values: Readonly<Record<string, Value>>,
): string[] {
  return conditionalChoices(interaction)
    .filter((c) => !shownWith(c.element, values))
    .map((c) => c.label);
}

const interactionXml = (node: PMNode): XmlElement | null => {
  const xml = node.attrs['xml'] as XmlElement | null | undefined;
  return xml && typeof xml === 'object' && xml.name.endsWith('-interaction') ? xml : null;
};

function note(text: string, inline: boolean): () => HTMLElement {
  return () => {
    const el = document.createElement(inline ? 'span' : 'div');
    el.className = `qe-draw-note${inline ? ' qe-draw-note-inline' : ''}`;
    el.contentEditable = 'false';
    el.textContent = text;
    return el;
  };
}

function decorate(doc: PMNode, draw: ShownDraw, t: Translate): DecorationSet {
  const out: Decoration[] = [];
  const value = (id: string): Value | undefined => draw.values[id];
  doc.descendants((node, pos) => {
    const end = pos + node.nodeSize;
    const name = node.type.name;
    if (name === 'printed_variable') {
      const xml = node.attrs['xml'] as XmlElement | null;
      const text = xml ? (rp.renderPrintedVariable(xml, value).text ?? '') : '';
      out.push(Decoration.node(pos, end, { class: 'qe-shown' }, { qeShown: text }));
      return false;
    }
    if (name === 'template_block' || name === 'template_inline') {
      const variable = node.attrs['template-identifier'] as string | null;
      const el = {
        attributes: {
          ...(variable ? { 'template-identifier': variable } : {}),
          identifier: (node.attrs['identifier'] as string | null) ?? '',
          'show-hide': (node.attrs['show-hide'] as string | null) ?? 'show',
        },
      } as unknown as XmlElement;
      if (!shownWith(el, draw.values))
        out.push(
          Decoration.node(pos, end, {
            class: 'qe-not-in-draw',
            'data-draw-note': t('editor.template.show.notInDraw', { n: draw.n }),
          }),
        );
      return true;
    }
    const xml = interactionXml(node);
    if (xml) {
      const response = xml.attributes['response-identifier'] ?? '';
      const correct = draw.correct[response];
      const parts: string[] = [];
      if (correct !== undefined && correct !== null)
        parts.push(
          t('editor.template.show.correct', { n: draw.n, value: describeCorrect(xml, correct) }),
        );
      const hidden = hiddenChoices(xml, draw.values);
      if (hidden.length > 0)
        parts.push(t('editor.template.show.hidden', { n: draw.n, list: hidden.join(', ') }));
      if (parts.length > 0)
        out.push(
          Decoration.widget(end, note(parts.join(' · '), node.isInline), {
            side: 1,
            key: `draw-${String(draw.n)}-${response}-${parts.join('|')}`,
          }),
        );
      return false;
    }
    return true;
  });
  return DecorationSet.create(doc, out);
}

/** The plugin of the page. The shell sets the draw with `setShownDraw`. */
export function createTemplateShowPlugin(t: Translate): Plugin<ShownDraw | null> {
  return new Plugin<ShownDraw | null>({
    key: templateShowKey,
    state: {
      init: () => null,
      apply(tr, value) {
        const meta = tr.getMeta(templateShowKey) as { draw: ShownDraw | null } | undefined;
        return meta ? meta.draw : value;
      },
    },
    props: {
      decorations(state) {
        const draw = templateShowKey.getState(state);
        return draw ? decorate(state.doc, draw, t) : null;
      },
    },
  });
}
