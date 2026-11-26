import {
  PanelHeader,
  PanelTabs,
  PropertyRow,
  PropertySection,
  type FieldA11y,
} from '@qti3-editor/ui';
import { useTranslation } from 'react-i18next';
import { CONTROLS, qtiName, type ControlId } from './controls';
import { useShell, useShellState } from './context';
import { ResultPanel } from './PreviewView';
import { STRUCTURE_NODES } from './structure';
import { activeDoc, type Doc, type ItemAttributes, type PropsTab } from './store';

export const LANGUAGES = ['en-GB', 'en-US', 'nl', 'de', 'fr'] as const;
const LANGUAGE_KEY = {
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
  const { store } = useShell();
  const preview = doc?.view === 'preview';
  const title = preview ? t('result.title') : t('props.tabs.properties');

  return (
    <>
      <PanelHeader title={title} />
      {doc === null ? (
        <p className="qe-empty">{t('package.empty')}</p>
      ) : preview ? (
        <div className="qe-side-body">
          <ResultPanel doc={doc} />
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
              content: <p className="qe-empty">{t('props.accessibility.empty')}</p>,
            },
          ]}
        />
      )}
    </>
  );
}

function useQtiNames() {
  return useShellState((s) => s.showQtiNames);
}

/** Item attributes (`qti-assessment-item`): title, label, language, adaptive, time-dependent, tool. */
export function ItemProperties({ doc }: { doc: Doc }) {
  const { t } = useTranslation();
  const { store } = useShell();
  const show = useQtiNames();
  const set = <K extends keyof ItemAttributes>(key: K, value: ItemAttributes[K]) => {
    store.getState().update(
      doc.id,
      (d) => {
        d.attrs[key] = value;
      },
      `attr-${key}`,
    );
  };
  const titleEmpty = doc.attrs.title.trim() === '' && doc.touched['title'];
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
  return (
    <>
      <p className="qe-breadcrumb">{t('props.section.itemAttributes')}</p>
      <PropertySection title={t('props.section.general')} count={4}>
        {row(
          'item.title',
          t('props.item.title'),
          (f) => (
            <input
              {...f}
              type="text"
              className="qe-input"
              value={doc.attrs.title}
              onChange={(e) => {
                set('title', e.target.value);
              }}
              onBlur={() => {
                if (!doc.touched['title'])
                  store.getState().update(doc.id, (d) => {
                    d.touched['title'] = true;
                  });
              }}
            />
          ),
          titleEmpty
            ? { error: t('props.item.titleRequired') }
            : { hint: t('props.item.titleHint') },
        )}
        {row('item.label', t('props.item.label'), (f) => (
          <input
            {...f}
            type="text"
            className="qe-input"
            value={doc.attrs.label}
            onChange={(e) => {
              set('label', e.target.value);
            }}
          />
        ))}
        {row('item.language', t('props.item.language'), (f) => (
          <select
            {...f}
            className="qe-input"
            value={doc.attrs['xml:lang']}
            onChange={(e) => {
              set('xml:lang', e.target.value);
            }}
          >
            {LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {t(LANGUAGE_KEY[l])}
              </option>
            ))}
          </select>
        ))}
        {row('item.adaptive', t('props.item.adaptive'), (f) => (
          <input
            {...f}
            type="checkbox"
            className="qe-checkbox"
            checked={doc.attrs.adaptive}
            onChange={(e) => {
              set('adaptive', e.target.checked);
            }}
          />
        ))}
      </PropertySection>
      <PropertySection title={t('props.section.moreOptions')} count={3} defaultOpen={false}>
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
      </PropertySection>
    </>
  );
}

/** Properties of the selected object: a multiple choice question, an answer, or a Structure node. */
export function SelectionProperties({ doc }: { doc: Doc }) {
  const { t } = useTranslation();
  const { store } = useShell();
  const show = useQtiNames();
  const q = doc.question;
  const sel = doc.selection;

  if (sel.kind === 'structure') {
    const node = STRUCTURE_NODES.find((n) => n.id === sel.node);
    return (
      <>
        <p className="qe-breadcrumb">{node ? t(node.labelKey) : ''}</p>
        <p className="qe-empty">{t('props.notBuilt')}</p>
      </>
    );
  }
  if (!q || (sel.kind !== 'question' && sel.kind !== 'answer')) {
    return <p className="qe-empty">{t('props.nothing')}</p>;
  }
  const setQ = (fn: (q: NonNullable<Doc['question']>) => void, key: string) => {
    store.getState().update(
      doc.id,
      (d) => {
        if (d.question) fn(d.question);
      },
      key,
    );
  };
  return (
    <>
      <p className="qe-breadcrumb">{t('context.multipleChoice')}</p>
      <PropertySection title={t('props.section.scoring')} count={1}>
        <PropertyRow
          controlId="choice.correctAnswer"
          label={t('props.choice.correctAnswer')}
          qtiName={qtiName('choice.correctAnswer')}
          showQtiName={show}
        >
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={q.correctId ?? ''}
              onChange={(e) => {
                setQ((x) => {
                  x.correctId = e.target.value === '' ? null : e.target.value;
                }, 'correct-answer');
              }}
            >
              <option value="">{t('props.choice.noCorrect')}</option>
              {q.answers.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.text ? `${a.id}. ${a.text}` : t('doc.answerLabel', { letter: a.id })}
                </option>
              ))}
            </select>
          )}
        </PropertyRow>
      </PropertySection>
      <PropertySection title={t('props.section.general')} count={3}>
        <PropertyRow
          controlId="choice.maxChoices"
          label={t('props.choice.maxChoices')}
          qtiName={qtiName('choice.maxChoices')}
          showQtiName={show}
          hint={t('props.choice.maxChoicesHint')}
        >
          {(f) => (
            <input
              {...f}
              type="number"
              min={0}
              className="qe-input"
              value={q.maxChoices}
              onChange={(e) => {
                setQ((x) => {
                  x.maxChoices = Math.max(0, Number.parseInt(e.target.value || '0', 10));
                }, 'max-choices');
              }}
            />
          )}
        </PropertyRow>
        <PropertyRow
          controlId="choice.minChoices"
          label={t('props.choice.minChoices')}
          qtiName={qtiName('choice.minChoices')}
          showQtiName={show}
        >
          {(f) => (
            <input
              {...f}
              type="number"
              min={0}
              className="qe-input"
              value={q.minChoices}
              onChange={(e) => {
                setQ((x) => {
                  x.minChoices = Math.max(0, Number.parseInt(e.target.value || '0', 10));
                }, 'min-choices');
              }}
            />
          )}
        </PropertyRow>
        <PropertyRow
          controlId="choice.shuffle"
          label={t('props.choice.shuffle')}
          qtiName={qtiName('choice.shuffle')}
          showQtiName={show}
        >
          {(f) => (
            <input
              {...f}
              type="checkbox"
              className="qe-checkbox"
              checked={q.shuffle}
              onChange={(e) => {
                setQ((x) => {
                  x.shuffle = e.target.checked;
                }, 'shuffle');
              }}
            />
          )}
        </PropertyRow>
      </PropertySection>
    </>
  );
}

export const ALL_CONTROL_IDS = Object.keys(CONTROLS) as ControlId[];
