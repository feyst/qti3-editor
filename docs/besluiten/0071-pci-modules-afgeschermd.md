# ADR 0071: PCI-modules afgeschermd in de preview

- Status: aanvaard
- Datum: 2026-12-24
- Eigenaar: architect (hoe de module draait); model-dev (welke pakketbestanden de player krijgt)
- Raakt: ADR 0032 punt 4 (PCI), ADR 0052 (preview), ADR 0004 (platformen), `packages/preview-citolab`, `apps/web/src/shell/CitolabPreview.tsx`, `apps/desktop/src-tauri`
- Audit 2026-12-26 (66da0455): geldt; op 10.0.0-next.106 blijft het omwikkelen van `createIframe` nodig, omdat Citolab geen CSP en geen eigen pagina voor het frame kent (externe melding C5 staat open; zie de aanvulling 2026-12-26). Zie `docs/team/adr-audit-2026-12-26.md`.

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

## Aanvulling: de CSP van het app-venster, en blob: (24-12, H1)

In de desktopdoorloop (ontwerper-a, H1) bleef Try the test leeg. qti-test haalt elk item met
`fetch` van een `blob:`-adres dat de app van het pakketbestand maakt (`TestPreview.tsx`), en
`connect-src` stond alleen het commandokanaal toe. Op het web heeft de app geen CSP, dus daar viel
het niet op. Dit is nagelopen per directive, voor alles wat de app zelf als `blob:` of `data:`
maakt:

| Directive | Wat het laadt | Was | Nu |
|---|---|---|---|
| `connect-src` | items voor qti-test (`fetch` van `blob:`) | `ipc: http://ipc.localhost` | `+ blob:` |
| `img-src` | plaatjes in de preview, in de editor en in het pakketpaneel (`blob:`, `data:`) | `'self' data: blob:` | gelijk |
| `media-src` | `audio`/`video`/`source`/`track` in de preview (`blob:`) | `'self' blob:` | gelijk |
| `object-src` | niets: een plaatje als `object` gaat in de preview als `img` | `'none'` | gelijk |
| `frame-src` | Citolab-frame (`srcdoc`), PCI-frame (`qti-pci:`) | ongewijzigd | gelijk |
| `script-src`, `style-src` | alleen de app zelf; geen `blob:`-scripts of -stylesheets | ongewijzigd | gelijk |

- **Waarom `connect-src blob:` veilig is.** Een `blob:`-adres maakt alleen de pagina zelf, uit
  bytes die ze al heeft; `blob:` voegt geen netwerk toe. `fetch` leest alleen bytes; er draait
  niets van.
- **Waarom `object-src` op `'none'` blijft.** Een `blob:`-adres heeft de origin van de app. Een
  `object` van zo'n adres met een HTML- of SVG-bestand uit een pakket zou een document met de
  origin van de app zijn, dicht bij de IPC van Tauri. Dat risico nemen we niet, ook niet op het
  web (daar zou het de opslag van de app raken). Daarom laadt de preview geen enkel `object` van
  het pakket (`withoutObjects` in `apps/web/src/shell/media.ts`, de ene plek waar de preview
  adressen omzet, voor Citolab-preview, Try the test en stimuli):
  - een plaatje als `object` (`type` begint met `image/`, alleen tekst als fallback) wordt het
    `img` dat QTI 3.0.1 vraagt (`pictureFromObject` uit qti-model, info§5.68.5): zelfde bestand
    en maat, de fallbacktekst als `alt`. Dat laadt als elk plaatje (`img-src blob:`). SVG als
    `img` draait geen script.
  - elk ander `object` van het pakket verliest in de kopie voor de player zijn `data`; de player
    toont de fallback. Een `object` met een adres buiten het pakket blijft staan; dat krijgt nooit
    de origin van de app, en op desktop houdt `object-src 'none'` het tegen.
  - Het opgeslagen item verandert niet; alleen de kopie voor de player. De round-trip blijft
    lossless.
- **Bewaakt.** In Rust (`main.rs`) staat welke waarden elke directive mag hebben. De web-e2e
  `csp.spec.ts` (eerst `desktop-csp.spec.ts`) draait de webbuild onder precies deze CSP, met een positieve controle,
  in Chromium en WebKit (@webkit). Hij speelt Try the test met een plaatje als `img` en als
  `object` (dat als `img` geladen moet zijn, zonder `object` in de player), en de preview van
  een vraag. Zonder `blob:` bleef de toets leeg (tegenproef). De rooktest `test-preview` speelt
  dezelfde toets in de echte app (Linux, WebKitGTK), met het plaatje van beide vragen; met de
  oude `connect-src` blijft hij hangen op "Question 1 of 2" (tegenproef). Unittests in
  `media.test.ts`: plaatje als `object` wordt `img`, HTML-`object` en `object` met elementen als
  fallback laden niet, een adres buiten het pakket blijft.
- **Webviews.** Chromium (de e2e) staat voor WebView2 op Windows, WebKit (e2e en rooktest) voor
  WKWebView op macOS en WebKitGTK op Linux. Op Windows en macOS draait geen rooktest (geen
  WebDriver voor WKWebView); daar dekt de handtest van de desktopdoorloop Try the test. WebView2
  vertaalt de eigen schema's naar `http://<naam>.localhost`; voor `blob:` maakt dat niets uit,
  omdat het adres van dezelfde origin komt als de pagina.
- **Gevolg.** Een `object` met iets anders dan een plaatje (HTML, video als `object`) toont in
  de preview zijn fallback, ook op het web, waar het eerst wel laadde. MEDIA-03 (model-validatie)
  raadt de auteur al aan zo'n plaatje als `img` te zetten.
- **Risico.** Een nieuwe manier van laden (bijvoorbeeld een stylesheet van een item als `blob:`
  of een font) loopt op desktop opnieuw tegen de CSP. De e2e vangt dat alleen voor wat hij
  speelt; zet daar een stap bij als zoiets erbij komt.

## Aanvulling: een CSP voor de webapp (2026-12-25)

De webapp had geen CSP (risico hierboven). Nu wel, zo streng als de desktop waar het kan.

- **De regels** staan in `apps/web/csp.ts` (`WEB_CSP`):
  `default-src 'self'; img-src 'self' data: blob: https:; media-src 'self' data: blob: https:;
  style-src 'self' 'unsafe-inline'; connect-src 'self' blob:; frame-src 'self'; base-uri 'self';
  object-src 'none'; form-action 'self'`. Verschillen met desktop: `img-src` en `media-src` staan
  `https:` toe (zie "Media van internet" hieronder), `connect-src` noemt de app zelf in plaats van
  het commandokanaal van Tauri, `frame-src` heeft geen eigen schema, en `frame-ancestors` ontbreekt,
  omdat een `<meta>`-CSP die negeert (CSP3 §6.4.2). Een host die headers kan zetten, hoort
  `frame-ancestors 'none'` als header te sturen.
- **Hoe.** De productiebuild (`vite build`) zet de CSP als eerste element van `<head>` in
  `index.html` (plugin `contentSecurity` in `vite.config.ts`). Een header kan niet: de webversie
  is statische hosting zonder eigen server. De e2e-build krijgt de `<meta>` niet, zodat een test er
  een policy overheen kan leggen; de desktopbuild heeft zijn eigen CSP.
- **Het PCI-frame op het web.** Met een CSP op de app erft een `srcdoc`-frame die, en dan draaien
  de inline scripts van de speler niet. Daarom laadt het frame nu ook op het web een eigen pagina,
  zoals op desktop: `pci-frame.html`, een bestand van de build (`PCI_FRAME_WEB_FILE`,
  `pciFrameWebPage()` in `pciSandbox.ts`). Daarin staat de CSP van het frame als eerste `<meta>`,
  vóór het script. Het script is hetzelfde als op desktop (een unittest vergelijkt het met
  `pci_frame.rs`). Het frame houdt `sandbox="allow-scripts"`, dus een opaque origin, ook al komt de
  pagina van dezelfde host. Een `<meta>`-CSP blijft na `document.open/write` gelden.
- **Bewaakt.**
  - e2e `apps/web/e2e/csp.spec.ts`: Try the test en de preview, onder de desktop- én de web-CSP
    (header op `index.html`), Chromium en WebKit.
  - e2e-web `apps/web/e2e-web/csp.spec.ts` (de echte productiebuild): de `<meta>` staat er, een
    positieve controle, en een PCI-module draait in `pci-frame.html` zonder melding. Tegenproef:
    met `srcdoc` op het web draait de module onder deze CSP niet.
  - `pci-sandbox.spec.ts` loopt nu ook via de framepagina.
- **Media van internet (besluit lead, 2026-12-25).** Een plaatje, geluid of video met een
  `https:`-adres in een item is geldige QTI, en zonder `https:` zou het op het web niet meer laden:
  een achteruitgang voor docenten. Plaatjes en media voeren geen code uit, dus `img-src` en
  `media-src` krijgen `https:` op het web. `script-src`, `connect-src`, `frame-src` en `object-src`
  blijven streng: van internet draait niets en wordt niets opgehaald met `fetch`. Wat overblijft: de
  host van zo'n plaatje ziet dat de toets geopend wordt (IP-adres, tijd). Geen `http:`: dat zou
  gemengde inhoud zijn op een https-host.
  - Desktop blijft zonder `https:` (dit ADR, aanvulling H1): daar blijven media uit het pakket.
  - Getest in e2e-web `csp.spec.ts`: een `https:`-plaatje (via `page.route`) laadt onder de
    productie-CSP, een script van dezelfde host niet (`script-src`-melding, het script draait
    niet). Tegenproef: zonder `https:` in `img-src` laadt het plaatje niet.
- **Risico.** Een host die zelf een CSP-header op alles zet, zet die ook op `pci-frame.html`. Dan
  draait geen module meer (fail closed). In de hostinghandleiding hoort: geen eigen CSP-header op
  `pci-frame.html`.

## Aanvulling 2026-12-26: de wrapper blijft met Citolab 10.0.0-next.106

Bij "Risico's" staat: "10.0.0-next.106 heeft zelf `pciIframe.sandbox`; daarmee kan het omwikkelen
van `createIframe` voor de sandbox weg." Na de overstap (66da0455) blijkt dat niet zo te zijn. De
wrapper in `packages/preview-citolab/src/pciSandbox.ts` blijft. Dat is omweg 6 in
`docs/team/citolab-10-overstap.md`.

**Waarom.**
- Next.106 kent wel een eigen sandbox: de optie `pci-sandbox` (`pciSandbox`). Maar dat is een
  delivery-optie op het hostelement. Hij werkt alleen als er een `qti-item` om het item staat.
- De wrapper doet meer dan `sandbox` zetten. Bij elk frame doet hij drie dingen:
  - hij zet de CSP als `<meta>` in de inhoud van het frame (`generateIframeContent`);
  - hij laadt het frame uit een eigen pagina in plaats van `srcdoc` (`setPciFramePage`: een eigen
    schema op desktop, `pci-frame.html` op het web);
  - hij zet `sandbox="allow-scripts"` vóórdat het frame in het document komt.
- Citolab biedt voor de CSP en voor die eigen pagina geen haak, ook niet in next.106. Daar gaat de
  externe melding C5 over. Die staat nog open; de concepttekst staat niet in de repo, de gebruiker
  dient meldingen in.
- Zolang C5 open is, haalt de omweg alleen het sandbox-deel weg als hij de optie van Citolab
  gebruikt. De CSP en de eigen pagina moeten dan toch in de wrapper blijven. Daarom blijft hij als
  geheel. Eén plek die het frame maakt is eenvoudiger te bewaken dan twee.

**Signaal.** De unittest op de echte Citolab-klasse wordt rood als `createIframe` of
`generateIframeContent` verdwijnt of anders heet. De module draait dan niet (fail closed).

**Wanneer opnieuw bekijken.** Als Citolab C5 oplost met een haak voor de CSP en de framepagina, of als
de preview het item toch in een `qti-item` zet en Citolab daar de CSP toelaat.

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
- **Een CSP voor de webapp.** Gebouwd op 2026-12-25, zie de aanvulling hieronder. Het
  `srcdoc`-frame zou die CSP erven; daarom laadt het frame ook op het web een eigen pagina.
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
