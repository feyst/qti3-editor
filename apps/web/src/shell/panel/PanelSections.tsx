import { PropertySection } from '@qti3-editor/ui';
import { Children, Fragment, type ReactNode } from 'react';
import { editorT } from '../editorTexts';
import {
  isEmptyContent,
  SECTION_DEFAULT_OPEN,
  SECTION_IDS,
  SECTION_TITLE_KEY,
  type PanelSections,
  type SectionId,
} from './sections';

/**
 * The one way every kind draws the tab Selection: the sections in the fixed order of
 * properties-opbouw.md section 2. A kind does not order anything itself.
 */
export function SectionSet({ panel }: { panel: PanelSections }) {
  return (
    <>
      {panel.legacy}
      {SECTION_IDS.map((id) => {
        const content = panel.sections[id];
        if (content === undefined || isEmptyContent(content)) return null;
        if (id === 'part' && panel.usePartTitle) {
          return (
            <ChosenPart key={id} usePartTitle={panel.usePartTitle} panel={panel}>
              {content}
            </ChosenPart>
          );
        }
        const title =
          id === 'part' && panel.partTitle ? panel.partTitle : editorT(SECTION_TITLE_KEY[id]);
        return (
          <Section key={id} id={id} title={title} panel={panel}>
            {content}
          </Section>
        );
      })}
    </>
  );
}

function Section({
  id,
  title,
  panel,
  children,
}: {
  id: SectionId;
  title: string;
  panel: PanelSections;
  children: ReactNode;
}) {
  return (
    <PropertySection
      sectionId={id}
      title={title}
      defaultOpen={SECTION_DEFAULT_OPEN[id]}
      changed={panel.changed?.[id] === true}
      changedLabel={editorT('props.sec.changed')}
    >
      {Children.toArray(children).map((child, i) => (
        <Fragment key={i}>{child}</Fragment>
      ))}
    </PropertySection>
  );
}

/** Selected part for a part chosen on the picture: named after it, and gone when none is chosen. */
function ChosenPart({
  usePartTitle,
  panel,
  children,
}: {
  usePartTitle: () => string | null;
  panel: PanelSections;
  children: ReactNode;
}) {
  const title = usePartTitle();
  if (title === null) return null;
  return (
    <Section id="part" title={title} panel={panel}>
      {children}
    </Section>
  );
}

export interface PathStep {
  label: string;
  /** Selects the parent; the top of the path (the item text) cannot be selected. */
  onSelect?: () => void;
}

/**
 * The head of the tab: the name of the kind, as the frame on the sheet names it, and under it the
 * path to its parents (clickable).
 */
export function KindHeader({ name, path }: { name: string; path: PathStep[] }): ReactNode {
  return (
    <>
      <h3 className="qe-kind qe-kind-title" data-kind-title>
        {name}
      </h3>
      {path.length > 0 ? (
        <nav className="qe-kind-path" aria-label={editorT('props.pathLabel')} data-kind-path>
          {path.map((step, i) => (
            <Fragment key={`${String(i)}-${step.label}`}>
              {i > 0 ? <span aria-hidden="true">›</span> : null}
              {step.onSelect ? (
                <button type="button" onClick={step.onSelect}>
                  {step.label}
                </button>
              ) : (
                <span>{step.label}</span>
              )}
            </Fragment>
          ))}
        </nav>
      ) : null}
    </>
  );
}

/** The five sections of the tab Accessibility, always in this order (properties-opbouw.md T1). */
export const A11Y_SECTIONS = [
  'description',
  'alternatives',
  'speech',
  'glossary',
  'screenReader',
] as const;
export type A11ySectionId = (typeof A11Y_SECTIONS)[number];

const A11Y_TITLE: Record<A11ySectionId, string> = {
  description: 'a11y.tab.description',
  alternatives: 'a11y.tab.alternatives',
  speech: 'a11y.tab.speech',
  glossary: 'a11y.tab.glossary',
  screenReader: 'a11y.tab.screenReader',
};

/**
 * Every object gets the same five sections. A section with nothing in it says in one sentence
 * what it can hold; it is never left out and never points to another tab.
 */
export function A11ySectionSet({ sections }: { sections: Record<A11ySectionId, ReactNode> }) {
  return (
    <>
      {A11Y_SECTIONS.map((id) => (
        <PropertySection
          key={id}
          sectionId={`a11y-${id}`}
          title={editorT(A11Y_TITLE[id])}
          defaultOpen
        >
          {sections[id]}
        </PropertySection>
      ))}
    </>
  );
}
