import { SHARED_SHEET_ID, useSheetStore } from './state';

export { SHARED_SHEET_ID };
/** The sheet tab closed: its cursor starts again. Its undo steps stay with the package (ADR 0062 §2b). */
export const resetSheet = (): void => {
  useSheetStore.getState().reset();
};
