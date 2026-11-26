import { describe, expect, it } from 'vitest';
import { canonicalXml, expectSameXml } from './index';

describe('canonical XML', () => {
  it('ignores attribute order, quote style and empty-element notation', async () => {
    await expectSameXml('<a b="1" c=\'2\'><d/></a>', '<a c="2" b="1"><d></d></a>');
  });

  it('can ignore indentation between elements', async () => {
    const a = '<a>\n  <b/>\n</a>';
    await expectSameXml(a, '<a><b/></a>', { ignoreInterElementWhitespace: true });
    await expect(expectSameXml(a, '<a><b/></a>')).rejects.toThrow(/differs after canonicalisation/);
  });

  it('shows where documents differ', async () => {
    await expect(expectSameXml('<a x="1"/>', '<a x="2"/>')).rejects.toThrow(
      /actual:.*\n.*expected:/,
    );
  });

  it('rejects input that is not well-formed', async () => {
    await expect(canonicalXml('<a>')).rejects.toThrow(/cannot canonicalise/);
  });
});
