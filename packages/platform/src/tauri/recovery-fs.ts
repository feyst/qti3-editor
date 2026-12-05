import {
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
 * Recovery copies in the app-data folder: `recovery/<id>/{package.zip, intermediates.json,
 * meta.json}`. `meta.json` is written last, so an entry that was cut off by a crash while it
 * was being written is not listed and the previous complete copy stays valid.
 */
export function createFsRecoveryPersistence(deps: TauriDeps): RecoveryPersistence {
  const { fs } = deps;
  const dir = (id: string) => `${ROOT}/${id}`;

  const readMeta = async (id: string): Promise<RecoveryMeta | null> => {
    try {
      return decode(await fs.readFile(`${dir(id)}/${META}`, 'appData')) as RecoveryMeta;
    } catch {
      return null;
    }
  };

  return {
    async put(record) {
      await fs.mkdir(dir(record.id), 'appData');
      await fs.writeFileAtomic(`${dir(record.id)}/${DATA}`, zipPackage(record.data), 'appData');
      await fs.writeFileAtomic(
        `${dir(record.id)}/${INTERMEDIATES}`,
        encode(record.intermediates),
        'appData',
      );
      // meta.json goes last: a copy without it is not offered, so a crash before it loses nothing
      await fs.writeFileAtomic(`${dir(record.id)}/${META}`, encode(toMeta(record)), 'appData');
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
        const data = unzipPackage(await fs.readFile(`${dir(id)}/${DATA}`, 'appData'));
        const intermediates = decode(
          await fs.readFile(`${dir(id)}/${INTERMEDIATES}`, 'appData'),
        ) as Intermediate[];
        return fromMeta(meta, data, intermediates);
      } catch {
        return null;
      }
    },
    async delete(id) {
      if (await fs.exists(dir(id), 'appData')) await fs.remove(dir(id), 'appData');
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
        try {
          const at = decode(await fs.readFile(`${LIVE}/${entry.name}`, 'appData')) as number;
          if (clock.now() - at < STALE_AFTER_MS) owners.add(entry.name);
        } catch {
          // Unreadable heartbeat: treat as gone.
        }
      }
      return owners;
    },
  };
}
