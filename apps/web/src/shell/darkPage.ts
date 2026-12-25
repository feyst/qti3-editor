/** Whether the app shows its dark theme now: chosen, or followed from the system (ADR 0031). */
export function inDarkTheme(theme: 'system' | 'light' | 'dark'): boolean {
  if (theme !== 'system') return theme === 'dark';
  // Not every test environment has matchMedia.
  return typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)').matches
    : false;
}
