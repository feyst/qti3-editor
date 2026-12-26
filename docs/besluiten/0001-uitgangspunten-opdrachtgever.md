# 0001 — Uitgangspunten van de opdrachtgever

Datum: 2026-11-26 · Status: besloten

Audit 2026-12-26 (66da0455): geldt; licentie en meebeslissen zijn al herzien in de tabel. Zie `docs/team/adr-audit-2026-12-26.md`.

| Vraag | Besluit |
|---|---|
| Primaire gebruiker | Docenten én toetsconstructeurs: eenvoudig pad voor docenten, alle QTI-opties één laag dieper (modi). |
| Volgorde | Items eerst (alle interacties, scoring, feedback); daarna toetsen, stimuli en pakketten. |
| Preview-renderer | Citolab `qti-components`; dient tegelijk als onafhankelijke interop-check. |
| Meebeslissen | Elke ontwerpstap: het team kiest via de jury, de lead legt winnaar + nummer twee ter bevestiging voor. |
| Platformen | Web + Tauri-installers voor Windows, macOS en Linux. |

## Aanvulling 2026-11-26

| Vraag | Besluit |
|---|---|
| QTI 2.1/2.2-import | Gewenst, maar pas later; niet in de eerste fases. Het model mag het niet onmogelijk maken. |
| UI-taal | Engels is de basis en de standaard, met i18n vanaf dag één (geen hardcoded UI-teksten). Nederlands is gebouwd als tweede taal (besluit opdrachtgever, 2026-12-25): standaard de taal van de browser of de computer als die Nederlands is, met een eigen keuze in *Settings* (geldt na herstarten of herladen). Een test bewaakt dat elke Engelse sleutel ook in het Nederlands bestaat. |
| Code-ondertekening | Nog niet; later. Ongetekende installers zijn voorlopig acceptabel. |
| Hosting/CI | GitHub (GitHub Actions voor Windows-, macOS- en Linux-builds). |
| Rust-toolchain | Mag geïnstalleerd worden in WSL. |
| Licentie | MIT, tenzij de licentiecheck van afhankelijkheden (o.a. Citolab `qti-components`) iets anders vraagt. |
| UI-framework | Geen voorkeur; kies wat het beste past met een grote community. Opdrachtgever kent React. Architect adviseert in een ADR. |
| Testgebruikers | Nog geen; de opdrachtgever is de eerste tester. |
| Licentie (herzien na ADR 0003) | Eigen packages MIT; Citolab `qti-components` (GPL-3.0-only) alleen in het preview-package; de verspreide app valt als geheel onder GPL-3.0. Citolab wordt om een uitzondering gevraagd. |
| Meebeslissen (herzien) | Het team werkt autonoom: de jury-uitslag is het besluit. De lead legt het vast en gaat door; de opdrachtgever wordt alleen betrokken bij blokkades die hij zelf moet oplossen. |
