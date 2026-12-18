# frontend-properties

**Opdracht**: stappen 1 tot en met 3 van `docs/specs/properties-opbouw.md` bouwen (besluit op main `de183c3`): één panelvorm voor alle soorten, lijsten met Add/Delete en meldingen, tab Accessibility en bovenbalk.

**Klaar** (cumulatief stap 1-3 op `eb19f5f`; levering `.git/lead-patches/frontend-properties-stap3.patch`):
- Stap 1: `apps/web/src/shell/panel/` (`sections.ts`, `PanelSections.tsx`, `kind.ts`, `texts.ts`, tests). Meerkeuze, volgorde en alinea zijn omgezet; rest komt als `legacy` terug tot de eigenaren verhuizen (stap 4, 26 `it.todo` in `sections.test.tsx`).
- Stap 2: `panel/lists.tsx` (`List`, `ListRow`, `AddButton`, `DeleteButton`), toegepast in alle lijsten van Properties.
- Stap 3: tab Accessibility met vijf vaste secties (`A11ySectionSet`); Item-tab sectie "Accessibility and tools" (`a11y/ToolsSection.tsx`); regel met hulpmiddelen boven het blad weg; "Simulate PNP" naar de voorbeeldinstellingen (`preview/SittingProperties.tsx`); Read aloud-balk sluit met Esc.
- Herstel na de herstart van 18-12: knop "Preview with student needs…" (`a11y/SimulateButton.tsx`) is nu `qe-btn` (24 px, WCAG 2.5.8); `template.spec` en `own-attributes.spec` openen eerst More (`openMore`); knop "Add data attribute" via control-id `page.attr.data-add`.
- Tests: volledige Chromium-suite (475) groen met `--workers=1`, de acht rode specs daarna opnieuw groen; vitest apps/web, typecheck, eslint, prettier schoon. WebKit niet opnieuw gedraaid na het herstel.

**Bezig**: T4 af op `4d353da` (patch `.git/lead-patches/frontend-properties-t4.patch`): Shift+F10 Accessibility en Format > Screen-reader label gaan naar de tab Accessibility met focus op de eerste sectie; Item > Accessibility… naar de Item-tab, sectie "Accessibility and tools". Wacht op landing.

**Gewijzigd bij herbasering**: `MarkAttributes` staat als `legacy` in het panel; de Attributes-tabel van custom interaction (ForeignAttributesTable) is van main overgenomen zonder Delete-melding (niet omgezet); woordenlijst-namen "Student needs" en "Preview with student needs" van main overgenomen; item.topHeading-rij in General; e2e-specs bijgewerkt (aria-* nu in tab Accessibility, Attributes in More, sectie "Correct answer and points").

**Volgende stap**:
- T4 is gebouwd (zie Bezig); de menu's hadden al geen "later" meer.
- Stap 4: overige soorten verhuizen naar `SECTION_PANELS` (eigenaren); test/gedeelde tekst/pakket-weergaven krijgen de drie tabs (`props.tabs.test` en `props.tabs.sharedText` staan klaar).
- Speech-sectie gebruikt nog de bestaande dialogen (geen "Add pronunciation…"-lijst).
- Lijsten in dialogen, `a11y/CatalogData.tsx`, ModalFeedbackPanel en testlijsten buiten Properties nog niet op Add/Delete-primitieven.
