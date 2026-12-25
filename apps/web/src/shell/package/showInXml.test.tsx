// @vitest-environment jsdom
// "Show in XML view" on a line of "Not right yet": a report that sits in an item, test or shared
// text opens that file in its XML (ADR 0059); a report about the manifest has no such button, as
// the manifest has no XML view of its own (ADR 0059 row 7).
import '../editorTexts';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { cp, parseItem } from '@qti3-editor/qti-model';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTestRuntime } from '../testing';
import { attentionOf, resetCheckup, type Attention } from './attention';
import { indexPackage } from './lines';
import { NotRightYet } from './NotRightYet';

afterEach(cleanup);

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** A question whose picture the list forgot, and a resource that depends on nothing that is there. */
function twoReports(): cp.QtiPackage {
  const pkg = cp.createPackage({ identifier: 'PKG-xml' });
  cp.addFile(pkg, 'items/moon.png', PNG);
  cp.addItem(
    pkg,
    parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q1" title="Q1" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><p><img src="moon.png" alt="Moon"/></p></qti-item-body>
</qti-assessment-item>`),
    { path: 'items/q1.xml' },
  );
  cp.finalizePackage(pkg);
  const r = cp.getResources(pkg.manifest.root).find((x) => x.href === 'items/q1.xml');
  if (!r) throw new Error('no resource');
  // The list no longer names the picture (PKG-03 on the img of the question) ...
  r.element.children = r.element.children.filter(
    (c) =>
      !(
        c.kind === 'element' &&
        (c.name === 'dependency' || c.attributes['href'] === 'items/moon.png')
      ),
  );
  // ... and depends on a resource that is not there (PKG-03 on the manifest).
  r.element.children.push({
    kind: 'element',
    name: 'dependency',
    attributes: { identifierref: 'nowhere' },
    children: [],
  } as unknown as (typeof r.element.children)[number]);
  return pkg;
}

function show(onShowInXml: (entry: Attention) => void) {
  const pkg = twoReports();
  const index = indexPackage(pkg);
  resetCheckup();
  const list = attentionOf(pkg, index);
  const nothing = () => undefined;
  const { wrapper } = createTestRuntime();
  render(
    <NotRightYet
      list={list}
      pkg={pkg}
      index={index}
      onFix={nothing}
      onUseFile={nothing}
      onSetLanguages={nothing}
      onOpen={nothing}
      onShowInXml={onShowInXml}
    />,
    { wrapper },
  );
  return list.flat.filter((a) => a.rule === 'PKG-03');
}

describe('Show in XML view in "Not right yet"', () => {
  it('[cp-3.0.1:imscp:dependency/@identifierref] a PKG-03 report in a question opens that question in its XML; one on the manifest has no button', () => {
    const onShowInXml = vi.fn();
    const reports = show(onShowInXml);
    const inItem = reports.find((a) => a.source?.path.startsWith('/qti-assessment-item'));
    const inManifest = reports.find((a) => a.source?.path.startsWith('/manifest'));
    expect(inItem).toBeDefined();
    expect(inManifest).toBeDefined();
    // Both are listed under the question; only one sits in its XML.
    expect([inItem?.inXmlOf, inManifest?.inXmlOf]).toEqual(['items/q1.xml', undefined]);
    // The keys hold control characters that a selector cannot say.
    const line = (a: Attention | undefined) =>
      [...document.querySelectorAll('[data-attn]')].find(
        (el) => el.getAttribute('data-attn') === a?.key,
      );
    const button = line(inItem)?.querySelector<HTMLButtonElement>('[data-show-xml]');
    expect(button?.textContent).toBe('Show in XML view');
    expect(line(inManifest)?.querySelector('[data-show-xml]')).toBeNull();
    if (button) fireEvent.click(button);
    expect(onShowInXml).toHaveBeenCalledWith(inItem);
  });
});
