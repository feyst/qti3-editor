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

Zet alle secrets in dezelfde schermen. Die voor de stores mogen ook in de GitHub-environments
`microsoft-store` en `mac-app-store`. Stel daar een *required reviewer* in als je elke indiening
eerst wilt goedkeuren.

### Microsoft Store

De Store ondertekent de MSIX zelf; een eigen certificaat is niet nodig.

1. Maak een ontwikkelaarsaccount in Partner Center en reserveer de naam *QTI 3 Editor*.
2. Neem bij *Product identity* drie waarden over als variabelen:
   - `MSSTORE_IDENTITY_NAME` (Package/Identity/Name);
   - `MSSTORE_PUBLISHER` (Package/Identity/Publisher, begint met `CN=`);
   - `MSSTORE_PUBLISHER_DISPLAY_NAME`.
   Zet ook de Store ID als `MSSTORE_APP_ID`.
3. Zet `version` in `tauri.conf.json` en `apps/desktop/package.json` op `1.0.0` of hoger. De Store
   weigert versies die met 0 beginnen.
4. Zet `QTI3_MSSTORE` op `on`, start *Release* met de hand en download het artifact `store-msix`.
5. Dien die **eerste versie zelf in** via Partner Center, met de teksten, schermafbeeldingen en de
   leeftijdsvragenlijst. Microsoft laat de eerste indiening niet automatisch doen. Wacht tot de app
   in de Store staat.
6. Koppel een Microsoft Entra-tenant aan het account, registreer daarin een app en geef die in
   Partner Center de rol *Manager*. Maak de secrets `MSSTORE_TENANT_ID`, `MSSTORE_SELLER_ID`,
   `MSSTORE_CLIENT_ID` en `MSSTORE_CLIENT_SECRET`.

Vanaf dan gaat elke tag vanzelf naar de certificering. Dit werkt alleen voor een gratis app.

### Mac App Store

De licentie is akkoord volgens de opdrachtgever (2026-12-25, ADR 0074). Bewaar de toestemming van
Citolab bij het project; zonder die toestemming hoort deze schakelaar uit.

1. Word lid van het Apple Developer Program.
2. Registreer de bundle-id `org.qti3editor.desktop` en maak de app aan in App Store Connect. De
   bundle-id staat daarna vast.
3. Maak twee certificaten, *Apple Distribution* en *Mac Installer Distribution*, en exporteer ze samen
   als een `.p12`. Maak ook een provisioning profile van het type *Mac App Store Connect*.
4. Maak in App Store Connect een API-sleutel met de rol *App Manager*.
5. Maak de secrets:
   - `APPSTORE_CERTIFICATES`: de `.p12`, base64;
   - `APPSTORE_CERTIFICATES_PASSWORD`;
   - `APPSTORE_PROVISIONING_PROFILE`: het profiel, base64;
   - `APPSTORE_API_KEY` (inhoud van de `.p8`), `APPSTORE_API_KEY_ID` en `APPSTORE_API_ISSUER`.
6. Zet `QTI3_APPSTORE` op `on`.

Geen Mac? De certificaten van stap 3 kunnen ook met OpenSSL 3 (niet getest). Upload bij beide
certificaten dezelfde `apple.csr`:

```sh
openssl req -new -newkey rsa:2048 -nodes -keyout apple.key -out apple.csr -subj "/CN=QTI 3 Editor"
# na het downloaden van distribution.cer en mac_installer.cer:
for c in distribution mac_installer; do openssl x509 -inform der -in $c.cer; done > certs.pem
openssl pkcs12 -export -legacy -inkey apple.key -in certs.pem -out certs.p12
base64 -w0 certs.p12   # de waarde van APPSTORE_CERTIFICATES
```

Bewaar `apple.key` en de `.p12` in een wachtwoordkluis, nooit in de repository.

Een tag zet de build in App Store Connect en TestFlight. **Indienen voor beoordeling doe je daar met
de hand.**

Laat iemand met een Mac de eerste build in TestFlight proberen, vooral een pakketmap opslaan en
*Recent* na een herstart. Opslaan als één bestand wordt automatisch getest. De sandbox geeft na een herstart geen toegang meer tot eerder
gekozen bestanden; de app hoort dan om het bestand te vragen.

### De dmg buiten de App Store

Hiervoor is hetzelfde Apple-account genoeg, en de licentie is geen bezwaar.

1. Maak een certificaat *Developer ID Application* en exporteer het als `.p12`.
2. Maak de secrets `APPLE_CERTIFICATE` (base64), `APPLE_CERTIFICATE_PASSWORD`,
   `APPLE_SIGNING_IDENTITY` (de volledige naam van het certificaat), `APPLE_ID`, `APPLE_PASSWORD` (een
   app-specifiek wachtwoord) en `APPLE_TEAM_ID`.
3. Zet `QTI3_MACOS_SIGN` op `on`.

De Windows-installers op GitHub (NSIS en MSI) blijven ongetekend. Daarvoor is een eigen certificaat
nodig.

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
([ADR 0075](besluiten/0075-updates-en-arm.md)); wat nog ontbreekt is de sleutel. De storepakketten krijgen
hem nooit, want een store werkt zijn apps zelf bij. Zonder de vlag heeft een build geen updater. Er wordt dan geen
updater-code meegecompileerd, er zijn geen updatebestanden en de app vraagt niets aan een server.

### Wat er al ligt

| Onderdeel | Waar |
|---|---|
| Cargo-feature `updater`, met `tauri-plugin-updater` als optionele dependency | `apps/desktop/src-tauri/Cargo.toml` |
| De commando's `update_check`, `update_download` en `update_install`. Zonder de feature vinden ze niets. | `apps/desktop/src-tauri/src/updater.rs` |
| De configuratie, met het endpoint op GitHub Releases en de publieke sleutel als **placeholder** | `apps/desktop/src-tauri/tauri.updater.conf.json` |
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

### Wat de opdrachtgever moet doen

Maak zelf de sleutels; het team doet dat niet.

1. **Maak een sleutelpaar.** Dit is een minisign-paar, los van code-ondertekening voor Windows of
   macOS. Met Node op je computer kan dat zonder checkout:

   ```sh
   npx @tauri-apps/cli@2 signer generate -w qti3-editor.key
   ```

   Kies een sterk wachtwoord. Je krijgt twee bestanden:
   - `qti3-editor.key`: de **privésleutel**. Bewaar die buiten de repository, in een wachtwoordkluis.
   - `qti3-editor.key.pub`: de publieke sleutel.

   Bewaar de privésleutel goed. Wie hem kwijtraakt, kan de geïnstalleerde apps geen update meer
   sturen. Gebruikers moeten dan één keer met de hand een nieuwe versie installeren.

2. **Zet de publieke sleutel in de configuratie.** Plak de *inhoud* van `qti3-editor.key.pub`, niet
   het pad, als `pubkey` in `apps/desktop/src-tauri/tauri.updater.conf.json`. Commit dat. De
   publieke sleutel is niet geheim.

3. **Maak twee GitHub-secrets.** Ga naar *Settings → Secrets and variables → Actions → Secrets* en
   maak:
   - `TAURI_SIGNING_PRIVATE_KEY`: de inhoud van `qti3-editor.key`;
   - `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: het wachtwoord.

4. **Het endpoint** staat al goed: `https://github.com/feyst/qti3-editor/releases/latest/download/latest.json`.
   Dat werkt alleen zolang de repository **openbaar** is, en alleen voor een release die **gepubliceerd**
   is, niet draft of prerelease. Een app die eenmaal verspreid is, blijft dit adres gebruiken.

5. **Zet de vlag aan.** Ga naar *Settings → Secrets and variables → Actions → Variables* en maak
   `QTI3_UPDATER` met de waarde `on`. Dan doet de release-workflow het volgende:
   - hij bouwt met `--features updater --config src-tauri/tauri.updater.conf.json`;
   - hij ondertekent de updatebestanden met de privésleutel;
   - hij zet `latest.json` bij de release, voor elk systeem en elke processor. Ontbreekt er een, dan
     mislukt de job;
   - hij maakt `THIRD-PARTY-NOTICES-RUST.txt` opnieuw, nu met de crates die de updater meebrengt.

6. **Bouw de eerste versie mét updater** en verspreid die zoals altijd. Pas versies die na deze
   versie komen, kunnen zichzelf bijwerken.

7. **Test het** voordat gebruikers erop rekenen:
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
  start, moet de test in stap 7 laten zien. Lukt dat niet, dan is een Developer ID-certificaat nodig
  (ADR 0004).
- **Linux.** deb en rpm zijn de standaard. `tauri-plugin-updater` 2.14.1 installeert die met
  `dpkg -i` of `rpm -U`, na een vraag om rechten via `pkexec` (nagekeken in de broncode van de
  crate). Een AppImage werkt zichzelf bij zonder rechten. Wie deb of rpm via een pakketbron
  verspreidt, laat updates beter aan de pakketbeheerder over. Test het in stap 7 op Ubuntu en
  Fedora.
- **Windows.** `installMode: "passive"` toont alleen een voortgangsbalk. Een MSI-update vraagt
  mogelijk om beheerdersrechten.
- **Licenties.** `cargo-deny` controleert in CI ook de crates van de updater.
- **Netwerk en privacy.** Met de updater aan vraagt de app `latest.json` op bij GitHub: hooguit één
  keer per dag bij het starten, en als de gebruiker *Check for updates* kiest. GitHub ziet dan het
  IP-adres. Dat hoort in de privacyverklaring.
- **De webapp** heeft geen updater nodig: na het herladen van de pagina draait de nieuwste versie al.
