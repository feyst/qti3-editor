import { describe, expect, it } from 'vitest';
import { isOwnFolder } from './treeFolders';

describe('isOwnFolder (the tree shows an item by its title, not by the folder id)', () => {
  const item = { id: 'i15211315856879705/item.xml', folder: 'i15211315856879705' };
  it('folds a folder with a technical id and one item', () => {
    expect(isOwnFolder(item, 1)).toBe(true);
  });
  it('folds a folder named after the file or the identifier', () => {
    expect(isOwnFolder({ id: 'a/water.xml', folder: 'a' }, 1)).toBe(false);
    expect(isOwnFolder({ id: 'water/water.xml', folder: 'water' }, 1)).toBe(true);
    expect(isOwnFolder({ id: 'w/q.xml', folder: 'w', identifier: 'w' }, 1)).toBe(true);
  });
  it('keeps a folder of words and a folder with more than one item', () => {
    expect(isOwnFolder({ id: 'Chapter 2/q.xml', folder: 'Chapter 2' }, 1)).toBe(false);
    expect(isOwnFolder(item, 2)).toBe(false);
  });
});
