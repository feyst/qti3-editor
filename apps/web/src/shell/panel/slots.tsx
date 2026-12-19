import { createContext, useContext, type ComponentType, type ReactNode } from 'react';
import type { PanelSections, SectionId } from './sections';

const SlotContext = createContext<SectionId | null>(null);

/**
 * One part of the Properties of a kind that is drawn as a whole component: its content is shown
 * only in section `id` of the fixed sections (properties-opbouw.md section 2). The component is
 * drawn once per section, so it keeps its hooks and its data in one place.
 */
export function Slot({ id, children }: { id: SectionId; children: ReactNode }) {
  return useContext(SlotContext) === id ? children : null;
}

/**
 * The sections of a kind whose Properties component marks its parts with {@link Slot}. `ids` are
 * the sections that have content for this kind and selection: a section is drawn only when it is
 * named here, so an empty heading never shows.
 */
export function slotted<P extends object>(
  Component: ComponentType<P>,
  props: P,
  ids: readonly (SectionId | false | null | undefined)[],
  extra: Omit<PanelSections, 'sections'> = {},
): PanelSections {
  const sections: PanelSections['sections'] = {};
  for (const id of ids) {
    if (!id) continue;
    sections[id] = (
      <SlotContext.Provider value={id}>
        <Component {...props} />
      </SlotContext.Provider>
    );
  }
  return { ...extra, sections };
}
