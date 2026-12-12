import { describe, expect, it } from 'vitest';
import type { TFunction } from 'i18next';
import { i18n } from '../i18n';
import './editorTexts';
import { CONTROLS, controlLabel, type ControlId } from './controls';

// The search (Alt+Q) shows every control under its label; a raw key there means the label was
// looked up in the wrong namespace (doorloop samenhang 2026-12-12, template.draws.*).
describe('Control labels in the search', () => {
  it('every control has a translated label, not its key', () => {
    const t = i18n.t.bind(i18n) as TFunction;
    const raw = (Object.keys(CONTROLS) as ControlId[]).filter((id) => {
      const info = CONTROLS[id];
      return controlLabel(info, t) === info.labelKey;
    });
    expect(raw.map((id) => `${id} ${CONTROLS[id].labelKey}`)).toEqual([]);
  });

  // ux-jury P2-2: the search shows labels a teacher reads on the screen, never a placeholder
  // ("{{unit}}") and never a bare option value ("1", "yes").
  it('no label has a placeholder or is a bare value', () => {
    const t = i18n.t.bind(i18n) as TFunction;
    const bad = (Object.keys(CONTROLS) as ControlId[])
      .map((id) => `${id}: ${controlLabel(CONTROLS[id], t)}`)
      .filter((line) => /\{\{|: (\d+|yes|no)$/i.test(line));
    expect(bad).toEqual([]);
  });
});
