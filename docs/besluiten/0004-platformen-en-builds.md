# 0004 — Platformen, builds en opslag-adapter

Datum: 2026-11-26 · Status: aanvaard (2026-12-25; gebouwd: web- en Tauri-build met de platform-adapters, release-workflow). Voorstel: architect

Audit 2026-12-26 (66da0455): geldt en is gebouwd, ook ARM64-Linux (aanvulling 2026-12-25 (3)); updater en ondertekening wachten op de opdrachtgever. Zie `docs/team/adr-audit-2026-12-26.md`.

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
| Linux x64 | **AppImage**, **.deb**, **.rpm** | AppImage voor "overal"; .deb/.rpm gebruiken de systeem-WebKitGTK. Daarnaast **Linux ARM64**: .deb en .rpm, op `ubuntu-22.04-arm` (aanvulling 2026-12-25 (3)). |

Het previewpaneel speelt media af (`qti-media-interaction`). Daarom zetten we
`bundle > linux > appimage > bundleMediaFramework: true`, zodat de AppImage de
GStreamer-plugins meeneemt (Tauri-docs, AppImage).

### Ongetekende builds (voorlopig)

| Platform | Wat de gebruiker ziet | Wat we doen |
|---|---|---|
| Windows | SmartScreen: "Windows protected your PC" → *More info* → *Run anyway* | Uitleg met schermafbeelding in de releasenotes. |
| macOS | Gatekeeper weigert de app eerst. Sinds macOS 15 werkt de omweg via Control-klik → *Open* niet meer; het moet via *Systeeminstellingen → Privacy en beveiliging → Toch openen*. | **Ad-hoc ondertekenen** (`signingIdentity: "-"`): op Apple Silicon is een handtekening verplicht om überhaupt te starten. Dit voorkomt de Gatekeeper-melding niet (Tauri-docs, macOS signing). Stappen in de releasenotes. |
| Linux | Geen blokkade | SHA-256-checksums in de release (`SHA256SUMS.txt`); geen GPG (zie aanvulling 2026-12-25). |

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
  alleen Windows en Linux. De minimum-macOS-versie staat in `tauri.conf.json`
  (`minimumSystemVersion` 13.3, zie aanvulling 2026-12-25).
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
- **ARM64-Linux** bouwen we sinds aanvulling 2026-12-25 (3) wel (deb en rpm); een **offline WebView2-installer** is bewust uitgesteld.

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

## Aanvulling 2026-12-25: minimum-macOS, checksums en ARM64-Linux

**Minimum-macOS: 13.3.** `bundle.macOS.minimumSystemVersion` in `tauri.conf.json`. Tauri zelf
kan vanaf 10.13 (de standaard in het config-schema van `@tauri-apps/cli` 2.12.6), maar de app
draait in WKWebView, en die WebKit is die van het systeem. Wat wij nodig hebben:

- Vite 8 bouwt voor "Baseline Widely Available" (`build.target` niet gezet): `safari16.4`
  (`ESBUILD_BASELINE_WIDELY_AVAILABLE_TARGET` in Vite 8.3.8). Wat daarna komt, wordt niet
  omgezet.
- De Citolab-player gebruikt `ElementInternals` (`attachInternals`, en
  `"states" in ElementInternals.prototype` in `@citolab/qti-components` 9.6.2), onder meer voor de
  rol en waarde van interacties. Safari heeft `ElementInternals` sinds 16.4.
- Onze eigen code gebruikt ES2023 (`toSorted`, `tsconfig.base.json` target ES2023, Safari 16),
  `structuredClone` en `:has()` (Safari 15.4) en `inert` (15.5).

Het minimum is dus WebKit 16.4. macOS 13.3 (Ventura, maart 2023) heeft Safari 16.4 aan boord.
macOS 11 en 12 kunnen Safari 16.4 ook krijgen, als losse update, maar `minimumSystemVersion`
kijkt naar de macOS-versie, niet naar de Safari-versie. Een gebruiker van macOS 12 zonder die
update zou een app krijgen die opent en dan geen vragen toont. 13.3 is het laagste dat het
zeker geeft.

- **Risico.** We testen WebKit alleen in de nieuwste versie (Playwright WebKit, WebKitGTK in de
  rooktest). Op 13.3 zelf draait geen test. Gaan we iets gebruiken dat nieuwer is dan Safari
  16.4 (bijvoorbeeld CSS `@starting-style` of `Promise.withResolvers`, Safari 17.x), dan moet
  dit getal mee omhoog. Zet in dat geval `build.target` in `apps/web/vite.config.ts` gelijk,
  zodat de build het minimum ook afdwingt.

**Linux: SHA-256-checksums, geen GPG.** De release-workflow zet na de builds
`SHA256SUMS.txt` in dezelfde conceptrelease (job `checksums` in `.github/workflows/release.yml`).
Daarmee ziet een gebruiker of een download heel is (`sha256sum -c SHA256SUMS.txt
--ignore-missing`); dat geldt ook voor Windows en macOS. GPG laten we liggen: een GPG-handtekening
helpt alleen als de gebruiker de publieke sleutel uit een andere bron vertrouwt, en die sleutel
hoort bij de opdrachtgever, net als de certificaten voor Windows en macOS en de sleutel van de
updater. Checksums zeggen niet wie de release maakte, alleen dat het bestand gelijk is aan wat de
build op GitHub maakte; ze staan op dezelfde plek als de bestanden.

**ARM64-Linux: niet bouwen.** *(Herzien in aanvulling 2026-12-25 (3): de repo is openbaar, we bouwen ARM64 nu wel.)* Opties waren: (1) een ARM64-build op GitHub-runners, (2)
cross-compileren vanaf x64, (3) niet bouwen. Keuze: 3.

- Gratis ARM64-runners zijn er alleen voor openbare repo's; deze repo is privé. Cross-compileren
  met WebKitGTK 4.1 vraagt een sysroot met de hele GTK-stapel en kan niet getest worden zonder
  ARM-machine.
- Wie op ARM64-Linux werkt (Raspberry Pi, Linux op een Chromebook of ARM-laptop), heeft de
  webversie. Die is volwaardig (ADR 0002, 0004); alleen opslaan naast het origineel werkt anders
  dan op desktop.
- We komen hierop terug als de repo openbaar wordt (dan kost een runner niets) of als docenten er
  om vragen. De matrix in `release.yml` krijgt dan een `ubuntu-22.04-arm`-regel en de rooktest
  draait daar ook.

Niet in deze aanvulling: de Tauri-updater en code-ondertekening voor Windows en macOS. Die hangen
af van sleutels en certificaten van de opdrachtgever.

## Aanvulling 2026-12-26: deb en rpm als standaard, de updater achter een vlag

**Linux: deb en rpm standaard, de AppImage op verzoek** (besluit lead, na de meting in
`docs/status.md`, Grootte).

- *Context.* De AppImage is 158 MiB, de deb en de rpm zijn elk 4,4 MiB. Het verschil zit in wat de
  AppImage meeneemt: WebKitGTK met ICU (157 MiB uitgepakt) en GStreamer met ffmpeg en codecs
  (122 MiB uitgepakt), via `bundleMediaFramework`.
- *Opties.*
  1. De AppImage houden en de GStreamer-set afslanken. Afgewezen: dan speelt H.264/AAC niet meer
     af, en dat risico is te groot.
  2. deb en rpm als standaard en de AppImage alleen op verzoek.
  3. Alles houden.
- *Keuze: 2.* `release.yml` bouwt voor Linux `--bundles deb,rpm`. Met de repositoryvariabele
  `QTI3_APPIMAGE=on` komt de AppImage erbij, met dezelfde instellingen als voorheen.
- *Gevolg voor media.* deb en rpm gebruiken de WebKitGTK en de GStreamer van het systeem. Daarom
  staan ze in `tauri.conf.json`, en `tauri-config.test.ts` houdt dat zo:
  - de deb vraagt `gstreamer1.0-plugins-base` en `-good` (`depends`) en beveelt `gstreamer1.0-libav`
    en `-plugins-bad` aan (`recommends`);
  - de rpm vraagt `gstreamer1-plugins-base` en `-good`, en beveelt `gstreamer1-plugin-openh264` en
    `gstreamer1-plugin-libav` aan.
- *Risico.*
  - Op Fedora zit H.264 niet in de standaardbronnen. Zonder openh264 of RPM Fusion speelt een
    MP4-video in de preview dan niet; audio en WebM wel. Dat hoort in de releasenotes. Wie het
    zeker wil, neemt de AppImage of de webversie.
  - Een distributie met een te oude WebKitGTK (ouder dan 4.1) kan de deb of rpm niet installeren.
  - De AppImage blijft bouwbaar, maar wordt niet meer bij elke release getest.

**De Tauri-updater: klaargezet, niet aan.** Uitleg en stappen voor de opdrachtgever staan in
`docs/release.md`.

- *Vorm.* Er zijn drie vlaggen:
  - de Cargo-feature `updater` (`tauri-plugin-updater` 2.14.1 als optionele dependency);
  - de overlay `tauri.updater.conf.json` (`--config`), met de publieke sleutel en het endpoint
    als placeholder en `createUpdaterArtifacts`;
  - de repositoryvariabele `QTI3_UPDATER=on` in `release.yml`.
- *Gedrag zonder vlaggen.* De commando's `update_check` en `update_install` bestaan in elke build.
  Zonder de feature geven ze "geen update" en "niet aanwezig". De webview kent ze als
  `platform.updates`. De hoofdconfiguratie heeft geen updater-sectie; een Rust-test bewaakt dat.
- *Waarom zo.*
  - Een gewone build bevat geen updater-code en vraagt niets aan een server.
  - Met `createUpdaterArtifacts` stopt de build zonder privésleutel. Een updater-build zonder
    handtekening is daardoor niet mogelijk.
  - Er zijn geen sleutels gemaakt: die zijn van de opdrachtgever.
- *Licenties.* Met de feature komen er Rust-crates bij. `cargo about --features updater` accepteert
  ze allemaal (2026-12-25). De workflow maakt de notices dan opnieuw. `cargo-deny` in CI kijkt nu
  alleen naar de standaardfeatures; zet de updater aan, dan moet `features = ["updater"]` in
  `deny.toml`.
- *UI.* *Help › Check for updates…* staat alleen in het menu van een build met de feature. Die
  build zet bij het laden `window.__QTI3_UPDATER__` (een plugin-initscript in `updater.rs`); alleen
  dan heeft `platform.updates` een waarde. Het venster zegt of er een nieuwere versie is, toont de
  release notes en installeert op verzoek, waarna de app herstart. Een mislukte check zegt dat,
  zonder technische foutmelding.

**Release-profiel: `opt-level` blijft 3.** `"s"` maakt het programma 1,5 MiB kleiner (8,9 →
7,4 MiB). De start was gemeten niet sneller: mediaan 1,31 s tegen 1,67 s, met veel spreiding. De
winst in de ingepakte deb en rpm is nog kleiner.

## Aanvulling 2026-12-25 (2): de bestanden naast een los geopend item

**Context.** Doorloop desktop ontwerper-b, stap 28 (H). Een item dat als één `.xml` wordt
geopend, noemt zijn plaatjes met een pad ernaast (`images/CBG.png`). De open-dialoog zet alleen
dat ene `.xml` in de fs-scope. De app las daarom alleen het item: de pagina en de preview toonden
lege plaatjes, en Problems zei zeven keer dat het bestand "not next to this file" stond. Dat was
onwaar, want de bestanden stonden er wel. In de browser is het hetzelfde: een bestand uit de
file picker geeft geen toegang tot zijn map.

**Opties.**
- (a) De map van het gekozen bestand in de scope zetten (`allow_directory`, recursief). Dat is
  eenvoudig, maar een los item staat vaak in Documenten of Downloads. Een overgenomen webview mag
  dan die hele map lezen en schrijven, en `granted_paths` bewaart hem over herstarts.
- (b) Alleen de bestanden waarnaar het item verwijst. Rust moet dan het item zelf ontleden om
  te weten wat het noemt: dat is dubbel werk en een tweede parser van onbetrouwbare XML.
- (c) Een smal Rust-commando `read_beside(item, path)` dat één bestand leest, zonder de scope te
  verruimen. Het commando controleert alles zelf.

**Keuze: (c).** `apps/desktop/src-tauri/src/read_beside.rs` leest een bestand alleen als:
- het item in de fs-scope staat (de gebruiker koos het) en het doel niet verboden is;
- het pad relatief is, zonder `..`, zonder verborgen delen (`.git`), zonder `\` en `:`
  (Windows-schijf of -stream);
- het ook na het volgen van links onder de map van het item ligt;
- het een extensie heeft van iets dat een item laadt (plaatjes, geluid, film, ondertitels, stijl,
  PCI-module) en het een bestand is van hooguit 64 MiB.

Niets wordt geschreven of bewaard. Het antwoord onderscheidt `missing` (gekeken, er is niets) van
`refused`. Een overgenomen webview kan zo hooguit media lezen onder de map van een item dat de
gebruiker opende.

**In de app.** `OpenedPackage.beside` is er alleen voor één `.xml` op een platform dat ernaast kan
kijken. `apps/web/src/shell/besideFiles.ts` leest vóór de eerste weergave de media die het item
noemt (`cp.documentReferences`):
- de pagina, Try it en de preview tonen ze;
- de controle telt ze als aanwezig;
- Save as .zip of als map neemt ze mee;
- Save naar het `.xml` zelf schrijft alleen de vraag, want de plaatjes staan er al.

**De melding.** Alleen wat echt gezocht en niet gevonden is, heet "not next to this file". Kan
het platform niet kijken (de browser), dan zegt de melding dat de editor niet naast een los
geopend bestand kan kijken. De melding raadt aan de map te openen (Open package folder…, waar de
browser dat kan) of het pakket (.zip), of het plaatje opnieuw te kiezen.

**Niet gedaan.**
- In de browser is er geen knop om alsnog een map te kiezen voor één los item.

**Omzetten en herstellen.**
- Een QTI 2.x-bestand dat bij het openen wordt omgezet (ADR 0063) wordt een nieuw pakket. De
  gelezen plaatjes gaan in dat pakket, met een `file` in het manifest. De eerste Save biedt
  daarom `.zip` aan.
- De herstelkopie van een los `.xml` bevat de gelezen bestanden al. De tabbladen van de kopie
  onthouden welke bestanden ernaast stonden en welke ontbraken. Na herstel telt dat weer zo, ook
  als de schijf intussen veranderd is: er wordt niet opnieuw gelezen. Save naar het `.xml`
  schrijft weer alleen de vraag (zonder dit faalde die Save na een crash).

**Risico.** Media onder de map van een gekozen item zijn leesbaar voor de webview zolang de app
draait. Dat is minder dan bij optie (a), maar meer dan alleen de genoemde bestanden.

## Aanvulling 2026-12-25 (3): ARM64-Linux toch bouwen

**Context.** Aanvulling 2026-12-25 sloot ARM64-Linux uit omdat gratis ARM64-runners er alleen voor
openbare repo's zijn en deze repo privé was. De repo is nu openbaar (`gh api repos/feyst/qti3-editor`:
`visibility: public`). Daarmee vervalt de belangrijkste reden. Doelgroep: Raspberry Pi 4/5,
ARM-laptops met Linux, Linux op een ARM-Chromebook.

**Opties.**

1. Native bouwen op de GitHub-runner `ubuntu-22.04-arm` (zelfde Ubuntu als de x64-build, dus
   dezelfde glibc-ondergrens en WebKitGTK 4.1).
2. Cross-compileren vanaf x64: een sysroot met de hele GTK-stapel, en niet te testen zonder
   ARM-machine.
3. Niet bouwen (de oude keuze); ARM64-gebruikers hebben de webversie.

**Keuze: 1, met deze grenzen.**

- `release.yml` (publish) krijgt een regel `ubuntu-22.04-arm` met `--bundles deb,rpm`. Geen
  AppImage: die is al op x64 alleen op verzoek (aanvulling 2026-12-26), en `linuxdeploy` voor
  aarch64 is een extra bron van fouten zonder vraag ernaar.
- `tauri-check.yml` draait ook op `ubuntu-22.04-arm`: fmt, clippy, `cargo test`, het platformcontract
  en een debugbuild. Vóór een release (release.yml) en bij een push naar main (ci.yml), **niet** bij
  een pull request, net als Windows en macOS. De job draait parallel aan de rest; hij verlengt de
  CI-tijd van een pull request dus niet en die van main alleen als hij de traagste is (x64-Linux duurt
  met warme cache 1,5 min).
- **Geen ARM64-rooktest in CI.** De desktop-rooktest (x64) duurde 13,5 min, waarvan 10,5 min de
  test zelf. Hij draait daarom in drie parallelle shards (`QTI3_SMOKE_SHARD`, ci.yml), elk met een
  eigen build. Een ARM-kopie zou er nog drie runners bij zetten, die elk de app en tauri-driver
  bouwen, voor fouten die zelden alleen op ARM optreden. De debugbuild uit tauri-check (een week
  bewaard als artefact) is er voor een handmatige rooktest op een ARM-machine.
- Code en scripts hoeven niet te veranderen: de Rust-code heeft geen arch-specifieke delen,
  `pnpm-lock.yaml` bevat de linux-arm64-gnu-bindingen van rolldown en esbuild, en
  `smoke/provision.sh` haalt WebKitWebDriver met `apt-get download` voor de eigen architectuur.
- De bestandsnamen botsen niet: Tauri noemt ze `_arm64.deb` en `.aarch64.rpm`, naast `_amd64.deb` en
  `.x86_64.rpm`. `SHA256SUMS.txt` neemt ze vanzelf mee.

**Waarom.** Het kost niets meer, de build is dezelfde als op x64 met een andere runner, en de
webversie blijft de terugvaloptie. Opslaan naast het origineel en media naast een los item werken
op desktop zonder de beperkingen van de browser.

**Risico's.**

- **Nooit gedraaid.** De ARM-build is lokaal niet te maken (de werkmachine is x64). De eerste run van
  release.yml of van ci.yml op main is de eerste test. Faalt die, dan staat `fail-fast: false`: de
  andere installers komen er wel.
- **Runner-label.** `ubuntu-22.04-arm` en `ubuntu-24.04-arm` zijn de labels van GitHub voor
  openbare repo's. Wordt de repo weer privé, dan blijven die jobs in de wachtrij hangen
  (geen runner); haal dan de regels uit release.yml en ci.yml.
- **Geen rooktest op ARM.** Een fout die alleen bij het draaien op ARM optreedt (WebKitGTK-gedrag,
  GStreamer-plugins voor media) zien we pas bij een gebruiker of een handmatige test.
- **Ondertekening** speelt op Linux niet; de checksums gelden net als voor x64.

Niet in deze aanvulling: een ARM64-AppImage, Windows on ARM (`windows-11-arm`) en een aparte
Apple-Silicon-dmg (de universele dmg dekt die al).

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
