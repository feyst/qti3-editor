import type { LabelKind } from './model';
import { lt } from './texts';

/** "question", "test", "shared text", "file" or "package". */
export function kindWord(kind: LabelKind): string {
  switch (kind) {
    case 'item':
      return lt('kind.item');
    case 'test':
      return lt('kind.test');
    case 'stimulus':
      return lt('kind.stimulus');
    case 'file':
      return lt('kind.file');
    case 'package':
      return lt('kind.package');
  }
}
