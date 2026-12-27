# 0077 — De stores en de updater inrichten met een script

Datum: 2026-12-26 · Status: **voorgesteld**, gebouwd. De opdrachtgever vroeg of het inrichten van de stores
gescript is, "dat ik dat niet allemaal handmatig hoef te klikken". Vult [0074](0074-storepakketten.md) en
[0075](0075-updates-en-arm.md) aan.

## Bevindingen

- **Apple** heeft een API voor de bundle-id, certificaten en profielen, met een teamsleutel. Een
  distributiecertificaat vraagt de rol Admin. Een app aanmaken kan niet via de API; fastlane doet dat met
  een Apple ID via adressen die Apple niet documenteert.
- **Microsoft** heeft een API voor indienen en voor de gegevens van een app. De naam reserveren, de Entra-app
  koppelen en de eerste indiening moeten in Partner Center.
- **Expo (EAS)** kan voor iPhone-apps certificaten maken in hetzelfde Apple-team. Die mogen we niet raken.

## Keuze

`apps/desktop/setup/setup.mjs`, een Node-script dat de opdrachtgever zelf draait.

- **Eén commando, `start.sh`.** De opdrachtgever wil één stap, geen lijst. Het haalt Node en de GitHub CLI op in
  een eigen map en controleert hun checksums; het systeem verandert niet. Het werkt zonder kopie van de
  repository en in WSL, met de browser en de downloads van Windows.
- **Niet in GitHub Actions.** Het token van een workflow kan geen secrets schrijven, en de Admin-sleutel zou
  dan in GitHub moeten staan.
- **Twee Apple-sleutels.** De Admin-sleutel blijft op de eigen computer en kan daarna weg. GitHub krijgt een
  App Manager-sleutel. Die gebruiken we ook voor de notarisatie, zodat er geen Apple ID met wachtwoord
  nodig is.
- **`node-forge` als dev-dependency** (BSD-3-Clause) voor de certificaataanvraag en de `.p12`. Node kan dat
  niet zelf en OpenSSL ontbreekt vaak op Windows. De app bevat het niet.
- **Nooit iets intrekken of vervangen.** Het script hergebruikt wat bij zijn eigen sleutel hoort.
- **De publieke updatersleutel is een variabele**, geen commit. Een kopie van de repository kan zo een eigen
  sleutel gebruiken.

## Gevolgen

- De tests draaien tegen een nagemaakte Apple, Microsoft en GitHub. De opdrachtgever
  heeft het op 2026-12-26 in WSL gedraaid voor de updates en Apple; dat werkte. Microsoft is nog niet
  gedraaid. Op een Mac van GitHub controleert `store.yml` dat macOS de `.p12` leest.
- Winkelteksten en schermafbeeldingen blijven handwerk.

## Bronnen

- https://developer.apple.com/documentation/appstoreconnectapi/creating-api-keys-for-app-store-connect-api
- https://developer.apple.com/support/technical/certificates/ (rollen en aantallen)
- https://developer.apple.com/forums/thread/851298 (geen API om een app aan te maken)
- https://learn.microsoft.com/en-us/windows/uwp/monetize/create-and-manage-submissions-using-windows-store-services
