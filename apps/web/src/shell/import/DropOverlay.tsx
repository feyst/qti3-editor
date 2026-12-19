import { useEffect, useState } from 'react';
import type { OpenedPackage } from '@qti3-editor/platform';
import { useShell } from '../context';
import { ir } from './texts';

const hasFiles = (event: DragEvent): boolean =>
  Array.from(event.dataTransfer?.types ?? []).includes('Files');

/**
 * Files dropped on the window open like File > Open does, QTI 2.x included (ADR 0063). The overlay
 * says what a drop does; the keyboard way in is File > Open.
 */
export function DropOverlay() {
  const { controller, platform } = useShell();
  const [over, setOver] = useState(false);
  useEffect(() => {
    let depth = 0;
    const enter = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      depth += 1;
      if (depth === 1) {
        setOver(true);
        controller.announce(ir('drop.announce'));
      }
    };
    const overEvent = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
    };
    const leave = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setOver(false);
    };
    const drop = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      depth = 0;
      setOver(false);
      const files = Array.from(event.dataTransfer?.files ?? []);
      if (files.length > 0) void controller.openDropped(files);
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragover', overEvent);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    // The desktop app: the window's drag-and-drop gives paths, which the platform layer grants and
    // opens (`storage.onDrop`); a platform without it leaves the drop to the page.
    const native = (
      platform.storage as unknown as {
        onDrop?: (
          listener: (opened: OpenedPackage) => void,
          onError?: (e: unknown) => void,
        ) => () => void;
      }
    ).onDrop;
    const stopNative = native?.call(
      platform.storage,
      (opened) => {
        controller.takeIn(opened);
      },
      () => {
        controller.announce(ir('drop.refused'));
      },
    );
    return () => {
      stopNative?.();
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragover', overEvent);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
  }, [controller, platform]);
  if (!over) return null;
  return (
    <div className="qe-drop-overlay" data-drop-overlay>
      <strong>{ir('drop.title')}</strong>
      <span>{ir('drop.hint')}</span>
    </div>
  );
}
