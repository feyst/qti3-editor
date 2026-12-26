import { useEffect, useState } from 'react';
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
      if (depth === 0) {
        setOver(false);
        controller.announce(''); // the drop prompt must not stay in the live region
      }
    };
    const drop = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      depth = 0;
      setOver(false);
      controller.announce('');
      const files = Array.from(event.dataTransfer?.files ?? []);
      if (files.length > 0) void controller.openDropped(files);
    };
    // The page listens to the drop where the platform does not (`nativeDrop`: the desktop webview gets
    // no DOM drop with files; its window event gives paths, which the platform grants and opens).
    const listenInPage = !platform.storage.capabilities.nativeDrop;
    if (listenInPage) {
      window.addEventListener('dragenter', enter);
      window.addEventListener('dragover', overEvent);
      window.addEventListener('dragleave', leave);
      window.addEventListener('drop', drop);
    }
    const stopNative = platform.storage.onDrop(
      (opened) => {
        void controller.takeIn(opened);
      },
      (error) => {
        controller.refuseFile(error);
      },
    );
    // The desktop shows the overlay from the window's own drag events.
    let nativeOver = false;
    const stopDrag = platform.storage.onDragOver((active) => {
      if (active === nativeOver) return; // `over` repeats while the pointer moves
      nativeOver = active;
      setOver(active);
      controller.announce(active ? ir('drop.announce') : '');
    });
    return () => {
      stopNative();
      stopDrag();
      if (listenInPage) {
        window.removeEventListener('dragenter', enter);
        window.removeEventListener('dragover', overEvent);
        window.removeEventListener('dragleave', leave);
        window.removeEventListener('drop', drop);
      }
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
