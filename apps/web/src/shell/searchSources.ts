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
import { tt } from './test/texts';
import { CONTROLS, controlLabel, qtiName, type ControlId } from './controls';
import { controlEl } from './focus';
import { focusSoon } from './focus';
import { STRUCTURE_NODES } from './structure';
import { activeDoc, type ShellStore } from './store';
import type { ShellController } from './controller';
import { useScoringStore } from './scoring/state';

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
      return commands
        .list()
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
            ...(state === 'planned' ? { planned: true } : {}),
            disabled: state !== 'ready',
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
      return (Object.keys(CONTROLS) as ControlId[]).map((id): SearchHit => {
        const info = CONTROLS[id];
        const needsQuestion = info.where === 'properties';
        // Test controls are there only in an open test (ADR 0046); they live on its sheets.
        const available =
          info.where === 'test'
            ? doc?.view === 'test'
            : doc !== null && (!needsQuestion || doc.page.selection !== null);
        return {
          id,
          kind: 'property',
          label: controlLabel(info, t),
          detail:
            info.where === 'scoring'
              ? t('menu.view.scoring')
              : info.where === 'test'
                ? tt('outline')
                : t(info.where === 'item' ? 'props.tabs.item' : 'props.tabs.properties'),
          qtiNames: [qtiName(id), info.xsdPath],
          disabled: !available,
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
              d.selection = needsQuestion ? { kind: 'page' } : { kind: 'item' };
            });
            store.getState().set({ propsTab: info.where === 'item' ? 'item' : 'properties' });
            store.getState().setPanel('properties', true);
            focusSoon(() => controlEl(id), controller.focusDocument);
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
