let n = 0;

/** A fresh row id (`r1`, `r2`, ...) for rules and branches created by the rule operations. */
export const newUid = (): string => `r${String(n++)}`;

/** Tests only: restart the counter so ids are predictable. */
export const resetUidForTests = (): void => {
  n = 0;
};
