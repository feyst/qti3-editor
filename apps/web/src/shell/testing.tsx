import { createMemoryPlatform, type MemoryController } from '@qti3-editor/platform/testing';
import type { OperatingSystem, StorageMode } from '@qti3-editor/platform';
import { ShellServicesProvider } from '@qti3-editor/ui';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { i18n } from '../i18n';
import { ShellContextProvider } from './context';
import { createShellRuntime, type ShellRuntime } from './runtime';

/** A shell runtime on the in-memory platform, for unit tests. */
export function createTestRuntime(opts: { mode?: StorageMode; os?: OperatingSystem } = {}): {
  runtime: ShellRuntime;
  controller: MemoryController;
  wrapper: (props: { children: ReactNode }) => ReactNode;
} {
  const { platform, controller } = createMemoryPlatform({
    mode: opts.mode ?? 'fs-access',
    os: opts.os ?? 'windows',
  });
  const runtime = createShellRuntime({ platform });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <I18nextProvider i18n={i18n}>
      <ShellServicesProvider services={runtime.services}>
        <ShellContextProvider value={runtime.context}>{children}</ShellContextProvider>
      </ShellServicesProvider>
    </I18nextProvider>
  );
  return { runtime, controller, wrapper };
}
