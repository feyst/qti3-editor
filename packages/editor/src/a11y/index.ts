import type { EditorView } from '@tiptap/pm/view';
import type { CommandEnv } from '../view/commands';
import type { MenuEntry } from '../view/interactions/kind';
import { catalogEntries } from './catalogMenu';
import { imageEntries } from './imageMenu';
import { voiceEntries } from './speechMargin';
import { speechEntries } from './speechMenu';
import { ssmlEntries } from './ssmlElements';

/** The accessibility entries of the Shift+F10 menu (ADR 0043), in menu order. */
export function a11yMenuEntries(view: EditorView, env: CommandEnv, pos: number): MenuEntry[] {
  return [
    ...catalogEntries(view, env, pos),
    ...speechEntries(view, env, pos),
    ...voiceEntries(view, env, pos),
    ...ssmlEntries(view, env, pos),
    ...imageEntries(view, env, pos),
  ];
}
