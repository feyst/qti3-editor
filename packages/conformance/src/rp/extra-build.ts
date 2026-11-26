import { ASI } from '../fixtures';
import { buildItemXml } from './build';
import type { OutcomeCase, OutcomeEngineItem, TemplateCase } from './extra-types';

export function buildTemplateItemXml(c: TemplateCase): string {
  return buildItemXml({
    id: `tpl-${c.id}`,
    ...(c.responseDeclarations && { responseDeclarations: c.responseDeclarations }),
    ...(c.outcomeDeclarations && { outcomeDeclarations: c.outcomeDeclarations }),
    ...(c.templateDeclarations && { templateDeclarations: c.templateDeclarations }),
    templateProcessing: c.templateProcessing,
  });
}

/** Builds the complete `qti-assessment-test` XML of an outcome case. */
export function buildTestXml(c: OutcomeCase): string {
  const parts = [...(c.outcomeDeclarations ?? []), ...c.testStructure, c.outcomeProcessing];
  return `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${ASI}" identifier="out-${c.id}" title="${c.id}">
${parts.map((p) => `  ${p}`).join('\n')}
</qti-assessment-test>
`;
}

/** The items of an outcome case as the engine receives them (item XML built, defaults filled). */
export function buildOutcomeItems(c: OutcomeCase): Record<string, OutcomeEngineItem> {
  return Object.fromEntries(
    Object.entries(c.items).map(([id, item]) => [
      id,
      {
        itemXml: buildItemXml({
          id,
          ...(item.responseDeclarations && { responseDeclarations: item.responseDeclarations }),
          ...(item.outcomeDeclarations && { outcomeDeclarations: item.outcomeDeclarations }),
        }),
        responses: item.responses ?? {},
        outcomes: item.outcomes ?? {},
        attempted: item.attempted ?? true,
        selected: item.selected ?? true,
      },
    ]),
  );
}
