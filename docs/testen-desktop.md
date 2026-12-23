# De desktopversie testen

Hoe je aan een installeerbare desktopversie van de QTI 3 Editor komt. De builds zijn nog niet
ondertekend ([ADR 0004](besluiten/0004-platformen-en-builds.md)).

## Linux: lokaal bouwen

In WSL (Ubuntu 24.04) of op een Linux-machine met de Tauri-afhankelijkheden
(`libwebkit2gtk-4.1-dev`, `librsvg2-dev`, `patchelf`):

```bash
pnpm install --frozen-lockfile
cd apps/desktop
pnpm tauri build --bundles deb,appimage
```

- De build duurt op deze machine ongeveer een kwartier: release met geoptimaliseerde Rust, plus het
  bundelen van de AppImage. Getest op 23 december (7a33916): de deb is 4,3 MB, de AppImage
  158 MB, omdat hij WebKitGTK en GStreamer meeneemt. De AppImage start in Xvfb op het
  startscherm.
- De bestanden komen in `apps/desktop/src-tauri/target/release/bundle/`:
  - `deb/QTI 3 Editor_0.1.0_amd64.deb`, te installeren met
    `sudo apt install "./QTI 3 Editor_0.1.0_amd64.deb"`;
  - `appimage/QTI 3 Editor_0.1.0_amd64.AppImage`, zonder installatie te starten. Zonder FUSE
    (zoals in WSL) met `APPIMAGE_EXTRACT_AND_RUN=1`; de eerste start duurt dan ongeveer een
    minuut.
- Een lokale build draait alleen op een Linux met dezelfde of een nieuwere glibc (hier: Ubuntu
  24.04). Voor oudere distributies is de build uit GitHub Actions bedoeld (Ubuntu 22.04).
- `rpm` bouwt alleen als `rpmbuild` aanwezig is.

## Windows en macOS: via GitHub Actions

Windows- en macOS-installers bouwen niet in WSL. Tauri cross-compileert niet betrouwbaar, en een
`.dmg` vraagt een Mac. GitHub bouwt ze op eigen machines.

### Een installer: de workflow Release

`.github/workflows/release.yml` bouwt op `windows-latest`, `macos-latest` en `ubuntu-22.04`, en zet
alles in een **concept-release** op GitHub. Zo start je hem:

1. Push de code naar GitHub. Een handmatige start werkt alleen met een workflow die op de
   standaardbranch staat.
2. Ga naar **Actions**, kies links **Release** en klik **Run workflow** (branch `main`). Of met de
   GitHub CLI: `gh workflow run release.yml --ref main`, en volg hem met `gh run watch`.
3. Wacht tot de drie jobs klaar zijn (reken op een half uur; macOS is het traagst).
4. Ga naar **Releases**. Daar staat een concept "QTI 3 Editor v0.1.0". Alleen wie schrijfrechten
   op de repo heeft, ziet dat concept. Download:
   - Windows: `QTI 3 Editor_0.1.0_x64-setup.exe` (installeert per gebruiker, zonder
     beheerdersrechten) of `…_x64_en-US.msi`;
   - macOS: `QTI 3 Editor_0.1.0_universal.dmg` (Apple Silicon en Intel);
   - Linux: `.AppImage`, `.deb` en `.rpm`.
   Met de CLI: `gh release download v0.1.0 --pattern '*setup.exe'`.

Een tag `v*` pushen start dezelfde workflow. Het versienummer komt uit
`apps/desktop/src-tauri/tauri.conf.json` (`version`). Verhoog het nummer voor een nieuwe
release; gooi anders een oud concept met dezelfde versie eerst weg, zodat er geen twee concepten
met dezelfde naam ontstaan.

### Zonder installer: de CI-build

De job **Tauri build and test** in `ci.yml` draait bij elke push naar `main` en bij elke pull
request. Hij bewaart een week een debug-build zonder installer, per systeem: open de run in
**Actions** en download onder **Artifacts** `qti3-editor-debug-windows-latest`. Dat is een losse
`.exe`. Hij vraagt WebView2, en dat zit in Windows 10 en 11 standaard. Voor een snelle rooktest
volstaat dat; een startmenu-item en een verwijderprogramma krijg je alleen met de installer.

### Waarschuwingen bij ongetekende builds

- Windows: SmartScreen meldt een onbekende uitgever. Kies **Meer informatie** en dan **Toch
  uitvoeren**.
- macOS: de app is alleen ad-hoc ondertekend. Open hem een keer, en sta hem daarna toe onder
  **Systeeminstellingen > Privacy en beveiliging**.
- Ondertekenen komt later (ADR 0004); de geheimen daarvoor staan als lege plekken in
  `release.yml`.
