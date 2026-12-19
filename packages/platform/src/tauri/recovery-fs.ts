import {
  type DraftPersistence,
  type DraftRow,
  fromMeta,
  toMeta,
  type Liveness,
  type RecoveryMeta,
  type RecoveryPersistence,
} from '../core/recovery';
import { unzipPackage, zipPackage } from '../core/package-data';
import type { Intermediate } from '../types';
import type { TauriDeps } from './deps';

const ROOT = 'recovery';
const LIVE = 'recovery-live';
const META = 'meta.json';
const DATA = 'package.zip';
const INTERMEDIATES = 'intermediates.json';

const encode = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
const decode = (bytes: Uint8Array): unknown => JSON.parse(new TextDecoder().decode(bytes));

/**
 * Recovery copies in the app-data folder: `recovery/<id>/{meta.json, package.<gen>.zip,
 * intermediates.<gen>.json}`. A copy is a set of three files that belongs together, and it is
 * replaced as a whole: the new set is written under a new generation name next to the old one,
 * and `meta.json` (which names the generation) is written last by an atomic write. Until that
 * write has happened the old set is the copy; after it the new one is. A crash in between leaves
 * unused files of the new generation, never a mix, and {@link sweep} removes them.
 *
 * `<gen>` is `<ownerId>~<stamp>`, so the owner of a leftover file is known: a live window's files
 * are never swept. A folder without `meta.json` was never completed. Copies from before the
 * generations (`package.zip`, `intermediates.json`, no `generation` in `meta.json`) still read.
 */
export function createFsRecoveryPersistence(deps: TauriDeps): RecoveryPersistence {
  const { fs } = deps;
  const dir = (id: string) => `${ROOT}/${id}`;
  let counter = 0;

  const readMeta = async (id: string): Promise<(RecoveryMeta & { generation?: string }) | null> => {
    try {
      return decode(await fs.readFile(`${dir(id)}/${META}`, 'appData')) as RecoveryMeta & {
        generation?: string;
      };
    } catch {
      return null;
    }
  };
  const names = (generation: string | undefined) =>
    generation === undefined
      ? { data: DATA, intermediates: INTERMEDIATES }
      : { data: `package.${generation}.zip`, intermediates: `intermediates.${generation}.json` };

  /** The recovery files in a folder: the generation (`''` for the old names) and the kind. */
  const recoveryFiles = (entries: readonly { name: string; isFile: boolean }[]) =>
    entries.flatMap((e) => {
      if (!e.isFile) return [];
      if (e.name === DATA || e.name === INTERMEDIATES) return [{ name: e.name, generation: '' }];
      const m = /^(?:package\.(.+)\.zip|intermediates\.(.+)\.json)$/.exec(e.name);
      const generation = m?.[1] ?? m?.[2];
      return generation === undefined ? [] : [{ name: e.name, generation }];
    });
  const ownerOf = (generation: string) =>
    generation === '' || !generation.includes('~') ? undefined : generation.split('~')[0];

  return {
    async put(record) {
      const generation = `${record.ownerId}~${Date.now().toString(36)}-${String((counter += 1))}`;
      const file = names(generation);
      await fs.mkdir(dir(record.id), 'appData');
      await fs.writeFileAtomic(
        `${dir(record.id)}/${file.data}`,
        zipPackage(record.data),
        'appData',
      );
      await fs.writeFileAtomic(
        `${dir(record.id)}/${file.intermediates}`,
        encode(record.intermediates),
        'appData',
      );
      // meta.json goes last and names the generation: this one write makes the new set the copy.
      await fs.writeFileAtomic(
        `${dir(record.id)}/${META}`,
        encode({ ...toMeta(record), generation }),
        'appData',
      );
      // The previous set is no longer the copy. Failing to remove it only leaves a file for the sweep.
      try {
        for (const f of recoveryFiles(await fs.readDir(dir(record.id), 'appData')))
          if (f.name !== file.data && f.name !== file.intermediates)
            await fs.remove(`${dir(record.id)}/${f.name}`, 'appData');
      } catch {
        // swept later
      }
    },
    async listMeta() {
      if (!(await fs.exists(ROOT, 'appData'))) return [];
      const metas: RecoveryMeta[] = [];
      for (const entry of await fs.readDir(ROOT, 'appData')) {
        if (!entry.isDirectory) continue;
        const meta = await readMeta(entry.name);
        if (meta) metas.push(meta);
      }
      return metas;
    },
    async get(id) {
      const meta = await readMeta(id);
      if (!meta) return null;
      try {
        const file = names(meta.generation);
        const data = unzipPackage(await fs.readFile(`${dir(id)}/${file.data}`, 'appData'));
        const intermediates = decode(
          await fs.readFile(`${dir(id)}/${file.intermediates}`, 'appData'),
        ) as Intermediate[];
        return fromMeta(meta, data, intermediates);
      } catch {
        return null;
      }
    },
    async delete(id) {
      if (await fs.exists(dir(id), 'appData')) await fs.remove(dir(id), 'appData');
    },
    async sweep(liveOwners) {
      if (!(await fs.exists(ROOT, 'appData'))) return;
      for (const entry of await fs.readDir(ROOT, 'appData')) {
        if (!entry.isDirectory) continue;
        const folder = dir(entry.name);
        const entries = await fs.readDir(folder, 'appData');
        const hasMeta = entries.some((e) => e.isFile && e.name === META);
        const current = hasMeta ? names((await readMeta(entry.name))?.generation) : undefined;
        // An unreadable meta.json is not ours to judge: nothing in that folder is removed.
        if (hasMeta && current === undefined) continue;
        for (const f of recoveryFiles(entries)) {
          const owner = ownerOf(f.generation);
          if (owner !== undefined && liveOwners.has(owner)) continue;
          if (current && (f.name === current.data || f.name === current.intermediates)) continue;
          await fs.remove(`${folder}/${f.name}`, 'appData');
        }
        // A folder that held only a copy that was never completed goes too.
        if (!hasMeta && (await fs.readDir(folder, 'appData')).length === 0)
          await fs.remove(folder, 'appData');
      }
    },
  };
}

const DRAFTS_DIR = 'recovery-drafts';
/**
 * The file name of a draft: the SHA-256 of its key in hex (64 characters). The key may be long (a
 * whole path, ADR 0059 addendum 1) and a file name may not pass 255 bytes; the key itself is in the
 * file. Files from before this name (the code units of the key in hex) are still read and removed.
 */
async function draftFile(docKey: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(docKey));
  return `${Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')}.json`;
}
const legacyDraftFile = (docKey: string) =>
  `${Array.from(docKey, (ch) => ch.codePointAt(0)?.toString(16) ?? '').join('-')}.json`;

/**
 * XML drafts in the app-data folder: `recovery-drafts/<sha256 of key>.json`, one atomic write each.
 * They are separate from the recovery copies and never part of a package.
 */
export function createFsDraftPersistence(deps: TauriDeps): DraftPersistence {
  const { fs } = deps;
  return {
    async put(row) {
      await fs.mkdir(DRAFTS_DIR, 'appData');
      await fs.writeFileAtomic(
        `${DRAFTS_DIR}/${await draftFile(row.docKey)}`,
        encode(row),
        'appData',
      );
    },
    async list() {
      if (!(await fs.exists(DRAFTS_DIR, 'appData'))) return [];
      const rows: DraftRow[] = [];
      for (const entry of await fs.readDir(DRAFTS_DIR, 'appData')) {
        if (!entry.isFile || !entry.name.endsWith('.json')) continue;
        try {
          rows.push(
            decode(await fs.readFile(`${DRAFTS_DIR}/${entry.name}`, 'appData')) as DraftRow,
          );
        } catch {
          // An unreadable draft is skipped, not deleted.
        }
      }
      return rows;
    },
    async delete(docKey) {
      for (const name of [await draftFile(docKey), legacyDraftFile(docKey)]) {
        const path = `${DRAFTS_DIR}/${name}`;
        if (await fs.exists(path, 'appData')) await fs.remove(path, 'appData');
      }
    },
  };
}

export const HEARTBEAT_MS = 5000;
/** A window that has not touched its heartbeat for this long counts as gone. */
export const STALE_AFTER_MS = 20_000;

/**
 * Windows of one app share the app-data folder but not memory, so each live window touches a
 * heartbeat file. After a crash it goes stale within `STALE_AFTER_MS`: a restart sooner than
 * that does not yet show the crashed window's copies.
 */
export function createHeartbeatLiveness(
  deps: TauriDeps,
  clock: {
    now(): number;
    setInterval(callback: () => void, ms: number): unknown;
    clearInterval(handle: unknown): void;
  },
): Liveness {
  const { fs } = deps;
  const beat = async (ownerId: string) => {
    await fs.mkdir(LIVE, 'appData');
    await fs.writeFile(`${LIVE}/${ownerId}`, encode(clock.now()), 'appData');
  };
  return {
    claim(ownerId) {
      void beat(ownerId).catch(() => undefined);
      const handle = clock.setInterval(() => {
        void beat(ownerId).catch(() => undefined);
      }, HEARTBEAT_MS);
      return () => {
        clock.clearInterval(handle);
        void fs.remove(`${LIVE}/${ownerId}`, 'appData').catch(() => undefined);
      };
    },
    async liveOwners() {
      const owners = new Set<string>();
      if (!(await fs.exists(LIVE, 'appData'))) return owners;
      for (const entry of await fs.readDir(LIVE, 'appData')) {
        const path = `${LIVE}/${entry.name}`;
        try {
          const at = decode(await fs.readFile(path, 'appData')) as number;
          if (clock.now() - at < STALE_AFTER_MS) {
            owners.add(entry.name);
            continue;
          }
        } catch {
          // Unreadable heartbeat: treat as gone.
        }
        // A crashed window's heartbeat. A missing file means "gone" just as a stale one does, so
        // its copies and drafts are still offered; only the file stops piling up. A window that
        // was only asleep writes it again at its next beat.
        await fs.remove(path, 'appData').catch(() => undefined);
      }
      return owners;
    },
  };
}
