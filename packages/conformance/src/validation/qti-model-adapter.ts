import { parseDocument, validate } from '@qti3-editor/qti-model';
import type { ValidationEngine } from './types';

/** The validation layer of `@qti3-editor/qti-model` as a `ValidationEngine` (ADR 0017). */
export const qtiModelValidationEngine: ValidationEngine = {
  name: '@qti3-editor/qti-model validation',
  validateItem(itemXml) {
    return Promise.resolve(
      validate(parseDocument(itemXml)).flatMap((p) =>
        p.severity === 'note' ? [] : [{ rule: p.ruleId, severity: p.severity }],
      ),
    );
  },
};
