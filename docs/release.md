# Release en updater

Hoe een release ontstaat, en wat er nodig is om de Tauri-updater aan te zetten. De besluiten zelf
staan in ADR 0004 (platformen en builds).

## Een release maken

1. Zet het versienummer in `apps/desktop/src-tauri/tauri.conf.json` (`version`).
2. Tag de commit met `v<versie>`, bijvoorbeeld `v0.2.0`, en push de tag.
3. `.github/workflows/release.yml` controleert eerst Windows, macOS en Linux (x64 en ARM64) en bouwt dan de
   installers:
   - Windows: NSIS en MSI, voor x64 en ARM;
   - macOS: één universele dmg voor Apple silicon en Intel, ad-hoc ondertekend;
   - Linux: deb en rpm, voor x64 en ARM. De AppImage (ongeveer 160 MiB) komt er alleen bij als de
     repositoryvariabele `QTI3_APPIMAGE` op `on` staat (ADR 0004, aanvulling 2026-12-26). ARM op Linux draait op een ARM-runner van GitHub (aanvulling 2026-12-25 (3)).
4. De installers komen in een **concept-release** (draft), met `SHA256SUMS.txt` erbij. Een tweede run
   voor dezelfde versie vervangt de bestanden in dat concept. Is de versie al gepubliceerd, dan stopt
   de run.
5. Controleer de concept-release en publiceer hem met de hand.

Standaard zit er nergens een handtekening op. Wat de gebruiker daardoor ziet, staat in ADR 0004
onder "Ondertekening". Met de schakelaars hieronder gaat dezelfde tag ook naar de stores.

## De stores en ondertekening

**Stand: klaargezet, niet aan.** Het besluit staat in
[ADR 0074](besluiten/0074-storepakketten.md). Er zijn drie repositoryvariabelen (*Settings → Secrets
and variables → Actions → Variables*). Alleen de waarde `on` zet iets aan.

| Variabele | Wat een `v*`-tag dan ook doet |
|---|---|
| `QTI3_MSSTORE` | MSIX maken (x64 en ARM samen in één upload) en indienen bij de Microsoft Store |
| `QTI3_APPSTORE` | app voor de Mac App Store maken, ondertekenen en uploaden naar App Store Connect |
| `QTI3_MACOS_SIGN` | de dmg op GitHub ondertekenen (Developer ID) en laten notariseren |

Start je de workflow *Release* met de hand (*Run workflow*), dan maakt hij de storepakketten wel,
maar dient hij niets in. De pakketten staan dan als artifact bij de run.

### Eenmalig inrichten met het script

Eén commando regelt alles wat een script mag regelen. Het werkt in Linux, in WSL op Windows en op een Mac:

```sh
bash <(curl -fsSL https://raw.githubusercontent.com/feyst/qti3-editor/main/apps/desktop/setup/start.sh)
```

Het haalt zelf Node en de GitHub CLI op als die ontbreken, in `~/.cache/qti3-editor-setup`, en laat je inloggen
bij GitHub. Daarna maakt het de sleutels en certificaten en zet het alle secrets en variabelen in GitHub.
Wat je zelf moet doen, vraagt het stap voor stap; het opent de pagina en toont gedownloade bestanden
uit *Downloads*, in WSL ook die van Windows.

Eén onderdeel kiezen kan met `updater`, `appstore`, `dmg` of `microsoft` achter het commando. Je mag het opnieuw
draaien: wat er al is, blijft. Het trekt nooit een certificaat in.

De privésleutels komen ook in de map `qti3-editor-keys` in je thuismap. Zet die bestanden in een
wachtwoordkluis en verwijder de map. Wil je het script later opnieuw draaien, zet ze dan eerst terug.

**Dit blijft handwerk:**

| Onderdeel | Zelf doen | Waarom |
|---|---|---|
| Updates | niets | |
| Mac App Store | lid worden van het Apple Developer Program, twee API-sleutels maken, de app aanmaken in App Store Connect | Apple heeft hier geen API voor |
| Mac App Store | winkelteksten, schermafbeeldingen en indienen voor beoordeling | niet gebouwd |
| macOS-download | één certificaat aanvragen; het script maakt de aanvraag en geeft de link | Apple geeft dit certificaat alleen aan de accounthouder zelf |
| Microsoft Store | account maken, de naam reserveren, een Entra-app met de rol *Manager* toevoegen, de eerste versie indienen | Microsoft staat dit niet via de API toe |

### Mac App Store

De licentie is akkoord volgens de opdrachtgever (2026-12-25, ADR 0074). Bewaar de toestemming van
Citolab bij het project; zonder die toestemming hoort deze schakelaar uit.

Maak in [App Store Connect](https://appstoreconnect.apple.com/access/integrations/api) twee
**team**sleutels en download ze:

- *QTI 3 Editor setup*, rol **Admin**. Alleen die rol mag certificaten maken. Deze sleutel blijft op je
  computer; trek hem na het inrichten in.
- *QTI 3 Editor GitHub*, rol **App Manager**. Deze gaat naar GitHub en uploadt de app.

Het script vraagt vanzelf om de rest. Het gebruikt certificaten die alleen voor de Mac zijn. Weigert
Apple die, dan maakt het een algemeen distributiecertificaat. Daarvan mag een team er maar weinig
hebben; Expo gebruikt ze ook voor iPhone-apps.

Een tag zet de build in App Store Connect en TestFlight. **Indienen voor beoordeling doe je daar met
de hand.**

Laat iemand met een Mac de eerste build in TestFlight proberen, vooral een pakketmap opslaan en
*Recent* na een herstart. Opslaan als één bestand wordt automatisch getest. De sandbox geeft na een
herstart geen toegang meer tot eerder gekozen bestanden; de app hoort dan om het bestand te vragen.

De certificaten verlopen na een jaar. Draai het script dan opnieuw.

### De dmg buiten de App Store

Hiervoor is hetzelfde Apple-account genoeg, en de licentie is geen bezwaar. Kies `dmg` in het script. De
notarisatie gebruikt de sleutel *QTI 3 Editor GitHub*.

De Windows-installers op GitHub (NSIS en MSI) blijven ongetekend. Daarvoor is een eigen certificaat
nodig.

### Microsoft Store

De Store ondertekent de MSIX zelf; een eigen certificaat is niet nodig.

1. Maak een ontwikkelaarsaccount in Partner Center en reserveer de naam *QTI 3 Editor*.
2. Koppel een Microsoft Entra-tenant aan het account, voeg een Entra-app toe met de rol *Manager* en maak
   daar een sleutel voor.
3. Zet `version` in `tauri.conf.json` en `apps/desktop/package.json` op `1.0.0` of hoger. De Store
   weigert versies die met 0 beginnen.
4. Kies `microsoft` in het script. Het controleert de gegevens en haalt de identiteit van de app op.
5. Start *Release* met de hand, download het artifact `store-msix` en dien die **eerste versie zelf in**
   via Partner Center, met de teksten, schermafbeeldingen en de leeftijdsvragenlijst. Wacht tot de app in
   de Store staat.

Vanaf dan gaat elke tag vanzelf naar de certificering. Dit werkt alleen voor een gratis app.

### Proberen zonder tag

Start *Release* met de hand en vink **trial** aan. Dat bouwt, ondertekent en notariseert alles, en laat Apple het
pakket voor de App Store controleren. De concept-release en de stores blijven zoals ze zijn.

### De eerste run op Windows en macOS

Tot 2026-12-25 heeft de release-workflow op Windows en macOS nooit verder gedraaid dan
`build:tauri`. Wat daarna komt, is daar dus nog niet bewezen. Nagelopen zonder runner:
- **Hoofdletters in bestandsnamen.** Windows en macOS maken geen onderscheid tussen hoofd- en
  kleine letters, Linux wel. `apps/web/src/fileNameCase.test.ts` bewaakt dat twee modules niet
  alleen daarin verschillen.
- **Clippy voor Windows.** Lokaal gecontroleerd met `--target x86_64-pc-windows-msvc`. Een
  testhulp die alleen Unix-tests gebruiken, gaf daar dead code; die staat nu achter `cfg(unix)`.
  Met `--features updater` lukt de check lokaal niet: `ring` wil een C-compiler voor Windows.
- **Clippy voor macOS** lukt lokaal niet (`objc2` heeft de macOS-SDK nodig). De macOS-takken in de
  code zijn met de hand nagelezen.
- **Regeleinden.** De Windows-runners checken uit met `core.autocrlf=true`. `.gitattributes` houdt
  tekst op LF, zodat ingesloten bestanden en fixtures overal gelijk zijn.

Wat de eerste run nog moet laten zien:
- **`cargo test` op Windows en macOS.** Die tests draaiden nog nooit, ook de tests die alleen op
  Windows draaien (`atomic_write.rs`: schijfletters en `\`). De scope-tests vergelijken
  gecanonicaliseerde paden: `\\?\`-prefixen op Windows en `/private/var` op macOS. Dat verwerkt
  Tauri zelf, maar het is nog niet gezien.
- **De dmg.** `bundle_dmg.sh` stuurt Finder aan met AppleScript. Op gedeelde macOS-runners geeft dat
  soms "Resource busy" of een time-out. Dan helpt een nieuwe poging (re-run job).
- **De MSI.** WiX zet `licenseFile` (GPL-tekst als `.txt`) om naar RTF. De versie moet uit drie
  getallen bestaan: `0.1.0` mag, `0.1.0-beta` niet.
- **workflow_dispatch zonder tag.** tauri-action maakt dan zelf een concept-release `v0.1.0` op de
  gekozen commit. De tag ontstaat pas bij het publiceren. Een tweede run vult dezelfde
  concept-release aan: verwijder die eerst als je een schone wilt.
- **Ondertekening.** Er zijn geen secrets nodig: Windows is niet ondertekend en macOS is ad-hoc
  (`signingIdentity "-"`). SmartScreen en Gatekeeper waarschuwen, zoals ADR 0004 beschrijft.
- **De updater** blijft uit zolang `QTI3_UPDATER` niet `on` is. Met de vlag aan moet de build
  ondertekenen. Hij stopt dan op een placeholder-`pubkey` (zie hieronder).

## De updater

**Stand: klaargezet, niet aan.** De opdrachtgever wil de updater in de downloadversies
([ADR 0075](besluiten/0075-updates-en-arm.md)); wat nog ontbreekt is de sleutel, die het script maakt. De storepakketten krijgen
hem nooit, want een store werkt zijn apps zelf bij. Zonder de vlag heeft een build geen updater. Er wordt dan geen
updater-code meegecompileerd, er zijn geen updatebestanden en de app vraagt niets aan een server.

### Wat er al ligt

| Onderdeel | Waar |
|---|---|
| Cargo-feature `updater`, met `tauri-plugin-updater` als optionele dependency | `apps/desktop/src-tauri/Cargo.toml` |
| De commando's `update_check`, `update_download` en `update_install`. Zonder de feature vinden ze niets. | `apps/desktop/src-tauri/src/updater.rs` |
| De configuratie, met het endpoint op GitHub Releases; de publieke sleutel is er een **placeholder**, die in CI plaatsmaakt voor `QTI3_UPDATER_PUBKEY` | `apps/desktop/src-tauri/tauri.updater.conf.json` |
| `platform.updates.check()` en `install()` voor de webview; `check()` geeft `null` als dit de nieuwste is en faalt als de check mislukt | `packages/platform/src/types.ts` (`PlatformUpdates`) |
| De vlag `window.__QTI3_UPDATER__`, alleen in een build met de feature | `updater.rs` (`FLAG_SCRIPT`), `packages/platform/src/tauri/platform.ts` |
| *Help › Check for updates…* en het venster met *Install and restart*, in en, nl, de, fr en es | `apps/web/src/shell/UpdatesDialog.tsx`, `menus.ts` |
| De melding bij het starten (`UpdateBar`) en de keuze om die uit te zetten | `apps/web/src/shell/UpdateBar.tsx`, `UpdatesDialog.tsx` |
| `latest.json` | `apps/desktop/updater/latest-json.mjs`, job `checksums` in `release.yml` |
| De vlag in CI: repositoryvariabele `QTI3_UPDATER` | `.github/workflows/release.yml` |

In een build zonder updater (en op het web) staat *Check for updates…* niet in het Help-menu.

Met de updater zoekt de app ook zelf: kort na het starten, hooguit één keer per dag. Is er een nieuwere
versie, dan komt er een balk boven het document. De app downloadt pas iets als de gebruiker *Install and
restart* kiest. Daarna vraagt elk venster met niet-opgeslagen werk of dat bewaard moet worden; bij
*Cancel* wordt er niets geïnstalleerd. In het venster *Check for updates* kan het zoeken bij het starten
uit.

### De updater aanzetten

1. **Draai het script** met `updater` erachter (zie "Eenmalig inrichten met het script"). Dat maakt een
   minisign-sleutelpaar, los van code-ondertekening voor Windows of macOS, en zet:
   - de secrets `TAURI_SIGNING_PRIVATE_KEY` en `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`;
   - de variabelen `QTI3_UPDATER_PUBKEY` (de publieke sleutel) en `QTI3_UPDATER` (`on`).

   Bewaar `updater.key` en het wachtwoord goed. Wie ze kwijtraakt, kan de geïnstalleerde apps geen update
   meer sturen. Gebruikers moeten dan één keer met de hand een nieuwe versie installeren. Het script maakt
   daarom nooit een tweede sleutel.

2. **Het endpoint** staat al goed: `https://github.com/feyst/qti3-editor/releases/latest/download/latest.json`.
   Dat werkt alleen zolang de repository **openbaar** is, en alleen voor een release die **gepubliceerd**
   is, niet draft of prerelease. Een app die eenmaal verspreid is, blijft dit adres gebruiken.

3. **De release-workflow** doet dan het volgende:
   - hij bouwt met `--features updater --config src-tauri/tauri.updater.conf.json`;
   - hij ondertekent de updatebestanden met de privésleutel;
   - hij zet `latest.json` bij de release, voor elk systeem en elke processor. Ontbreekt er een, dan
     mislukt de job;
   - hij maakt `THIRD-PARTY-NOTICES-RUST.txt` opnieuw, nu met de crates die de updater meebrengt.

4. **Bouw de eerste versie mét updater** en verspreid die zoals altijd. Pas versies die na deze
   versie komen, kunnen zichzelf bijwerken.

5. **Test het** voordat gebruikers erop rekenen:
   - installeer versie N;
   - publiceer versie N+1;
   - kijk of versie N de update vindt, installeert en herstart.

   Voor de NSIS-installer op Windows, x64 en ARM, doet `.github/workflows/updater-trial.yml` dit al bij
   elke wijziging aan de updater, met een wegwerpsleutel. Doe het op macOS en Linux, en voor de MSI, met de hand.

### Lokaal bouwen met de updater

```sh
cd apps/desktop
export TAURI_SIGNING_PRIVATE_KEY="$(cat ~/.tauri/qti3-editor.key)"
export TAURI_SIGNING_PRIVATE_KEY_PASSWORD='…'
pnpm tauri build --features updater --config src-tauri/tauri.updater.conf.json
```

Zonder de sleutel in de omgeving stopt `tauri build`. Met `createUpdaterArtifacts` moet hij namelijk
ondertekenen. Dat is een vangnet: zo komt er geen updater-build zonder handtekening uit.
`--no-bundle` maakt geen updatebestanden en heeft de sleutel dus niet nodig. Ook met een sleutel
stopt de build zolang `pubkey` de placeholder is ("failed to decode pubkey"); de deb en rpm staan
dan al klaar, maar de `.sig`-bestanden niet (nagegaan op 2026-12-25).

Met de updater zijn de deb en de rpm 6,2 MiB in plaats van 4,9 MiB (1,2 MiB erbij; zie "Grootte" in
`docs/status.md`).

De desktop-rooktest `updater-menu` (`apps/desktop/smoke/updater.mjs`) controleert het menu-item:
met `QTI3_SMOKE_UPDATER=on` en een updater-build moet Help › Check for updates… er zijn en het
venster openen; zonder die vlag moet het item ontbreken.

### Risico's en open punten

- **macOS.** De app is alleen ad-hoc ondertekend. Of een update daarna zonder Gatekeeper-melding
  start, moet de test in stap 5 laten zien. Lukt dat niet, dan is een Developer ID-certificaat nodig
  (ADR 0004).
- **Linux.** deb en rpm zijn de standaard. `tauri-plugin-updater` 2.14.1 installeert die met
  `dpkg -i` of `rpm -U`, na een vraag om rechten via `pkexec` (nagekeken in de broncode van de
  crate). Een AppImage werkt zichzelf bij zonder rechten. Wie deb of rpm via een pakketbron
  verspreidt, laat updates beter aan de pakketbeheerder over. Test het in stap 5 op Ubuntu en
  Fedora.
- **Windows.** `installMode: "passive"` toont alleen een voortgangsbalk. Een MSI-update vraagt
  mogelijk om beheerdersrechten.
- **Licenties.** `cargo-deny` controleert in CI ook de crates van de updater.
- **Netwerk en privacy.** Met de updater aan vraagt de app `latest.json` op bij GitHub: hooguit één
  keer per dag bij het starten, en als de gebruiker *Check for updates* kiest. GitHub ziet dan het
  IP-adres. Dat hoort in de privacyverklaring.
- **De webapp** heeft geen updater nodig: na het herladen van de pagina draait de nieuwste versie al.
