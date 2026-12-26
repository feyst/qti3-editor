# 0074 — Pakketten voor de Microsoft Store en de Mac App Store

Datum: 2026-12-25 · Status: **aanvaard** voor de Mac App Store, Microsoft Store later; gebouwd, maar uitgeschakeld. De opdrachtgever vroeg of een
tag automatisch kan bouwen, ondertekenen en naar beide stores kan pushen. Vult
[0004](0004-platformen-en-builds.md) aan; ARM en updates staan in [0075](0075-updates-en-arm.md).

## Bevindingen

- **Microsoft Store.** Een MSIX wordt door de Store zelf ondertekend en gehost. Voor een exe of msi
  moet je zelf een certificaat en een downloadadres hebben. De eerste indiening moet met de hand;
  daarna kan de Microsoft Store Developer CLI updates indienen, alleen voor gratis apps. Een versie
  mag niet met 0 beginnen en het vierde getal moet 0 zijn.
- **Mac App Store.** De app moet in de App Sandbox draaien. Uploaden kan automatisch; indienen voor
  beoordeling doet onze workflow niet.
- **GPL in de App Store.** De app bevat `@citolab/qti-components` (GPL-3.0-only,
  [0003](0003-licentie.md)). De FSF stelde in 2010 dat de App Store-voorwaarden extra beperkingen
  opleggen die de GPL verbiedt. Dat ging over GPLv2 en de voorwaarden van toen; GPLv3 §10 verbiedt
  zulke beperkingen ook. Alleen de rechthebbende, Citolab, kan een uitzondering geven. Onze eigen
  MIT-code is geen probleem.
- **GPL in de Microsoft Store.** Daar kan een app eigen licentievoorwaarden meegeven. Jean-Baptiste Kempf
  (VideoLAN) noemt het "quite safe". Vul bij de indiening de GPL in als licentie.
- **Antwoord van de opdrachtgever (2026-12-25):** "Licentie is akkoord". De Mac App Store kan dus aan
  zodra de Apple-sleutels er zijn. Er is een Apple-account en nog geen Microsoft-account.
- Dit is geen juridisch advies.

## Opties

1. Alles in de bestaande release-job, met `tauri-action`. Die maakt geen MSIX en geen pkg voor de
   App Store.
2. Een exe of msi in de Microsoft Store: vraagt een certificaat en geeft de Store-voordelen niet.
3. Een eigen workflow `store.yml`, die `release.yml` aanroept, met een schakelaar per store.

## Keuze

**Optie 3, en MSIX voor Windows.**

- `QTI3_MSSTORE` en `QTI3_APPSTORE` staan los van elkaar. De Microsoft Store hoeft zo niet te wachten
  op Citolab.
- Bouwen en publiceren zijn aparte jobs. De buildjob draait code van alle afhankelijkheden en krijgt
  geen secrets.
- De updater zit niet in de storepakketten; de stores werken de app zelf bij.
- Een pull request die de verpakking raakt, maakt proefpakketten en start de app daaruit: op Windows
  als geïnstalleerde MSIX, op macOS in de sandbox. Er gaat dan niets naar een store.
- `QTI3_MACOS_SIGN` ondertekent en notariseert de dmg. Dat is de weg voor macOS zolang de App Store
  niet kan.

**Opslaan in de sandbox.** `write_file_atomic` schreef altijd eerst een tijdelijk bestand naast het
doel. In de sandbox is alleen het gekozen bestand zelf toegestaan. Bij een geweigerde toegang in de
sandbox gaat het tijdelijke bestand daarom naar de eigen map van de app en wordt het dan hernoemd.
Lukt dat ook niet, dan wordt het doel ter plekke overschreven. Dat laatste is niet atomisch; de
herstelkopie vangt een crash op. Buiten de sandbox verandert er niets.

**Netwerkrecht.** De sandbox krijgt `com.apple.security.network.client`, omdat WKWebView zonder dat
recht ook lokale inhoud niet laadt. De CSP houdt de pagina zelf van het netwerk.

## Gevolgen

- **Recent** werkt in de sandbox niet na een herstart: de app houdt geen security-scoped bookmarks
  bij en valt terug op de open-dialoog.
- `apps/desktop/store/mac-save-test.sh` test het opslaan in de sandbox op een Mac van GitHub: via de
  echte macOS-dialoog, en daarna nog eens over hetzelfde bestand. Een pakketmap en Recent na een
  herstart zijn niet getest; die moeten met de hand in TestFlight, op een Mac.
- Twee bestanden die alleen in hoofdletters verschillen, breken de build op Windows en macOS. Dat
  gebeurde op main. Een test in `apps/desktop/test` bewaakt dit nu.

## Bronnen

- https://learn.microsoft.com/windows/apps/publish/msstore-dev-cli/overview
- https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/app-package-requirements
- https://learn.microsoft.com/en-us/windows/apps/publish/faq/get-started-with-the-microsoft-store
- https://v2.tauri.app/distribute/app-store/
- https://developer.apple.com/forums/thread/116359 (WKWebView in de sandbox)
- https://lwn.net/Articles/391423 (FSF over de App Store)
- https://jbkempf.com/blog/Windows-Store-and-the-GPL
