import type { Plugin } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import type { CommandEnv } from '../commands';
import type { CommandResult } from '../types';
import type { NodeViewConstructor } from '@tiptap/pm/view';
import type { NodeViewEnv } from '../nodeViews';
import type { InteractionKind } from './kind';

/** A command that belongs to an interaction kind (Make gap, Make dropdown, ...). */
export type KindCommand = (
  view: EditorView,
  env: CommandEnv,
  args: Record<string, unknown>,
) => CommandResult;

const commands = new Map<string, KindCommand>();
export const registerCommand = (id: string, run: KindCommand): void => {
  commands.set(id, run);
};
export const commandOf = (id: string): KindCommand | undefined => commands.get(id);

const kinds = new Map<string, InteractionKind>();

/** Menus attached before or after their kind is registered (import order does not matter). */
const menus = new Map<string, NonNullable<InteractionKind['menu']>>();

export function registerKind(kind: InteractionKind): void {
  const menu = menus.get(kind.id);
  kinds.set(kind.element, menu && !kind.menu ? { ...kind, menu } : kind);
}

/** The kind that edits an interaction element, or `undefined` for the generic frame. */
export const kindOf = (element: string): InteractionKind | undefined => kinds.get(element);

export const kindById = (id: string): InteractionKind | undefined =>
  [...kinds.values()].find((k) => k.id === id);

export const allKinds = (): InteractionKind[] => [...kinds.values()];

/** Node views of nodes that belong to an interaction kind (a gap, a selectable word, ...). */
const nodeViews = new Map<string, (env: NodeViewEnv) => NodeViewConstructor>();
export const registerNodeView = (
  node: string,
  make: (env: NodeViewEnv) => NodeViewConstructor,
): void => {
  nodeViews.set(node, make);
};
export const kindNodeViews = (env: NodeViewEnv): Record<string, NodeViewConstructor> =>
  Object.fromEntries([...nodeViews].map(([name, make]) => [name, make(env)]));

/** Editor plugins that belong to interaction kinds (keys such as Ctrl+G). One per editor, made from its env. */
const pluginFactories: ((env: CommandEnv) => Plugin)[] = [];
export const registerPlugin = (make: (env: CommandEnv) => Plugin): void => {
  pluginFactories.push(make);
};
export const kindPlugins = (env: CommandEnv): Plugin[] => pluginFactories.map((make) => make(env));

/** Gives a kind its menu items (kept out of the kind files; see `menus.ts`). */
export function attachMenu(kindId: string, menu: NonNullable<InteractionKind['menu']>): void {
  menus.set(kindId, menu);
  const kind = kindById(kindId);
  if (kind) kinds.set(kind.element, { ...kind, menu });
}
