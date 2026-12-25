import { DirectionProvider, languageInfo, ShellServicesProvider } from '@qti3-editor/ui';
import { useEffect, useMemo, useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { platform } from '#platform';
import { ShellContextProvider } from './shell/context';
import { i18n } from './i18n';
import { createShellRuntime } from './shell/runtime';
import { Shell } from './shell/Shell';

export function App() {
  // e2e builds can restart the app on a new platform to simulate a crash (`qti3:restart`).
  const [generation, setGeneration] = useState(0);
  useEffect(() => {
    const restart = () => {
      setGeneration((g) => g + 1);
    };
    window.addEventListener('qti3:restart', restart);
    return () => {
      window.removeEventListener('qti3:restart', restart);
    };
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const runtime = useMemo(() => createShellRuntime({ platform }), [generation]);

  useEffect(() => {
    document.documentElement.lang = i18n.language;
    document.documentElement.dir = languageInfo(i18n.language)?.rtl ? 'rtl' : 'ltr';
  }, []);

  return (
    <I18nextProvider i18n={i18n}>
      <DirectionProvider language={i18n.language}>
        <ShellServicesProvider key={generation} services={runtime.services}>
          <ShellContextProvider value={runtime.context}>
            <Shell />
          </ShellContextProvider>
        </ShellServicesProvider>
      </DirectionProvider>
    </I18nextProvider>
  );
}
