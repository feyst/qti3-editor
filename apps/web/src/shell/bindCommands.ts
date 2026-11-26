import type { ShellController } from './controller';
import type { ControllerDeps } from './controller';
import { activeDoc, START_ID } from './store';

/**
 * Connects command ids to the controller. A command that is not bound here is "planned":
 * it stays in the menus, disabled and marked, until its feature is built.
 */
export function bindShellCommands(deps: ControllerDeps, c: ShellController): () => void {
  const { store, services, menubar, searchBox, env } = deps;
  const { commands, regions } = services;
  const state = () => store.getState();
  const doc = () => activeDoc(state());
  const hasDoc = () => doc() !== null;
  const unbinds: (() => void)[] = [];
  const bind = (id: string, run: () => unknown, isEnabled?: () => boolean) => {
    unbinds.push(
      commands.bind(id, {
        run: () => {
          run();
        },
        ...(isEnabled ? { isEnabled } : {}),
      }),
    );
  };

  bind('file.new', () => c.newItem());
  bind('file.new.multipleChoice', () => c.newItem({ withChoice: true }));
  bind('file.open', () => void c.openPackage('file'));
  if (env.canSaveInPlace) bind('file.openFolder', () => void c.openPackage('folder'));
  bind('file.save', () => void c.save(), hasDoc);
  if (env.canSaveInPlace)
    bind(
      'file.saveAs',
      () => {
        c.saveAs();
      },
      hasDoc,
    );
  bind(
    'file.close',
    () => {
      c.requestClose(state().activeId);
    },
    () => state().activeId !== START_ID,
  );
  bind(
    'file.openRecent.none',
    () => undefined,
    () => false,
  );

  for (const view of ['page', 'structure', 'xml', 'preview'] as const) {
    bind(
      `view.${view}`,
      () => {
        c.setView(view);
      },
      hasDoc,
    );
  }
  bind(
    'view.backToEditing',
    () => {
      c.backToEditing();
    },
    () => doc()?.view === 'preview',
  );
  bind('view.nextRegion', () => regions.focusNext());
  bind('view.previousRegion', () => regions.focusPrevious());
  for (const panel of ['package', 'properties', 'problems'] as const) {
    bind(`view.panels.${panel}`, () => {
      c.setPanel(panel, !state().panels[panel]);
    });
  }
  bind('view.showQtiNames', () => {
    state().set({ showQtiNames: !state().showQtiNames });
  });
  for (const theme of ['system', 'light', 'dark'] as const) {
    bind(`view.theme.${theme}`, () => {
      state().set({ theme });
    });
  }

  bind('insert.multipleChoice', () => {
    c.insertChoice();
  });
  bind(
    'item.check',
    () => {
      c.check();
    },
    hasDoc,
  );
  bind(
    'item.nextProblem',
    () => {
      c.stepProblem(1);
    },
    () => (doc() ? c.problemsOf(doc()).length > 0 : false),
  );
  bind(
    'item.previousProblem',
    () => {
      c.stepProblem(-1);
    },
    () => (doc() ? c.problemsOf(doc()).length > 0 : false),
  );

  bind(
    'context.markCorrect',
    () => {
      c.markCorrectAtCursor();
    },
    () => doc()?.selection.kind === 'answer',
  );
  bind(
    'context.addAnswer',
    () => {
      c.addAnswer();
    },
    () => doc()?.question != null,
  );

  bind(
    'answer.moveUp',
    () => {
      c.moveAnswer(-1);
    },
    () => doc()?.selection.kind === 'answer',
  );
  bind(
    'answer.moveDown',
    () => {
      c.moveAnswer(1);
    },
    () => doc()?.selection.kind === 'answer',
  );
  bind('edit.settings', () => {
    state().setDialog({ kind: 'settings' });
  });
  if (env.runtime === 'tauri') {
    // Interface size on desktop; on the web the browser zoom does this (schil.md section 14).
    bind('view.interfaceLarger', () => {
      c.setInterfaceScale(state().interfaceScale + 0.25);
    });
    bind('view.interfaceSmaller', () => {
      c.setInterfaceScale(state().interfaceScale - 0.25);
    });
    bind('view.interfaceReset', () => {
      c.setInterfaceScale(1);
    });
  }
  bind('search.open', () => searchBox.current?.focusSearch());
  bind('help.shortcuts', () => {
    state().setDialog({ kind: 'shortcuts' });
  });
  bind('help.about', () => {
    state().setDialog({ kind: 'about' });
  });

  if (!env.nativeMenu) {
    bind('menubar.focus', () => menubar.current?.focusBar());
    for (const id of ['file', 'edit', 'view', 'insert', 'format', 'item', 'help']) {
      bind(`menu.open.${id}`, () => menubar.current?.openMenu(id));
    }
  }

  return () => {
    for (const unbind of unbinds) unbind();
  };
}
