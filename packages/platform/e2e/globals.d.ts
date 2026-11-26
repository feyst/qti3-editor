import type { Platform, StorageDocument } from '../src/types';

declare global {
  interface Window {
    lib: {
      platform: Platform | undefined;
      documents: Map<string, StorageDocument>;
      start(mode: 'fs-access' | 'download'): string;
      pkg(item: string): import('../src/types').PackageData;
      zipPackage(data: import('../src/types').PackageData): Uint8Array;
      unzipPackage(bytes: Uint8Array): import('../src/types').PackageData;
      clearOpfs(): Promise<void>;
      putOpfsFile(name: string, bytes: Uint8Array): Promise<void>;
      newOpfsFile(name: string): Promise<void>;
      putOpfsFolder(name: string, files: Record<string, string>): Promise<void>;
      readOpfsFile(name: string): Promise<Uint8Array>;
      listOpfsFolder(name: string): Promise<string[]>;
    };
  }
}
export {};
