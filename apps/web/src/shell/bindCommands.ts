import type { PageCommandId } from '@qti3-editor/editor';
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

  bind('insert.order', () => {
    c.runPage('insert.interaction', { kind: 'order' });
  });
  bind('insert.match', () => {
    c.runPage('insert.interaction', { kind: 'match' });
  });
  // Inline kinds: from the selected word, else empty at the cursor (the popover takes the focus).
  bind('insert.shortAnswer', () => {
    c.runPage('insert.interaction', { kind: 'text-entry' });
  });
  bind('insert.dropdown', () => {
    c.runPage('insert.interaction', { kind: 'inline-choice' });
  });
  bind('insert.longAnswer', () => {
    c.runPage('insert.interaction', { kind: 'extended-text' });
  });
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

  const onPage = () => doc() !== null;
  const page = (id: PageCommandId, args?: Record<string, unknown>) => () => {
    c.runPage(id, args);
  };
  bind(
    'insert.equation',
    () => {
      const current = doc();
      if (!current) return;
      state().update(current.id, (d) => {
        d.view = 'page';
        d.page.dialog = { kind: 'formula', mode: 'insert', pos: null, mathml: '', spoken: '' };
      });
    },
    onPage,
  );
  bind(
    'insert.picture',
    () => {
      const current = doc();
      if (!current) return;
      state().update(current.id, (d) => {
        d.view = 'page';
        d.page.dialog = {
          kind: 'image',
          mode: 'insert',
          pos: null,
          src: '',
          alt: '',
          decorative: false,
        };
      });
    },
    onPage,
  );
  bind('insert.feedback.block', page('insert.feedbackBlock'), onPage);
  bind('insert.rubric', page('insert.rubricBlock'), onPage);
  bind('format.bold', page('mark.strong'), onPage);
  bind('format.italic', page('mark.em'), onPage);
  bind('format.underline', page('mark.underline'), onPage);
  bind('format.subscript', page('mark.sub'), onPage);
  bind('format.superscript', page('mark.sup'), onPage);
  bind('format.style.normal', page('paragraph'), onPage);
  bind('format.style.heading', page('heading.1'), onPage);
  bind(
    'edit.undo',
    () => {
      c.undoRedo('undo');
    },
    onPage,
  );
  bind(
    'edit.redo',
    () => {
      c.undoRedo('redo');
    },
    onPage,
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
