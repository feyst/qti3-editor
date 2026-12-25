/** Per-computer flags (e.g. "do not explain downloading again"), kept in localStorage. */
export const flags = {
  get(name: string): boolean {
    try {
      return window.localStorage.getItem(`qti3-editor.flag.${name}`) === '1';
    } catch {
      return false;
    }
  },
  set(name: string, value: boolean): void {
    try {
      window.localStorage.setItem(`qti3-editor.flag.${name}`, value ? '1' : '0');
    } catch {
      /* storage unavailable: the flag is simply not remembered */
    }
  },
  getText(name: string): string | null {
    try {
      return window.localStorage.getItem(`qti3-editor.text.${name}`);
    } catch {
      return null;
    }
  },
  setText(name: string, value: string): void {
    try {
      window.localStorage.setItem(`qti3-editor.text.${name}`, value);
    } catch {
      /* not remembered */
    }
  },
  getNumber(name: string, fallback: number): number {
    try {
      const raw = window.localStorage.getItem(`qti3-editor.num.${name}`);
      const n = raw === null ? Number.NaN : Number(raw);
      return Number.isFinite(n) ? n : fallback;
    } catch {
      return fallback;
    }
  },
  setNumber(name: string, value: number): void {
    try {
      window.localStorage.setItem(`qti3-editor.num.${name}`, String(value));
    } catch {
      /* not remembered */
    }
  },
};
