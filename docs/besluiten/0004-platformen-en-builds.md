# 0004 — Platformen, builds en opslag-adapter

Datum: 2026-11-26 · Status: voorgesteld (architect)

Versies opgehaald op 2026-11-26: `tauri` crate 2.12.7, `@tauri-apps/cli` 2.12.6,
`@tauri-apps/api` 2.12.5, `@tauri-apps/plugin-fs` 2.7.1, `-dialog` 2.8.4, `-updater` 2.14.1,
`tauri-apps/tauri-action` v1 (`action-v1.0.0`).

## Context

[0001](0001-uitgangspunten-opdrachtgever.md) legt vast: web + Tauri-installers voor Windows,
macOS en Linux, GitHub Actions als CI, voorlopig ongetekende builds, Rust mag in WSL. De
webversie moet volwaardig zijn ([01](../specs/01-visie-en-uitgangspunten.md)). Er is één
codebase; de Tauri-schil voegt alleen bestandssysteem-, venster- en installatiefuncties toe.
Ontwikkeld wordt in WSL (Ubuntu 24.04).

## Opties

- **Desktop-schil**: Tauri 2 (besloten in 05/0001) of Electron. Electron bundelt Chromium
  en heeft daardoor geen webview-verschillen, maar installers van 100+ MB en een
  Node-runtime. Dat is al afgewogen; we bevestigen Tauri 2.
- **Bouwen**: lokaal cross-compileren of per OS native in CI. Tauri cross-compileert niet
  betrouwbaar, en voor macOS-bundels is een Mac nodig. We bouwen dus **native per OS in CI**.
- **Webversie en desktop**: twee apps met gedeelde packages, of één app met een
  platform-adapter die bij het builden gekozen wordt. Zie de keuze.

## Keuze

### Builds en CI

- **Tauri 2**, plugins: `fs`, `dialog`, `opener` (links in de standaardbrowser), `os`
  (platformconventies), `window-state`. De `updater` komt pas bij de eerste publieke
  release. Geen Node-sidecar.
- **GitHub Actions** met `tauri-apps/tauri-action@v1`:
  - **CI** (elke push/PR): lint, unit, Playwright (Chromium + WebKit) op `ubuntu`, plus een
    Tauri-build zonder bundelen (`tauri build --no-bundle` of `cargo check`) op alle drie
    de OS'en. Zo vangen we Rust- en configuratiefouten per platform vroeg af.
  - **Release** (tag `v*` of handmatig): matrix `windows-latest`, `macos-latest`,
    `ubuntu-22.04`. Het resultaat is een **concept-GitHub-release** (`releaseDraft: true`).
- **Linux-releases bouwen op Ubuntu 22.04**, niet op de nieuwste versie. glibc is niet
  achterwaarts compatibel: een build op 24.04 draait niet op oudere distributies. 22.04 is
  de oudste basis met `libwebkit2gtk-4.1-dev` (Tauri-docs, AppImage). Verdwijnt de
  `ubuntu-22.04`-runner, dan bouwen we in een Debian 12-container.

### Installerformaten

| Platform | Formaten | Toelichting |
|---|---|---|
| Windows x64 | **NSIS** (`-setup.exe`, primair) en **MSI** | NSIS installeert per gebruiker zonder adminrechten; MSI voor beheerde uitrol (alleen te bouwen op Windows, via WiX). WebView2: `downloadBootstrapper` (standaard; Windows 10/11 hebben WebView2 vrijwel altijd al). Een offline-variant (`offlineInstaller`, ~127 MB extra) alleen op verzoek. |
| macOS | **.dmg**, **universal** (`--target universal-apple-darwin`) | Eén download voor Apple Silicon én Intel; voorkomt dat gebruikers de verkeerde kiezen. Kost een ~2× zo grote binary. |
| Linux x64 | **AppImage**, **.deb**, **.rpm** | AppImage voor "overal"; .deb/.rpm gebruiken de systeem-WebKitGTK. ARM64 later, en alleen als de repo openbaar is (gratis `ubuntu-22.04-arm`-runners zijn er alleen voor openbare repo's). |

Het previewpaneel speelt media af (`qti-media-interaction`). Daarom zetten we
`bundle > linux > appimage > bundleMediaFramework: true`, zodat de AppImage de
GStreamer-plugins meeneemt (Tauri-docs, AppImage).

### Ongetekende builds (voorlopig)

| Platform | Wat de gebruiker ziet | Wat we doen |
|---|---|---|
| Windows | SmartScreen: "Windows protected your PC" → *More info* → *Run anyway* | Uitleg met schermafbeelding in de releasenotes. |
| macOS | Gatekeeper weigert de app eerst. Sinds macOS 15 werkt de omweg via Control-klik → *Open* niet meer; het moet via *Systeeminstellingen → Privacy en beveiliging → Toch openen*. | **Ad-hoc ondertekenen** (`signingIdentity: "-"`): op Apple Silicon is een handtekening verplicht om überhaupt te starten. Dit voorkomt de Gatekeeper-melding niet (Tauri-docs, macOS signing). Stappen in de releasenotes. |
| Linux | Geen blokkade | Later eventueel GPG-handtekeningen of checksums. |

De Tauri-**updater** heeft een eigen sleutelpaar (minisign) dat losstaat van
OS-ondertekening. Die kan dus ook met ongetekende builds, zodra we de updater aanzetten. De
privésleutel gaat in een GitHub-secret.

### Web-build en Tauri-build: één app, twee platform-adapters

```
apps/web               Vite-app: de volledige editor (React)
  src/platform/web     WebPlatform      (alleen in de web-build)
  src/platform/tauri   TauriPlatform    (alleen in de Tauri-build)
apps/desktop/src-tauri Rust-schil; frontendDist → ../../web/dist-tauri
packages/platform      interface `Platform` (geen implementatie, geen framework)
```

- De app praat uitsluitend met een **`Platform`-interface**. Daarin zitten **opslag**, maar
  ook de rest van wat per platform verschilt:
  - `storage`: project/pakket openen, bestanden lezen en schrijven, opslaan, opslaan als,
    recente bestanden;
  - `dialogs`: bestand of map kiezen;
  - `menu`: native menu (Tauri, met macOS-appmenu) of een in-app menubalk (web);
  - `lifecycle`: venster sluiten met onopgeslagen werk (`onCloseRequested` in Tauri,
    `beforeunload` op het web), titel en "gewijzigd"-markering;
  - `shell`: externe links openen;
  - `info`: OS (Ctrl ↔ Cmd), versie.
- De keuze valt **bij het builden**: `vite build` geeft de web-build, en
  `vite build --mode tauri` (uitvoermap `dist-tauri`, aangeroepen via Tauri's
  `beforeBuildCommand`) importeert `TauriPlatform`. `@tauri-apps/*` komt zo nooit in de
  webbundel, en de webbundel probeert nooit Tauri-API's aan te roepen.
- **Opslageenheid** is een *content package* (map of `.zip` met `imsmanifest.xml`). Ook een
  los item-XML-bestand kan geopend worden.

| Implementatie | Browser/webview | Gedrag |
|---|---|---|
| `TauriPlatform` | alle drie de webviews | `plugin-dialog` voor kiezen, `plugin-fs` voor lezen en schrijven. De fs-scope beperkt zich tot paden die de gebruiker zelf gekozen heeft (capabilities). Echt "Opslaan" in een map of zip op schijf. |
| `WebPlatform` met File System Access API | Chromium (Chrome, Edge) | Map of bestand openen met handle; "Opslaan" schrijft terug naar dezelfde plek. Handles bewaren in IndexedDB voor recente bestanden. |
| `WebPlatform`-fallback | Firefox, Safari (geen File System Access API) | Openen via bestandskiezer of drag-and-drop (zip of xml). "Opslaan" levert een download (`.zip`). |
| Alle web-varianten | | Automatisch herstel van concepten in OPFS/IndexedDB, zodat een gesloten tabblad geen werk kost. |

Zippen en unzippen gebeurt in TypeScript (`fflate`, MIT) op alle platforms, zodat de
pakketlogica één implementatie heeft en in Vitest te testen is.

### Ontwikkelen in WSL (Ubuntu 24.04)

Systeemafhankelijkheden (exact de Debian/Ubuntu-lijst uit de Tauri 2-prerequisites):

```sh
sudo apt update
sudo apt install libwebkit2gtk-4.1-dev \
  build-essential \
  curl \
  wget \
  file \
  libxdo-dev \
  libssl-dev \
  libayatana-appindicator3-dev \
  librsvg2-dev
```

Aanvullend voor dit project: media-preview in WebKitGTK tijdens `tauri dev`, een lokale
AppImage bouwen (`patchelf`, dat de gstreamer-plugin van linuxdeploy nodig heeft; ook CI
installeert het) en een gebouwde AppImage draaien (`libfuse2t64`):

```sh
sudo apt install gstreamer1.0-plugins-base gstreamer1.0-plugins-good \
  gstreamer1.0-plugins-bad gstreamer1.0-libav patchelf libfuse2t64
```

Rust:

```sh
curl --proto '=https' --tlsv1.2 https://sh.rustup.rs -sSf | sh
```

Playwright-browsers met systeemafhankelijkheden: `pnpm exec playwright install --with-deps chromium webkit`.

Opmerkingen:

- `tauri dev` in WSL toont het venster via **WSLg** (Windows 11, of Windows 10 met WSLg). Zo
  testen ontwikkelaars dagelijks in WebKitGTK, de meest afwijkende webview. Dat is gewenst.
- Lokale Linux-bundels uit WSL (Ubuntu 24.04) zijn alleen voor eigen gebruik: door glibc
  draaien ze niet op oudere distributies. Releases komen uit CI.
- Windows- en macOS-installers bouwen we niet lokaal vanuit WSL, alleen in CI.
- pnpm installeren via de standalone-installer of `npm i -g pnpm`, met de versie vastgepind
  in `packageManager`. Niet rekenen op Corepack: dat zit vanaf Node 25 niet meer in Node.

## Waarom

- **Native bouwen per OS in CI** is de enige betrouwbare route voor macOS en MSI, en
  `tauri-action` is de officiële manier.
- **Ubuntu 22.04 als Linux-basis** omdat de AppImage anders op veel systemen niet start.
- **Universal dmg**: de gebruiker hoeft niets te weten over chiparchitectuur.
- **Platform-adapter gekozen bij het builden**: geen dode Tauri-code of runtime-detectie in
  de webbundel, en de webversie is een volwaardige eerste klant van dezelfde interface. Dat
  de webversie volwaardig is, toetsen we per implementatie met dezelfde contracttests.

## Gevolgen en risico's

- **Webview-verschillen** (expliciet risico):
  - WebKitGTK loopt achter op Safari en heeft eigen invoer- en selectiegedrag;
  - WKWebView volgt de macOS-versie van de gebruiker, dus oudere macOS-versies hebben
    oudere WebKit;
  - WebView2 is evergreen.
  
  Mitigatie: Playwright in Chromium én WebKit
  ([06](../specs/06-teststrategie.md)), en een Tauri-rooktest in CI met WebdriverIO en
  `@wdio/tauri-service`. Die ondersteunt Windows, Linux en macOS; kale `tauri-driver` kan
  alleen Windows en Linux. We leggen een minimum-macOS-versie vast in `tauri.conf.json`
  (`minimumSystemVersion`) zodra de webviewtests laten zien wat nodig is.
- **Ondertekening** (expliciet risico): tot er certificaten zijn, krijgen gebruikers op
  Windows en macOS waarschuwingen, en op macOS een extra handeling. Bij een grotere
  gebruikersgroep is dat een adoptiedrempel. Later nodig: een Windows-code-signing-certificaat
  (of Azure Trusted Signing) en een Apple Developer ID met notarisatie (± €99/jaar). De
  workflow krijgt nu al lege secrets-slots, zodat aanzetten alleen configuratie is.
- **Webversie buiten Chromium** kan niet "in place" opslaan, alleen downloaden. Functioneel
  is alles beschikbaar, maar de opslag-ervaring verschilt. Het UX-team ontwerpt in stap 1
  (applicatieschil) beide flows bewust.
- **CI-kosten**: macOS-minuten zijn op private repo's duur (10× multiplier). Daarom draait
  de volledige bundel-matrix alleen bij releases, en per PR alleen de lichte Tauri-check.
- **Runner-levensduur**: verdwijnt `ubuntu-22.04` bij GitHub, dan een Debian 12-container
  (zie boven).
- **ARM64-Linux** en een **offline WebView2-installer** zijn bewust uitgesteld.

## Aanvulling 2026-11-26 — fs-scope na een herstart

**Context.** De dialog-plugin zet elk pad dat de gebruiker kiest in de fs-scope, maar alleen
voor die sessie. Na een herstart werken *Recent* en het terugschrijven van een herstelde tab
daardoor niet meer. Daarom is `tauri-plugin-persisted-scope` 2.4.3 (MIT OR Apache-2.0)
toegevoegd. Die plugin bewaart de complete scope en zet hem bij de start terug.

**Bevinding.** Een pad uit de scope halen wanneer het uit Recent verdwijnt, kan niet met deze
plugin:
- `tauri::fs::Scope` (2.12.7) heeft alleen `allow_*` en `forbid_*`, geen manier om een pad
  weer uit de scope te halen.
- `forbid_*` wint altijd van `allow_*`, en de plugin bewaart ook de verboden paden. Een
  verwijderd item verbieden zou het pad dus voorgoed blokkeren, ook als de gebruiker het
  later opnieuw kiest in de open-dialoog.
- De plugin bewaart alles wat ooit in de scope stond. De scope groeit dus onbeperkt.

Dat weegt zwaar, omdat de editor onbetrouwbare QTI-pakketten opent en rendert. Wordt de
webview misbruikt, dan heeft de aanvaller toegang tot elk pad dat ooit gekozen is.

**Opties.**
- (a) De plugin accepteren zoals hij is: het werkt, maar de scope groeit onbeperkt en er is
  geen intrekking.
- (b) De plugin accepteren en bij verwijderen uit Recent het pad verbieden: dat breekt het
  opnieuw openen van hetzelfde bestand.
- (c) Een kleine eigen Rust-module die alleen de paden bewaart die de app nog nodig heeft.

**Keuze: (c).** `tauri-plugin-persisted-scope` gaat eruit, en `apps/desktop/src-tauri` krijgt
een module `granted_paths`:
- **Vastleggen.** De module luistert naar scope-events (`PathAllowed`, dus van de dialog). Hij
  legt het pad vast in `granted-paths.json` in app-data, met het tijdstip en of het een
  bestand of map is. De lijst blijft beperkt tot de 20 meest recente paden: 10 voor Recent
  plus marge voor open en herstelde tabs.
- **Afschermen.** `granted-paths.json` staat zelf in de fs-scope als `forbid_file`. De webview
  kan het bestand dus niet lezen of schrijven; alleen Rust beheert het.
- **Herstellen bij de start.** Bij `setup` roept de module voor elk pad `allow_file` aan, of
  `allow_directory(…, true)` voor een map-pakket.
- **Intrekken.** Een command `release_granted_path(path)` kan alleen paden *verwijderen*, nooit
  toevoegen. `forgetRecent` roept het aan, en ook het weggooien van een herstelde tab die niet
  meer in Recent staat. Het intrekken werkt vanaf de volgende start, want Tauri kan een pad
  tijdens de sessie niet uit de scope halen. Binnen de sessie blijft het gedrag zoals bij
  een vers gekozen pad.

**Waarom.** Zo bevat de scope na een herstart precies wat de gebruiker in Recent ziet plus de
herstelde tabs, en niets meer. Het voldoet aan de voorwaarde "verwijderen uit Recent haalt
het pad uit de scope" zonder dat het pad voorgoed geblokkeerd raakt. De webview kan de lijst
niet uitbreiden. Het kost ongeveer honderd regels Rust en vervangt een afhankelijkheid.

**Gevolgen.**
- `frontend-platform` vervangt de plugin door de module, roept het command aan vanuit
  `forgetRecent` en vanuit het weggooien van een hersteltab, en zet de permissie voor het
  command in `capabilities/default.json`.
- Tests: een Rust-unittest voor begrenzen en verwijderen (zonder webview), en een
  contracttest in `packages/platform` die controleert dat `forgetRecent` het command aanroept.
- Er wordt nooit "alles wat ooit gekozen is" teruggezet. Een pad dat uit de lijst valt, moet
  de gebruiker opnieuw kiezen in de open-dialoog. Die terugval bestaat al in `openRecent`.

## Aanvulling 2026-12-05: atomisch opslaan

Opslaan schreef met `plugin-fs` in één aanroep over het doelbestand. Een crash of een volle schijf
liet een halve zip achter. Nu schrijft de Rust-opdracht `write_file_atomic` (`apps/desktop/src-tauri/src/atomic_write.rs`):
- de bytes gaan als ruwe body (geen JSON-array van een hele zip), het pad in de header `path`;
- de opdracht schrijft alleen paden die in de fs-scope vallen (het bestand uit het opslaan-dialoog,
  of een bestand in een gekozen map) en verbreedt de scope niet; verboden paden (de lijst met
  toegestane paden) blijven verboden;
- tijdelijk bestand in dezelfde map, `sync_all`, dan hernoemen over het doel; bij een fout wordt het
  tijdelijke bestand weggehaald en blijft het oude bestand heel;
- capability: alleen `allow-write-file-atomic` erbij.

Een map als doel schrijft elk bestand zo, `imsmanifest.xml` als laatste, en verwijdert daarna wat
niet meer bestaat. Een crash tussendoor kan nog een mengsel van oude en nieuwe bestanden geven, maar
nooit een half bestand. De recent-lijst en de herstelkopieën in app-data gaan er ook doorheen, met de
header `base: appData` (het pad is dan relatief aan app-data, mag er niet uit, en de mappen worden
aangemaakt); `meta.json` van een herstelkopie blijft als laatste, zodat een halve kopie niet wordt
aangeboden. Alleen de hartslagbestanden van het venster (een tijdstempel) schrijven nog met `plugin-fs`.

## Aanvulling 2026-12-19: slepen op het venster en een rapport opslaan

Gevraagd voor de QTI 2.x-import (ADR 0063).

**Slepen.**

- In Tauri krijgt de webview bij een drop geen bestanden in de DOM (`dragDropEnabled` staat aan).
  De paden komen via `getCurrentWebview().onDragDropEvent`.
- plugin-fs zet een gesleept pad zelf in de fs-scope: `scope_dropped_paths` staat standaard aan,
  en mappen gaan recursief mee. Die toevoeging geeft `Event::PathAllowed`, dus de grantlaag legt
  het pad vast zoals bij de dialoog. Recent werkt daardoor ook na een herstart.
- Het contract is `PlatformStorage.onDrop(listener, onError)` en `capabilities.nativeDrop`
  (desktop true, web false). Op het web luistert de app zelf op de DOM-drop en gebruikt
  `openFiles`.
- Een `.zip` of `.xml` wordt als bestand geopend, al het andere als pakketmap. Bij meerdere paden
  telt het eerste. Een bestand dat geen pakket is, gaat naar `onError`.
- Risico: de volgorde tussen het Rust-event (scope) en het JS-event. Beide komen uit dezelfde
  ronde van de event-loop, en de JS-kant leest het bestand pas daarna, dus asynchroon. Komt er
  toch `permission-denied`, dan gaat dat naar `onError` en kan de gebruiker _Open…_ gebruiken.
  Op Windows en macOS moet dit in de rooktest met de CI-artefacten bekeken worden.

**Een rapport opslaan.**

- `Platform.files.saveText({ suggestedName, filters, text: (extension) => string })`.
- Desktop: de opslagdialoog met de filters. Laat de gebruiker de extensie weg, dan komt de eerste
  van het eerste filter erbij.
- Chromium: `showSaveFilePicker` met dezelfde types.
- Firefox en Safari: een download met de extensie van `suggestedName`.
- Het resultaat noemt de gekozen extensie, en de app levert de inhoud daarbij (`.txt` of `.json`).

**Een naam zonder extensie (rooktest Linux, 2026-12-19).**

- De dialoog zet alleen het pad in de scope zoals het getypt is. GTK voegt de extensie van het
  gekozen filter niet toe, en wisselen van filter verandert de naam niet. Wie `rapport` typt,
  krijgt dus het pad `rapport` terug.
- De app schrijft dan `rapport.json`. Dat pad stond niet in de scope, dus het schrijven werd
  geweigerd: "Could not write the file". Bij _Save package_ gebeurde hetzelfde met `.zip`
  ("Could not write the package"). Die fout zat al op main.
- Besluit: een Rust-command `allow_with_extension(path, extension)` zet precies dat ene buurpad in
  de scope. Het pad krijgt één extensie uit een vaste lijst (`zip`, `xml`, `txt`, `json`), in
  dezelfde map. Dat gebeurt alleen als het gekozen pad zelf in de scope staat, en als het nieuwe
  pad niet verboden is. De scope wordt dus één bestand groter, met de naam die de gebruiker koos.
  De toevoeging geeft `PathAllowed`, dus Recent werkt ook na een herstart. De getypte naam gaat
  weer van de bewaarde lijst; die neemt anders een van de 20 plaatsen in.
- Gebruikt door `pickSaveTarget` en `saveText`. Weigert het command, dan meldt de app "Could not
  use that name", en wordt er niets geschreven.
- Overwogen: het pad schrijven zoals de dialoog het teruggeeft, zonder extensie. Dat werkt wel,
  maar het bestand heeft dan geen extensie. Openen en Recent herkennen het formaat aan de
  extensie, dus dat valt af. De scope in de capability ruimer maken valt ook af.
- Kies je het filter JSON en houd je de naam `rapport.txt`, dan wordt het tekst. De extensie in de
  naam beslist, en de dialoog zegt niet welk filter gekozen is.

## Aanvulling 2026-12-24: Quit en onopgeslagen werk

Sluiten van een venster en File > Exit vragen per venster naar onopgeslagen werk. Tauri's standaardmenu op macOS
beëindigt de app met het systeemeigen Quit, zonder die vraag. Daarom:

- Op macOS vult de frontend het systeemmenu (ADR 0012) uit hetzelfde commandomodel als de menubalk elders
  (`appMenu.ts`, Menu-API van `@tauri-apps/api`): dezelfde menu's, teksten uit i18n, aan/uit en vinkjes uit de
  commandostatus. About en Settings staan in het appmenu; Cut, Copy, Paste en Select all zijn systeemitems, zodat ze ook
  in tekstvelden werken; achter een dialoog staan alle commando's uit en zijn Undo en Redo die van het tekstveld.
- Quit (Cmd+Q) is een eigen item. Geen enkel item heeft een handler in de pagina: het menu is er een voor alle vensters,
  dus Rust (`app_menu.rs`) stuurt wat gekozen is naar het voorste venster, en dat venster zet bij focus zijn eigen menu.
- Op alle platforms wordt een `ExitRequested` zonder code tegengehouden zolang er een venster is, en naar dezelfde Exit
  geleid. Zonder venster (het laatste is gesloten) en met een code (`exit_app`) gaat de exit door.

**Beperking van tao 0.37.3:** de macOS-delegate kent alleen `applicationWillTerminate:`, niet
`applicationShouldTerminate:`. Quit in het Dock, afmelden en afsluiten van de Mac komen daarom niet bij
`ExitRequested` en vragen niets. Dat accepteren we: de herstelkopie wordt bij de volgende
start als "Recovered" aangeboden. Die kopie wordt 0,5 s na de eerste wijziging sinds het opslaan geschreven, daarna
uiterlijk 5 s na een wijziging; alleen wat daarbinnen valt kan verloren gaan. Open bij Tauri: [tauri#9198](https://github.com/tauri-apps/tauri/issues/9198);
in de tao-repository is geen issue gevonden. Zelf melden we niets.

## Bronnen

- Tauri 2-prerequisites (Linux, rustup):
  https://v2.tauri.app/start/prerequisites/
  (bron: `tauri-apps/tauri-docs`, `src/content/docs/start/prerequisites.mdx`)
- GitHub Actions-pipeline en `tauri-action`: https://v2.tauri.app/distribute/pipelines/github/ ;
  https://github.com/tauri-apps/tauri-action
- AppImage (glibc-basis, `bundleMediaFramework`): https://v2.tauri.app/distribute/appimage/
- Windows-installer en WebView2-modi: https://v2.tauri.app/distribute/windows-installer/
- macOS-ondertekening, ad-hoc: https://v2.tauri.app/distribute/sign/macos/
- WebDriver-tests: https://v2.tauri.app/develop/tests/webdriver/
- Apple: een app van een onbekende ontwikkelaar openen:
  https://support.apple.com/guide/mac-help/open-a-mac-app-from-an-unknown-developer-mh40616/mac
- File System Access API, browserondersteuning:
  https://developer.mozilla.org/en-US/docs/Web/API/File_System_API
