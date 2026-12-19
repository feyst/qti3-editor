// @vitest-environment jsdom
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { validateXsd } from '../../test/helpers';
import { readDeclarations, writeDeclaration } from './outcomes';
import { createPageEditor } from '../view/createPageEditor';
import { firstTemplateUse, templateUses } from './templateUse';

const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="t" title="T" time-dependent="false" xml:lang="en">
  <qti-template-declaration identifier="A" cardinality="single" base-type="integer"/>
  <qti-item-body>
    <p><math xmlns="http://www.w3.org/1998/Math/MathML"><mi>A</mi><mo>+</mo><mi>A</mi></math></p>
    <p><math xmlns="http://www.w3.org/1998/Math/MathML"><apply><plus/><ci> A </ci><cn>1</cn></apply></math></p>
    <p><math xmlns="http://www.w3.org/1998/Math/MathML"><mi>AB</mi></math></p>
    <p><object data="tool.html" type="text/html"><param name="start" value="A" valuetype="DATA"/><param name="A" value="7" valuetype="DATA"/></object></p>
  </qti-item-body>
</qti-assessment-item>`;

describe('where a template value is filled in (ADR 0054 section 1)', () => {
  it('formulas with mi or ci named like it (info§2.3.3), params whose value is it (info§7.29.2)', () => {
    const item = parseItem(ITEM);
    // Two formulas (the first has A twice); AB is another name; a param named A does not count.
    expect(templateUses(item.root, 'A')).toEqual({ formulas: 2, params: 1 });
    expect(templateUses(item.root, 'Z')).toEqual({ formulas: 0, params: 0 });
  });

  it('math-variable and param-variable are written as true and left out as false (info§5.151.4, §5.151.5), XSD-valid', async () => {
    const item = parseItem(ITEM);
    const a = readDeclarations(item.root).find((d) => d.id === 'A');
    if (!a) throw new Error('no A');
    writeDeclaration(item.root, { ...a, mathVariable: true, paramVariable: true });
    let xml = serializeItem(item);
    expect(xml).toMatch(/math-variable="true"/);
    expect(xml).toMatch(/param-variable="true"/);
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
    const b = readDeclarations(item.root).find((d) => d.id === 'A');
    if (!b) throw new Error('no A');
    delete b.mathVariable;
    writeDeclaration(item.root, b);
    xml = serializeItem(item);
    expect(xml).not.toContain('math-variable');
  });
});

describe('the first place where a template value is filled in', () => {
  const page = () => {
    const mount = document.createElement('div');
    document.body.appendChild(mount);
    const noop = () => undefined;
    return createPageEditor(mount, {
      item: parseItem(ITEM),
      t: (key: string) => key,
      itemLanguage: 'en',
      callbacks: {
        announce: noop,
        status: noop,
        onChange: noop,
        onSelection: noop,
        onPasteReport: noop,
        requestDialog: noop,
        requestBlockMenu: noop,
        requestLeave: noop,
      },
      label: 'Item text',
      describedBy: 'help',
    });
  };

  it('finds the first formula with the name and the first param with it as value (info§2.3.3, info§7.29.2)', () => {
    const { view } = page();
    const formula = firstTemplateUse(view.state.doc, 'A', 'mathVariable');
    const param = firstTemplateUse(view.state.doc, 'A', 'paramVariable');
    expect(formula).not.toBeNull();
    expect(view.state.doc.nodeAt(formula ?? -1)?.type.name).toBe('math');
    expect(param).not.toBeNull();
    expect(param ?? 0).toBeGreaterThan(formula ?? 0);
    expect(firstTemplateUse(view.state.doc, 'Z', 'mathVariable')).toBeNull();
    expect(firstTemplateUse(view.state.doc, 'AB', 'paramVariable')).toBeNull();
  });
});
