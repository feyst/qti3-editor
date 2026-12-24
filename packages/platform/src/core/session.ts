import {
  PlatformError,
  type IncompleteWork,
  type PackageData,
  type PackageFormat,
  type RecoverySnapshot,
  type SaveAsRequest,
  type SaveOptions,
  type ExportOutcome,
  type SaveOutcome,
  type SaveStatus,
  type StorageDocument,
  type StorageMode,
  type Unsubscribe,
} from '../types';
import type { StorageBackend } from './backend';
import { toPlatformError, writeToTarget, type SaveTarget } from './file-io';
import { downloadFileName, zipPackage } from './package-data';
import type { RecoveryService } from './recovery';

/** Recovery copy is written this long after the last change (schil.md §7). */
export const RECOVERY_DELAY_MS = 5000;
/** For the first change after a saved or restored state: there is no, or only an older, copy. */
export const RECOVERY_FIRST_DELAY_MS = 500;

export interface Clock {
  now(): Date;
  setTimeout(callback: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export const systemClock: Clock = {
  now: () => new Date(),
  setTimeout: (callback, ms) => globalThis.setTimeout(callback, ms),
  clearTimeout: (handle) => {
    globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>);
  },
};

export interface SessionDeps {
  readonly mode: StorageMode;
  readonly backend: StorageBackend;
  readonly recovery: RecoveryService;
  readonly clock: Clock;
  readonly newId: () => string;
  /** Registers a flush for blur/hide/unload. */
  readonly onBackground: (listener: () => void) => Unsubscribe;
  /** Whether a package that is open now is saved at the target `ref` (an export must not write there). */
  readonly isOpenTarget?: (ref: string) => boolean;
}

export interface SessionInit {
  readonly id?: string;
  readonly name: string;
  readonly format?: PackageFormat | null;
  readonly target?: SaveTarget | null;
  /** Where the first save dialog starts when there is no target yet (see `CreateOptions.near`). */
  readonly nearLocation?: string | null;
  /** True for a package that came from a file (status `saved`, not `never`). */
  readonly opened?: boolean;
  readonly initialChanges?: number;
  readonly lastDownloadAt?: Date | null;
  readonly onClosed?: () => void;
}

/**
 * One open package. Holds the save status and the recovery timer; the I/O happens through the
 * `SaveTarget` (write-back) or the backend (download).
 */
export class DocumentSession implements StorageDocument {
  readonly id: string;
  private nameValue: string;
  private target: SaveTarget | null;
  private formatValue: PackageFormat | null;
  private readonly opened: boolean;
  private changes: number;
  private savedAt: Date | null = null;
  private lastDownloadAt: Date | null;
  private incomplete: IncompleteWork | null = null;
  private snapshotSource: (() => RecoverySnapshot) | null = null;
  private timer: unknown = null;
  private readonly listeners = new Set<() => void>();
  private chain: Promise<unknown> = Promise.resolve();
  /** Whether a recovery copy of the unsaved work is stored; only then may the app say so. */
  private copied: boolean;
  /** The next change is the first since a save or restore. */
  private firstChange = true;
  private closed = false;
  private readonly releaseOwner: () => void;
  private readonly stopBackground: Unsubscribe;
  private statusValue: SaveStatus;

  constructor(
    private readonly deps: SessionDeps,
    private readonly init: SessionInit,
  ) {
    this.id = init.id ?? deps.newId();
    this.nameValue = init.name;
    this.target = init.target ?? null;
    this.formatValue = init.target?.format ?? init.format ?? null;
    this.opened = init.opened ?? false;
    this.changes = init.initialChanges ?? 0;
    this.lastDownloadAt = init.lastDownloadAt ?? null;
    this.copied = (init.initialChanges ?? 0) > 0; // a restored document has its copy
    this.statusValue = this.computeStatus();
    deps.recovery.attach(this.id);
    this.releaseOwner = deps.recovery.claimOwner();
    this.stopBackground = deps.onBackground(() => {
      void this.flushRecovery();
    });
  }

  get name(): string {
    return this.nameValue;
  }
  get format(): PackageFormat | null {
    return this.formatValue;
  }
  get location(): string | null {
    return this.target?.location ?? null;
  }
  get targetRef(): string | null {
    return this.target?.ref ?? null;
  }
  get canWriteBack(): boolean {
    return this.deps.mode !== 'download';
  }
  get status(): SaveStatus {
    return this.statusValue;
  }
  get changesSinceSave(): number {
    return this.changes;
  }
  get hasUnsavedChanges(): boolean {
    return this.changes > 0 || this.incomplete !== null;
  }

  subscribe(listener: () => void): Unsubscribe {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  recordChange(): void {
    if (this.closed) return;
    this.changes += 1;
    this.incomplete = null;
    this.refresh();
    this.scheduleRecovery(this.firstChange);
  }

  setSnapshotSource(source: () => RecoverySnapshot): void {
    this.snapshotSource = source;
    // An import records its change before there is a source; nothing was scheduled then.
    if (this.needsRecoveryCopy()) this.scheduleRecovery(this.firstChange && !this.copied);
  }

  recordLayout(): void {
    if (this.closed || !this.needsRecoveryCopy()) return;
    this.scheduleRecovery();
  }

  flushRecovery(): Promise<void> {
    this.cancelTimer();
    if (this.closed || !this.snapshotSource || !this.needsRecoveryCopy()) return Promise.resolve();
    return this.writeRecovery(this.snapshotSource());
  }

  async save(data: PackageData, options?: SaveOptions): Promise<SaveOutcome> {
    if (this.deps.mode === 'download') return this.download(this.nameValue, data, options);
    if (!this.target) return { kind: 'needs-save-as' };
    return this.writeBack(this.target, data, options);
  }

  async saveAs(
    request: SaveAsRequest,
    data: PackageData,
    options?: SaveOptions,
  ): Promise<SaveOutcome> {
    const name = request.name.trim() === '' ? this.nameValue : request.name.trim();
    if (this.deps.mode === 'download') {
      if (request.format !== 'zip') {
        throw new PlatformError('unsupported', 'This browser can only download a .zip');
      }
      return this.download(name, data, options);
    }
    if (!this.deps.backend.capabilities.saveFormats.includes(request.format)) {
      throw new PlatformError('unsupported', `Cannot save as ${request.format} here`);
    }
    const target = await this.deps.backend.pickSaveTarget({
      suggestedName: name,
      format: request.format,
      near: this.target,
      nearLocation: this.target ? null : (this.init.nearLocation ?? null),
    });
    if (!target) return { kind: 'cancelled' };
    const outcome = await this.writeBack(target, data, options);
    if (outcome.kind === 'saved') {
      this.target = target;
      this.formatValue = target.format;
      // The package is called what its file is called: the name that was suggested may not be the
      // one the author picked (walkthrough 3: the panel kept saying "Untitled item").
      this.nameValue = target.fileName.replace(/\.[^./\\]+$/, '') || name;
      this.refresh();
    }
    return outcome;
  }

  async exportCopy(request: { readonly name: string }, data: PackageData): Promise<ExportOutcome> {
    const name = request.name.trim() === '' ? this.nameValue : request.name.trim();
    if (this.deps.mode === 'download') {
      const fileName = downloadFileName(name, this.deps.clock.now());
      try {
        await this.deps.backend.download(fileName, zipPackage(data));
      } catch (cause) {
        throw toPlatformError(cause, 'Could not download the package');
      }
      return { kind: 'downloaded', fileName };
    }
    const target = await this.deps.backend.pickSaveTarget({
      suggestedName: name,
      format: 'zip',
      near: this.target,
      nearLocation: this.target ? null : (this.init.nearLocation ?? null),
      purpose: 'export',
    });
    if (!target) return { kind: 'cancelled' };
    if (target.ref === this.target?.ref || this.deps.isOpenTarget?.(target.ref) === true)
      return { kind: 'in-use', fileName: target.fileName };
    try {
      await writeToTarget(target, data);
    } catch (cause) {
      throw toPlatformError(cause, 'Could not write the package');
    }
    return { kind: 'exported', fileName: target.fileName, location: target.location };
  }

  async close(options?: { readonly keepRecovery?: boolean }): Promise<void> {
    if (this.closed) return;
    if (options?.keepRecovery && this.snapshotSource && this.needsRecoveryCopy()) {
      await this.writeRecovery(this.snapshotSource());
    }
    this.closed = true;
    this.cancelTimer();
    await this.chain.catch(() => undefined);
    if (!options?.keepRecovery) await this.deps.recovery.delete(this.id);
    this.deps.recovery.detach(this.id);
    this.stopBackground();
    this.releaseOwner();
    this.listeners.clear();
    this.init.onClosed?.();
  }

  // ----------------------------------------------------------------------------------------

  private async writeBack(
    target: SaveTarget,
    data: PackageData,
    options: SaveOptions | undefined,
  ): Promise<SaveOutcome> {
    let known: ReadonlySet<string>;
    try {
      known = await writeToTarget(target, data);
    } catch (cause) {
      throw toPlatformError(cause, 'Could not write the package');
    }
    if (target.target.kind === 'folder') target.knownPaths = known;
    const at = this.deps.clock.now();
    this.target ??= target;
    this.finishSave(at, options?.incomplete);
    await this.deps.backend.rememberRecent(target).catch(() => undefined);
    // Saved work needs no recovery copy; unfinished work (ADR 0013) keeps one.
    if (this.incomplete && this.snapshotSource) {
      await this.writeRecovery({ ...this.snapshotSource(), data });
    } else {
      this.cancelTimer();
      await this.deps.recovery.delete(this.id);
      this.copied = false;
    }
    return { kind: 'saved', at, partial: this.incomplete !== null };
  }

  private async download(
    name: string,
    data: PackageData,
    options: SaveOptions | undefined,
  ): Promise<SaveOutcome> {
    const at = this.deps.clock.now();
    const fileName = downloadFileName(name, at);
    try {
      await this.deps.backend.download(fileName, zipPackage(data));
    } catch (cause) {
      throw toPlatformError(cause, 'Could not download the package');
    }
    this.nameValue = name;
    this.formatValue = 'zip';
    this.lastDownloadAt = at;
    this.finishSave(at, options?.incomplete);
    // The browser copy stays: it is the "Kept in this browser" entry.
    this.cancelTimer();
    await this.writeRecovery({
      data,
      intermediates: this.snapshotSource?.().intermediates ?? [],
    });
    return { kind: 'downloaded', at, fileName, partial: this.incomplete !== null };
  }

  private finishSave(at: Date, incomplete: IncompleteWork | undefined): void {
    this.changes = 0;
    this.firstChange = true;
    this.savedAt = at;
    this.incomplete = incomplete && incomplete.changes > 0 ? incomplete : null;
    this.refresh();
  }

  private needsRecoveryCopy(): boolean {
    return this.changes > 0 || this.incomplete !== null || this.deps.mode === 'download';
  }

  /**
   * The first change after a saved or restored state is written after {@link RECOVERY_FIRST_DELAY_MS},
   * later ones at most {@link RECOVERY_DELAY_MS} after the first that is not in the copy (schil.md §7).
   * A running timer is not restarted: it would never fire while the author keeps typing.
   */
  private scheduleRecovery(soon = false): void {
    if (!this.snapshotSource) return;
    if (soon) {
      this.firstChange = false;
      this.cancelTimer();
    } else if (this.timer !== null) return;
    this.timer = this.deps.clock.setTimeout(
      () => {
        this.timer = null;
        void this.flushRecovery();
      },
      soon ? RECOVERY_FIRST_DELAY_MS : RECOVERY_DELAY_MS,
    );
  }

  private cancelTimer(): void {
    if (this.timer !== null) this.deps.clock.clearTimeout(this.timer);
    this.timer = null;
  }

  private writeRecovery(snapshot: RecoverySnapshot): Promise<void> {
    const intermediates = snapshot.intermediates ?? [];
    const write = async () => {
      await this.deps.recovery.write({
        id: this.id,
        title: this.nameValue,
        format: this.formatValue,
        location: this.location,
        targetRef: this.target?.ref ?? null,
        lastChangeAt: this.deps.clock.now().getTime(),
        lastDownloadAt: this.lastDownloadAt?.getTime() ?? null,
        changesSinceDownload: this.changes,
        data: snapshot.data,
        intermediates,
        tabs: snapshot.tabs ?? null,
      });
      if (!this.copied) {
        this.copied = true;
        if (!this.closed) this.refresh();
      }
    };
    // One write at a time per document, in order. A failed write must not block later ones.
    const next = this.chain.catch(() => undefined).then(write);
    this.chain = next;
    return next;
  }

  private computeStatus(): SaveStatus {
    if (this.deps.mode === 'download') {
      if (this.lastDownloadAt === null)
        return { kind: 'kept-never', changes: this.changes, kept: this.copied };
      if (this.changes > 0) {
        return {
          kind: 'kept-dirty',
          changes: this.changes,
          lastDownloadAt: this.lastDownloadAt,
          kept: this.copied,
        };
      }
      return { kind: 'kept-clean', downloadedAt: this.lastDownloadAt };
    }
    if (this.incomplete && this.savedAt) {
      return {
        kind: 'partial',
        savedAt: this.savedAt,
        pendingChanges: this.incomplete.changes,
        reason: this.incomplete.reason ?? null,
      };
    }
    if (this.changes > 0) return { kind: 'dirty', savedAt: this.savedAt, kept: this.copied };
    if (!this.target && !this.opened) return { kind: 'never' };
    return { kind: 'saved', savedAt: this.savedAt };
  }

  private refresh(): void {
    this.statusValue = this.computeStatus();
    for (const listener of [...this.listeners]) listener();
  }
}
