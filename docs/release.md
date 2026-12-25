# Release en updater

Hoe een release ontstaat, en wat er nodig is om de Tauri-updater aan te zetten. De besluiten zelf
staan in ADR 0004 (platformen en builds).

## Een release maken

1. Zet het versienummer in `apps/desktop/src-tauri/tauri.conf.json` (`version`).
2. Tag de commit met `v<versie>`, bijvoorbeeld `v0.2.0`, en push de tag.
3. `.github/workflows/release.yml` controleert eerst Windows, macOS en Linux en bouwt dan de
   installers:
   - Windows: NSIS en MSI;
   - macOS: een universele dmg, ad-hoc ondertekend;
   - Linux: deb en rpm. De AppImage (ongeveer 160 MiB) komt er alleen bij als de
     repositoryvariabele `QTI3_APPIMAGE` op `on` staat (ADR 0004, aanvulling 2026-12-26).
4. De installers komen in een **concept-release** (draft), met `SHA256SUMS.txt` erbij.
5. Controleer de concept-release en publiceer hem met de hand.

Standaard zit er nergens een handtekening op. Wat de gebruiker daardoor ziet, staat in ADR 0004
onder "Ondertekening". Met de schakelaars hieronder gaat dezelfde tag ook naar de stores.

## De stores en ondertekening

**Stand: klaargezet, niet aan.** Het besluit staat in
[ADR 0074](besluiten/0074-storepakketten.md). Er zijn drie repositoryvariabelen (*Settings → Secrets
and variables → Actions → Variables*). Alleen de waarde `on` zet iets aan.

| Variabele | Wat een `v*`-tag dan ook doet |
|---|---|
| `QTI3_MSSTORE` | MSIX maken en indienen bij de Microsoft Store |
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

## De updater

**Stand: klaargezet, niet aan.** Een gewone build heeft geen updater. Er wordt dan geen
updater-code meegecompileerd, er zijn geen updatebestanden en de app vraagt niets aan een server.

### Wat er al ligt

| Onderdeel | Waar |
|---|---|
| Cargo-feature `updater`, met `tauri-plugin-updater` als optionele dependency | `apps/desktop/src-tauri/Cargo.toml` |
| De commando's `update_check` en `update_install`. Zonder de feature vinden ze niets. | `apps/desktop/src-tauri/src/updater.rs` |
| De configuratie, met de publieke sleutel en het endpoint als **placeholder** | `apps/desktop/src-tauri/tauri.updater.conf.json` |
| `platform.updates.check()` en `install()` voor de webview; `check()` geeft `null` als dit de nieuwste is en faalt als de check mislukt | `packages/platform/src/types.ts` (`PlatformUpdates`) |
| De vlag `window.__QTI3_UPDATER__`, alleen in een build met de feature | `updater.rs` (`FLAG_SCRIPT`), `packages/platform/src/tauri/platform.ts` |
| *Help › Check for updates…* en het venster met *Install and restart*, in en, nl, de, fr en es | `apps/web/src/shell/UpdatesDialog.tsx`, `menus.ts` |
| De vlag in CI: repositoryvariabele `QTI3_UPDATER` | `.github/workflows/release.yml` |

In een gewone build (en op het web) staat *Check for updates…* niet in het Help-menu. De app
zoekt niet vanzelf naar updates: alleen als de gebruiker erom vraagt.

### Wat de opdrachtgever moet doen

Maak zelf de sleutels; het team doet dat niet.

1. **Maak een sleutelpaar.** Dit is een minisign-paar, los van code-ondertekening voor Windows of
   macOS. Draai in een checkout:

   ```sh
   pnpm --filter @qti3-editor/desktop exec tauri signer generate -w ~/.tauri/qti3-editor.key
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

4. **Kies het endpoint.** Dat is de https-URL van `latest.json`, het bestand waarin de app kijkt of
   er een nieuwere versie is. Vervang de placeholder in `endpoints` door die URL. Er zijn twee
   opties:
   - **GitHub Releases**: `https://github.com/<eigenaar>/<repo>/releases/latest/download/latest.json`.
     `tauri-action` zet `latest.json` dan bij elke release. Dit werkt alleen als:
     - de repository **openbaar** is, want de app kan niet inloggen voor een privé-repo;
     - de release **gepubliceerd** is, niet draft of prerelease.
   - **Een eigen server**: zet `latest.json` en de updatebestanden op een https-adres dat je zelf
     beheert. De URL's in `latest.json` moeten dan naar die bestanden wijzen. Gebruik dit bij een
     privé-repository.

5. **Zet de vlag aan.** Ga naar *Settings → Secrets and variables → Actions → Variables* en maak
   `QTI3_UPDATER` met de waarde `on`. Dan doet de release-workflow het volgende:
   - hij bouwt met `--features updater --config src-tauri/tauri.updater.conf.json`;
   - hij ondertekent de updatebestanden met de privésleutel;
   - hij zet `latest.json` bij de release;
   - hij maakt `THIRD-PARTY-NOTICES-RUST.txt` opnieuw, nu met de crates die de updater meebrengt.

6. **Bouw de eerste versie mét updater** en verspreid die zoals altijd. Pas versies die na deze
   versie komen, kunnen zichzelf bijwerken.

7. **Test het** voordat gebruikers erop rekenen:
   - installeer versie N;
   - publiceer versie N+1;
   - kijk of versie N de update vindt, installeert en herstart.

   Doe dit op Windows, macOS en Linux.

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
- **Licenties.** `cargo-deny` in CI controleert alleen de standaardfeatures. De crates van de
  updater zijn op 2026-12-25 met `cargo about generate --features updater` nagelopen; alle licenties
  stonden op de lijst. Zet de updater aan, voeg dan `features = ["updater"]` toe onder `[graph]` in
  `deny.toml`. Dan blijft CI ze controleren.
- **Netwerk en privacy.** Met de updater aan vraagt de app `latest.json` op bij het endpoint. Dat
  gebeurt alleen als de gebruiker *Check for updates* kiest. Of de app dit ook zelf bij het starten
  doet, is een besluit voor later. Dat besluit hoort in de privacyverklaring.
- **De webapp** heeft geen updater nodig: na het herladen van de pagina draait de nieuwste versie al.
