import { StructureProperties } from './StructureProperties';
import { PanelHeader, PanelTabs, PropertyRow, type FieldA11y } from '@qti3-editor/ui';
import {
  hasHintButton,
  headingShift,
  retrySetting,
  setAdaptiveOnButtons,
  setRetry,
} from '@qti3-editor/editor';
import { useTranslation } from 'react-i18next';
import { CONTROLS, qtiName, type ControlId } from './controls';
import { editorT } from './editorTexts';
import { languageTagName } from './contentLanguage';
import { useShell, useShellState } from './context';
import { PageAccessibility, PageProperties } from './PageProperties';
import { KindHeader, SectionSet } from './panel/PanelSections';
import { ToolsSection } from './a11y/ToolsSection';
import { SittingProperties } from './preview/SittingProperties';
import { useTestStore } from './test/state';
import { pt } from './preview/texts';
import { activeDoc, emptyAttrs, type Doc, type ItemAttributes, type PropsTab } from './store';
import { TestProperties, TestWhole } from './test/TestProperties'; // ---- 8 test ----
import { SheetProperties } from './shared/SheetProperties'; // ---- 9 shared ----
import { FlowFileProperties } from './shared/FlowFileProperties'; // ---- 9 shared (ux P1-2) ----
import { useIsIncludedFile } from './shared/includedFile';
import { PackageProperties, PackageWhole } from './package/PackageProperties'; // ---- 10 package ----
import { readStylesheets } from '@qti3-editor/qti-model';
import { StylesheetsSection } from './stylesheets/StylesheetsSection';
import { PartsOverview } from './a11y/PartsOverview';
import { ItemAttributeSections } from './attributes/ItemAttributes';
import { HeadProperties } from './shared/HeadProperties'; // ---- 9 shared ----
import { useHeadStore } from './shared/headState';
import { TryAgainSetting } from './TryAgainSetting';

export const LANGUAGES = ['en-GB', 'en-US', 'nl', 'de', 'fr'] as const;
export const LANGUAGE_KEY = {
  'en-GB': 'props.languageOption.enGB',
  'en-US': 'props.languageOption.enUS',
  nl: 'props.languageOption.nl',
  de: 'props.languageOption.de',
  fr: 'props.languageOption.fr',
} as const;

/** Right panel: follows the selection (Properties), item attributes (Item), Accessibility. */
export function PropertiesPanel() {
  const { t } = useTranslation();
  const doc = useShellState((s) => activeDoc(s));
  const tab = useShellState((s) => s.propsTab);
  const includedFile = useIsIncludedFile(doc);
  const { store } = useShell();
  const preview = doc?.view === 'preview';
  // ---- 8 test ---- in the preview of a test the panel holds its Preview settings too
  const testPreview = useTestStore((s) =>
    doc ? (s.docs[doc.id]?.preview ?? null) !== null : false,
  );
  const title =
    preview || (doc?.view === 'test' && testPreview)
      ? pt('props.title')
      : t('props.tabs.properties');

  return (
    <>
      <PanelHeader title={title} />
      {doc === null ? (
        <p className="qe-empty">{t('package.empty')}</p>
      ) : doc.view === 'package' ? ( // ---- 10 package ----
        <WholeTabs
          label={t('props.tabs.package')}
          selection={<PackageProperties />}
          whole={<PackageWhole />}
          accessibility={<PartsOverview scope={null} kindName={t('props.tabs.package')} />}
        />
      ) : doc.view === 'shared' ? ( // ---- 9 shared ----
        <div className="qe-side-body">
          <SheetProperties />
        </div>
      ) : doc.view === 'sharedText' ? ( // ---- 9 shared (ux P1-2) ----
        <WholeTabs
          label={t(includedFile ? 'props.tabs.includedFile' : 'props.tabs.sharedText')}
          selection={<SelectionProperties doc={doc} />}
          whole={<FlowFileProperties path={doc.id} />}
          accessibility={<PageAccessibility doc={doc} />}
        />
      ) : doc.view === 'test' && testPreview ? ( // the preview of a test: Preview settings only
        <div className="qe-side-body">
          <TestProperties doc={doc} />
        </div>
      ) : doc.view === 'test' ? ( // ---- 8 test ----
        <WholeTabs
          label={t('props.tabs.test')}
          selection={<TestProperties doc={doc} />}
          whole={<TestWhole doc={doc} />}
          accessibility={<PartsOverview scope={doc.id} kindName={t('props.tabs.test')} />}
        />
      ) : preview ? (
        <div className="qe-side-body">
          <SittingProperties doc={doc} />
        </div>
      ) : (
        <PanelTabs
          label={t('regions.properties')}
          selectedId={tab}
          onSelect={(id) => {
            store.getState().set({ propsTab: id as PropsTab });
          }}
          tabs={[
            {
              id: 'properties',
              label: t('props.tabs.properties'),
              content: <SelectionProperties doc={doc} />,
            },
            { id: 'item', label: t('props.tabs.item'), content: <ItemProperties doc={doc} /> },
            {
              id: 'accessibility',
              label: t('props.tabs.accessibility'),
              content: <PageAccessibility doc={doc} />,
            },
          ]}
        />
      )}
    </>
  );
}

/**
 * The three tabs of a test, a shared text and a package (properties-opbouw section 4): Selection is
 * what is chosen in the outline, the text or the list, the second tab is the whole, and
 * Accessibility is that of the chosen part (shared text) or an overview of the parts (test, package).
 */
function WholeTabs({
  label,
  selection,
  whole,
  accessibility,
}: {
  label: string;
  selection: React.ReactNode;
  whole: React.ReactNode;
  accessibility: React.ReactNode;
}) {
  const { t } = useTranslation();
  const tab = useShellState((s) => s.propsTab);
  const { store } = useShell();
  return (
    <PanelTabs
      label={t('regions.properties')}
      selectedId={tab}
      onSelect={(id) => {
        store.getState().set({ propsTab: id as PropsTab });
      }}
      tabs={[
        { id: 'properties', label: t('props.tabs.properties'), content: selection },
        { id: 'item', label, content: whole },
        { id: 'accessibility', label: t('props.tabs.accessibility'), content: accessibility },
      ]}
    />
  );
}

function useQtiNames() {
  return useShellState((s) => s.showQtiNames);
}

/** Item attributes (`qti-assessment-item`): title, label, language, adaptive, time-dependent, tool. */
export function ItemProperties({ doc }: { doc: Doc }) {
  const { t } = useTranslation();
  const { store, controller } = useShell();
  const show = useQtiNames();
  const item = controller.page.currentItem(doc.id);
  const set = <K extends keyof ItemAttributes>(key: K, value: ItemAttributes[K]) => {
    controller.setAttrs(doc.id, { [key]: value }, `attr-${key}`);
  };
  const row = (
    id: ControlId,
    label: string,
    children: (f: FieldA11y) => React.ReactNode,
    extra?: { hint?: string; error?: string },
  ) => (
    <PropertyRow
      controlId={id}
      label={label}
      qtiName={qtiName(id)}
      showQtiName={show}
      {...(extra?.hint ? { hint: extra.hint } : {})}
      {...(extra?.error ? { error: extra.error } : {})}
    >
      {children}
    </PropertyRow>
  );
  const general = (
    <>
      {row(
        'item.title',
        t('props.item.title'),
        (f) => (
          <input
            {...f}
            type="text"
            className="qe-input"
            value={doc.attrs.title}
            // Empty: the tab and the package list name the item by its first line; so does this field.
            placeholder={controller.itemNameOf(doc.id) ?? t('doc.untitledItem')}
            onChange={(e) => {
              set('title', e.target.value);
            }}
          />
        ),
        { hint: t('props.item.titleHint') },
      )}
      {row('item.language', t('props.item.language'), (f) => (
        <select
          {...f}
          className="qe-input"
          value={doc.attrs['xml:lang']}
          onChange={(e) => {
            set('xml:lang', e.target.value);
          }}
        >
          {doc.attrs['xml:lang'] === '' ? (
            <option value="">{editorT('page.a11y.languageNotSet')}</option>
          ) : null}
          {doc.attrs['xml:lang'] !== '' &&
          !(LANGUAGES as readonly string[]).includes(doc.attrs['xml:lang']) ? (
            <option value={doc.attrs['xml:lang']}>{languageTagName(doc.attrs['xml:lang'])}</option>
          ) : null}
          {LANGUAGES.map((l) => (
            <option key={l} value={l}>
              {t(LANGUAGE_KEY[l])}
            </option>
          ))}
        </select>
      ))}
      <TryAgainSetting doc={doc} />
    </>
  );
  const sheets = item ? readStylesheets(item.root) : [];
  const stylesheets = (
    <StylesheetsSection
      owner="item"
      sheets={sheets}
      onSave={() => undefined}
      onEdit={() => {
        store.getState().setDialog({ kind: 'itemStylesheets', docId: doc.id });
      }}
    />
  );
  const more = (
    <>
      {row(
        'item.label',
        t('props.item.label'),
        (f) => (
          <input
            {...f}
            type="text"
            className="qe-input"
            value={doc.attrs.label}
            onChange={(e) => {
              set('label', e.target.value);
            }}
          />
        ),
        { hint: t('props.item.labelHint') },
      )}
      {row(
        'item.topHeading',
        editorT('page.props.topHeading'),
        (f) => (
          <select
            {...f}
            className="qe-input"
            value={String(doc.topHeading)}
            onChange={(e) => {
              const level = e.target.value === '1' ? 1 : 2;
              headingShift.value = level - 1;
              store.getState().update(
                doc.id,
                (d) => {
                  d.topHeading = level;
                },
                'top-heading',
              );
            }}
          >
            <option value="2">{editorT('page.props.topHeading.h2')}</option>
            <option value="1">{editorT('page.props.topHeading.h1')}</option>
          </select>
        ),
        { hint: editorT('page.props.topHeading.hint') },
      )}
      {row(
        'item.adaptive',
        t('props.item.adaptive'),
        (f) => (
          <input
            {...f}
            type="checkbox"
            className="qe-checkbox"
            checked={doc.attrs.adaptive}
            onChange={(e) => {
              // ---- 3c endattempt ---- hint buttons decide it; they say it for the whole item
              const view = controller.page.editor(doc.id)?.view;
              // Try again needs an adaptive item: turning adaptive off turns it off (section 2c).
              if (!e.target.checked && item && retrySetting(item.root))
                controller.page.replaceItem(doc.id, (it) => setRetry(it, null), 'try-again');
              else if (view && hasHintButton(view.state.doc))
                setAdaptiveOnButtons(view, e.target.checked);
              else set('adaptive', e.target.checked);
            }}
          />
        ),
        { hint: t('props.item.adaptiveHint') },
      )}
      {row('item.timeDependent', t('props.item.timeDependent'), (f) => (
        <input
          {...f}
          type="checkbox"
          className="qe-checkbox"
          checked={doc.attrs['time-dependent']}
          onChange={(e) => {
            set('time-dependent', e.target.checked);
          }}
        />
      ))}
      {row('item.toolName', t('props.item.toolName'), (f) => (
        <input
          {...f}
          type="text"
          className="qe-input"
          value={doc.attrs['tool-name']}
          onChange={(e) => {
            set('tool-name', e.target.value);
          }}
        />
      ))}
      {row('item.toolVersion', t('props.item.toolVersion'), (f) => (
        <input
          {...f}
          type="text"
          className="qe-input"
          value={doc.attrs['tool-version']}
          onChange={(e) => {
            set('tool-version', e.target.value);
          }}
        />
      ))}
      <ItemAttributeSections doc={doc} />
      {sheets.length === 0 ? stylesheets : null}
    </>
  );
  return (
    <>
      <KindHeader name={t('props.tabs.item')} path={[]} />
      <SectionSet
        panel={{
          sections: { general, tools: <ToolsSection doc={doc} />, more },
          changed: {
            // Only what the author changed: the tool name and version the editor fills in itself
            // are the starting values, not a change.
            more:
              doc.attrs.label !== '' ||
              doc.topHeading !== 2 ||
              doc.attrs.adaptive ||
              doc.attrs['time-dependent'] ||
              doc.attrs['tool-name'] !== emptyAttrs()['tool-name'] ||
              doc.attrs['tool-version'] !== emptyAttrs()['tool-version'],
          },
        }}
      />
      {sheets.length > 0 ? stylesheets : null}
    </>
  );
}

/** Properties of what is selected: a Structure node, or the block or text on the page. */
export function SelectionProperties({ doc }: { doc: Doc }) {
  const { t } = useTranslation();
  const sel = doc.selection;
  // ---- 9 shared ---- a grey head of a shared text has the focus (ADR 0050 step 3b)
  const head = useHeadStore((s) => (s.selected?.docId === doc.id ? s.selected : null));

  // In the XML and Structure views the selection of the page is not shown, so its properties
  // are not either (user test #16): XML says where they are, Structure follows its own tree.
  if (doc.view === 'xml') return <p className="qe-empty">{t('props.inXml')}</p>;
  if (sel.kind === 'structure' || doc.view === 'structure')
    return <StructureProperties doc={doc} />;
  if (head && doc.view === 'page')
    return <HeadProperties doc={doc} refIdentifier={head.refIdentifier} />;
  return <PageProperties doc={doc} />;
}

export const ALL_CONTROL_IDS = Object.keys(CONTROLS) as ControlId[];
