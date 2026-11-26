import type { I18nKey } from '../keys/keymap';

export interface CommandDef {
  /** Stable command id; the same id is used in the key binding table. */
  readonly id: string;
  readonly labelKey: I18nKey;
  /** Extra search terms (English), e.g. QTI element names. */
  readonly terms?: readonly string[];
}

export interface CommandHandler {
  run(): void;
  /** Return false to disable the command for now (it stays visible, `aria-disabled`). */
  isEnabled?(): boolean;
}

/**
 * - `ready`: has a handler and is enabled.
 * - `disabled`: has a handler but is not available in the current situation.
 * - `planned`: no handler yet, the feature is not built.
 */
export type CommandState = 'ready' | 'disabled' | 'planned';

export class CommandRegistry {
  private readonly defs = new Map<string, CommandDef>();
  private readonly handlers = new Map<string, CommandHandler>();
  private readonly listeners = new Set<() => void>();
  private version = 0;

  register(...defs: readonly CommandDef[]): void {
    for (const def of defs) {
      if (this.defs.has(def.id)) throw new Error(`Command "${def.id}" is registered twice`);
      this.defs.set(def.id, def);
    }
    this.changed();
  }

  /** Attaches a handler; returns the function that detaches it again. */
  bind(id: string, handler: CommandHandler): () => void {
    if (!this.defs.has(id)) throw new Error(`Unknown command "${id}"`);
    this.handlers.set(id, handler);
    this.changed();
    return () => {
      if (this.handlers.get(id) === handler) {
        this.handlers.delete(id);
        this.changed();
      }
    };
  }

  has(id: string): boolean {
    return this.defs.has(id);
  }

  get(id: string): CommandDef | undefined {
    return this.defs.get(id);
  }

  list(): readonly CommandDef[] {
    return [...this.defs.values()];
  }

  state(id: string): CommandState {
    const handler = this.handlers.get(id);
    if (!handler) return 'planned';
    return handler.isEnabled && !handler.isEnabled() ? 'disabled' : 'ready';
  }

  /** Runs the command when it is ready. Returns whether it ran. */
  execute(id: string): boolean {
    if (this.state(id) !== 'ready') return false;
    this.handlers.get(id)?.run();
    return true;
  }

  /** Tell subscribers that `isEnabled` answers may have changed. */
  invalidate(): void {
    this.changed();
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getVersion = (): number => this.version;

  private changed(): void {
    this.version += 1;
    for (const listener of this.listeners) listener();
  }
}
