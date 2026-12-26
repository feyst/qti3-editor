import type {} from './i18n/i18next';
export {
  createI18n,
  isolateArrowValues,
  LANGUAGE_CATALOG,
  languageInfo,
  PSEUDO_LONG,
  PSEUDO_RTL,
  offeredLanguages,
  resolveLanguage,
  resources,
  SOURCE_LANGUAGE,
  type LanguageInfo,
} from './i18n';
export { WelcomeScreen } from './WelcomeScreen';

export * from './keys/keys';
export { inlineKey, isRtl, startX } from './keys/direction';
export { DirectionProvider } from './DirectionProvider';
export * from './keys/keymap';
export { assertKeymapValid, findViolations, checkBinding, type Violation } from './keys/forbidden';
export { useShortcuts } from './keys/useShortcuts';

export {
  CommandRegistry,
  type CommandDef,
  type CommandHandler,
  type CommandState,
} from './commands/registry';
export {
  SearchIndex,
  scoreHit,
  type SearchHit,
  type SearchSource,
  type SearchHitKind,
} from './commands/search';

export { RegionManager, type Region } from './focus/regions';
export { CursorMemory, readCursor, placeCursor, type CursorPosition } from './focus/cursorMemory';
export { captureFocus, focusFallback, installFocusGuard, setFocusFallback } from './focus/restore';
export { firstTabbable, focusElement, isFocusable, isVisible } from './focus/focusUtils';

export {
  createShellServices,
  ShellServicesProvider,
  useCommandVersion,
  useRegion,
  useShellServices,
  type ShellServices,
} from './services';

export * from './components/Icons';
export {
  MenuBar,
  type MenuBarHandle,
  type MenuBarProps,
  type MenuDef,
  type MenuItemNode,
  type MenuNode,
  type MenuSeparatorNode,
  type MenuSubmenuNode,
} from './components/MenuBar';
export {
  ContextGroup,
  ToolBar,
  ToolButton,
  ToolMenuButton,
  ToolSeparator,
  type ToolButtonProps,
  type ToolMenuItem,
} from './components/Toolbar';
export { PointMenu, type PointMenuItem } from './components/PointMenu';
export {
  OverflowToolbar,
  type OverflowButtonEntry,
  type OverflowChoiceEntry,
  type OverflowEntry,
} from './components/OverflowToolbar';
export { fitEntries, neededWidth, type FitEntry, type FitSizes } from './components/overflow';
export {
  TreeView,
  TREE_ROW_HEIGHT,
  type TreeRow,
  type TreeViewHandle,
} from './components/TreeView';
export { PanelTabs, type PanelTabDef } from './components/PanelTabs';
export { DocumentTabs, type DocumentTab } from './components/DocumentTabs';
export {
  PanelHeader,
  PropertyRow,
  PropertySection,
  resetSectionState,
  type FieldA11y,
} from './components/Panel';
export { ProblemCounter, StatusBar, StatusSegment } from './components/StatusBar';
export { ProblemsList, type ProblemRow, type Severity } from './components/ProblemsList';
export {
  orderDialogButtons,
  ShellDialog,
  type DialogButton,
  type DialogButtonRole,
} from './components/Dialog';
export { CommandSearch, type CommandSearchHandle } from './components/CommandSearch';
export { InfoBar } from './components/InfoBar';
export { Splitter } from './components/Splitter';
export { IconButton } from './components/IconButton';
