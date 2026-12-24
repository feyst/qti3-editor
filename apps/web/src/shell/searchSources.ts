import type { TFunction } from 'i18next';
import type { ShellServices, SearchHit, SearchSource } from '@qti3-editor/ui';
import {
  COMMAND_QTI_NAMES,
  QUESTION_KINDS,
  groupOfQuestion,
  labelKeyOf,
  menuContextsOf,
  menuSpecs,
  type MenuContext,
  type Spec,
} from './menus';
import { ON_OBJECT, pageEntryReason } from './menuOpens';
import { CONTROLS, controlLabel, type ControlId, type ControlInfo } from './controls';
import { controlEl } from './focus';
import { focusSoon } from './focus';
import { STRUCTURE_NODES } from './structure';
import { activeDoc, type ShellStore } from './store';
import type { ShellController } from './controller';
import { useScoringStore } from './scoring/state';
import { editorT } from './editorTexts';
import { propertyHits } from './propertyHits';
import { hiddenOf, partReasonOf, nodeTypeAt, questionAt } from './searchKinds';

/** Menu path and label of every command, e.g. "File › Export › Package as .zip…", in these contexts. */
function menuPaths(
  t: TFunction,
  contexts: readonly MenuContext[],
): Map<string, { path: string; label: string }> {
  const paths = new Map<string, { path: string; label: string }>();
  const walk = (specs: Spec[], prefix: string[]) => {
    for (const spec of specs) {
      if (spec.t === 'item') {
        const label = t(labelKeyOf(spec, contexts));
        paths.set(spec.id, { path: [...prefix, label].join(' › '), label });
      } else if (spec.t === 'sub') walk(spec.items, [...prefix, t(spec.key)]);
    }
  };
  for (const menu of menuSpecs(null)) walk(menu.items, [t(menu.key)]);
  return paths;
}

/**
 * Opens the closed sections around a control (Look, More…); true while one is closed. A section is
 * clicked once per call of `perform` (`tried`), because the click draws on the next frame and a
 * second click would close it again.
 */
function openFoldAround(el: HTMLElement, tried: Set<Element>): boolean {
  const body = el.closest<HTMLElement>('.qe-section-body[hidden]');
  if (!body) return false;
  if (!tried.has(body)) {
    tried.add(body);
    body.parentElement?.querySelector<HTMLButtonElement>('.qe-section-toggle')?.click();
  }
  return true;
}

/** Commands, settings and structure nodes for Alt+Q. Later steps add their own sources. */
export function createSearchSources(
  t: TFunction,
  services: ShellServices,
  store: ShellStore,
  controller: ShellController,
): SearchSource[] {
  const { commands, bindings } = services;

  const commandSource: SearchSource = {
    id: 'commands',
    hits() {
      const paths = menuPaths(t, menuContextsOf(activeDoc(store.getState())?.view));
      const inItem = activeDoc(store.getState())?.view === 'page';
      return commands
        .list()
        .filter((def) => commands.isBound(def.id))
        .filter((def) => paths.has(def.id) || bindings.has(def.id) || ON_OBJECT.has(def.id))
        .map((def): SearchHit => {
          const state = commands.state(def.id);
          const binding = bindings.get(def.id);
          const entry = paths.get(def.id);
          const kind = QUESTION_KINDS.find((k) => def.id === `insert.${k}`);
          // A kind of question says its group and what it is for, next to the menu path.
          // In no menu: says why it cannot be used, where the others say their menu.
          const reason = ON_OBJECT.has(def.id)
            ? pageEntryReason(controller, activeDoc(store.getState()), def.id)
            : null;
          const path = kind
            ? `${entry?.path ?? ''} · ${t(`menu.insert.question.group.${groupOfQuestion(kind)}`)} · ${t(`menu.insert.question.hint.${kind}`)}`
            : (reason ?? entry?.path);
          return {
            id: def.id,
            kind: 'command',
            label: entry?.label ?? t(def.labelKey),
            ...(path ? { detail: path } : {}),
            ...(binding?.label ? { shortcut: binding.label } : {}),
            ...(COMMAND_QTI_NAMES[def.id] ? { qtiNames: COMMAND_QTI_NAMES[def.id] } : {}),
            disabled: state !== 'ready',
            // In an open item "Multiple choice" means a question here, not a new item (lead 24-12).
            ...(inItem && def.id.startsWith('insert.') ? { preferred: true } : {}),
            perform: () => {
              commands.execute(def.id);
            },
          };
        });
    },
  };

  const propertySource: SearchSource = {
    id: 'properties',
    hits() {
      const doc = activeDoc(store.getState());
      // The question the cursor is in: its settings come first, the other kinds' are marked (H1).
      const editor = doc ? controller.page.editor(doc.id) : null;
      const here = editor && doc?.view === 'page' ? questionAt(editor.view.state) : null;
      const nodeType = editor ? nodeTypeAt(editor.view.state) : null;
      return propertyHits(t, {
        here,
        nodeType,
        view: doc?.view ?? null,
        hasSelection: doc !== null && doc.page.selection !== null,
      }).map((hit): SearchHit => {
        const id = hit.id as ControlId;
        const info: ControlInfo = CONTROLS[id];
        const needsQuestion = info.where === 'properties';
        return {
          ...hit,
          perform: () => {
            const current = activeDoc(store.getState());
            if (!current) return;
            if (info.where === 'test') {
              focusSoon(() => controlEl(id), controller.focusDocument);
              return;
            }
            if (info.where === 'scoring') {
              const points = id.startsWith('scoringview.points');
              useScoringStore.getState().patch(current.id, {
                tab: id.startsWith('scoringview.rule') ? 'rules' : points ? 'points' : 'variables',
              });
              controller.setView('scoring');
              // A field of a question that is closed: its choice "How points are given" instead.
              focusSoon(
                () => controlEl(id) ?? (points ? controlEl('scoringview.points.how') : null),
                controller.focusDocument,
              );
              return;
            }
            store.getState().update(current.id, (d) => {
              if (d.view === 'preview') d.view = 'page';
              d.selection =
                needsQuestion || info.where === 'accessibility'
                  ? { kind: 'page' }
                  : { kind: 'item' };
            });
            store.getState().set({
              propsTab:
                info.where === 'item'
                  ? 'item'
                  : info.where === 'accessibility'
                    ? 'accessibility'
                    : 'properties',
            });
            store.getState().setPanel('properties', true);
            // A setting the question shows only after another choice: go to that choice and say
            // why, instead of landing on nothing (H2).
            const hidden = hiddenOf(id);
            let said = false;
            let misses = 0;
            const tried = new Set<Element>();
            focusSoon(() => {
              const own = controlEl(id);
              // In a section that is closed: open it, the control is there on the next try.
              if (own && openFoldAround(own, tried)) return null;
              if (own) return own;
              // The panel draws a moment after the selection changed: wait a few frames first.
              misses += 1;
              if (misses < 4 || !document.querySelector('[data-kind-title]')) return null;
              const reveal = hidden?.reveal ? controlEl(hidden.reveal) : null;
              if (!said) {
                said = true;
                controller.announce(
                  editorT(
                    (!reveal && partReasonOf(id)) || hidden?.reason || 'search.hidden.generic',
                    {
                      name: controlLabel(info, t),
                    },
                  ),
                );
              }
              return reveal;
            }, controller.focusDocument);
          },
        };
      });
    },
  };

  const structureSource: SearchSource = {
    id: 'structure',
    hits() {
      const doc = activeDoc(store.getState());
      return STRUCTURE_NODES.map((node): SearchHit => ({
        id: node.id,
        kind: 'structure',
        label: t(node.labelKey),
        detail: t('menu.view.structure'),
        qtiNames: node.qtiNames,
        disabled: doc === null,
        perform: () => {
          const current = activeDoc(store.getState());
          if (!current) return;
          store.getState().update(current.id, (d) => {
            d.view = 'structure';
            d.selection = { kind: 'structure', node: node.id };
          });
          focusSoon(
            () => document.querySelector<HTMLElement>(`#qe-doc-panel [data-row-id="${node.id}"]`),
            controller.focusDocument,
          );
        },
      }));
    },
  };

  return [commandSource, propertySource, structureSource];
}
