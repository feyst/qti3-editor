import { PropertySection } from '@qti3-editor/ui';
import { Fragment, type ReactNode } from 'react';
import { editorT } from '../editorTexts';

/**
 * The sections of a view that does not use the sections of a question (a test, a shared text, a
 * package): the ids in their fixed order, the title of each, and what each holds. A section
 * without content is not drawn, and the open or closed state is kept per section like everywhere
 * else (properties-opbouw.md section 1).
 */
export interface NamedSections<Id extends string> {
  /** Prefix of the `sectionId`s, so a state of "more" in a test is not the one of a package. */
  prefix: string;
  order: readonly Id[];
  title: (id: Id) => string;
  /** Sections that start closed. */
  closed?: readonly Id[];
  /** Sections that start closed unless they hold something the author set (then "changed" shows). */
  calm?: readonly Id[];
}

export function createSlots<Id extends string>(): {
  put: (id: Id, node: ReactNode) => void;
  slots: Partial<Record<Id, ReactNode[]>>;
} {
  const slots: Partial<Record<Id, ReactNode[]>> = {};
  const put = (id: Id, node: ReactNode) => {
    (slots[id] ??= []).push(node);
  };
  return { put, slots };
}

export function NamedSectionSet<Id extends string>({
  spec,
  slots,
  changed,
}: {
  spec: NamedSections<Id>;
  slots: Partial<Record<Id, ReactNode[]>>;
  /** Sections with a value that is not the starting one get the grey word "changed". */
  changed?: Partial<Record<Id, boolean>>;
}) {
  return (
    <>
      {spec.order.map((id) => {
        const content = slots[id];
        if (!content || content.length === 0) return null;
        return (
          <PropertySection
            key={id}
            sectionId={`${spec.prefix}-${id}`}
            title={spec.title(id)}
            defaultOpen={
              !spec.closed?.includes(id) &&
              !(spec.calm?.includes(id) === true && changed?.[id] !== true)
            }
            changed={changed?.[id] === true}
            changedLabel={editorT('props.sec.changed')}
          >
            {content.map((node, i) => (
              <Fragment key={i}>{node}</Fragment>
            ))}
          </PropertySection>
        );
      })}
    </>
  );
}
