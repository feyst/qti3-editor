/**
 * Platform for the Playwright tests (`vite build --mode e2e`): the in-memory platform of
 * `@qti3-editor/platform/testing`, scripted through `window.__qti3`. Never part of a release build.
 * `?env=os:mac,runtime:tauri,browser:firefox` picks the simulated environment.
 */
import {
  createPackageData,
  textFile,
  zipPackage,
  type OperatingSystem,
  type Platform,
  type StorageMode,
} from '@qti3-editor/platform';
import { createMemoryPlatform, type MemoryController } from '@qti3-editor/platform/testing';

function read(): { os: OperatingSystem; mode: StorageMode } {
  const raw = new URLSearchParams(location.search).get('env') ?? '';
  const map = new Map(raw.split(',').map((pair) => pair.split(':') as [string, string]));
  const osName = map.get('os');
  const os: OperatingSystem = osName === 'mac' ? 'macos' : osName === 'linux' ? 'linux' : 'windows';
  const mode: StorageMode =
    map.get('browser') === 'firefox' || map.get('browser') === 'safari'
      ? 'download'
      : map.get('runtime') === 'tauri'
        ? 'native'
        : 'fs-access';
  return { os, mode };
}

const FOLDERS = ['Genetics', 'Cells', 'Ecology', 'Evolution', 'Anatomy', 'Physiology', 'Botany', 'Microbiology'];
export const SAMPLE_PATH = '/Documents/Biology/Biology exam.zip';

/** A sample package of 128 items in 8 folders. */
function samplePackage(): Uint8Array {
  const files = [textFile('imsmanifest.xml', '<manifest/>')];
  FOLDERS.forEach((folder, f) => {
    for (let i = 1; i <= 16; i += 1) {
      const name = `${folder.toLowerCase()}-question-${String(i)}`;
      files.push(textFile(`items/${folder}/${name}.xml`, `<qti-assessment-item identifier="${name}" f="${String(f)}"/>`));
    }
  });
  return zipPackage(createPackageData(files));
}

let current = createMemoryPlatform(read());
current.controller.disk.set(SAMPLE_PATH, samplePackage());

/** The app talks to this proxy, so a simulated crash and restart can swap the platform. */
export const platform: Platform = new Proxy({} as Platform, {
  get: (_target, key) => current.platform[key as keyof Platform],
});

declare global {
  interface Window {
    __qti3?: {
      readonly controller: MemoryController;
      queueSample(): void;
      /** Simulates a crash, then starts the app again on the same disk and recovery store. */
      crashAndRestart(): void;
    };
  }
}

function publish(): void {
  window.__qti3 = {
    get controller() {
      return current.controller;
    },
    queueSample: () => {
      current.controller.nextPick(SAMPLE_PATH);
    },
    crashAndRestart: () => {
      current.controller.crash();
      current = current.controller.restart();
      window.dispatchEvent(new Event('qti3:restart'));
    },
  };
}
publish();
