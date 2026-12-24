# ADR 0071: PCI-modules afgeschermd in de preview

- Status: aanvaard
- Datum: 2026-12-24
- Eigenaar: architect (hoe de module draait); model-dev (welke pakketbestanden de player krijgt)
- Raakt: ADR 0032 punt 4 (PCI), ADR 0052 (preview), ADR 0004 (platformen), `packages/preview-citolab`, `apps/web/src/shell/CitolabPreview.tsx`, `apps/desktop/src-tauri`

## Context

Een PCI (`qti-portable-custom-interaction`, info§5.77) is code uit het pakket. Na "Run the module"
geeft de preview de modulebestanden van het pakket aan de Citolab-player (model-dev, B2). Citolab
9.6.2 zet de module in een `iframe` met `srcdoc` en zonder `sandbox`. Zo'n frame heeft dezelfde
origin als de app. De module kan daardoor:

- `localStorage` en IndexedDB van de app lezen en schrijven: herstelkopieën, recente bestanden en
  instellingen;
- via `parent` bij het document van de editor, en dus bij elke open toets;
- op desktop in principe bij de IPC van Tauri.

De communicatie tussen player en frame loopt al helemaal via `postMessage` met `"*"` en een check op
`event.source`. Het frame zelf heeft geen toegang tot de parent nodig.

Een `srcdoc`-document erft de CSP van de app. Op desktop staat `script-src 'self'`. Daardoor draait
het inline script van Citolab daar niet, en blijft de module op desktop uit.

Wat de specs hierover zeggen:

- **QTI.** De speler mag regels stellen aan wat een module laadt: "MAY apply security rules to the
  URLs" en "MAY refuse to load relative paths…" (impl§3.7.12.2, impl§3.7.12.4). Een PCI hoort in
  een eigen frame: "render each PCI in it's own iframe" (impl§3.8.2.2). Een sandbox en "geen
  netwerk" vallen daarbinnen.
- **CSP erft mee naar `srcdoc`.** "Documents loaded from local schemes will inherit a copy of the
  policies in the source document" (CSP3 §7.8, #security-inherit-csp). In HTML gaat het via de
  policy container: "create navigation params from a srcdoc resource" geeft in stap 6 "navigable's
  container document's policy container" door, en §7.1.7 ("determining navigation params policy
  container") zegt: "If responseURL is about:srcdoc: Assert: parentPolicyContainer is not null.
  Return a clone of parentPolicyContainer." De `sandbox` verandert daar niets aan: die raakt de
  origin en de sandboxvlaggen, niet de policy container. Een sandbox-frame met `srcdoc` erft de CSP
  dus wel. Zo zagen we het ook op desktop: in het `srcdoc`-frame draaide het inline script van
  Citolab niet, door de `script-src 'self'` van het app-venster.
- **Een CSP in het frame komt erbij, en vervangt niets.** Een `<meta>`-CSP is een extra policy, en
  een verzoek moet aan alle policies voldoen (CSP3 §8.1, §2.2). Het frame kan een geërfde CSP dus
  alleen strenger maken, niet ruimer. Op het web heeft de app geen eigen CSP, dus geldt alleen die
  van het frame. Op desktop is dit de reden dat `srcdoc` daar niet kan.
- **Het `csp`-attribuut op een `iframe`** staat in de draft "CSP: Embedded Enforcement" (§2.1),
  niet in HTML, en werkt alleen in Chromium. We bouwen er niet op.

## Opties

1. **Sandbox-iframe met een opaque origin.** `sandbox="allow-scripts"` zonder `allow-same-origin`,
   plus een eigen CSP in het frame. Geen hosting nodig, werkt in Chromium, WebKit en de drie
   webviews. Modulebestanden moeten dan `data:`-URL's zijn: een `blob:`-URL van de app laadt niet in
   een ander origin.
2. **Een aparte origin** (een tweede domein op web, een eigen URI-schema op desktop) met de CSP als
   header. Sterker gescheiden en los van de CSP van de app, maar het vraagt een tweede host voor de
   webversie. Het `srcdoc` van Citolab moet dan omgezet worden naar een `src`.
3. **Niets draaien.** Veilig, maar dan kan de docent een PCI nooit proberen.

## Besluit

Optie 1 voor web, nu. Op desktop blijft de module uit tot de tweede stap (zie onder).

- **Sandbox.** Het frame krijgt `sandbox="allow-scripts"` en verder niets: geen
  `allow-same-origin`, geen formulieren, pop-ups of navigatie van de app. Het attribuut staat er
  vóór het frame in het document komt, dus het eerste document is al afgeschermd.
- **CSP in het frame**, als eerste element van `<head>`:
  `default-src 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline' data:;
  img-src data:; font-src data:; media-src data:; connect-src 'none'; form-action 'none'`.
  Het frame kan niets ophalen, niet van internet en niet van de app. Het `<base href>` dat Citolab
  zet, wijst naar de app, maar ook dat valt onder `default-src 'none'`.
- **Modulebestanden als `data:`-URL.** CitolabPreview geeft de modulebestanden als
  `data:text/javascript`. Daarnaast laat de adapter alleen `data:`-adressen door (fail closed). De
  keuze welke bestanden meegaan, blijft bij model-dev (`PciOptions.file`: alleen pakketbestanden,
  alleen na "Run the module").
- **Bestanden naast de module.** Een module noemt andere scripts van het pakket relatief aan
  zichzelf (`define(['./lib/words'], …)`). RequireJS maakt daar een id van, relatief aan het id van
  de module (`lib/words`), en zoekt die op onder `paths` of anders onder `baseUrl`, dus bij de app.
  Daarom krijgt elk ander `.js`-bestand van het pakket een eigen `qti-interaction-module` in de
  kopie voor de player, met als id wat RequireJS vanuit de module vraagt (`moduleId`: de map van
  het id plus het pad vanaf de map van het modulebestand, `..` opgelost zoals RequireJS doet) en
  als pad weer een `data:`-URL (`PciOptions.scripts`). Een import map helpt hier niet: PCI-modules
  zijn AMD-modules (impl§3.7.12) en laden via RequireJS, niet via `import`.
- **Hoe met Citolab.** Citolab heeft geen optie voor een sandbox. `packages/preview-citolab`
  omwikkelt daarom de twee openbare methoden van het element, één keer per pagina:
  - `createIframe`: zet `sandbox` op het frame vlak voordat Citolab het invoegt;
  - `generateIframeContent`: zet de CSP in de `<head>`.

  Ontbreekt een van beide methoden (een nieuwe Citolab-versie), dan draait de module niet en ziet
  de docent de gewone melding. Die controle zit in de adapter en in een unittest, zodat een
  Citolab-update hier rood wordt in plaats van stil onveilig. Bij Citolab vragen we een optie
  voor `sandbox` aan (externe melding, via de lead); daarna kan het omwikkelen weg.
- **Desktop (stap 2, gebouwd).** De CSP van het app-venster ruimer maken voor inline scripts kan
  niet: dat venster heeft IPC. Een `srcdoc`-frame erft die CSP wel, dus daar draait de speler
  niet. Daarom laadt het frame op desktop een pagina van een eigen URI-schema: `qti-pci://localhost/`
  (op Windows `http://qti-pci.localhost/`), `apps/desktop/src-tauri/src/pci_frame.rs`.
  - Het schema serveert één vaste pagina, met de CSP hierboven als header (en `nosniff`,
    `no-store`). Elk ander pad geeft 404. Pakketbestanden komen er nooit langs.
  - Die pagina vraagt de app om het document van de speler (`postMessage`, alleen van `parent`,
    één keer), schrijft het met `document.open/write/close` en meldt dat. Pas dan hoort Citolab
    dat zijn frame geladen is (`pciSandbox.ts` houdt Citolabs `onload` zo lang vast), want Citolab
    stuurt markup en module bij `load`.
  - Het frame houdt `sandbox="allow-scripts"`, dus een opaque origin.
  - Geen capability noemt het schema en de capability heeft geen `remote`. Tauri geeft IPC alleen
    aan het hoofdframe (de init-scripts zijn `main_frame_script`) en weigert een verzoek waarvan de
    origin niet de app is. Daarnaast blokkeert `connect-src 'none'` een `fetch` naar `ipc:`.
  - Het app-venster krijgt `frame-src 'self' qti-pci: http://qti-pci.localhost`.
  - De navigatiebewaker (`navigation.rs`) laat `qti-pci://localhost/` en
    `http://qti-pci.localhost/` door. WKWebView en WebKitGTK vragen hem ook bij de navigatie van
    een frame, niet alleen van het venster; zonder deze regel bleef het frame leeg (rooktest
    Linux, tegenproef). Die pagina heeft geen IPC, dus ook in het venster kan ze niets.
  - De modules gaan ook hier als `data:`-URL; de buurbestanden zoals hierboven.
  - "Run the module" staat op desktop aan, met dezelfde waarschuwing als op het web.

## Waarom

Optie 1 sluit het gat waar het nu open staat (web, na "Run the module") zonder nieuwe hosting en
zonder Citolab te forken. Een opaque origin is de standaardscheiding van de browser: opslag,
cookies en het document van de app zijn dan per definitie een andere origin. De CSP voegt daar
"geen netwerk" aan toe. Het QTI-model raakt dit niet: het blijft UI-onafhankelijk, en de
round-trip is onveranderd, want alleen de kopie voor de player wordt aangepast.

## Risico's

- **Webview-verschillen.** `sandbox` op een `srcdoc`-frame en een CSP via `<meta>` werken in
  Chromium (WebView2) en WebKit (WKWebView, WebKitGTK). Het `csp`-attribuut op een iframe is een
  draft en werkt alleen in Chromium; daarom staat de CSP via `<meta>` in het document. De e2e draait
  in Chromium en WebKit.
- **Een CSP voor de webapp later.** De webapp heeft nu geen CSP. Krijgt hij er een (header of
  `<meta>`), dan erft het `srcdoc`-frame die. Staat die geen inline scripts en `data:` toe, dan
  draait de module op het web niet meer. Dat is fail closed, en de e2e `pci-sandbox.spec.ts` wordt
  dan rood. De uitweg is dan dezelfde als op desktop: een eigen origin voor het frame (optie 2).
- **Citolab-updates** (10.0.0-next komt eraan) kunnen de methoden hernoemen. Dan draait de module
  niet (fail closed), en de unittest op de echte Citolab-klasse wordt rood. 10.0.0-next.106 heeft
  zelf `pciIframe.sandbox`; daarmee kan het omwikkelen van `createIframe` voor de sandbox weg. Een
  CSP voor het frame en laden zonder `srcdoc` (desktop) heeft ook 10.0 niet: dat vragen we aan
  (externe melding C5).
- **Modules die zelf iets laden.** Scripts naast de module werken (zie boven). Wat een module
  buiten RequireJS om ophaalt (`fetch` of XHR naar een bestand, een plaatje via een eigen URL, de
  `text!`-plugin die met XHR leest) werkt niet: dat is de prijs van "geen netwerk".
- **Webview-verschillen op desktop.** Lokaal getest op Linux (WebKitGTK, rooktest). Op Windows
  (WebView2, `http://qti-pci.localhost`) en macOS (WKWebView, `qti-pci://`) draait in CI alleen de
  build en `cargo test` (tauri-check), niet de webview zelf: of `document.open` in een sandbox-frame
  daar ook werkt, is niet automatisch getest. Een handtest op beide hoort bij de eerste release
  met deze stap.
- **Ondertekening** van de desktopbuilds verandert niet: het URI-schema is een gewone
  build-wijziging en raakt de signing niet.

## Tests

- `packages/preview-citolab/src/pciSandbox.test.ts`: de omwikkeling op de echte Citolab-klasse
  (sandbox voor het invoegen, CSP als eerste in `<head>`, één keer, ook bij de testvariant);
  zonder de methoden weigert hij.
- `packages/preview-citolab/src/adapt.test.ts`: een module met een niet-`data:`-adres draait niet;
  `moduleId` geeft de ids zoals RequireJS ze vraagt; elk ander script krijgt een eigen module.
- e2e `apps/web/e2e/pci-sandbox.spec.ts` (Chromium en WebKit): een module die `localStorage`,
  IndexedDB, `parent.document` en `fetch` probeert. Hij draait wel (hij schrijft zijn uitkomst in
  zijn eigen frame), maar elke poging faalt, en de waarde in de opslag van de app blijft gelijk.
- e2e `pci-sandbox.spec.ts`, tweede test: een pakket met `modules/main.js`, dat `./lib/words` en
  `./shout` laadt, en `lib/words.js`, dat `../shout` laadt. In de sandbox schrijft de module
  "HELLO FROM A NEIGHBOUR". Tegenproef: zonder de buren faalt de test.
- Desktop: `cargo test` in `pci_frame.rs` (de pagina met CSP-header, 404 voor elk ander pad, geen
  capability met `remote` of het schema); `pciSandbox.test.ts` (CSP in Rust gelijk aan
  `PCI_FRAME_CSP`, de handdruk: document pas na "ready", Citolabs `load` pas na "written", berichten
  van anderen genegeerd, op het web blijft `srcdoc`); rooktest `apps/desktop/smoke/pci-sandbox.mjs`
  (Linux): een pakketmap met een module en een buurbestand; de module draait in een frame met
  `sandbox="allow-scripts"` op `qti-pci://localhost/`, laadt zijn buur, en vindt localStorage,
  `parent`, `__TAURI_INTERNALS__`, `ipc://` en `http://ipc.localhost` en de app-bestanden
  (`tauri://localhost`) allemaal afgesloten; de opslag van de app blijft gelijk en de pagina van
  de app meldt geen CSP-overtreding.
