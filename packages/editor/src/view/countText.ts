import type { CommandEnv } from './commands';

/** "1 row", "2 rows": the plural forms are keys (`_one`, `_other`), so no message says "1 rows". */
export type Counted = 'rows' | 'columns' | 'cells';

export const counted = (env: CommandEnv, what: Counted, count: number): string =>
  env.t(`editor.page.n.${what}`, { count });
