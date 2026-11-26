import type { TFunction } from 'i18next';
import type { ShellServices, SearchHit, SearchSource } from '@qti3-editor/ui';
import { menuSpecs, type Spec } from './menus';
import { CONTROLS, controlLabel, qtiName, type ControlId } from './controls';
import { editorT } from './editorTexts';
import { controlEl } from './focus';
import { focusSoon } from './focus';
import { STRUCTURE_NODES } from './structure';
import { activeDoc, type ShellStore } from './store';
import type { ShellController } from './controller';

/** Menu path of every command, e.g. "File › Export › Package as .zip…". */
function menuPaths(t: TFunction): Map<string, string> {
  const paths = new Map<string, string>();
  const walk = (specs: Spec[], prefix: string[]) => {
    for (const spec of specs) {
      if (spec.t === 'item') paths.set(spec.id, [...prefix, t(spec.key)].join(' › '));
      else if (spec.t === 'sub') walk(spec.items, [...prefix, t(spec.key)]);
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
      const paths = menuPaths(t);
      return commands
        .list()
        .filter((def) => paths.has(def.id) || bindings.has(def.id))
        .map((def): SearchHit => {
          const state = commands.state(def.id);
          const binding = bindings.get(def.id);
          const path = paths.get(def.id);
          return {
            id: def.id,
            kind: 'command',
            label: t(def.labelKey),
            ...(path ? { detail: path } : {}),
            ...(binding?.label ? { shortcut: binding.label } : {}),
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
        const available = doc !== null && (!needsQuestion || doc.page.selection !== null);
        return {
          id,
          kind: 'property',
          label: controlLabel(info, t),
          detail: t(info.where === 'item' ? 'props.tabs.item' : 'props.tabs.properties'),
          qtiNames: [qtiName(id), info.xsdPath],
          disabled: !available,
          perform: () => {
            const current = activeDoc(store.getState());
            if (!current) return;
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

  /** Insert commands that have no menu item yet: Connect pairs. */
  const associateSource: SearchSource = {
    id: 'insert-associate',
    hits() {
      return [
        {
          id: 'insert.associate',
          kind: 'command',
          label: editorT('page.insert.associate'),
          detail: t('menu.insert.question.title'),
          qtiNames: ['qti-associate-interaction'],
          disabled: activeDoc(store.getState()) === null,
          perform: () => {
            controller.runPage('insert.interaction', { kind: 'associate' });
          },
        },
      ];
    },
  };

  return [commandSource, propertySource, structureSource, associateSource];
}
