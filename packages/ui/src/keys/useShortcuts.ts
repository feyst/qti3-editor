import { useEffect } from 'react';
import { useShellServices } from '../services';
import { matchesEvent } from './keys';

/**
 * One global `keydown` listener for every shortcut in the key binding table. A shortcut only
 * takes the event (`preventDefault`) when its command is ready; otherwise the browser keeps
 * its own behaviour (for example Ctrl+F on the web while find is not built).
 */
export function useShortcuts(isBlocked: () => boolean = () => false): void {
  const { commands, bindings } = useShellServices();
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      if (isBlocked()) return;
      for (const [id, resolved] of bindings) {
        if (resolved.local) continue;
        if (
          [resolved.parsed, ...resolved.alsoParsed].some(
            (p) => p !== null && matchesEvent(p, event),
          )
        ) {
          if (commands.execute(id) || commands.refuse(id)) {
            event.preventDefault();
            event.stopPropagation();
            return;
          }
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [commands, bindings, isBlocked]);
}
