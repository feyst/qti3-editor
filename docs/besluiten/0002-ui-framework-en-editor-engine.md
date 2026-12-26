# 0002 — UI-framework, editor-engine en frontend-stack

Datum: 2026-11-26 · Status: aanvaard (2026-12-25; gebouwd: React, Tiptap/ProseMirror en de stack hieronder staan in main). Voorstel: architect

Audit 2026-12-26 (66da0455): geldt; gebouwd met twee afwijkingen (gewone CSS in plaats van CSS Modules, geen `i18next-cli`), vastgelegd in de aanvulling 2026-12-26. Zie `docs/team/adr-audit-2026-12-26.md`.

Versies en downloadcijfers zijn op 2026-11-26 opgehaald uit de npm-registry
(`registry.npmjs.org/<pakket>/latest`, `api.npmjs.org/downloads/point/last-week/<pakket>`)
en GitHub. Bij de projectsetup pinnen we de dan actuele versies; de getallen hier dienen
alleen om ordegroottes te vergelijken.

## Context

We bouwen een Word-achtige editor waarin interacties (choice, gap-match, hotspot, …) als
blokken of inline-elementen in de tekst staan, elk met een eigen bewerk-UI. De harde eisen
uit [01](../specs/01-visie-en-uitgangspunten.md) die deze keuze sturen:

- **Strikt schema.** Het documentmodel mag geen structuur toelaten die geen geldige QTI
  oplevert (een `qti-simple-choice` buiten een `qti-choice-interaction`, een blokelement in
  een inline-context).
- **Lossless round-trip.** Onbekende-maar-geldige constructies moeten in het editorvlak
  kunnen blijven staan zonder verlies.
- **QTI-model UI-onafhankelijk.** `packages/qti-model` kent geen framework en geen editor.
- **Toegankelijkheid** van de editor zelf (WCAG 2.2 AA): toetsenbord, schermlezer, focus.
- **Drie webviews.** WebView2 (Chromium, Windows), WKWebView (Safari-WebKit, macOS) en
  WebKitGTK (Linux, loopt achter en heeft eigen invoermethode-gedrag via IBus). Plus de
  gewone browsers voor de webversie.
- **Web components.** De preview gebruikt Citolab `qti-components` (Lit-gebaseerde custom
  elements). Let op de licentie: zie [0003](0003-licentie.md).
- **i18n vanaf dag één**, UI in het Engels ([0001](0001-uitgangspunten-opdrachtgever.md)).
- **Geen AI-/SaaS-uiterlijk**: de componentbibliotheek mag geen visuele stijl opdringen.
- De opdrachtgever kent React maar wil de beste keuze, met een grote community.

## Opties

### UI-framework

| | React 19 | Svelte 5 | Vue 3 | Solid 2 |
|---|---|---|---|---|
| Versie (npm) | 19.3.1 | 5.59.2 | 3.5.46 | 2.0.4 |
| Downloads/week | ~273 mln | ~10 mln | ~27 mln | ~12 mln |
| Officiële ProseMirror-/Tiptap-binding | ja (`@tiptap/react`) | community | ja (`@tiptap/vue-3`) | nee |
| Headless a11y-bibliotheek van niveau | React Aria, Base UI, Radix | Bits UI / Melt | Reka UI | Kobalte (klein) |
| Custom elements (props + events) | volledig sinds React 19 | volledig | volledig | volledig |
| Bekend bij opdrachtgever | ja | nee | nee | nee |

### Editor-engine

| | ProseMirror (direct) | Tiptap 3 | Lexical | Slate |
|---|---|---|---|---|
| Versie (npm) | model 1.25.13, view 1.44.0 | 3.35.0 | 0.53.0 | 0.147.4 |
| Downloads/week | ~44 mln (view) | ~39 mln (core) | ~9,5 mln | ~4,9 mln |
| Licentie | MIT | MIT (core + gebruikte extensies) | MIT | MIT |
| Strikt schema | ja: content-expressies, groepen, marks per node | idem (is ProseMirror) | nee: normalisatie via node-transforms | nee: handgeschreven normalisatie |
| Custom nodes met eigen UI | NodeView (DOM) | NodeView + `ReactNodeViewRenderer` | DecoratorNode (React) | elementen als React-componenten |
| Stabiliteit API | 1.x, zeer stabiel sinds 2017 | 3.x, volgt ProseMirror | 0.x | 0.x |
| WebKit-gedrag | expliciet getest op Safari/WebKit | idem | ondersteunt Safari | historisch zwakker (IME, selectie) |

Lexical en Slate vallen af op het belangrijkste criterium: ze hebben geen declaratief
schema dat ongeldige structuren onmogelijk maakt. We zouden die garantie zelf moeten
bouwen met normalisatieregels die achteraf repareren in plaats van vooraf weigeren. Beide
zitten bovendien nog op 0.x.

Blijft de vraag ProseMirror direct of via Tiptap. Tiptap ís ProseMirror (via `@tiptap/pm`)
met daarboven een extensiesysteem, commando's, sneltoetsen, React-node-views en een grote
set MIT-extensies (tabellen, geschiedenis, placeholder, drag handle). Directe ProseMirror
geeft ons dezelfde motor zonder tussenlaag, maar dan bouwen we de React-brug voor
node-views zelf. De React-binding van derden (`@handlewithcare/react-prosemirror` 3.3.0, MIT)
vervangt de DOM-rendering van `prosemirror-view` door een eigen reconciler en pint een exacte
`prosemirror-view`-versie (1.42.3, terwijl 1.44.0 actueel is). Dat is een te grote ingreep in
het deel dat per webview het meest gevoelig is.

### Overige onderdelen

| Onderdeel | Kandidaten |
|---|---|
| i18n | i18next + react-i18next (37 / 28 mln/week, MIT), Lingui 6 (3 mln, MIT), react-intl/FormatJS (4,9 mln, BSD-3) |
| Headless UI | React Aria Components 1.22 (Apache-2.0), Base UI 1.9 (MIT), Radix Primitives (MIT) |
| State | Zustand 5 (MIT), Jotai, Redux Toolkit; voor het document: ProseMirror-`EditorState` |
| Build | Vite 8 (MIT); de enige serieuze optie voor zowel web als Tauri |
| Package manager | pnpm (MIT), npm, Yarn |
| Monorepo | pnpm-workspaces alleen, + Turborepo 2 (MIT), Nx |

## Keuze

1. **UI-framework: React 19** met TypeScript strict.
2. **Editor-engine: ProseMirror als motor, Tiptap 3 als raamwerk eromheen**, onder deze
   spelregels:
   - Het **schema is ProseMirror**: we genereren `NodeSpec`s/`MarkSpec`s (content-expressies,
     groepen, attributen) uit het QTI-model en wikkelen ze in dunne Tiptap-extensies. Het
     schema bevat geen Tiptap-specifieke semantiek.
   - De mapping QTI-model ⇄ editordocument en alle domeincommando's schrijven we tegen de
     ProseMirror-API (`@tiptap/pm`), niet tegen Tiptap-helpers. Zo blijft overstappen naar
     kale ProseMirror een kwestie van de schil vervangen.
   - Alleen MIT-pakketten uit de open-source Tiptap-repo; geen Tiptap Pro/Cloud.
   - Interacties zijn **atomaire node-views** (`atom: true`, `contentEditable=false` op het
     kader) met een eigen React-bewerk-UI; tekstvelden binnen een interactie (prompt,
     choice-inhoud) zijn wél bewerkbare `contentDOM`-gebieden met hun eigen content-expressie.
   - **Lossless**: elk element of attribuut dat het schema niet kent, wordt een generieke
     `opaque`-node (blok en inline) die de oorspronkelijke XML bewaart en als niet-bewerkbaar
     blok getoond wordt; onbekende attributen op bekende nodes gaan in een
     `extraAttributes`-zak. Dit werkt het `model-dev`-ADR over de mapping verder uit.
   - MathML: niet de KaTeX-gebaseerde `@tiptap/extension-mathematics` (LaTeX, geen MathML),
     maar een eigen MathML-node; welke formule-editor erin komt, beslist ontwerpstap 2.
3. **i18n: i18next + react-i18next**, met:
   - sleutels als namespaced identifiers (`editor.toolbar.insertInteraction`), Engelse
     brontekst in JSON per namespace;
   - TypeScript-typering van sleutels (declaration merging), zodat een onbekende sleutel
     een compileerfout is;
   - `i18next-cli` voor extractie en het controleren op ontbrekende vertalingen, en
     `eslint-plugin-i18next` (ISC) om hardcoded UI-strings in JSX te verbieden;
   - het QTI-model produceert **codes met parameters**, nooit zinnen (validatiemeldingen
     zijn `{ code: 'choice.maxChoicesExceeded', params }`); de UI vertaalt.
4. **Headless UI: React Aria Components** (Adobe, Apache-2.0). Geen voorgestileerde kit en
   geen Tailwind/shadcn-stack; de styling komt uit de eigen visuele richtlijn (ontwerpstap 0)
   als CSS met design-tokens in custom properties (CSS Modules). Iconenset kiest stap 0.
5. **State**:
   - **Documenttoestand** per open item is één ProseMirror-`EditorState`. Ook de delen buiten
     de item-body (declaraties, response processing, metadata) leven in dat document, als
     document-attributen (`DocAttrStep`) of als verborgen top-level nodes, zodat er **één
     undo-geschiedenis** is: Ctrl/Cmd+Z na het wijzigen van het juiste antwoord in een
     paneel draait precies die wijziging terug. Het exacte splitsingspunt beslist het
     mapping-ADR.
   - **App-/UI-toestand** (open documenten, panelen, voorkeuren, problemenlijst) in
     **Zustand**-stores. Zustand-stores zijn ook buiten React bruikbaar, wat nodig is voor
     Tauri-menu-events en sneltoetsen.
6. **Build: Vite 8**; **tests: Vitest + Playwright** (zie [06](../specs/06-teststrategie.md)).
7. **Package manager: pnpm** (versie vastgelegd in `packageManager`), **monorepo: pnpm-workspaces
   + Turborepo** voor de taakgraaf en caching in de CI-matrix over drie besturingssystemen.
   De Rust-kant is een eigen Cargo-workspace onder `apps/desktop/src-tauri`.

8. **Typografie in het documentvlak gelijk aan die van de preview.** "Wat je ziet is wat de
   leerling ziet" geldt alleen als het bewerkbare vlak dezelfde tekstmaat heeft als de
   Citolab-renderer. Dat zijn: lettertype, corps, regelhoogte, alinea- en kopafstanden,
   tabellen, en de shared-vocabulary-klassen (`qti-align-*`, `qti-layout-*`, …).
   Uitgezocht in `@citolab/qti-components@9.6.2` (`dist/item.css`, ~280 KB):
   - De renderer legt zelf vrijwel geen typografie vast: `font-family: inherit`, verder
     vooral `1rem` en `line-height: 1.5`. De tekstmaat komt dus van de pagina die de
     renderer bevat.
   - Uiterlijk is instelbaar via `--qti-*`-custom-properties.
   - Het bestand implementeert ~256 shared-vocabulary-klassen.

   Dit borgen we met twee mechanismen; welke typografie het wordt, kiest de jury in
   ontwerpstap 0/2:
   - **Eén bron voor item-typografie**: een eigen, MIT-gelicenseerd item-thema (tokens als
     custom properties plus een kleine stylesheet voor itemtekst en tabellen). Dat thema
     geldt zowel voor de container van het documentvlak als voor die van de preview. De
     renderer erft het; zijn `--qti-*`-properties zetten we vanuit dezelfde tokens.
   - **Shared-vocabulary-klassen**, twee varianten; de keuze valt bij ontwerpstap 2 op basis
     van de pariteitstest:
     - (a) Citolab's `item.css` ook in het editorvlak laden. Dat moet de app-laag doen, want
       `packages/editor` mag niet uit `@citolab/*` importeren ([0003](0003-licentie.md)).
     - (b) Zelf implementeren, in het item-thema.

     Variant (a) kan niet uit de pas lopen met de renderer. Variant (b) houdt de editor los
     bruikbaar, maar moet bij elke Citolab-update gecontroleerd worden.
   - **Pariteitstest** (Playwright, Chromium én WebKit): een vast corpus van items (tekst,
     koppen, lijsten, tabellen, shared-vocabulary-klassen) wordt in het editorvlak
     (alleen-lezen) en in de preview gerenderd. De test vergelijkt de computed styles en de
     regelafbreking van de tekstblokken. Een afwijking breekt de build, ook na een update van
     `qti-components`.

## Waarom

- **React**: het grootste ecosysteem met afstand, en precies voor de twee dingen die deze
  editor het moeilijkst maken heeft React de beste bibliotheken: ProseMirror-integratie
  (Tiptap's `@tiptap/react`) en toegankelijke headless componenten (React Aria). Sinds
  React 19 werken custom elements volledig (properties én events), dus de Lit-componenten
  van Citolab zijn geen probleem; Citolab levert zelfs JSX-typen mee (export `./react`).
  Svelte en Solid zijn lichter en sneller, maar dat voordeel weegt hier niet op tegen een
  dunner editor- en a11y-ecosysteem. Dat de opdrachtgever React kent, helpt bij meekijken,
  maar was niet doorslaggevend.
- **ProseMirror**: het enige van de vier met een declaratief schema dat ongeldige
  structuren vooraf weigert, precies wat "nooit ongeldige output" vraagt. Het schema laat
  zich bovendien goed genereren uit de XSD-afgeleide modeltypen. Het draait al jaren
  productie op Safari/WebKit, het dichtst bij WKWebView en WebKitGTK.
- **Tiptap erbovenop**: we krijgen React-node-views, commando-infrastructuur, sneltoetsen en
  tabellen zonder ze zelf te bouwen, en Tiptap heeft na ProseMirror zelf de grootste
  community. De spelregels hierboven houden het afhaakrisico klein.
- **i18next**: de grootste community, expliciete sleutels (dat eist CLAUDE.md), JSON die
  vertaalplatforms zonder conversie lezen, en het werkt ook buiten React. Lingui is
  eleganter (compile-time, ICU), maar werkt vooral met brontekst als sleutel. Kiezen we later
  ICU-meervouden, dan kan dat met `i18next-icu`.
- **React Aria Components**: de sterkste toegankelijkheid van de headless bibliotheken, met
  precies de patronen die een vakgereedschap nodig heeft: menubar/menu, toolbar met roving
  focus, tree, grid, toegankelijk drag-and-drop en tabs. Platformbewuste toetsenbordconventies
  en RTL zitten erin. Het is volledig unstyled, dus het dringt geen uiterlijk op. Base UI is
  een goed alternatief, maar heeft minder van de complexe patronen (tree, grid-DnD).
- **Eén EditorState per item**: één bron van waarheid en één undo-stack. Losse stores voor
  body en declaraties geven onvermijdelijk een undo die "half" terugdraait.
- **pnpm + Turborepo**: pnpm is strikt over undeclared dependencies, en dat is nodig om de
  licentiegrens uit [0003](0003-licentie.md) af te dwingen. Turborepo kost weinig en scheelt
  CI-tijd. Nx is voor dit formaat te zwaar.

## Gevolgen

- `packages/qti-model` heeft geen afhankelijkheid op React, ProseMirror of Tiptap. De
  mapping naar en van het editordocument woont in `packages/editor`. Een lint-regel
  (`no-restricted-imports` of dependency-cruiser) bewaakt dit.
- `packages/editor` mag niet importeren uit `@citolab/*`. Wil een node-view de echte renderer
  tonen (WYSIWYG-principe), dan krijgt de editor een `InteractionRenderer`-interface die de
  app-laag invult. Zo blijft de editorpackage MIT-schoon ([0003](0003-licentie.md)).
- Shadow DOM binnen `contenteditable` is foutgevoelig per webview. Citolab-componenten komen
  daarom niet in het bewerkbare vlak, alleen in atomaire node-views of in het previewpaneel.
- De i18n-lint draait in CI vanaf de eerste commit; nieuwe UI-tekst zonder sleutel breekt
  de build.
- **Risico's**:
  - *WebKitGTK*: invoermethoden (IBus, dode toetsen), spellingcontrole en selectiegedrag
    wijken af van Safari. Mitigatie: Playwright-WebKit op Linux draait een WPE/GTK-build
    (dichter bij WebKitGTK dan Safari), plus een rooktest in de echte Tauri-build op Linux
    (zie [0004](0004-platformen-en-builds.md)).
  - *Tiptap-koers*: het bedrijf achter Tiptap verdient aan Pro/Cloud. De spelregels maken
    afhaken goedkoop.
  - *Typografische drift*: het editorvlak en de preview lopen uit elkaar door een
    Citolab-update of door editor-CSS die doorlekt naar itemtekst (selectie, node-view-kaders).
    Mitigatie: de pariteitstest uit punt 8, en editor-chrome alleen buiten de
    item-typografie-container stylen.
  - *React-node-views en prestaties*: veel interacties in één item betekent veel React-roots
    of portals. Meten in ontwerpstap 2/3 met een groot voorbeelditem.

## Aanvulling 2026-12-26: wat de code anders doet dan hierboven

Gevonden in de ADR-audit (`docs/team/adr-audit-2026-12-26.md`). De tekst hierboven blijft staan.
Dit is wat main 66da0455 werkelijk doet.

- **Styling: gewone CSS, geen CSS Modules.** De design-tokens staan als custom properties in
  `packages/ui/src/tokens/tokens.css` (bron `tokens.json`). De componenten gebruiken gewone
  `.css`-bestanden met klassen die vrijwel allemaal met `qe-` beginnen. Er is geen `*.module.css`.
  Dat voorvoegsel voorkomt botsingen; bij de omvang van de app is dat genoeg.
- **i18n-controle: geen `i18next-cli`.**
  - Sleutels zijn getypeerd, zoals besloten (`packages/ui/src/i18n/i18next.d.ts`).
  - Hardcoded tekst in JSX verbiedt `eslint-plugin-i18next` (`i18next/no-literal-string`,
    `eslint.config.js`).
  - Ontbrekende of overbodige vertalingen ziet `apps/web/src/shell/translations.test.ts`. Met
    `I18N_STRICT=<taal>` is die test streng voor een taal.
  - Een ontbrekende sleutel valt terug op Engels (`fallbackLng`, `packages/ui/src/i18n/index.ts`).
- **Meldingen van het model** zijn codes met parameters, zoals besloten. Het veld heet `messageKey`,
  met de vorm `validation.<REGEL>.<variant>` (bijvoorbeeld `validation.PKG-03.undeclared-dependency`),
  plus `params` (`packages/qti-model/src/validation/types.ts`). `choice.maxChoicesExceeded` was
  een voorbeeld.
- **Attributen die de editor niet kent**, zonder een `extraAttributes`-zak:
  - Een paginanode bewaart zijn attributen in een van drie vormen
    (`packages/editor/src/page/sharedAttributes.ts`):
    - `common`, met een `extra`-veld voor de rest;
    - `xml`, het opgeslagen element als geheel (interacties, `audio`, `video`);
    - `xmlAttrs`.
  - Attributen uit een andere namespace op een interactie heten `foreignAttributes`
    (`packages/editor/src/view/interactions/custom.ts`, ADR 0047).
  - Een element dat de editor niet kent, wordt een `opaque`- of `opaque_inline`-node.
- **Eén undo-geschiedenis**, zonder `DocAttrStep`. Hoe die werkt, staat in ADR 0062: één
  geschiedenis per document, ook over bestanden, met `historyMark` in `apps/web/src/shell/pageHost.ts`.
  ADR 0062 is daarvoor leidend.
- **De scheiding met Citolab** loopt via het package `packages/preview-citolab`
  (`loadPreviewRenderer`) en de ESLint-regel op `@citolab/*` (`LICENSING.md`). Er is geen
  `InteractionRenderer`-interface. Die was voor het geval dat de editor zelf interacties met
  Citolab zou tekenen, en dat gebeurt niet.

## Bronnen

- npm-registry en downloads-API (zie boven), opgehaald 2026-11-26.
- ProseMirror-gids, schema en content-expressies: https://prosemirror.net/docs/guide/#schema
- Tiptap-licentie: https://github.com/ueberdosis/tiptap/blob/main/LICENSE.md (MIT)
- React 19 en custom elements: https://react.dev/blog/2024/12/05/react-19 ;
  https://custom-elements-everywhere.com/
- `@handlewithcare/react-prosemirror` peer-dependencies (pint `prosemirror-view` 1.42.3):
  https://github.com/handlewithcarecollective/react-prosemirror
- React Aria Components: https://react-spectrum.adobe.com/react-aria/
- Citolab `qti-components` exports (incl. `./react`, `./item.css`):
  `registry.npmjs.org/@citolab/qti-components/latest`; `dist/item.css` uit de tarball van
  9.6.2 bekeken op 2026-11-26.
