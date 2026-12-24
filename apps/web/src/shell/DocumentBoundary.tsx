import { Component, type ReactNode } from 'react';

interface BoundaryProps {
  /** A new key (another tab, view or edit) gives the content another try. */
  resetKey: string;
  onError: () => void;
  children: ReactNode;
}

/**
 * The safety net around one part of the window that shows a document: an error while it renders
 * takes out that part only, not the app. The shell then says so in the place of the document.
 */
export class DocumentBoundary extends Component<
  BoundaryProps,
  { resetKey: string; failed: boolean }
> {
  override state = { resetKey: this.props.resetKey, failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  static getDerivedStateFromProps(props: BoundaryProps, state: { resetKey: string }) {
    return props.resetKey === state.resetKey ? null : { resetKey: props.resetKey, failed: false };
  }

  override componentDidCatch() {
    this.props.onError();
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

export type BoundaryPlace = 'document' | 'properties' | 'packageList' | 'app';

/**
 * Lets an end-to-end test break one part on purpose (`window.__qti3Fail`). Does nothing outside
 * the e2e build.
 */
export function E2eFailure({ place, docId }: { place: BoundaryPlace; docId?: string }) {
  if (import.meta.env.MODE !== 'e2e') return null;
  const fail = (window as { __qti3Fail?: { place: BoundaryPlace; docId?: string } }).__qti3Fail;
  if (fail?.place === place && fail.docId === docId) throw new Error(`e2e failure in ${place}`);
  return null;
}
