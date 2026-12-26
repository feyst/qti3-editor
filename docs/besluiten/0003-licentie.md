# 0003 — Licentie

Datum: 2026-11-26 · Status: **besloten** door de opdrachtgever (2026-11-26): voorstel
"eigen packages MIT, verspreide app GPL-3.0, Citolab om uitzondering vragen" aangenomen. De
licentiecheck leverde iets anders op dan "gewoon MIT"
([0001](0001-uitgangspunten-opdrachtgever.md): "MIT, tenzij de licentiecheck … iets anders vraagt").

Audit 2026-12-26 (66da0455): geldt; Citolab 10.0.0-next.106 is net als 9.6.2 `GPL-3.0-only`, met dezelfde vier afhankelijkheden (lit, lit-html, @lit/context: BSD-3-Clause; @heximal/templates: MIT) en dezelfde meegebundelde RequireJS 2.3.8; `scripts/check-licenses.mjs` slaagt. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context

De voorkeur is MIT. [0001](0001-uitgangspunten-opdrachtgever.md) legt vast dat de preview
Citolab `qti-components` gebruikt. Daarom zijn de licenties van alle kandidaat-
afhankelijkheden uit [0002](0002-ui-framework-en-editor-engine.md) en
[0004](0004-platformen-en-builds.md) gecontroleerd, en niet aangenomen.

### Bevinding: Citolab `qti-components` is GPL-3.0-only

Gecontroleerd op 2026-11-26:

| Bron | Wat er staat |
|---|---|
| npm `@citolab/qti-components@9.6.2` (latest) | `"license": "GPL-3.0-only"` |
| npm `@citolab/qti-components@10.0.0-next.20` (next) | `"license": "GPL-3.0-only"` |
| GitHub `Citolab/qti-components`, `LICENSE.md` (GitHub-API: `spdx_id: GPL-3.0`) | volledige tekst van de GNU GPL v3 |
| Licentiegeschiedenis op npm | MIT t/m `6.0.3-12` (31 mei 2023), `GPLv3` vanaf `6.0.3` (6 juni 2023), `GPL-3.0-only` vanaf `7.15.0` |

Terug naar de laatste MIT-versie (prerelease uit mei 2023) is geen optie: die is ruim drie
jaar en drie majorversies oud.

De directe afhankelijkheden van `qti-components` zelf zijn ruim gelicenseerd: `lit`,
`lit-html` en `@lit/context` (BSD-3-Clause) en `@heximal/templates` (MIT).

### Overige afhankelijkheden

| Pakket | Licentie | Verenigbaar met MIT? |
|---|---|---|
| prosemirror-* | MIT | ja |
| @tiptap/core, /react, /pm, gebruikte extensies (3.35.0) | MIT | ja (geen Tiptap Pro gebruiken) |
| react, react-dom | MIT | ja |
| react-aria-components | Apache-2.0 | ja; NOTICE-bestand meeleveren (react-spectrum heeft `NOTICE.txt`) |
| i18next, react-i18next, i18next-cli | MIT | ja |
| eslint-plugin-i18next | ISC | ja (dev) |
| zustand, vite, vitest, turbo, pnpm | MIT | ja |
| @playwright/test, typescript | Apache-2.0 | ja (dev) |
| libxml2-wasm / xmllint-wasm (XSD-validatie, ADR 0073) | MIT | ja (dev; bevat libxml2, MIT) |
| @tauri-apps/cli, /api, plugins | MIT OR Apache-2.0 | ja |
| tauri (crate 2.12.7) | MIT OR Apache-2.0 | ja; transitieve crates nog controleren (zie Gevolgen) |
| WebKitGTK (Linux-runtime) | LGPL-2.1 / BSD | systeembibliotheek; zie Gevolgen voor AppImage |
| 1EdTech QTI 3.0 XSD's | eigen 1EdTech-voorwaarden | eigenaar `qti-spec-analist` (zie [04](../specs/04-qti3-scope.md)) |

## Opties

**A. Eigen broncode MIT, gedistribueerde app als geheel onder GPL-3.0.**
Alle eigen code staat in de repo onder MIT. Citolab komt alleen in een aparte package
(`packages/preview-citolab`) en in de apps. Een build die Citolab bevat (de webapp en de
installers) is een gecombineerd werk, en dat geheel wordt onder GPL-3.0 verspreid. Dat
mag, omdat MIT verenigbaar is met GPL-3.0. `qti-model`, `editor` en `ui` blijven los
herbruikbaar onder MIT.

**B. Hele repo GPL-3.0.** Juridisch het eenvoudigst en eenduidig. Maar ook het model, de
parser, de serializer en de RP-engine worden GPL, terwijl die buiten deze app het meest
herbruikbaar zijn.

**C. Citolab vragen om een uitzondering of dual license.** Kost weinig: één e-mail. Lukt
het, dan wordt alles MIT. We kunnen er niet op rekenen.

**D. Eigen renderer in plaats van Citolab.** Alles blijft MIT, maar dit gaat in tegen
[0001](0001-uitgangspunten-opdrachtgever.md), kost veel werk en we verliezen de
onafhankelijke interop-check.

**E. Citolab in een iframe of apart proces, "op armlengte".** Het idee: dan is het geen
gecombineerd werk. Maar of iets een gecombineerd werk is, hangt af van hoe nauw de delen
samenwerken (GPL-FAQ). Een preview die ons item-XML rendert en scores teruggeeft, is
juridisch grijs gebied. We bouwen hier geen licentiestrategie op.

## Keuze

**Optie A, en daarnaast optie C proberen.**

- De repo krijgt een `LICENSE` met MIT voor alle eigen code.
- Een `LICENSING.md` (of een sectie in de README) legt uit dat de gedistribueerde app
  `@citolab/qti-components` (GPL-3.0-only) bevat en daarom als geheel onder GPL-3.0 valt,
  en welke packages los onder MIT bruikbaar zijn.
- Alleen `packages/preview-citolab` en `apps/*` mogen `@citolab/*` importeren. Dat wordt
  afgedwongen met een lint-regel plus een CI-check op de dependency-graaf (pnpm-workspaces
  maken undeclared imports al onmogelijk).
- De lead of opdrachtgever vraagt Citolab of een MIT-compatibele licentie of uitzondering
  mogelijk is. Komt die er, dan vervalt de GPL-laag en verandert er verder niets aan de
  architectuur.

## Waarom

- Het doel achter "MIT" is hergebruik zonder drempel. Dat bereiken we voor de delen waar
  het telt (model, serializer, editor-engine) zonder de besliste preview-renderer op te
  geven.
- De scheiding kost weinig: de previewer was al een aparte laag, en
  [0002](0002-ui-framework-en-editor-engine.md) houdt de editor via een
  `InteractionRenderer`-interface al los van Citolab.
- Optie B zou model en serializer onnodig onder copyleft brengen. Optie D gooit een besluit
  van de opdrachtgever om. Optie E is juridisch te wankel.

## Gevolgen

- **Voor gebruikers en doorverspreiders**: de installers en de webapp vallen onder GPL-3.0.
  Wie ze verspreidt, moet de broncode beschikbaar stellen. Voor ons is dat geen last: de
  repo is openbaar. Een gesloten fork van de *app* kan alleen door de preview te vervangen.
- **Webversie**: JavaScript naar een browser sturen telt als verspreiden. Een
  "About"-dialoog met de licenties, een link naar de broncode en de third-party notices
  dekt dat (GPL-3.0 §6). Hetzelfde dialoogvenster dient de desktopversie.
- **Third-party notices**: de build genereert een notices-bestand voor de JS-kant
  (bijv. `rollup-plugin-license`) en de Rust-kant (`cargo-about`). Dat bestand bevat de
  Apache-2.0-NOTICE van react-spectrum.
- **CI-licentiepoort**: een check die faalt op een nieuwe afhankelijkheid met een licentie
  buiten een allowlist (MIT, ISC, BSD-2/3, Apache-2.0, 0BSD, Unicode-3.0, Zlib, MPL-2.0 alleen
  na review), met `@citolab/*` als enige expliciete GPL-uitzondering, en alleen in de
  toegestane packages. Voor Rust `cargo-deny`.
  `cargo-deny` kijkt alleen naar de platforms waarvoor de app geleverd wordt (`graph.targets` in
  `deny.toml`, gelijk aan `about.toml`): `webpki-root-certs` (CDLA-Permissive-2.0, permissief) komt
  alleen in Android- en wasm-builds en hoeft daarom niet op de allowlist (aanvulling 2026-12-25).
- **Testen**: Citolab gebruiken in de interop-tests ([06](../specs/06-teststrategie.md)) is
  geen verspreiding en valt buiten deze afweging.
- **AppImage**: een AppImage bundelt GTK/WebKitGTK-bibliotheken (LGPL). Dat mag als
  vervangbare gedeelde objecten met bronvermelding. De notices noemen ze, en de releasenotes
  verwijzen naar de bron van de distributie. .deb/.rpm gebruiken de systeembibliotheken.
- **Nog open**: de licentie van de 1EdTech-XSD's en -voorbeeldpakketten in `spec/` (eigenaar
  `qti-spec-analist`, [04](../specs/04-qti3-scope.md)). Daarvan hangt af of we ze in de repo
  mogen opnemen of bij de build downloaden.
- Dit ADR is geen juridisch advies. Wil de opdrachtgever zekerheid voor commercieel
  hergebruik, dan is een korte toets door een jurist op optie A verstandig.

## Bronnen

- https://registry.npmjs.org/@citolab/qti-components (versie- en licentiegeschiedenis,
  opgehaald 2026-11-26)
- https://github.com/Citolab/qti-components/blob/main/LICENSE.md ;
  https://api.github.com/repos/Citolab/qti-components/license
- GPL-verenigbaarheid MIT/Apache-2.0: https://www.gnu.org/licenses/license-list.html
- GPL-FAQ over gecombineerde werken en "arm's length":
  https://www.gnu.org/licenses/gpl-faq.html#MereAggregation
- https://github.com/adobe/react-spectrum/blob/main/NOTICE.txt
- https://github.com/ueberdosis/tiptap/blob/main/LICENSE.md
- npm-registry `license`-velden van de overige pakketten, opgehaald 2026-11-26.
