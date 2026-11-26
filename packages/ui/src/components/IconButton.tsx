import type { ReactNode } from 'react';
import { Button, Tooltip, TooltipTrigger } from 'react-aria-components';

/**
 * Small icon-only button with the shared tooltip (richtlijn.md section 12): it shows the name
 * and the shortcut, opens on hover and on keyboard focus, stays while hovered, closes on Esc,
 * and describes the button (`aria-describedby`). The accessible name is the same text.
 */
export function IconButton({
  label,
  shortcut,
  ariaKeyShortcuts,
  children,
  onPress,
}: {
  label: string;
  shortcut?: string;
  ariaKeyShortcuts?: string;
  children: ReactNode;
  onPress: () => void;
}) {
  return (
    <TooltipTrigger delay={500} closeDelay={150}>
      <Button
        aria-label={label}
        {...(ariaKeyShortcuts ? { 'aria-keyshortcuts': ariaKeyShortcuts } : {})}
        className="qe-iconbtn"
        onPress={onPress}
      >
        {children}
      </Button>
      <Tooltip className="qe-tooltip" offset={6}>
        {shortcut ? `${label} (${shortcut})` : label}
      </Tooltip>
    </TooltipTrigger>
  );
}
