import { Plugin, PluginKey, type EditorState } from '@tiptap/pm/state';
import type { FlowUse } from '../page/flowUse';

/** What a flow page was made for (`null` for an item page), readable by every insert rule. */
export interface FlowConfig {
  use: FlowUse;
  /** Identifiers of the test outcomes a printed variable may show (rubric and test feedback). */
  outcomes: readonly string[];
}

export const flowKey = new PluginKey<FlowConfig | null>('qtiFlow');

export const createFlowPlugin = (config: FlowConfig | null): Plugin<FlowConfig | null> =>
  new Plugin<FlowConfig | null>({
    key: flowKey,
    state: { init: () => config, apply: (_tr, value) => value },
  });

export const flowUseOf = (state: EditorState): FlowUse | null =>
  flowKey.getState(state)?.use ?? null;

export const flowOutcomesOf = (state: EditorState): readonly string[] =>
  flowKey.getState(state)?.outcomes ?? [];
