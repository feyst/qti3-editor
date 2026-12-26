# 0075 — Updates voor de downloadversie, en versies voor ARM

Datum: 2026-12-26 · Status: **aanvaard**. Vult [0004](0004-platformen-en-builds.md) en
[0074](0074-storepakketten.md) aan. De opdrachtgever op 2026-12-26: "Goed idee, we moeten dus verschillende
versies bouwen. Een versie voor de store en een versie die je zo download en voor arm op alle os en
voor elk os."

## Welke versies

| Systeem | Download van GitHub, met updater | Store, zonder updater |
|---|---|---|
| Windows x64 en ARM | per processor een NSIS en een MSI | één upload met beide pakketten |
| macOS, Apple silicon en Intel | één universele dmg | één universele pkg |
| Linux x64 en ARM | per processor een deb en een rpm | niet van toepassing |

- **macOS krijgt geen aparte ARM-versie.** Het universele bestand draait op beide soorten Macs. Dan kan
  niemand het verkeerde kiezen.
- **De ARM-versies worden op ARM gebouwd** (`windows-11-arm`, `ubuntu-22.04-arm`). Die runners zijn
  gratis zolang de repository openbaar is.
- **Een store werkt zijn apps zelf bij.** In een storepakket zit daarom geen updater-code.

## Hoe een update gaat

- De app zoekt hooguit één keer per dag, kort na het starten, en meldt een nieuwere versie in een balk
  boven het document. Er komt geen venster tussen het werk. Mislukt het zoeken, dan zwijgt de app. Het
  zoeken bij het starten kan uit.
- Downloaden en installeren gebeuren pas als de gebruiker dat kiest.
- **Eerst downloaden, dan vragen, dan installeren.** Op Windows sluit de installer de app direct. Vóór
  dit besluit ging niet-opgeslagen werk daarbij verloren zonder vraag. Nu stelt elk venster eerst dezelfde
  vraag als bij *Exit*.
- **`latest.json` maken we zelf**, als alle installers klaar zijn. `tauri-action` kan dat ook, maar dan
  schrijven vijf jobs in hetzelfde bestand, en de links lopen via `api.github.com`. Dat staat 60
  verzoeken per uur per IP-adres toe: te weinig voor een school.
- **Eén job maakt de concept-release** vóór de builds. Anders kunnen twee builds er elk een maken.

## Gevolgen

- De updater gaat pas aan als de opdrachtgever een sleutelpaar heeft gemaakt
  ([release.md](../release.md#de-updater), met het script uit [0077](0077-inrichten-met-een-script.md)). Versies van vóór die tijd werken zichzelf niet bij.
- `.github/workflows/updater-trial.yml` installeert op Windows x64 en ARM een oude versie en laat die
  zichzelf bijwerken. Voor macOS en Linux is er nog geen proef.

## Bronnen

- https://v2.tauri.app/plugin/updater/ en de broncode van `tauri-plugin-updater` 2.14.1
- https://docs.github.com/en/actions/reference/runners/github-hosted-runners
- https://learn.microsoft.com/en-us/windows/apps/publish/msstore-dev-cli/publish-command
