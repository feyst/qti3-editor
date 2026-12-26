import { FindBar } from './find/FindBar';
import {
  CommandSearch,
  DocumentTabs,
  IconBold,
  IconCheck,
  IconDownload,
  IconEquation,
  IconItalic,
  IconList,
  IconPicture,
  IconRedo,
  IconSave,
  IconTable,
  IconUnderline,
  IconUndo,
  InfoBar,
  MenuBar,
  PanelHeader,
  ProblemsList,
  ToolBar,
  ToolButton,
  ToolMenuButton,
  ContextGroup,
  Splitter,
  ToolSeparator,
  installFocusGuard,
  setFocusFallback,
  useCommandVersion,
  useRegion,
  useShellServices,
  useShortcuts,
  type ToolButtonProps,
} from '@qti3-editor/ui';
import { headingShift } from '@qti3-editor/editor';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { lookAgainForRecovery } from './lateRecovery';
import { UpdateBar } from './UpdateBar';
import { useNativeMenu } from './useNativeMenu';
import { bindShellCommands } from './bindCommands';
import { useShell, useShellState } from './context';
import { Dialogs } from './Dialogs';
import { flags } from './flags';
import { focusSoon } from './focus';
import { useFlowPlane } from './flowPlane';
import { useLayout } from './useNarrow';
import { galleryReason } from './gallery';
import { buildMenus } from './menuModel';
import { sharingPageEntries } from './menuOpens';
import { QUESTION_GROUPS, menuContextsOf, menuSpecs } from './menus';
import { OtherViews } from './OtherViews';
import { useTestStore } from './test/state';
import { SharedSheet } from './shared/SharedSheet'; // ---- 9 shared ----
import { SharedTextView } from './shared/SharedTextView'; // ---- 9 shared (ux P1-2) ----
import { PackageList } from './package/PackageList'; // ---- 10 package ----
import { usePackageStore } from './package/state'; // ---- 10 package ----
import { pk } from './package/texts'; // ---- 10 package ----
import { DocumentBoundary, E2eFailure } from './DocumentBoundary';
import { DocumentFailed } from './DocumentFailed';
import { PackagePanel } from './PackagePanel';
import { ReloadBoundary } from './ReloadBoundary';
import { PageView } from './PageView';
import { CitolabPreview } from './CitolabPreview';
import { PropertiesPanel } from './PropertiesPanel';
import { createSearchSources } from './searchSources';
import { StartView } from './StartView';
import { StatusBarView } from './StatusBarView';
import { TextSelection } from '@tiptap/pm/state';
import { editorT } from './editorTexts';
import { computeProblems } from './problems';
import { TestProblems } from './test/TestProblems';
import { AccessibilityCheck } from './a11y/AccessibilityCheck';
import { PackageProblemsNote } from './package/PackageProblemsNote';
import { packagePageScope } from './package/problemCounts';
import { activeDoc, START_ID, type Doc } from './store';
import { ItemSharedDialogs } from './shared/ItemSharedDialogs'; // ---- 9 shared ----
import { ExportBar } from './ExportBar';
import { ImportBar } from './import/ImportBar'; // ---- QTI 2.x import (ADR 0063) ----
import { ScoringView, TestTab } from './lazyViews'; // scoring, 8 test: loaded on demand
import { DropOverlay } from './import/DropOverlay';

const PAGE_VIEWS = ['page', 'structure', 'xml', 'scoring', 'preview'] as const;
const isPageView = (v: string): v is (typeof PAGE_VIEWS)[number] =>
  (PAGE_VIEWS as readonly string[]).includes(v);

/** The application shell: regions, toolbar, tabs, panels (schil.md sections 1 and 4). */
export function Shell() {
  const { t } = useTranslation();
  const { store, controller, env, platform, menubarRef, searchRef } = useShell();
  const services = useShellServices();
  const { commands, bindings } = services;
  const commandVersion = useCommandVersion();

  const state = useShellState((s) => s);
  const doc = activeDoc(state);
  // A document that could not be drawn, per tab: it gets another try after an edit (XML › Apply).
  const [failures, setFailures] = useState<Record<string, { changes: number; inXml: boolean }>>({});
  const failure = doc ? failures[doc.id] : undefined;
  const failed = doc !== null && failure !== undefined && failure.changes === doc.changes;
  // The XML view is the way out, unless it is what failed. The panels stay empty meanwhile.
  const failedHere = failed && (doc.view !== 'xml' || failure.inXml);
  const resetKey = doc ? `${doc.id}:${doc.view}:${String(doc.changes)}` : 'start';
  const onDocumentError = () => {
    if (!doc) return;
    setFailures((all) => ({
      ...all,
      [doc.id]: { changes: doc.changes, inXml: doc.view === 'xml' },
    }));
  };
  // ---- 8 test ---- the preview of a test is a state of the test tab (ADR 0052 aanvulling)
  const testPreviewing = useTestStore((s) =>
    doc ? (s.docs[doc.id]?.preview ?? null) !== null : false,
  );
  const preview = doc?.view === 'preview' || (doc?.view === 'test' && testPreviewing);

  const packageRef = useRef<HTMLElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const docRef = useRef<HTMLElement>(null);
  const propsRef = useRef<HTMLElement>(null);
  const problemsRef = useRef<HTMLElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);

  // ---- regions: F6 order = visual order: commands, tabs, package, document, problems, properties, status ----
  const layout = useLayout(state.interfaceScale);
  const narrow = layout.narrow;
  const commandsRef = useRef<HTMLDivElement>(null);
  const enterDocument = useMemo(() => () => controller.focusDocument(), [controller]);
  const enterCommands = useMemo(
    () => () => {
      // The skip links are for the first Tab of the page, not a place F6 goes back to (M4).
      const last = services.regions.lastFocusOf('commands');
      const target =
        (last?.matches('.qe-skip') ? null : last) ??
        // The menu first, where it is part of the page (the desktop has a native menu): File.
        commandsRef.current?.querySelector<HTMLElement>(
          '[role="menubar"] [tabindex="0"], [role="toolbar"] [tabindex="0"], [role="toolbar"] button:not([disabled])',
        ) ??
        null;
      target?.focus();
      return document.activeElement === target;
    },
    [services],
  );
  // F6 to the tabs lands on the tab in front, as the arrow keys there start from it (L9).
  const enterTabs = useMemo(
    () => () => {
      const target = tabsRef.current?.querySelector<HTMLElement>(
        '[role="tab"][aria-selected="true"]',
      );
      target?.focus();
      return target !== null && target !== undefined && document.activeElement === target;
    },
    [],
  );
  const enterProblems = useMemo(
    () => () => {
      const first = problemsRef.current?.querySelector<HTMLElement>('.qe-problem');
      const target = first ?? problemsRef.current;
      target?.focus();
      return document.activeElement === target;
    },
    [],
  );
  /** Opens a drawer and focuses into it within the same key press (no async gap). */
  const openDrawer = useCallback(
    (name: 'package' | 'properties', root: () => HTMLElement | null, selector: string) => {
      flushSync(() => {
        store.getState().set({ drawer: name });
      });
      const find = () => root()?.querySelector<HTMLElement>(selector) ?? null;
      const target = find();
      target?.focus();
      if (document.activeElement !== target) focusSoon(find);
      return true;
    },
    [store],
  );
  const enterPackageDrawer = useCallback(
    () =>
      narrow && openDrawer('package', () => packageRef.current, 'button, input, [tabindex="0"]'),
    [narrow, openDrawer],
  );
  const enterPropsDrawer = useCallback(
    () =>
      narrow &&
      openDrawer(
        'properties',
        () => propsRef.current,
        'button, input, [tabindex="0"], [role="tab"]',
      ),
    [narrow, openDrawer],
  );
  const packageOpen = state.panels.package;
  const propsOpen = state.panels.properties;
  const problemsOpen = state.panels.problems;
  useRegion({ id: 'commands', order: 1, enter: enterCommands }, commandsRef);
  useRegion(
    {
      id: 'package',
      order: 3,
      isActive: () => packageOpen || narrow,
      keepInRing: narrow,
      ...(narrow ? { enter: enterPackageDrawer } : {}),
    },
    packageRef,
  );
  useRegion({ id: 'tabs', order: 2, enter: enterTabs }, tabsRef);
  useRegion({ id: 'document', order: 4, enter: enterDocument }, docRef);
  useRegion(
    { id: 'problems', order: 5, isActive: () => problemsOpen, enter: enterProblems },
    problemsRef,
  );
  useRegion(
    {
      id: 'properties',
      order: 6,
      isActive: () => propsOpen || narrow,
      keepInRing: narrow,
      ...(narrow ? { enter: enterPropsDrawer } : {}),
    },
    propsRef,
  );
  useRegion({ id: 'status', order: 7 }, statusRef);

  // A drawer closes again when focus leaves it (F6 on, Esc, or a click elsewhere).
  // The top heading level of the item on show (ADR 0019 point 6) decides what Heading 1 is written as.
  const topHeading = doc?.topHeading ?? 2;
  useEffect(() => {
    headingShift.value = topHeading - 1;
  }, [topHeading, doc?.id]);

  useEffect(() => {
    const onFocusIn = (event: FocusEvent) => {
      const open = store.getState().drawer;
      if (!open || !(event.target instanceof Node)) return;
      const panel = open === 'package' ? packageRef.current : propsRef.current;
      const toggle = (event.target as HTMLElement).closest('[data-drawer-toggle]');
      if (panel && !panel.contains(event.target) && !toggle) store.getState().set({ drawer: null });
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !store.getState().drawer) return;
      const open = store.getState().drawer;
      const panel = open === 'package' ? packageRef.current : propsRef.current;
      if (panel?.contains(document.activeElement)) {
        store.getState().set({ drawer: null });
        controller.focusDocument();
      }
    };
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [store, controller]);

  // Interface size and page zoom (schil.md section 14).
  useEffect(() => {
    document.documentElement.style.setProperty(
      '--qe-interface-scale',
      String(state.interfaceScale),
    );
    document.documentElement.style.setProperty('--qe-page-zoom', String(state.pageZoom));
  }, [state.interfaceScale, state.pageZoom]);
  useEffect(() => {
    controller.setInterfaceScale(flags.getNumber('interfaceScale', 1));
  }, [controller]);

  // Announcements go through one polite live region.
  // ---- commands, search, shortcuts, focus safety net ----
  useEffect(() => {
    return bindShellCommands(
      { store, platform, env, services, menubar: menubarRef, searchBox: searchRef },
      controller,
    );
  }, [store, platform, env, services, controller, menubarRef, searchRef]);

  useEffect(() => {
    const unsubscribe = store.subscribe(() => {
      commands.invalidate();
    });
    return unsubscribe;
  }, [store, commands]);

  useEffect(() => {
    const unregister = createSearchSources(t, services, store, controller).map((source) =>
      services.search.register(source),
    );
    return () => {
      for (const un of unregister) un();
    };
  }, [t, services, store, controller]);

  useEffect(() => {
    setFocusFallback(() => controller.focusDocument());
    return installFocusGuard();
  }, [controller]);

  // Shift+F6 from a text selection on the page lands on the context group; F6 from the group
  // puts the selection back (interacties.md 4.1). Everything else is the ordinary F6 ring.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'F6' || event.ctrlKey || event.altKey || event.metaKey) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (!target) return;
      const group = document.querySelector<HTMLElement>('.qe-commands .qe-contextgroup button');
      if (event.shiftKey && target.closest('.qe-sheet') && group) {
        event.preventDefault();
        event.stopPropagation();
        group.focus();
      } else if (!event.shiftKey && target.closest('.qe-contextgroup')) {
        event.preventDefault();
        event.stopPropagation();
        controller.focusDocument();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [controller]);

  useShortcuts(() => state.dialog !== null);

  useEffect(
    () => services.cursor.attach(docRef.current ?? document.body, () => store.getState().activeId),
    [services, store],
  );

  // ---- theme and language ----
  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', state.theme);
    // Kept here, so the View menu and the Settings dialog both count.
    flags.setText('theme', state.theme);
  }, [state.theme]);
  // The page tokens decide what the attribute does: nothing outside the dark theme (tokens.css).
  useEffect(() => {
    const root = document.documentElement;
    if (state.darkPage) root.setAttribute('data-page', 'dark');
    else root.removeAttribute('data-page');
  }, [state.darkPage]);

  // ---- window title and close guard (the platform writes the recovery copy itself) ----
  // ---- 10 package ---- a CP 3.0.0 package says so in the title bar
  // A tab, the window and the close question name an item as the package tree does (documentTitle.ts):
  // its title, else the first line of its text, else "Untitled item".
  const nameOf = (d: (typeof state.docs)[number]): string =>
    controller.itemNameOf(d.id) ?? (d.attrs.title || t('doc.untitledItem'));
  const compatibility = usePackageStore((s) => s.list.arrival?.compatibility === true);
  const titled =
    (doc ? nameOf(doc) : t('app.name')) +
    (compatibility && state.pkg !== null ? ` ${pk('compat')}` : '');
  // The taskbar and Alt+Tab show a desktop window by its title only: it names the app too.
  const activeTitle =
    env.runtime === 'tauri' && doc
      ? t('app.windowTitle', { document: titled, app: t('app.name') })
      : titled;
  const anyUnsaved = state.docs.some((d) => d.changes > 0);
  useEffect(() => {
    void platform.lifecycle.setTitle(activeTitle, { modified: anyUnsaved });
  }, [platform, activeTitle, anyUnsaved]);

  useEffect(
    () =>
      platform.lifecycle.setCloseGuard({
        hasUnsavedWork: () => controller.hasUnsavedWork(),
        // Closing the window with unsaved work: a native confirmation; per-tab choices use our dialogs.
        confirmClose: () => controller.confirmWindowClose(),
        discardUnsaved: () => controller.discardUnsaved(),
      }),
    [platform, store, controller],
  );

  // ---- start-up: recovery entries ("Recovered" / "Kept in this browser"); focus on Start ----
  useEffect(() => {
    let cancelled = false;
    void controller.refreshRecent();
    void platform.recovery
      .list()
      .then((entries) => controller.nameRecovered(entries))
      .then((entries) => {
        if (cancelled) return;
        store.getState().setRecovered(entries);
        // Put the focus on Start (or the recovered entry) as soon as it is there. One attempt after two
        // frames is not enough: a busy or background WebKit page may not have painted yet (and runs no
        // frames at all), so keep trying until something has the focus, or the author has moved on.
        let attempts = 0;
        const place = () => {
          if (cancelled) return;
          if (document.activeElement !== document.body) return;
          const el =
            document.querySelector<HTMLElement>('[data-open-recovered]') ??
            document.querySelector<HTMLElement>('[data-start-tile]');
          el?.focus();
          attempts += 1;
          if (document.activeElement === document.body && attempts < 100) setTimeout(place, 50);
        };
        setTimeout(place, 30);
      });
    void platform.recovery
      .listPending()
      .then((entries) => controller.nameRecovered(entries))
      .then((entries) => {
        if (!cancelled) store.getState().setRecoveryPending(entries);
      })
      .catch(() => undefined);
    const callOff = lookAgainForRecovery(
      () => platform.recovery.list(),
      async (entries) => {
        const named = await controller.nameRecovered(entries);
        if (!cancelled) store.getState().setRecovered(named);
      },
      // What still shows a sign of life by now belongs to a window that runs: nothing to announce.
      () => {
        store.getState().setRecoveryPending([]);
      },
    );
    return () => {
      cancelled = true;
      callOff();
    };
  }, [platform, store, controller]);

  // ---- menu model ----
  const menus = useMemo(
    () =>
      sharingPageEntries(() =>
        buildMenus(
          menuSpecs(env),
          t,
          services,
          state,
          {
            reasonOf: (id) =>
              id === 'view.darkPage'
                ? t('menu.view.darkPageWhy')
                : galleryReason(controller, doc, id),
            onDisabled: (reason) => {
              controller.announce(reason);
            },
            labelKeyNow: (id) =>
              (id === 'edit.undo' && controller.undoesTyping('undo') && 'menu.edit.undoTyping') ||
              (id === 'edit.redo' && controller.undoesTyping('redo') && 'menu.edit.redoTyping') ||
              null,
          },
          (id) => {
            void controller.openRecent(id);
          },
          menuContextsOf(doc?.view),
        ),
      ),
    // `state` and the command version change what the menus show: a view with state of its own
    // (the selected rule, the selected row of the test) tells the menus through `invalidate`.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- commandVersion only triggers
    [env, t, services, state, controller, doc, commandVersion],
  );

  useNativeMenu(platform, services, t, menus, state.dialog !== null);

  // ---- toolbar ----
  const undoLabel = controller.undoesTyping('undo') ? t('toolbar.undoTyping') : t('toolbar.undo');
  const redoLabel = controller.undoesTyping('redo') ? t('toolbar.redoTyping') : t('toolbar.redo');
  const commandButton = (
    id: string,
    label: string,
    icon: ReactNode,
    extra: Partial<ToolButtonProps> = {},
  ): ToolButtonProps => {
    const binding = bindings.get(id);
    const s = commands.state(id);
    return {
      label,
      icon,
      disabled: s !== 'ready',
      ...(binding?.label ? { shortcut: binding.label } : {}),
      ...(binding?.ariaKeyShortcuts ? { ariaKeyShortcuts: binding.ariaKeyShortcuts } : {}),
      controlId: `toolbar.${id}`,
      onPress: () => {
        commands.execute(id);
      },
      ...extra,
    };
  };
  const toolbarDisabled = preview;

  const problems = doc ? computeProblems(doc, state.showQtiNames) : [];
  // The window title says which document and view this is (2.4.2), so windows can be told apart.
  const titleName = doc ? nameOf(doc) : null;
  const titleView = doc && isPageView(doc.view) ? t(`status.view.${doc.view}`) : null;
  useEffect(() => {
    document.title = [titleName, titleView, t('app.name')].filter(Boolean).join(' - ');
  }, [titleName, titleView, t]);
  // Two packing lists (or package sheets) are told apart by the name of their package.
  const tabName = (d: (typeof state.docs)[number]): string =>
    (d.view === 'package' || d.view === 'shared') &&
    state.docs.filter((other) => other.view === d.view).length > 1
      ? t('doc.tabOfPackage', { title: nameOf(d), name: controller.tabPackageName(d.id) })
      : nameOf(d);
  const tabs = [
    { id: START_ID, title: t('start.title'), closable: false as const },
    ...state.docs.map((d) => ({
      id: d.id,
      title: tabName(d),
      dirty: d.changes > 0,
      closable: true as const,
    })),
  ];

  const showInfobar =
    !env.canSaveInPlace &&
    doc !== null &&
    !state.infobarDismissed &&
    !flags.get('infobarDismissed');

  const secondary = 'qe-tb-secondary';
  // A selection of text on the page: the context group with Make gap / dropdown / answer box / selectable.
  const pageEditor = doc && doc.view === 'page' ? controller.page.editor(doc.id) : null;
  const pageSelection = pageEditor?.view.state.selection;
  const textSelected = pageSelection instanceof TextSelection && !pageSelection.empty;
  const galleryItem = (id: string, label: string) => {
    const reason = galleryReason(controller, doc, id);
    return {
      id,
      label,
      disabled: toolbarDisabled || commands.state(id) !== 'ready',
      ...(reason ? { reason } : {}),
      onAction: () => {
        commands.execute(id);
      },
    };
  };
  const styleItem = (id: string, label: string, run: () => void) => ({
    id,
    label,
    disabled: toolbarDisabled || doc === null,
    onAction: run,
  });
  // The overflow menu of a compact toolbar: the same commands as the buttons, with the same state.
  const moreItem = (id: string, label: string) => ({
    id,
    label,
    disabled: toolbarDisabled || commands.state(id) !== 'ready',
    onAction: () => {
      commands.execute(id);
    },
  });
  const paragraphStyleItems = [
    styleItem('style.normal', t('menu.format.styleMenu.normal'), () => {
      controller.runPage('paragraph');
    }),
    styleItem('style.heading1', editorT('page.style.heading1'), () => {
      controller.runPage('heading.1');
    }),
    styleItem('style.heading2', editorT('page.style.heading2'), () => {
      controller.runPage('heading.2');
    }),
    styleItem('style.heading3', editorT('page.style.heading3'), () => {
      controller.runPage('heading.3');
    }),
    styleItem('style.quote', t('menu.format.styleMenu.quote'), () => {
      controller.runPage('style.quote');
    }),
    styleItem('style.code', t('menu.format.styleMenu.code'), () => {
      controller.runPage('style.code');
    }),
    styleItem('style.address', t('menu.format.styleMenu.address'), () => {
      controller.runPage('style.address');
    }),
  ];
  const questionItems = QUESTION_GROUPS.flatMap((group) =>
    group.kinds.map((kind) => ({
      ...galleryItem(`insert.${kind}`, t(`menu.insert.question.${kind}`)),
      group: t(`menu.insert.question.group.${group.id}`),
      hint: t(`menu.insert.question.hint.${kind}`),
    })),
  );
  // Without a document (Start) the menus have nothing to work on: off, and they say why, as Word's
  // ribbon is grey without a document (walkthrough 2026-12-26, L3). The tiles on Start make an item.
  const openPlane = useFlowPlane();
  const noDocument = doc === null && !toolbarDisabled;
  // A test, the packing list and the package sheet have no page either: the menus would do nothing
  // there without a word (walkthrough 2026-12-26, steps 11-20).
  // An open text plane on a test (instructions, feedback) is a page: there they work.
  const noPage =
    !toolbarDisabled &&
    doc !== null &&
    openPlane === null &&
    (['test', 'package', 'shared'] as const).some((v) => v === doc.view);
  const pageMenuOff = noDocument
    ? { disabledReason: t('toolbar.needsItem') }
    : noPage
      ? { disabledReason: t('toolbar.needsPage') }
      : {};
  const drawerOpen = state.drawer;
  const widthPackage = state.widths.package;
  const widthProps = state.widths.props;

  return (
    <div
      className="qe-shell"
      data-platform={env.runtime}
      data-os={env.os}
      data-storage={env.storageMode}
      data-narrow={layout.narrow ? 'true' : undefined}
      data-compact={layout.compact ? 'true' : undefined}
      data-tiny={layout.tiny ? 'true' : undefined}
      style={{
        ['--qe-w-package' as string]: `${String(widthPackage)}px`,
        ['--qe-w-props' as string]: `${String(widthProps)}px`,
      }}
    >
      <div ref={commandsRef} role="region" aria-label={t('shell.commands')} className="qe-commands">
        <div className="qe-skiplinks">
          <a
            href="#qe-doc-panel"
            className="qe-skip"
            onClick={(e) => {
              e.preventDefault();
              controller.focusDocument();
            }}
          >
            {t('shell.skipDocument')}
          </a>
          <a
            href="#qe-package"
            className="qe-skip"
            onClick={(e) => {
              e.preventDefault();
              services.regions.enter('package');
            }}
          >
            {t('shell.skipPackage')}
          </a>
        </div>
        <div className="qe-topbar">
          {env.nativeMenu ? null : (
            <MenuBar
              ref={menubarRef}
              menus={menus}
              label={t('regions.menubar')}
              mnemonics={env.os !== 'mac'}
              {...(layout.tiny ? { collapsedLabel: t('menu.collapsed') } : {})}
            />
          )}
          <CommandSearch
            ref={searchRef}
            index={services.search}
            label={t('search.title')}
            placeholder={t('search.placeholder')}
            noResults={t('search.noResults')}
            kindLabel={(kind) => t(`search.kind.${kind}`)}
            resultCount={(count) => t('search.results', { count })}
            showQtiNames={state.showQtiNames}
          />
        </div>

        <ToolBar label={t('regions.toolbar')}>
          <ToolButton
            className="qe-narrow-only"
            label={t('shell.package')}
            text={t('shell.package')}
            controlId="toolbar.drawer.package"
            pressed={drawerOpen === 'package'}
            onPress={() => {
              store.getState().set({ drawer: drawerOpen === 'package' ? null : 'package' });
              if (drawerOpen !== 'package') services.regions.enter('package');
            }}
          />
          <ToolButton
            className="qe-narrow-only"
            label={t('shell.properties')}
            text={t('shell.properties')}
            controlId="toolbar.drawer.properties"
            pressed={drawerOpen === 'properties'}
            onPress={() => {
              store.getState().set({ drawer: drawerOpen === 'properties' ? null : 'properties' });
              if (drawerOpen !== 'properties') services.regions.enter('properties');
            }}
          />
          <ToolButton
            {...commandButton(
              'file.save',
              env.canSaveInPlace ? t('toolbar.save') : t('toolbar.download'),
              env.canSaveInPlace ? <IconSave /> : <IconDownload />,
              { text: env.canSaveInPlace ? t('toolbar.saveText') : t('toolbar.downloadText') },
            )}
          />
          <ToolSeparator className={secondary} />
          <ToolButton
            {...commandButton('edit.undo', undoLabel, <IconUndo />, {
              className: secondary,
            })}
          />
          <ToolButton
            {...commandButton('edit.redo', redoLabel, <IconRedo />, {
              className: secondary,
            })}
          />
          <ToolSeparator className={secondary} />
          <ToolMenuButton
            label={t('toolbar.paragraphStyle')}
            text={t('toolbar.paragraphStyle')}
            controlId="toolbar.paragraphStyle"
            className={secondary}
            items={paragraphStyleItems}
            {...pageMenuOff}
          />
          <ToolButton
            {...commandButton('format.bold', t('toolbar.bold'), <IconBold />, {
              className: secondary,
            })}
          />
          <ToolButton
            {...commandButton('format.italic', t('toolbar.italic'), <IconItalic />, {
              className: secondary,
            })}
          />
          <ToolButton
            {...commandButton('format.underline', t('toolbar.underline'), <IconUnderline />, {
              className: secondary,
            })}
          />
          <ToolButton
            {...commandButton('format.style.bulleted', t('toolbar.bulletedList'), <IconList />, {
              className: secondary,
            })}
          />
          <ToolSeparator className={secondary} />
          <ToolButton
            {...commandButton('insert.picture', t('toolbar.picture'), <IconPicture />, {
              className: secondary,
            })}
          />
          <ToolButton
            {...commandButton('insert.table', t('toolbar.table'), <IconTable />, {
              className: secondary,
            })}
          />
          <ToolButton
            {...commandButton('insert.equation', t('toolbar.equation'), <IconEquation />, {
              className: secondary,
            })}
          />
          <ToolSeparator className={secondary} />
          <ToolMenuButton
            label={t('toolbar.insertQuestion')}
            text={t('toolbar.insertQuestion')}
            controlId="toolbar.insertQuestion"
            items={questionItems}
            {...pageMenuOff}
          />
          <ToolMenuButton
            label={t('shell.more')}
            text={t('shell.more')}
            controlId="toolbar.more"
            className="qe-more"
            items={[
              moreItem('edit.undo', undoLabel),
              moreItem('edit.redo', redoLabel),
              moreItem('format.bold', t('toolbar.bold')),
              moreItem('format.italic', t('toolbar.italic')),
              moreItem('format.underline', t('toolbar.underline')),
              moreItem('insert.picture', t('toolbar.picture')),
              moreItem('insert.table', t('toolbar.table')),
              moreItem('insert.equation', t('toolbar.equation')),
            ]}
          />
          <ContextGroup
            name={textSelected ? t('context.fromSelection') : null}
            moreLabel={t('shell.more')}
            actions={
              textSelected
                ? (
                    [
                      ['format.makeGap', 'menu.format.makeGap'],
                      ['format.makeDropdown', 'menu.format.makeDropdown'],
                      ['format.makeAnswerBox', 'menu.format.makeAnswerBox'],
                      ['format.makeSelectable', 'menu.format.makeSelectable'],
                    ] as const
                  ).map(([id, key]) =>
                    commandButton(id, t(key), null, { text: t(key), controlId: `context.${id}` }),
                  )
                : []
            }
          />
          <div className="qe-toolbar-spacer" />
          <ToolButton
            {...commandButton('item.check', t('toolbar.check'), <IconCheck />, {
              text: t('toolbar.check'),
            })}
          />
          <ToolButton
            {...commandButton('view.preview', t('toolbar.preview'), null, {
              text: t('toolbar.preview'),
              pressed: preview,
              onPress: () => {
                commands.execute(preview ? 'view.backToEditing' : 'view.preview');
              },
            })}
          />
        </ToolBar>
      </div>
      <div ref={tabsRef}>
        <DocumentTabs
          label={t('regions.tabs')}
          tabs={tabs}
          activeId={state.activeId}
          onActivate={(id) => {
            controller.activate(id);
          }}
          onClose={(id) => {
            controller.requestClose(id);
          }}
          unsavedLabel={t('common.unsavedChanges')}
          closeLabel={(title) => t('common.closeTab', { title })}
          moreLabel={t('common.moreTabs')}
        />
      </div>
      {showInfobar ? (
        <InfoBar
          label={t('infobar.label')}
          dismissLabel={t('common.gotIt')}
          onDismiss={() => {
            flags.set('infobarDismissed', true);
            store.getState().set({ infobarDismissed: true });
            controller.focusDocument();
          }}
        >
          {t('infobar.browserCannotSave')}
        </InfoBar>
      ) : null}
      <UpdateBar />
      <div
        className="qe-body"
        data-package={packageOpen ? 'open' : 'closed'}
        data-props={propsOpen ? 'open' : 'closed'}
      >
        {packageOpen || narrow ? (
          <nav
            ref={packageRef}
            id="qe-package"
            className="qe-side qe-side-left"
            aria-label={t('regions.package')}
            data-region="package"
            data-drawer-open={drawerOpen === 'package' ? 'true' : undefined}
            tabIndex={-1}
          >
            <ReloadBoundary what="packageList">
              <E2eFailure place="packageList" />
              <PackagePanel />
            </ReloadBoundary>
            <Splitter
              label={t('shell.splitter')}
              hint={t('shell.splitterHint')}
              side="left"
              value={widthPackage}
              min={200}
              max={480}
              onChange={(v) => {
                store.getState().set({ widths: { ...state.widths, package: v } });
              }}
            />
          </nav>
        ) : null}
        <div className="qe-center" data-problems={problemsOpen ? 'open' : 'closed'}>
          <main
            ref={docRef}
            className="qe-doc"
            aria-label={t('regions.document')}
            data-region="document"
            tabIndex={-1}
          >
            {/* The title of the open document is the first heading of the page (the Start page has its own). */}
            {doc === null ? null : <h1 className="qe-sr">{nameOf(doc)}</h1>}
            <h2 className="qe-sr">{t('regions.document')}</h2>
            <div
              id="qe-doc-panel"
              role="tabpanel"
              aria-labelledby={`qe-doctab-${state.activeId}`}
              className="qe-doc-panel"
            >
              <ExportBar />
              {doc && failedHere ? (
                <DocumentFailed
                  key={doc.id}
                  onOpenXml={
                    doc.view !== 'xml' && commands.state('view.xml') === 'ready'
                      ? () => {
                          commands.execute('view.xml');
                        }
                      : undefined
                  }
                  onClose={() => {
                    controller.requestClose(doc.id);
                  }}
                />
              ) : (
                <DocumentBoundary resetKey={resetKey} onError={onDocumentError}>
                  {doc === null ? null : <E2eFailure place="document" docId={doc.id} />}
                  {doc === null ? null : <ImportBar doc={doc} />}
                  {state.find.open &&
                  doc?.view !== 'page' &&
                  (state.find.scope === 'package' || doc?.view === 'structure') ? (
                    <FindBar doc={doc} />
                  ) : null}
                  {doc === null ? <StartView /> : <DocumentBody doc={doc} />}
                </DocumentBoundary>
              )}
            </div>
          </main>
          {problemsOpen ? (
            <section
              ref={problemsRef}
              className="qe-problems-panel"
              aria-label={t('regions.problems')}
              data-region="problems"
              tabIndex={-1}
              onKeyDown={(event) => {
                // Esc in a note goes back to the sheet, like a dialog goes back to its opener.
                if (event.key !== 'Escape' || event.defaultPrevented) return;
                if (!(event.target instanceof HTMLElement) || !event.target.closest('.qe-problem'))
                  return;
                event.preventDefault();
                controller.focusDocument();
              }}
            >
              <PanelHeader
                title={t('problems.title')}
                actions={
                  <button
                    type="button"
                    className="qe-iconbtn"
                    aria-label={t('problems.close')}
                    onClick={() => {
                      controller.setPanel('problems', false);
                    }}
                  >
                    ×
                  </button>
                }
              />
              {failed ? null : (
                <DocumentBoundary resetKey={resetKey} onError={onDocumentError}>
                  {doc?.view === 'test' ? (
                    <TestProblems doc={doc} />
                  ) : doc && packagePageScope(doc.view) ? (
                    <PackageProblemsNote doc={doc} />
                  ) : doc ? (
                    <AccessibilityCheck
                      doc={doc}
                      problems={problems}
                      emptyText={
                        doc.page.checkFailed ? editorT('page.checkFailed') : t('problems.none')
                      }
                    />
                  ) : (
                    <ProblemsList
                      emptyText={t('problems.none')}
                      severityLabel={(sev) => t(`problems.severity.${sev}`)}
                      problems={[]}
                    />
                  )}
                </DocumentBoundary>
              )}
            </section>
          ) : null}
        </div>
        {propsOpen || narrow ? (
          <aside
            ref={propsRef}
            className="qe-side qe-side-right"
            aria-label={preview ? t('regions.result') : t('regions.properties')}
            data-region="properties"
            data-drawer-open={drawerOpen === 'properties' ? 'true' : undefined}
            tabIndex={-1}
          >
            {failed ? null : (
              <DocumentBoundary resetKey={resetKey} onError={onDocumentError}>
                {doc === null ? null : <E2eFailure place="properties" docId={doc.id} />}
                <PropertiesPanel />
              </DocumentBoundary>
            )}
            <Splitter
              label={t('shell.splitter')}
              hint={t('shell.splitterHint')}
              side="right"
              value={widthProps}
              min={240}
              max={560}
              onChange={(v) => {
                store.getState().set({ widths: { ...state.widths, props: v } });
              }}
            />
          </aside>
        ) : null}
      </div>
      <div ref={statusRef}>
        <DocumentBoundary resetKey={resetKey} onError={onDocumentError}>
          <StatusBarView />
        </DocumentBoundary>
      </div>
      <div role="status" aria-live="polite" className="qe-sr" data-announcer>
        <span key={state.announcement.n}>{state.announcement.text}</span>
      </div>
      <E2eFailure place="app" />
      <DropOverlay />
      <span id="qe-problem-description" className="qe-sr">
        {state.problemDescription}
      </span>
      <Dialogs />
      <ItemSharedDialogs /> {/* ---- 9 shared (ADR 0050 step 2b) ---- */}
    </div>
  );
}

function DocumentBody({ doc }: { doc: Doc }) {
  switch (doc.view) {
    case 'page':
      return <PageView doc={doc} />;
    case 'preview':
      // The item as the Citolab player shows it (ADR 0001).
      return <CitolabPreview doc={doc} />;
    case 'scoring':
      return <ScoringView doc={doc} />;
    case 'test': // ---- 8 test ----
      return <TestTab doc={doc} />;
    case 'shared': // ---- 9 shared ----
      return <SharedSheet />;
    case 'sharedText': // ---- 9 shared (ux P1-2) ----
      return <SharedTextView doc={doc} />;
    case 'package': // ---- 10 package ----
      return <PackageList />;
    default:
      return <OtherViews doc={doc} />;
  }
}
