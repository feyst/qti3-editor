// @vitest-environment jsdom
// A letter of a formula that the drawn value fills in gets a dotted line, with the variable in the
// tooltip and in the label of the formula (ADR 0054 section 1). Spec: info§2.3.3 (mi/ci whose
// text is the name become mn/cn), info§5.151.5 (math-variable).
import { parseItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { mathVariableNames } from '../../src/scoring';
import { createPageEditor } from '../../src/view/createPageEditor';
import type { PageEditorCallbacks } from '../../src/view/types';

const t = (key: string, params?: Record<string, string | number>) =>
  params ? `${key} ${JSON.stringify(params)}` : key;

const callbacks: PageEditorCallbacks = {
  announce: () => undefined,
  status: () => undefined,
  onChange: () => undefined,
  onSelection: () => undefined,
  onPasteReport: () => undefined,
  requestDialog: () => undefined,
  requestBlockMenu: () => undefined,
  requestLeave: () => undefined,
};

const item = (mathVariable: string | null) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" adaptive="false" time-dependent="false">
  <qti-template-declaration identifier="a" cardinality="single" base-type="integer"${mathVariable === null ? '' : ` math-variable="${mathVariable}"`}/>
  <qti-template-declaration identifier="b" cardinality="single" base-type="integer"/>
  <qti-item-body>
    <p>Work out <math xmlns="http://www.w3.org/1998/Math/MathML"><mi>a</mi><mo>+</mo><mi>b</mi><mo>+</mo><mi> a </mi></math>.</p>
  </qti-item-body>
</qti-assessment-item>`);

function mount(mathVariable: string | null) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const page = createPageEditor(el, {
    item: item(mathVariable),
    t,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  return { el, page };
}

describe('template variables in formulas on the page', () => {
  it('reads math-variable="true" (and "1") from the declarations', () => {
    expect([...mathVariableNames(item('true').root)]).toEqual(['a']);
    expect([...mathVariableNames(item('1').root)]).toEqual(['a']);
    expect([...mathVariableNames(item('false').root)]).toEqual([]);
  });

  it('marks every mi named like the variable; the formula says it is filled in', () => {
    const { el, page } = mount('true');
    const marked = [...el.querySelectorAll('.qe-math .qe-template-var')];
    expect(marked.map((m) => m.textContent)).toEqual(['a', ' a ']);
    expect(marked[0]?.getAttribute('title')).toBe('editor.page.formula.templateVar {"name":"a"}');
    const atom = el.querySelector('.qe-math');
    expect(atom?.getAttribute('aria-label')).toContain(
      'editor.page.object.formulaFilled {"names":"«a»"}',
    );
    page.destroy();
  });

  it('without the box nothing is marked', () => {
    const { el, page } = mount(null);
    expect(el.querySelectorAll('.qe-template-var')).toHaveLength(0);
    expect(el.querySelector('.qe-math')?.hasAttribute('title')).toBe(false);
    page.destroy();
  });
});
