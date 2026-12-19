import { PlatformError } from '../types';
import type { StorageBackend } from '../core/backend';
import { mimeOf, withOfferedExtension } from '../core/save-text';
import { readDroppedFiles } from './dropped-files';

export interface DownloadEnv {
  readonly document: Document;
  readonly url: Pick<typeof URL, 'createObjectURL' | 'revokeObjectURL'>;
  readonly setTimeout: (callback: () => void, ms: number) => unknown;
}

const unsupported = (what: string) =>
  Promise.reject(new PlatformError('unsupported', `${what} is not available in this browser`));

/** Firefox and Safari: open through `<input type=file>`, "save" by downloading a .zip. */
export function createDownloadBackend(env: DownloadEnv): StorageBackend {
  const pickFile = (): Promise<File[]> =>
    new Promise((resolve) => {
      const input = env.document.createElement('input');
      input.type = 'file';
      input.accept = '.zip,.xml';
      input.style.display = 'none';
      const done = (files: File[]) => {
        input.remove();
        resolve(files);
      };
      input.addEventListener('change', () => {
        done([...(input.files ?? [])]);
      });
      // `cancel` is supported in current Firefox and Safari; without it the promise stays pending.
      input.addEventListener('cancel', () => {
        done([]);
      });
      env.document.body.append(input);
      input.click();
    });

  const download = (
    fileName: string,
    bytes: Uint8Array,
    type = 'application/zip',
  ): Promise<void> => {
    const url = env.url.createObjectURL(new Blob([bytes as BlobPart], { type }));
    const anchor = env.document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    anchor.style.display = 'none';
    env.document.body.append(anchor);
    anchor.click();
    anchor.remove();
    // Safari needs the URL to stay valid for a moment after the click.
    env.setTimeout(() => {
      env.url.revokeObjectURL(url);
    }, 60_000);
    return Promise.resolve();
  };

  return {
    capabilities: {
      mode: 'download',
      writeBack: false,
      openFolder: false,
      saveAs: false,
      saveFormats: ['zip'],
      recent: false,
      nativeDrop: false,
    },
    async pickPackage() {
      return readDroppedFiles(await pickFile());
    },
    pickFolder: () => unsupported('Opening a folder'),
    openFiles: (files) => readDroppedFiles(files),
    pickSaveTarget: () => unsupported('Saving to a chosen location'),
    listRecent: () => Promise.resolve([]),
    openRecent: () => unsupported('Recent files'),
    forgetRecent: () => Promise.resolve(),
    rememberRecent: () => Promise.resolve(),
    restoreTarget: () => Promise.resolve(null),
    async saveText({ suggestedName, filters, text }) {
      // No save dialog here: the download takes the extension of the suggested name.
      const { name, extension } = withOfferedExtension(suggestedName, filters);
      await download(name, new TextEncoder().encode(text(extension)), mimeOf(extension));
      return { kind: 'downloaded', fileName: name, extension };
    },
    download,
  };
}
