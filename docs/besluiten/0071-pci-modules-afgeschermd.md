# ADR 0071: PCI-modules afgeschermd in de preview

- Status: aanvaard
- Datum: 2026-12-24
- Eigenaar: architect (hoe de module draait); model-dev (welke pakketbestanden de player krijgt)
- Raakt: ADR 0032 punt 4 (PCI), ADR 0052 (preview), `packages/preview-citolab`, `apps/web/src/shell/CitolabPreview.tsx`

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
- **Hoe met Citolab.** Citolab heeft geen optie voor een sandbox. `packages/preview-citolab`
  omwikkelt daarom de twee openbare methoden van het element, één keer per pagina:
  - `createIframe`: zet `sandbox` op het frame vlak voordat Citolab het invoegt;
  - `generateIframeContent`: zet de CSP in de `<head>`.

  Ontbreekt een van beide methoden (een nieuwe Citolab-versie), dan draait de module niet en ziet
  de docent de gewone melding. Die controle zit in de adapter en in een unittest, zodat een
  Citolab-update hier rood wordt in plaats van stil onveilig. Bij Citolab vragen we een optie
  voor `sandbox` aan (externe melding, via de lead); daarna kan het omwikkelen weg.
- **Desktop, tweede stap.** De CSP van de app ruimer maken voor inline scripts is geen optie: het
  hoofdvenster heeft IPC. De module krijgt daar een eigen URI-schema (`qti-pci://`; op Windows
  `http://qti-pci.localhost`) met de CSP hierboven als header. Dat schema krijgt geen capability,
  dus ook geen IPC. Tot dat gebouwd en op de drie systemen getest is, blijft "Run the module" op
  desktop uit (zoals nu).

## Waarom

Optie 1 sluit het gat waar het nu open staat (web, na "Run the module") zonder nieuwe hosting en
zonder Citolab te forken. Een opaque origin is de standaardscheiding van de browser: opslag,
cookies en het document van de app zijn dan per definitie een andere origin. De CSP voegt daar
"geen netwerk" aan toe. Het QTI-model raakt dit niet: het blijft UI-onafhankelijk, en de
round-trip is onveranderd, want alleen de kopie voor de player wordt aangepast.

## Risico's

- **Webview-verschillen.** `sandbox` op een `srcdoc`-frame en een CSP via `<meta>` werken in
  Chromium (WebView2) en WebKit (WKWebView, WebKitGTK). Het `csp`-attribuut op een iframe werkt
  alleen in Chromium; daarom staat de CSP via `<meta>` in het document. De e2e draait in Chromium
  en WebKit.
- **Citolab-updates** (10.0.0-next komt eraan) kunnen de methoden hernoemen. Dan draait de module
  niet (fail closed), en de unittest op de echte Citolab-klasse wordt rood.
- **Modules die zelf iets laden** (een tweede script via een relatief pad, een plaatje van de
  server) werken niet meer, tenzij het een `data:`-adres is. De paden uit de configuratiebestanden
  (info§5.77) worden wel `data:`-URL's; los opgehaalde bestanden niet. Dat is de prijs van "geen
  netwerk".
- **Ondertekening** van de desktopbuilds verandert niet door deze stap. Het URI-schema van stap 2
  wordt een gewone build-wijziging en raakt de signing niet.

## Tests

- `packages/preview-citolab/src/pciSandbox.test.ts`: de omwikkeling op de echte Citolab-klasse
  (sandbox voor het invoegen, CSP als eerste in `<head>`, één keer, ook bij de testvariant);
  zonder de methoden weigert hij.
- `packages/preview-citolab/src/adapt.test.ts`: een module met een niet-`data:`-adres draait niet.
- e2e `apps/web/e2e/pci-sandbox.spec.ts` (Chromium en WebKit): een module die `localStorage`,
  IndexedDB, `parent.document` en `fetch` probeert. Hij draait wel (hij schrijft zijn uitkomst in
  zijn eigen frame), maar elke poging faalt, en de waarde in de opslag van de app blijft gelijk.
