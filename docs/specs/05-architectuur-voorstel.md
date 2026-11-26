# 05 — Architectuurvoorstel (concept)

Dit is een **voorstel** van de lead om de discussie te starten. De `architect` werkt het uit
tot ADR's; open punten staan in [07-open-vragen.md](07-open-vragen.md).

Uitgewerkt in ADR's (bij verschil gaat het ADR voor):

- [0002 — UI-framework, editor-engine en frontend-stack](../besluiten/0002-ui-framework-en-editor-engine.md)
- [0003 — Licentie](../besluiten/0003-licentie.md) — **let op:** Citolab `qti-components` is
  GPL-3.0-only; vraagt een besluit van de opdrachtgever.
- [0004 — Platformen, builds en opslag-adapter](../besluiten/0004-platformen-en-builds.md)

## Lagen

```
┌──────────────────────────────────────────────────────────┐
│ App-schil   web (Vite) │ Tauri 2 (Windows, macOS, Linux) │
├──────────────────────────────────────────────────────────┤
│ UI             editor-vlak, interactie-editors, panelen  │
├──────────────────────────────────────────────────────────┤
│ Editor-engine  ProseMirror-document met QTI-node-types   │
├──────────────────────────────────────────────────────────┤
│ QTI-model      getypeerd model, gegenereerd uit de XSD   │
│                parser ⇄ serializer (lossless)            │
│                validatie (XSD + schematron-achtige regels)│
│                RP-engine (voor preview en tests)         │
├──────────────────────────────────────────────────────────┤
│ Platform       adapter (opslag, dialogen, menu, sluiten):│
│                web (File System Access / download-zip)   │
│                Tauri (fs- en dialog-plugin) — ADR 0004   │
└──────────────────────────────────────────────────────────┘
```

## Keuzes en waarom

- **TypeScript overal**, strikt. Het QTI-model is een losse package zonder UI-afhankelijkheid,
  zodat het los te testen en eventueel elders te hergebruiken is.
- **Model gegenereerd uit de XSD** waar mogelijk: typen, enums, verplichte attributen. Dat
  maakt "feature-compleet" een kwestie van UI-dekking, niet van handmatig overtypen.
- **ProseMirror als motor, Tiptap 3 als raamwerk** ([ADR 0002](../besluiten/0002-ui-framework-en-editor-engine.md)):
  schema als ProseMirror-`NodeSpec`s gegenereerd uit het model, domeinlogica tegen de
  ProseMirror-API, interacties als atomaire React-node-views, onbekende constructies als
  `opaque`-node (lossless). Eén `EditorState` per item, ook voor declaraties, zodat er één
  undo-geschiedenis is.
- **Lossless round-trip**: onbekende-maar-geldige attributen/elementen worden bewaard, en
  de serializer heeft een canonieke vorm zodat diffs zinvol zijn.
- **Preview met Citolab** (besloten, ADR 0001): de open-source Citolab
  `qti-components` web components in plaats van een eigen player. Deze zijn
  **GPL-3.0-only**; ze blijven geïsoleerd in `packages/preview-citolab` (ADR 0003).
- **Validatie in de browser** met libxml2 naar WASM tegen de officiële XSD; dezelfde
  validator in tests.
- **UI-framework: React 19**, headless componenten van React Aria Components, eigen
  styling via design-tokens (geen voorgestileerde kit), app-state in Zustand
  ([ADR 0002](../besluiten/0002-ui-framework-en-editor-engine.md)).
- **Tauri 2** met alleen de plugins die nodig zijn (fs, dialog, opener, os, window-state;
  updater pas bij de eerste publieke release); geen Node-sidecar ([ADR 0004](../besluiten/0004-platformen-en-builds.md)).
  Rust-toolchain wordt in WSL geïnstalleerd (ADR 0001).
- **i18n vanaf dag één**: UI in het Engels, alle teksten via vertaalsleutels; Nederlands volgt.
  i18next + react-i18next met getypeerde sleutels en een lint tegen hardcoded strings
  ([ADR 0002](../besluiten/0002-ui-framework-en-editor-engine.md)).
- **Builds voor drie platformen via CI** (GitHub Actions met Windows-, macOS- en
  Linux-runners): Tauri cross-compileert niet betrouwbaar, en een macOS-build vereist een
  Mac. Ontwikkelen kan in WSL (Linux-build + web); Windows- en macOS-installers komen uit CI.
  Installers: NSIS + MSI, universal .dmg, AppImage/.deb/.rpm; Linux gebouwd op Ubuntu 22.04
  ([ADR 0004](../besluiten/0004-platformen-en-builds.md)).
- **Ondertekening**: Windows (code-signing-certificaat, anders SmartScreen-waarschuwing) en
  macOS (Apple Developer ID + notarisatie, anders weigert Gatekeeper de app). Voorlopig
  ongetekend, macOS ad-hoc ondertekend ([ADR 0004](../besluiten/0004-platformen-en-builds.md)).
- **Webview-verschillen**: Tauri gebruikt WebView2 (Windows), WKWebView (macOS) en
  WebKitGTK (Linux). Vooral WebKitGTK loopt achter; de editor test daarom ook in WebKit
  en met een Tauri-rooktest per OS ([ADR 0004](../besluiten/0004-platformen-en-builds.md)).

## Monorepo-indeling (voorstel)

pnpm-workspaces + Turborepo; Rust in een eigen Cargo-workspace onder `apps/desktop/src-tauri`
([ADR 0002](../besluiten/0002-ui-framework-en-editor-engine.md)).

```
packages/qti-model      model, parser, serializer, validatie, RP-engine (MIT, geen UI)
packages/editor         ProseMirror-schema, node-views, commando's (MIT, geen @citolab)
packages/ui             componenten en panelen
packages/platform       Platform-interface (opslag, dialogen, menu, lifecycle)
packages/preview-citolab enige plek die @citolab/qti-components importeert (GPL, ADR 0003)
apps/web                Vite-app; web- en Tauri-build via build-mode (ADR 0004)
apps/desktop            Tauri-schil (src-tauri)
spec/                   XSD's, voorbeeldpakketten, dekkingsmatrix
docs/                   specs, besluiten, ontwerpen
```
