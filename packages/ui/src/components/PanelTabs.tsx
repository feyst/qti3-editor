import type { ReactNode } from 'react';
import { Tab, TabList, TabPanel, Tabs } from 'react-aria-components';

export interface PanelTabDef {
  readonly id: string;
  readonly label: string;
  readonly content: ReactNode;
}

/** Tabs of the properties panel (React Aria: arrow keys move and select). */
export function PanelTabs({
  label,
  tabs,
  selectedId,
  onSelect,
}: {
  label: string;
  tabs: readonly PanelTabDef[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <Tabs
      className="qe-tabs"
      selectedKey={selectedId}
      onSelectionChange={(key) => {
        onSelect(String(key));
      }}
    >
      <TabList aria-label={label} className="qe-tablist">
        {tabs.map((tab) => (
          <Tab key={tab.id} id={tab.id} className="qe-tab" data-tab-id={tab.id}>
            {tab.label}
          </Tab>
        ))}
      </TabList>
      {tabs.map((tab) => (
        <TabPanel key={tab.id} id={tab.id} className="qe-tabpanel">
          {tab.content}
        </TabPanel>
      ))}
    </Tabs>
  );
}
