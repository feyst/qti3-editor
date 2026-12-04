# frontend-a11y-catalog

**Opdracht**: catalogus per stuk inhoud (glossary, vertalingen, alinea-alternatieven), Shift+F10-ingangen,
Properties › Accessibility › Alternatives en companion materials ("With this question the student may use:
[+ Tool]") van ADR 0043, variant B. Zie `docs/besluiten/0043-toegankelijkheid-editor.md`,
`docs/ontwerpen/07-toegankelijkheid/{spec-brief,variant-b/kaart.md}`.

**Klaar** (getest: `packages/editor/test/a11y/{catalog,companion}.test.ts`, `apps/web/src/shell/a11y/Catalog.test.tsx`)
- Engine `packages/editor/src/a11y/`: `catalog.ts` (model, upsertCard/removeCard/removeCatalog, ids, 15 supports + `ext:`,
  CAT-02-controle), `catalogBody.ts` (woord/blok-doelen, `data-catalog-idref` op `span_attrs`-mark of blok,
  andere plekken van hetzelfde woord), `catalogMenu.ts` (Shift+F10), `catalogTexts.ts`, `companion.ts`
  (calculator/rule/protractor/digital/physical, volgorde, lossless), `catalogApi.ts` (barrel, geëxporteerd uit `src/index.ts`).
- App `apps/web/src/shell/a11y/`: `CatalogDialog.tsx` (alternatief / glossary / vertalen, bewerken + verwijderen in dezelfde
  dialoog), `CatalogSection.tsx`, `MaterialsLine.tsx` + `MaterialsDialog.tsx`, `LangPicker.tsx`, `catalogActions.ts`,
  `useCatalogHost.ts`, `catalogControls.ts` (control-id's), `catalogTexts.ts`, `a11y.css`.
- Gedeelde bestanden: kleine toevoegingen in `controls.ts` (`...CATALOG_CONTROLS`, `a11y.`-prefix in `controlLabel`),
  `editorTexts.ts`, `PageDialogs.tsx` (kind `catalog`), `PageView.tsx` (`<MaterialsLine>`), `view/types.ts` (DialogRequest `catalog`),
  `src/index.ts`.

**Signatuur voor speech en check** (`@qti3-editor/editor`):
- `spokenCardOf(item: ItemDocument, catalogId: string | null | undefined): { text: string; lang: string } | null`
- `setSpokenCard(item: ItemDocument, catalogId: string, text: string, lang = ''): { item: ItemDocument; catalogGone: boolean }`
  (lege tekst verwijdert de kaart; `catalogGone`: haal dan ook `data-catalog-idref` weg, bijv. met `unlinkCatalog(view, id)`).
- `uniqueCatalogId(item, preferred)`, `readCatalogs(item)`, `catalogOf(item, id)`, `upsertCard`, `removeCard`, `cardOf`.
- Gebruik in een `editItem`-callback (daar is het item het huidige, met body), en zet de verwijzing op de inhoud pas daarna.

**Bezig**: niets.

**Niet gedaan**: tabel "Alternatives in this item" met filter (stap 5); Simulate PNP (`Simulate*.tsx`, vraag van frontend-overig, `readAs` staat in `packages/qti-model/src/read-as.ts`);
catalog buiten het item (stimulus, feedback, PCI); vrije `data-*` bewerken op entries; meer bestanden op één kaart.

**Volgende stap**: Simulate PNP bouwen op `readAs` (kaart.md, tabel Simulate PNP) en de tabel; haak voor kaart `spoken`: `spokenCardOf`.
e2e: `apps/web/e2e/catalog.spec.ts` (Chromium + WebKit groen, axe licht/donker/forced colors).
Bekende beperkingen: antwoorden en prompt van een interactie staan in de `xml`-attr van een atoom, niet in de PM-tekst, dus glossary
werkt daar niet; geen pakketbestandenlijst in de shell (bestand = pad + type uit extensie); undo van item (catalog) en body (verwijzing) zijn twee stappen.
