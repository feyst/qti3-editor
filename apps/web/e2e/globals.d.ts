import type { Qti3Hooks } from '../src/platform/e2e/types';

declare global {
  interface Window {
    __qti3?: Qti3Hooks;
  }
}

export {};
