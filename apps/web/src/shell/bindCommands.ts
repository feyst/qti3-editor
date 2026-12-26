import type { ModelPath } from '@qti3-editor/qti-model';
import { scoringXmlTarget } from './scoring/xmlTarget';
import { xmlTargetOfTest } from './xml/source';
import { emptyScoringUi, useScoringStore } from './scoring/state';
import type { PageCommandId } from '@qti3-editor/editor';
import { GALLERY, galleryCheck } from './gallery';
import { flowPlane } from './flowPlane';
import { flags } from './flags';
import { inDarkTheme } from './darkPage';
import { usePackageStore } from './package/state';
import { useTestStore } from './test/state';
import { controlEl, focusSoon } from './focus';
import { editorT } from './editorTexts';
import { activeXmlEditor } from './xml/active';
import { pasteFromClipboard } from './clipboard';
import { pasteInTest } from './test/pasteInTest';
import {
  canPasteIntoList,
  chosenQuestions,
  copyFromList,
  focusListLine,
  pasteIntoList,
} from './package/listClipboard';
import { PAGE_ENTRIES, pageEntryFor, watchSearchOrigin } from './menuOpens';
import type { ShellController } from './controller';
import type { ControllerDeps } from './controller';
import { activeDoc, START_ID } from './store';
import { drawAgainCommand, focusDraws, hasDraws, toggleShownCommand } from './template/drawsStore';
import { toggleReadAloud } from './a11y/readAloudStore'; // ---- a11y speech ----
import { newSharedText } from './shared/newSharedText';
import { openInsertSharedText, openMakeSharedText } from './shared/ItemSharedDialogs';
import { onViewHandlersChange, viewHandler } from './viewHandlers';
import {
  closeTestPreview,
  isTestPreview,
  openTestPreview,
  startTestPreviewAgain,
} from './test/previewState'; // ---- 8 test ----

/** Help > QTI 3 specification: the information model on the 1EdTech site (the desktop app allows only this site). */
const SPEC_URL = 'https://www.imsglobal.org/spec/qti/v3p0/info';

/**
 * Connects command ids to the controller. Every command in the menus and the key table is bound here
 * (menuLater.test.ts); what only the desktop can do is not bound, and not in the menus, on the web.
 */
export function bindShellCommands(deps: ControllerDeps, c: ShellController): () => void {
  const { store, platform, services, menubar, searchBox, env } = deps;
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
  bind('file.new.test', () => c.newTest()); // ---- 8 test ----
  bind('file.new.stimulus', () => {
    newSharedText(c);
  }); // ---- 9 shared (ADR 0057) ----
  bind('file.new.multipleChoice', () => c.newQuestion('multipleChoice'));
  bind('file.new.package', () => {
    c.newPackage();
  });
  bind('file.open', () => void c.openPackage('file'));
  if (env.canSaveInPlace) bind('file.openFolder', () => void c.openPackage('folder'));
  bind('file.save', () => void c.save(), hasDoc);
  bind(
    'file.exportDelivery',
    () => {
      void c.exportDelivery();
    },
    () => hasDoc() || c.packageData() !== null,
  );
  bind(
    'file.export.item',
    () => {
      c.exportItem();
    },
    hasDoc,
  );
  if (env.canSaveInPlace && env.runtime === 'tauri') {
    bind(
      'file.saveAsFolder',
      () => {
        c.saveAs('folder');
      },
      hasDoc,
    );
    bind(
      'file.saveAsSingle',
      () => {
        c.saveAs('xml');
      },
      () => {
        const active = activeDoc(store.getState());
        return active !== null && c.singleXmlAllowed(active.id);
      },
    );
  }
  bind(
    'view.readAloud',
    () => {
      toggleReadAloud();
    },
    hasDoc,
  ); // ---- a11y speech ----
  if (env.canSaveInPlace)
    bind(
      'file.saveAs',
      () => {
        c.saveAs();
      },
      hasDoc,
    );
  bind(
    'file.addToPackage',
    () => {
      const active = activeDoc(state());
      if (active) state().setDialog({ kind: 'addToPackage', docId: active.id });
    },
    () => {
      const active = activeDoc(state());
      return active !== null && c.canAddToPackage(active.id);
    },
  );
  bind(
    'file.closePackage',
    () => {
      c.requestClosePackage();
    },
    () => state().pkg !== null,
  );
  // Desktop windows: each one has its own tabs, recovery copies and close question. The platform asks about
  // unsaved work before it closes the window; the app ends when the last window is gone.
  // Bound where the menu has them, so that Alt+Q offers nothing else.
  if (env.runtime === 'tauri') {
    bind('file.newWindow', () => {
      void platform.lifecycle.openNewWindow();
    });
    if (env.os !== 'mac') {
      bind('file.exit', () => {
        void platform.lifecycle.requestExit();
      });
    }
  }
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

  // ---- 8 test ---- a test has only its outline (no page, item views or preview yet)
  const hasItem = () =>
    hasDoc() &&
    doc()?.view !== 'test' &&
    doc()?.view !== 'shared' &&
    doc()?.view !== 'sharedText' &&
    doc()?.view !== 'package'; // ---- 9 shared, 10 package ----
  bind('view.sharedSheet', () => {
    c.openSharedSheet();
  }); // ---- 9 shared ----
  bind('view.packageList', () => {
    c.openPackageList();
  }); // ---- 10 package ----
  // ---- 8 test ---- Preview of a test: a state of the test tab (ADR 0052 aanvulling 2026-12-19).
  const isTest = () => doc()?.view === 'test';
  const testPreviewing = () => {
    const id = doc()?.id;
    return isTest() && id !== undefined && isTestPreview(id);
  };
  const previewing = () => doc()?.view === 'preview' || testPreviewing();
  // Preview: the same key goes there and back (ADR 0052).
  for (const id of ['view.preview'])
    bind(
      id,
      () => {
        const current = doc();
        if (current?.view === 'test') {
          if (isTestPreview(current.id)) closeTestPreview(current.id);
          else openTestPreview(current.id);
        } else if (current?.view === 'preview') c.backToEditing();
        else c.setView('preview');
      },
      () => hasItem() || isTest(),
    );
  bind(
    'view.startAgain',
    () => {
      const current = doc();
      if (current && testPreviewing()) startTestPreviewAgain(current.id);
      else c.startAgain();
    },
    previewing,
  );
  // A test and a shared text have no XML view of their own: their XML opens in the dialog of
  // Edit XML of selection, with the whole document in it (ADR 0059, addendum 2026-12-25).
  const hasOwnXml = () => isTest() || doc()?.view === 'sharedText';
  const openXmlDialog = (docId: string, path?: ModelPath) => {
    state().setDialog({ kind: 'editXml', docId, ...(path ? { path } : {}) });
  };
  bind(
    'view.xml',
    () => {
      const current = doc();
      if (current && hasOwnXml()) openXmlDialog(current.id);
      else c.setView('xml');
    },
    () => hasItem() || hasOwnXml(),
  );
  for (const view of ['page', 'structure', 'scoring'] as const) {
    bind(
      `view.${view}`,
      () => {
        c.setView(view);
      },
      hasItem,
    );
  }
  bind(
    'view.backToEditing',
    () => {
      const current = doc();
      if (current && testPreviewing()) closeTestPreview(current.id);
      else c.backToEditing();
    },
    previewing,
  );
  bind('view.nextRegion', () => regions.focusNext());
  bind('view.previousRegion', () => regions.focusPrevious());
  for (const panel of ['package', 'properties', 'problems'] as const) {
    bind(`view.panels.${panel}`, () => {
      c.setPanel(panel, !state().panels[panel]);
    });
  }
  bind(
    'item.metadata',
    () => {
      c.openItemMetadata();
    },
    hasItem,
  );
  bind(
    'item.markDraft',
    () => {
      c.markItemLabelDraft();
    },
    hasItem,
  );
  bind(
    'file.packageProperties',
    () => {
      c.openPackageList();
      state().setPanel('properties', true);
    },
    () => state().pkg !== null,
  );
  bind('view.whoSees', () => {
    state().set({ whoSees: !state().whoSees });
  });
  // ---- Find and Replace (docs/ontwerpen/find-replace §3, §6) ----
  // Structure has no page, but the rows that hold results are marked there (rationale §4).
  const findOnPage = () => doc()?.view === 'page' || doc()?.view === 'structure';
  // With Look in on The whole package, Find goes on in every view: it opens the document itself.
  const findOn = () => findOnPage() || (state().find.open && state().find.scope === 'package');
  bind(
    'edit.find',
    () => {
      c.find.open(false);
    },
    findOn,
  );
  bind(
    'edit.replace',
    () => {
      c.find.open(true);
    },
    findOn,
  );
  bind(
    'edit.findNext',
    () => {
      c.find.step(1);
    },
    findOn,
  );
  bind(
    'edit.findPrevious',
    () => {
      c.find.step(-1);
    },
    findOn,
  );
  bind(
    'edit.findInPackage',
    () => {
      c.find.open(false, 'package');
    },
    () => state().pkg !== null,
  );
  bind(
    'view.showHidden',
    () => {
      c.toggleShowHidden();
    },
    () => doc()?.view === 'page',
  );
  bind('view.showQtiNames', () => {
    state().set({ showQtiNames: !state().showQtiNames });
  });
  bind(
    'view.darkPage',
    () => {
      const darkPage = !state().darkPage;
      flags.set('darkPage', darkPage);
      state().set({ darkPage });
    },
    () => inDarkTheme(state().theme),
  );
  for (const theme of ['system', 'light', 'dark'] as const) {
    bind(`view.theme.${theme}`, () => {
      state().set({ theme });
    });
  }

  // Cursor-dependent commands: enabled when the page says they work here (reason in the menu).
  for (const [id, entry] of Object.entries(GALLERY)) {
    const make = id.startsWith('format.make');
    bind(
      id,
      () => {
        c.runPage(entry.command, entry.args);
      },
      () => {
        const d = doc();
        if (!d && !flowPlane.current()) return false;
        const check = galleryCheck(c, d, id);
        // A make command needs a page with a selection; the insert ones also work from another view.
        if (!check) return !make;
        return check.ok;
      },
    );
  }
  bind(
    'insert.multipleChoice',
    () => {
      c.insertChoice();
    },
    () => {
      const check = galleryCheck(c, doc(), 'insert.multipleChoice');
      return check ? check.ok : true;
    },
  );
  bind(
    'item.scoring',
    () => {
      c.setView('scoring');
    },
    hasItem,
  );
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
    () => (doc()?.view === 'package' ? true : doc() ? c.problemsOf(doc()).length > 0 : false), // ---- 10 package ----
  );
  bind(
    'item.previousProblem',
    () => {
      c.stepProblem(-1);
    },
    () => (doc()?.view === 'package' ? true : doc() ? c.problemsOf(doc()).length > 0 : false), // ---- 10 package ----
  );

  const onPage = () => doc() !== null || flowPlane.current() !== null;
  // Picture and Equation open their dialog on the page of an item; a test has no page to put them on.
  const onDialogPage = () => hasItem() || flowPlane.current() !== null;
  // Questions, feedback and instructions are not for a flow plane: the plane says why.
  const onPageUnless =
    (id: string, fallback: () => boolean = onPage) =>
    () => {
      const check = galleryCheck(c, doc(), id);
      return check ? check.ok : fallback();
    };
  const page = (id: PageCommandId, args?: Record<string, unknown>) => () => {
    c.runPage(id, args);
  };
  bind(
    'insert.equation',
    () => {
      const plane = flowPlane.current();
      if (plane) {
        plane.openDialog({ kind: 'formula', mode: 'insert', pos: null, mathml: '', spoken: '' });
        return;
      }
      const current = doc();
      if (!current) return;
      state().update(current.id, (d) => {
        d.view = 'page';
        d.page.dialog = { kind: 'formula', mode: 'insert', pos: null, mathml: '', spoken: '' };
      });
    },
    onDialogPage,
  );
  bind(
    'insert.picture',
    () => {
      const plane = flowPlane.current();
      if (plane) {
        plane.openDialog({
          kind: 'image',
          mode: 'insert',
          pos: null,
          src: '',
          alt: '',
          decorative: false,
        });
        return;
      }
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
    onDialogPage,
  );
  // ---- 6 template (ADR 0045) ---- the value of a variable (Ctrl+F9), Draws (F9)
  bind(
    'insert.template.printed',
    () => {
      // In a flow plane of a test (rubric, test feedback): choose one of the test's outcomes.
      const plane = flowPlane.current();
      if (plane) {
        plane.openDialog({ kind: 'flowPrinted', outcomes: plane.editor.outcomes });
        return;
      }
      const current = doc();
      if (!current) return;
      if (current.view !== 'page') c.setView('page');
      const selection = c.page.editor(current.id)?.view.state.selection;
      const text = selection
        ? selection.$from.doc.textBetween(selection.from, selection.to, ' ')
        : '';
      state().update(current.id, (d) => {
        d.page.dialog = {
          kind: 'templateValue',
          from: selection?.from ?? 0,
          to: selection?.to ?? 0,
          text,
        };
      });
    },
    () => {
      const plane = flowPlane.current();
      return plane ? plane.editor.can('insert.printedVariable').ok : hasItem();
    },
  );
  for (const mode of ['block', 'inline'] as const)
    bind(
      `insert.template.${mode}`,
      () => {
        const current = doc();
        if (!current) return;
        if (current.view !== 'page') c.setView('page');
        const selection = c.page.editor(current.id)?.view.state.selection;
        state().update(current.id, (d) => {
          d.page.dialog = {
            kind: 'templateText',
            mode,
            from: selection?.from ?? 0,
            to: selection?.to ?? 0,
            text: selection
              ? selection.$from.doc.textBetween(selection.from, selection.to, ' ')
              : '',
          };
        });
      },
      () => hasItem() && flowPlane.current() === null,
    );
  const withDraws = () => {
    const current = doc();
    return current !== null && hasItem() && hasDraws(c.page.currentItem(current.id));
  };
  bind(
    'template.drawAgain',
    () => {
      const current = doc();
      if (current) drawAgainCommand(c, current.id);
    },
    withDraws,
  );
  bind(
    'template.show',
    () => {
      const current = doc();
      if (!current) return;
      if (current.view !== 'page') c.setView('page');
      toggleShownCommand(c, current.id);
    },
    withDraws,
  );
  bind(
    'template.draws',
    () => {
      if (doc()?.view !== 'page') c.setView('page');
      window.requestAnimationFrame(() => focusDraws());
    },
    withDraws,
  );
  bind('interaction.tryIt', page('interaction.tryIt'), onPage);
  bind('item.changeType', page('interaction.changeType'), onPage);
  bind(
    'insert.feedback.block',
    page('insert.feedbackBlock'),
    onPageUnless('insert.feedback.block'),
  );
  // ---- 5 feedback (ADR 0042) ---- Ctrl+Shift+F: the Where / When dialog.
  bind(
    'insert.feedback.add',
    () => {
      const current = doc();
      if (!current) return;
      if (current.view !== 'page') c.setView('page');
      state().update(current.id, (d) => {
        d.page.dialog = { kind: 'feedback' };
      });
    },
    onPageUnless('insert.feedback.add'),
  );
  bind(
    'insert.feedback.modal',
    () => {
      const current = doc();
      if (!current) return;
      if (current.view !== 'page') c.setView('page');
      state().update(current.id, (d) => {
        d.page.dialog = { kind: 'feedback', where: 'popup' };
      });
    },
    onPageUnless('insert.feedback.add'),
  );
  // ---- menus that open what Properties and Shift+F10 already have (ADR 0043) ----
  for (const id of Object.keys(PAGE_ENTRIES)) {
    bind(
      id,
      () => {
        pageEntryFor(c, doc(), id)?.run();
      },
      () => pageEntryFor(c, doc(), id) !== null,
    );
  }
  const openProperties = (
    tab: 'properties' | 'item' | 'accessibility',
    focus: () => HTMLElement | null,
  ) => {
    const current = doc();
    if (!current) return;
    if (current.view === 'preview') c.setView('page');
    state().set({ propsTab: tab });
    state().setPanel('properties', true);
    focusSoon(focus, c.focusDocument);
  };
  bind(
    'format.itemStylesheets',
    () => {
      // Format > Item stylesheets…: the dialog of Test > Style sheets… for the item (qti-stylesheet, info§7.36).
      const current = doc();
      if (current) state().setDialog({ kind: 'itemStylesheets', docId: current.id });
    },
    () => hasItem() && doc()?.view !== 'preview',
  );
  bind(
    'item.accessibility',
    () => {
      // Item > Accessibility...: the item's own section "Accessibility and tools" (T2).
      openProperties('item', () =>
        document.querySelector<HTMLElement>('section[data-section-id="tools"] > h3 > button'),
      );
    },
    hasItem,
  );
  bind(
    'item.settings',
    () => {
      openProperties('item', () => controlEl('item.title'));
    },
    hasItem,
  );
  // The tools and the alternatives are in the Item tab, section "Accessibility and tools" (T2); the
  // section is opened first when the author closed it.
  const toolsTarget = (selector: string) => () => {
    openProperties('item', () => {
      const target = document.querySelector<HTMLElement>(selector);
      target
        ?.closest('section')
        ?.querySelector<HTMLElement>('button[aria-expanded="false"]')
        ?.click();
      return target;
    });
  };
  bind('item.advanced.catalog', toolsTarget('[data-alternatives-open]'), hasItem);
  for (const id of [
    'item.advanced.companion',
    'insert.tools.calculator',
    'insert.tools.ruler',
    'insert.tools.protractor',
    'insert.tools.other',
  ])
    bind(id, toolsTarget('[data-materials-open]'), hasItem);
  bind(
    'format.classes',
    () => {
      openProperties('properties', () => controlEl('page.classes'));
    },
    hasItem,
  );
  for (const [id, tab] of [
    ['item.advanced.variables', 'variables'],
    ['item.advanced.responseProcessing', 'rules'],
  ] as const)
    bind(
      id,
      () => {
        const current = doc();
        if (!current) return;
        useScoringStore.getState().patch(current.id, { tab });
        c.setView('scoring');
      },
      hasItem,
    );
  // ---- Edit: Cut, Copy and Paste run on the page that has the focus (same as Ctrl+X, C, V) ----
  const pageView = () => {
    const current = doc();
    return current && current.view === 'page' ? (c.page.editor(current.id)?.view ?? null) : null;
  };
  /** The XML view is shown with its editor: Cut, Copy and Paste then work on its text. */
  const xmlView = () => doc()?.view === 'xml' && activeXmlEditor() !== null;
  /** The packing list is in front: Copy and Paste there work on its questions (Ctrl+C, Ctrl+V, its context menu). */
  const inPackageList = () => doc()?.view === 'package';
  for (const verb of ['cut', 'copy'] as const)
    bind(
      `edit.${verb}`,
      () => {
        if (verb === 'copy' && inPackageList()) {
          copyFromList(c);
          return;
        }
        const xml = xmlView() ? activeXmlEditor() : null;
        if (xml) xml.focus();
        else c.page.editor(doc()?.id ?? '')?.focus();
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- the only way to cut and copy from a menu item
        document.execCommand(verb);
      },
      () =>
        pageView() !== null ||
        xmlView() ||
        (verb === 'copy' && inPackageList() && chosenQuestions(c).length > 0),
    );
  for (const [id, plain] of [
    ['edit.paste', false],
    ['edit.pastePlain', true],
  ] as const)
    bind(
      id,
      () => {
        if (isTest() && !plain && pasteInTest()) return;
        if (inPackageList()) {
          if (plain) return;
          const made = pasteIntoList(c, state().docs);
          if (made[0]) focusListLine(made[0]);
          return;
        }
        const xml = xmlView() ? activeXmlEditor() : null;
        if (xml) {
          xml.focus();
          void navigator.clipboard
            .readText()
            .then((text) => {
              xml.insertText(text);
            })
            .catch(() => {
              c.announce(editorT('menu.paste.blocked'));
            });
          return;
        }
        const view = pageView();
        if (!view) return;
        view.focus();
        void pasteFromClipboard(view, plain).catch(() => {
          c.announce(editorT('menu.paste.blocked'));
        });
      },
      () =>
        pageView() !== null ||
        xmlView() ||
        (!plain && (inPackageList() || isTest()) && canPasteIntoList()),
    );
  for (const [id, command] of [
    ['answer.moveUp', 'block.moveUp'],
    ['answer.moveDown', 'block.moveDown'],
  ] as const)
    bind(
      id,
      () => {
        const current = doc();
        if (current?.view === 'page') {
          page(command)();
          return;
        }
        viewHandler('move')?.run(id === 'answer.moveUp' ? 'up' : 'down');
      },
      () => {
        const current = doc();
        if (current === null) return false;
        if (current.view === 'page') return c.page.editor(current.id)?.can(command).ok ?? false;
        return viewHandler('move')?.can() ?? false;
      },
    );
  for (const [id, command] of [
    ['scoring.wrapRule', 'wrap'],
    ['scoring.readRule', 'read'],
    ['scoring.insertFunction', 'insertFunction'],
  ] as const)
    bind(
      id,
      () => {
        viewHandler('rules')?.run(command);
      },
      () => viewHandler('rules')?.can(command) ?? false,
    );
  for (const [id, command] of [
    ['outline.showAll', 'showAll'],
    ['outline.showHeadings', 'showHeadings'],
    ['outline.showSettings', 'showSettings'],
  ] as const)
    bind(
      id,
      () => {
        viewHandler('outline')?.run(command);
      },
      () => viewHandler('outline') !== undefined,
    );
  bind(
    'scoring.calculate',
    () => {
      viewHandler('calculate')?.run();
    },
    () => doc()?.view === 'scoring' && (viewHandler('calculate')?.can() ?? false),
  );
  // Edit › Object menu (Shift+F10): the object under the focus opens its own menu. The objects
  // listen for the key, so the command presses it on the focused element; `pressing` stops a key
  // nobody handled from coming back here.
  let pressing = false;
  bind(
    'context.menu',
    () => {
      const target = document.activeElement;
      if (pressing || !(target instanceof HTMLElement)) return;
      pressing = true;
      try {
        target.dispatchEvent(
          new KeyboardEvent('keydown', {
            key: 'F10',
            code: 'F10',
            shiftKey: true,
            bubbles: true,
            cancelable: true,
          }),
        );
      } finally {
        pressing = false;
      }
    },
    hasDoc,
  );
  bind('help.help', () => {
    state().setDialog({ kind: 'shortcuts' });
  });
  bind(
    'item.advanced.templateProcessing',
    () => {
      commands.execute('template.draws');
    },
    () => commands.state('template.draws') === 'ready',
  );
  bind(
    'file.checkPackage',
    () => {
      c.check();
    },
    hasDoc,
  );
  bind(
    'format.screenReaderLabel',
    () => {
      openProperties('accessibility', () => controlEl('page.ariaLabel'));
    },
    hasItem,
  );
  bind(
    'item.feedback',
    () => void commands.execute('insert.feedback.add'),
    onPageUnless('insert.feedback.add', onDialogPage),
  );
  bind(
    'insert.feedback.inline',
    page('insert.feedbackInline'),
    onPageUnless('insert.feedback.inline'),
  );
  // ---- 5 include (ADR 0019) ---- Insert > Include from file...
  bind(
    'insert.include',
    () => {
      const current = doc();
      if (!current) return;
      if (current.view !== 'page') c.setView('page');
      state().update(current.id, (d) => {
        d.page.dialog = { kind: 'include' };
      });
    },
    onPageUnless('insert.include', onDialogPage),
  );
  bind('insert.rubric', page('insert.rubricBlock'), onPageUnless('insert.rubric'));
  // ---- 9 shared (ADR 0050 step 2b) ---- a shared text in the open question, or one made from it
  const onItemPage = () => hasItem() && flowPlane.current() === null;
  bind(
    'insert.stimulus',
    () => {
      const current = doc();
      if (!current) return;
      if (current.view !== 'page') c.setView('page');
      openInsertSharedText(c, current.id);
    },
    onItemPage,
  );
  bind(
    'insert.stimulus.make',
    () => {
      const current = doc();
      if (current?.view === 'page') openMakeSharedText(c, current.id);
    },
    () => onItemPage() && doc()?.view === 'page',
  );
  bind('format.bold', page('mark.strong'), onPage);
  bind('format.italic', page('mark.em'), onPage);
  bind('format.underline', page('mark.underline'), onPage);
  bind('format.subscript', page('mark.sub'), onPage);
  // ---- ADR 0055 ---- Format > More formatting
  bind('format.more.abbr', page('mark.abbr'), onPageUnless('format.more.abbr'));
  bind('format.more.dfn', page('mark.dfn'), onPageUnless('format.more.dfn'));
  bind('format.more.cite', page('mark.cite'), onPageUnless('format.more.cite'));
  bind('format.more.q', page('mark.q'), onPageUnless('format.more.q'));
  bind('format.more.code', page('mark.code'), onPageUnless('format.more.code'));
  bind('format.more.kbd', page('mark.kbd'), onPageUnless('format.more.kbd'));
  bind('format.more.samp', page('mark.samp'), onPageUnless('format.more.samp'));
  bind('format.more.var', page('mark.var'), onPageUnless('format.more.var'));
  bind('format.more.bdi', page('mark.bdi'), onPageUnless('format.more.bdi'));
  bind('format.more.bdo', page('mark.bdo'), onPageUnless('format.more.bdo'));
  bind('format.more.small', page('mark.small'), onPageUnless('format.more.small'));
  bind('format.more.b', page('mark.b'), onPageUnless('format.more.b'));
  bind('format.more.i', page('mark.i'), onPageUnless('format.more.i'));
  bind('format.more.html_label', page('mark.html_label'), onPageUnless('format.more.html_label'));
  bind('format.more.big', page('mark.big'), onPageUnless('format.more.big'));
  bind('format.more.tt', page('mark.tt'), onPageUnless('format.more.tt'));
  bind('format.more.acronym', page('mark.acronym'), onPageUnless('format.more.acronym'));
  bind('format.more.ruby', page('insert.ruby'), onPageUnless('format.more.ruby'));
  bind(
    'format.more.collapsible',
    page('insert.collapsible'),
    onPageUnless('format.more.collapsible'),
  );
  bind('format.superscript', page('mark.sup'), onPage);
  bind('insert.link', page('link.edit'), onPage);
  bind('insert.table', page('insert.table'), onPage);
  bind(
    'format.table.rowAbove',
    page('table.insertRow', { where: 'above' }),
    onPageUnless('format.table.rowAbove'),
  );
  bind(
    'format.table.rowBelow',
    page('table.insertRow', { where: 'below' }),
    onPageUnless('format.table.rowBelow'),
  );
  bind(
    'format.table.columnLeft',
    page('table.insertColumn', { where: 'left' }),
    onPageUnless('format.table.columnLeft'),
  );
  bind(
    'format.table.columnRight',
    page('table.insertColumn', { where: 'right' }),
    onPageUnless('format.table.columnRight'),
  );
  bind('format.table.deleteRow', page('table.deleteRow'), onPageUnless('format.table.deleteRow'));
  bind(
    'format.table.deleteColumn',
    page('table.deleteColumn'),
    onPageUnless('format.table.deleteColumn'),
  );
  for (const [id, command] of [
    ['format.table.selectCell', 'table.selectCell'],
    ['format.table.selectRow', 'table.selectRow'],
    ['format.table.selectColumn', 'table.selectColumn'],
    ['format.table.selectTable', 'table.selectTable'],
  ] as const)
    bind(id, page(command), onPageUnless(id));
  bind('format.table.merge', page('table.merge'), onPageUnless('format.table.merge'));
  bind(
    'format.table.mergeRight',
    page('table.mergeRight'),
    onPageUnless('format.table.mergeRight'),
  );
  bind(
    'format.table.mergeBelow',
    page('table.mergeBelow'),
    onPageUnless('format.table.mergeBelow'),
  );
  bind('format.table.split', page('table.split'), onPageUnless('format.table.split'));
  bind(
    'format.table.headerColumn',
    page('table.setHeaderColumn'),
    onPageUnless('format.table.headerColumn'),
  );
  bind('format.table.footerRow', page('table.setFooter'), onPageUnless('format.table.footerRow'));
  bind('insert.figure', page('insert.figure'), onPage);
  bind('format.table.delete', page('table.delete'), onPageUnless('format.table.delete'));
  bind('format.style.normal', page('paragraph'), onPage);
  bind('format.style.heading', page('heading.1'), onPage);
  bind('format.style.quote', page('style.quote'), onPage);
  bind('format.style.code', page('style.code'), onPage);
  bind('format.style.address', page('style.address'), onPage);
  bind(
    'insert.horizontalLine',
    page('insert.horizontalLine'),
    onPageUnless('insert.horizontalLine'),
  );
  bind('insert.lineBreak', page('insert.lineBreak'), onPage);
  bind('format.style.definitionList', page('style.definitionList'), onPage);
  bind('format.style.bulleted', page('list.bulleted'), onPage);
  bind('format.style.numbered', page('list.numbered'), onPage);
  bind('format.style.indent', page('list.indent'), onPage);
  bind('format.style.outdent', page('list.outdent'), onPage);
  bind(
    'edit.xml',
    () => {
      const current = doc();
      if (!current) return;
      if (hasOwnXml()) {
        openXmlDialog(current.id, isTest() ? xmlTargetOfTest(current.id) : undefined);
        return;
      }
      // The variable or the rule that has the focus in the scoring view, else the page selection.
      const item = current.view === 'scoring' ? c.page.currentItem(current.id) : null;
      const ui = useScoringStore.getState().docs[current.id] ?? emptyScoringUi();
      const path: ModelPath | null =
        current.view === 'scoring'
          ? item
            ? scoringXmlTarget(item, ui)
            : null
          : c.page.xmlTarget(current.id);
      if (!path) {
        c.announce(editorT('xmlEdit.noTarget'));
        return;
      }
      openXmlDialog(current.id, path);
    },
    () => doc()?.view === 'page' || doc()?.view === 'scoring' || hasOwnXml(),
  );
  // Undo and Redo are off without a step to take; the shortcut then still says so.
  for (const direction of ['undo', 'redo'] as const) {
    const run = () => {
      c.undoRedo(direction);
    };
    unbinds.push(
      commands.bind(`edit.${direction}`, {
        run,
        isEnabled: () => onPage() && c.canUndoRedo(direction),
        whenDisabled: () => {
          if (onPage()) run();
        },
      }),
    );
  }
  // The histories of a test and of the package are stores of their own.
  unbinds.push(
    useTestStore.subscribe(() => {
      commands.invalidate();
    }),
    usePackageStore.subscribe(() => {
      commands.invalidate();
    }),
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
  unbinds.push(watchSearchOrigin());
  bind('search.open', () => searchBox.current?.focusSearch());
  bind('help.shortcuts', () => {
    state().setDialog({ kind: 'shortcuts' });
  });
  bind('help.spec', () => {
    void platform.lifecycle.openExternal(SPEC_URL);
  });
  bind('help.about', () => {
    state().setDialog({ kind: 'about' });
  });
  // Only with an updater, as in the menu: what is not bound is not in Alt+Q either.
  if (env.updates) {
    bind('help.checkUpdates', () => {
      state().setDialog({ kind: 'updates' });
    });
  }

  if (!env.nativeMenu) {
    bind('menubar.focus', () => menubar.current?.focusBar());
    for (const id of ['file', 'edit', 'view', 'insert', 'format', 'item', 'help']) {
      bind(`menu.open.${id}`, () => menubar.current?.openMenu(id));
    }
  }

  unbinds.push(
    onViewHandlersChange(() => {
      commands.invalidate();
    }),
  );
  return () => {
    for (const unbind of unbinds) unbind();
  };
}
