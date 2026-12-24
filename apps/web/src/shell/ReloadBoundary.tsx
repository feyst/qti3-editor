import { Component, useEffect, useRef, type ReactNode } from 'react';
import { i18n } from '../i18n';

/**
 * The message in the place of a part of the app that is gone. It uses `i18n` directly: around the
 * whole app there may be no provider left.
 */
function ReloadNotice({ what }: { what: 'app' | 'packageList' }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (what === 'app') ref.current?.focus();
  }, [what]);
  return (
    <div ref={ref} className="qe-doc-failed" role="alert" tabIndex={-1}>
      <h2>{i18n.t(`reloadNeeded.${what}.title`)}</h2>
      <p>{i18n.t(`reloadNeeded.${what}.what`)}</p>
      <p>{i18n.t('reloadNeeded.kept')}</p>
      <p>
        <button
          type="button"
          className="qe-btn"
          onClick={() => {
            window.location.reload();
          }}
        >
          {i18n.t('reloadNeeded.reload')}
        </button>
      </p>
    </div>
  );
}

/**
 * The last safety net: what the boundaries around a document do not cover shows a calm message with
 * Reload, never an empty window. Around the whole app, and around the package list so that the open
 * document stays usable when only the list fails.
 */
export class ReloadBoundary extends Component<
  { what: 'app' | 'packageList'; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? <ReloadNotice what={this.props.what} /> : this.props.children;
  }
}
