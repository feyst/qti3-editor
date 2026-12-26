import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import * as icons from './Icons';

afterEach(cleanup);

// An icon that points a way, or that stands for lines read from one side, mirrors from right to left
// (`qe-icon-forward`, shell.css); the others stay as they are.
const MIRRORED = [
  'IconUndo',
  'IconRedo',
  'IconList',
  'IconChoice',
  'IconShortAnswer',
  'IconChevronRight',
] as const;
const FIXED = [
  'IconSave',
  'IconDownload',
  'IconBold',
  'IconItalic',
  'IconCheck',
  'IconSearch',
  'IconChevronDown',
] as const;

const classesOf = (name: (typeof MIRRORED)[number] | (typeof FIXED)[number]) => {
  const Icon = icons[name];
  return (
    render(<Icon />)
      .container.querySelector('svg')
      ?.getAttribute('class') ?? ''
  );
};

describe('icons from right to left (WCAG 1.3.2)', () => {
  it.each(MIRRORED)('[WCAG 1.3.2] %s mirrors', (name) => {
    expect(classesOf(name).split(' ')).toEqual(['qe-icon', 'qe-icon-forward']);
  });
  it.each(FIXED)('[WCAG 1.3.2] %s does not mirror', (name) => {
    expect(classesOf(name)).toBe('qe-icon');
  });
});
