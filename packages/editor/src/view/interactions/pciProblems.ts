import type { Problem } from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import type { PageProblem } from '../../page/problems';
import { fileStatus } from './pciEnv';
import { PCI, pciInfo } from './pciModel';
import type { XmlElement } from '@qti3-editor/qti-model';

/**
 * Problems of a portable custom interaction that only the editor can see (see README, EDITOR-PCI-*):
 * the check on opening (overige.md 6.2), the files of the modules (6.4) and `fallback-configuration`
 * (ADR 0010, 6.5). PCI-01 to PCI-03 come from the validation layer.
 */

function problem(
  ruleId: string,
  severity: Problem['severity'],
  messageKey: string,
  params: Record<string, string | number> = {},
): Problem {
  return {
    ruleId,
    category: 'authoring',
    severity,
    kind: 'incomplete',
    path: '',
    location: { steps: [{ name: PCI, index: 0 }] },
    messageKey,
    params,
    specRef: [],
  };
}

export function pciProblems(doc: PMNode): PageProblem[] {
  const out: PageProblem[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name !== 'interaction') return true;
    const xml = node.attrs['xml'] as XmlElement | null;
    if (xml?.name !== PCI) return true;
    const state = (node.attrs['editor'] as Record<string, unknown> | undefined) ?? {};
    const add = (p: Problem) => out.push({ problem: p, pos });
    const check = state['openCheck'] as { same?: boolean; count?: number } | undefined;
    if (check && check.same === false)
      add(
        problem('EDITOR-PCI-OPEN', 'warning', 'editor.ix.pci.problem.open', {
          count: check.count ?? 0,
        }),
      );
    const info = pciInfo(xml);
    if (info.fallbackConfiguration !== '')
      add(problem('EDITOR-PCI-FALLBACK-CONFIG', 'error', 'editor.ix.pci.problem.fallbackConfig'));
    for (const m of info.modules) {
      const primary = fileStatus(m.primary);
      const fallback = m.fallback === '' ? null : fileStatus(m.fallback);
      // ADR 0025: a primary path that cannot be reached is fine when the fallback file exists.
      if (primary === 'missing' && fallback !== 'package')
        add(
          problem('EDITOR-PCI-MODULE-MISSING', 'error', 'editor.ix.pci.problem.moduleMissing', {
            id: m.id,
          }),
        );
      if (primary === 'internet')
        add(
          problem('EDITOR-PCI-MODULE-INTERNET', 'warning', 'editor.ix.pci.problem.moduleInternet', {
            id: m.id,
          }),
        );
      if (fallback === 'internet')
        add(
          problem('EDITOR-PCI-MODULE-INTERNET', 'note', 'editor.ix.pci.problem.fallbackInternet', {
            id: m.id,
          }),
        );
    }
    return true;
  });
  return out;
}
