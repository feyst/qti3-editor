# Stand van het team — 2026-12-26 (main 66da0455, batch 59 en Citolab next.106)

Deze stand geldt voor main 66da0455 (batch 59 en de overstap naar Citolab 10.0.0-next.106). Bijgewerkt door
spec-analist. De vorige stand was 55fda11f (batch 55). Wat er bij de oplevering nog van de opdrachtgever nodig is, staat
in `docs/oplevering.md`.
De lijst met open punten per eigenaar staat in `lead/af-lijst.md` (buiten de repo).

Wie wat heeft gedaan en wat er per onderdeel nog open staat, staat in de teamdocs (`docs/team/<naam>.md`).

Werkwijze ongewijzigd:
- Alleen de lead commit.
- Teamleden leveren patches vanuit een eigen worktree en houden `docs/team/<naam>.md` bij.
- Na een herstart geldt `.git/lead-patches/HERSTART.md`.

Regels die sinds 23 december zijn bijgekomen:
- Elke nieuwe of gewijzigde Engelse UI-tekst krijgt nl, de, fr en es. Meervouden volgen Intl.PluralRules; fr en es
  hebben ook `_many`. De andere talen volgen in een vertaalronde (`i18n-src2/DELTA2.md`).
- Een tekst die een knop, menu of veld noemt, gebruikt letterlijk de naam van dat label. `uiReferences.test.ts`
  controleert dat in en, nl, de, fr en es; de control draait hem met `I18N_STRICT=all` in alle 46 talen.
- Aanhalingstekens rond namen volgen de taal (`quotes.test.ts`), niet de Engelse “ ”.
- De hele testsuite in CI blijft onder 10 minuten.

## Wanneer is het af

De criteria zijn de vier harde eisen en de principes uit `docs/specs/01-visie-en-uitgangspunten.md`.

| Criterium | Stand | Waar |
|---|---|---|
| **Feature-compleet volgens QTI 3.0**: elk element en attribuut is in de UI in te stellen | **Gehaald** met gedeelde dekking: UI 100,0% (7356 van 7356), tests 100,0%. Per rij met eigen dekking is de UI 13,2%; de rest loopt via generieke besturing (ADR 0008), en telt sinds 2026-12-26 alleen voor elementen waarop een test die besturing ook echt gebruikt (`reach.json`). De 349 rijen met een UI-uitzondering tellen niet mee; van alle 7705 rijen is 95,5% instelbaar. | `spec/coverage/report.md` |
| **Aantoonbaar spec-conform** | **Gehaald voor eigen uitvoer.** Elke uitvoer van de editor gaat in CI door de 3.0.1-XSD; 7705 rijen zijn getest. De regelcatalogus heeft 129 regels. `conf-features.json` koppelt de 150 features uit bijlage A van het Conformance-document aan de matrix: 108 gedekt, 31 levering, 6 deels (bewust, zie de notities) en 5 niet in de XSD. CI is groen op GitHub; de nieuwe verdeling van de browsertests (batch 58) is daar nog niet gedraaid. | `spec/coverage/report.md`, `docs/validatieregels.md`, `spec/coverage/conf-features.json` |
| **Nooit ongeldige uitvoer** | **Gehaald.** Eigen werk is XSD-geldig. De controle in de app heeft geen bekende gaten ten opzichte van de XSD (`KNOWN_GAPS` is leeg). Het praktijkcorpus QTI 2.x geeft geen ongeldige uitvoer. | `packages/conformance/src/xsd-parity.test.ts`, `docs/team/corpus2x-2026-12-25.md` |
| **Lossless round trip** | **Gehaald,** behalve 2 van de 81 rijen in packaging (97,5%). | `spec/coverage/report.md` |
| **Web + Tauri op drie platformen** | **Gebouwd en uitgebracht op GitHub:** de Release-run van 25-12 is groen voor Windows, macOS en Linux (x64; ARM64 sinds batch 53). De installers zijn niet ondertekend. De updater is klaargezet maar staat uit. | ADR 0004, `docs/release.md`, `docs/oplevering.md` |
| **WCAG 2.2 AA van de editor** | **Gehaald volgens de eigen audit.** Van de 55 criteria A en AA voldoen er 44, 11 zijn n.v.t. en geen enkele voldoet niet. R4 en R7 zijn in batch 55 opgelost; R5 is AAA. **Niet met een echte schermlezer gecontroleerd**: het oordeel rust op axe, de toegankelijkheidsboom en toetsenbordproeven. | `docs/team/wcag-2026-12-25.md` |
| **UX eerst**: een docent zonder QTI-kennis kan zonder handleiding een vraag maken | **Door het team getest** in doorlopen van testen.md, in het Nederlands, Duits, Frans en Spaans. De doorloop van 26-12 (stap 1–20) vond geen H- of M-punten die openbleven; de L-punten zijn in batch 57 opgelost. Stap 21–30 zijn nog niet doorgelopen. **Nog niet met echte docenten.** | `docs/team/doorloop-2026-12-25b.md`, `docs/team/doorloop-2026-12-25c.md`, `docs/team/taalronde-2026-12-25.md` |
| **i18n vanaf dag één** | **Gehaald.** 46 talen in `locales/`. Engels is de bron; nl, de, fr en es zijn door het team vertaald en gecontroleerd. De andere 41 komen uit vertaalrondes en zijn bijgewerkt tot batch 58: delta2, de CAT-meldingen en pijlen, en de namen van knoppen (uirefs). Elke tekst noemt knoppen in alle talen bij hun echte naam. Geen moedertaalspreker heeft ze nagelezen. | `docs/vertalen.md` |

**Hoe ver.** Technisch zijn alle eisen gehaald. Nog open:
- in het team een paar kleine punten (zie Open);
- de besluiten en handtests van de opdrachtgever (`docs/oplevering.md`).

## Sinds 55fda11f (batch 56–59 en de Citolab-overstap)

- **Citolab.** Het voorbeeld en *Try the test* draaien op 10.0.0-next.106; per omweg staat de uitslag in
  `docs/team/citolab-10-overstap.md`.
- **Toegankelijkheid (batch 59).** De woorden van een catalogkaart krijgen hun eigen taal, op het scherm en in de
  stem; Preview toont de voorleeskaarten. Het besluit over het menu "Advanced" (W26) is vastgelegd.

- **Talen.** De CAT- en pijlronde in 41 talen en de uirefs-ronde in 27 talen zijn geland. Pijlen en richtingsiconen
  spiegelen in rechts-naar-links talen, ook pijlen die de code zelf maakt. Aanhalingstekens volgen de taal. Franse en
  Spaanse labels per vraag gebruiken de vorm met dubbele punt.
- **Pakketten.** Een los item kan in een pakket worden opgenomen ("Add to package"). Een nieuw plaatje in een los
  XML-bestand blijft bewaard. De statusbalk van de paklijst telt uit de lijst zelf. Scoreregels blijven bij import
  bewaard; een rubric block houdt zijn rol.
- **Editor.** De werkbalk blijft op één regel, ook met lange teksten en bij een tekstselectie. Typen in grote items is
  sneller. De opmaak van de bron in geïmporteerde tekst wordt samengevoegd. Uitgeschakelde knoppen op Start zeggen
  waarom.
- **Toegankelijkheid.** De voorleesknoppen in de kantlijn zijn met Tab bereikbaar.
- **Tests.** De browsertests zijn gelijk verdeeld over de CI-delen (`E2E_PART`); lint draait zonder cache.

## Open

Blokkerend voor "af", in het team:
- **conformance-tester:** CI op GitHub meten na de volgende push (pushen gaat via de gebruiker). De laatste bekende run
  duurde 14,1 minuten, met een desktop smoke test van 11,7 minuten in één job; op main staat die nu in drie jobs.
- **ontwerper-b:** testen.md stap 21–30 doorlopen.

Niet blokkerend: zie `lead/af-lijst.md`.

## Grootte

Gemeten door architect. deb en rpm op 2026-12-25 (5cefd5a8 met `architect-lazy-updater-on-4dff9b70.patch`), de AppImage op 2026-12-25 (fa43f51c); de webbuild op 2026-12-26, op
8dc7e35a met `architect-size-updater-on-8dc7e35a.patch`. 1 KiB = 1024 bytes; gzip op niveau 9,
brotli op kwaliteit 11, zoals een server ze vooraf inpakt.

**Linux-installers** (`tauri build --bundles appimage,deb,rpm`, release-profiel met LTO en strip,
x86_64, lokaal gebouwd op Ubuntu 24.04; CI bouwt op 22.04, daar wijken de cijfers iets af):

| Bestand | Zonder updater | Met `--features updater` |
|---|---|---|
| deb (standaard) | 4,9 MiB (geïnstalleerd 9,6 MiB) | 6,2 MiB (geïnstalleerd 12,1 MiB) |
| rpm (standaard) | 4,9 MiB | 6,2 MiB |
| programma zelf (`qti3-editor-desktop`) | 9,0 MiB | 11,4 MiB |
| AppImage (alleen met `QTI3_APPIMAGE=on`, gemeten op fa43f51c) | 158,0 MiB | niet gemeten |

deb en rpm leunen op WebKitGTK en GStreamer van het systeem. Op fa43f51c waren ze 4,4 MiB en het
programma 8,4 MiB; de groei komt van de code sinds die tijd. De updater (`tauri-plugin-updater` met
zijn HTTP- en TLS-crates) kost 1,2 MiB per installer en 2,5 MiB in het programma.

De AppImage neemt WebKitGTK en GStreamer mee (`bundleMediaFramework`, ADR 0004). Uitgepakt is dat
450 MiB aan bibliotheken:
- WebKitGTK, JavaScriptCore en ICU: 157 MiB;
- ffmpeg en codecs: 122 MiB. Die komen mee via `gstreamer1.0-libav` en `-plugins-bad`;
- GStreamer-plugins: 33 MiB.

Daarom zijn deb en rpm de standaard en komt de AppImage alleen op verzoek mee (besluit lead,
ADR 0004, aanvulling 2026-12-26). De deb en de rpm vragen de GStreamer-plugins voor de mediapreview
bij het systeem aan (`depends` en `recommends` in `tauri.conf.json`).

**Webbuild** (`vite build`, productie). Een eerste bezoek laadt de eerste bundel en alles wat die
statisch importeert (16 bestanden, met `modulepreload`):

| Deel | Ruw | gzip | brotli |
|---|---|---|---|
| JavaScript bij een eerste bezoek, op main 8dc7e35a | 4011 KiB | 1127 KiB | 899 KiB |
| Idem met deze patch | 3533 KiB | 994 KiB | 815 KiB |
| Citolab-speler (`dist-*.js`; vooraf geladen als de app niets doet) | 832 KiB | 186 KiB | 142 KiB |
| XML-editor (`xml-*.js`) | 372 KiB | 118 KiB | 102 KiB |
| Scoringseditor (`ScoringView-*.js`) | 71 KiB | 19 KiB | |
| *Try the test* (`TestPreview-*.js`) | 24 KiB | 8 KiB | |
| Catalogusvensters (`CatalogDialog`, `MaterialsDialog`, `AlternativesDialog`) | 27 KiB | 7 KiB | |
| Lettertype Source Serif 4, romein en cursief (woff2) | 758 KiB | 758 KiB | 758 KiB |

De lui geladen schermen zijn kleiner dan hun bronbestanden. Rolldown zet wat ze delen met de rest
van de app in gedeelde chunks die bij het eerste bezoek meekomen. De teksten van elke taal laden
apart (`editor-*.js`, `common-*.js`).

**Grootste posten in de eerste bundel** (op fa43f51c, per bron via de sourcemap, in ruwe,
geminificeerde KiB):

| Post | KiB | Waarvan |
|---|---|---|
| `apps/web` | 1311 | |
| `packages/editor` | 863 | |
| `packages/qti-model` | 566 | gegenereerd schema 84 KiB |
| react-dom | 203 | |
| react-aria, react-aria-components en react-stately | 173 | |
| ProseMirror | 190 | |
| i18next | 49 | |
| `qti-import` | 48 | |
| `platform` | 32 | |

**Uitgevoerd:**
- *XML-editor als eigen chunk:* −372 KiB ruw, −118 KiB gzip. CodeMirror en Lezer laden pas bij de
  XML-weergave of *Edit XML*, via `apps/web/src/shell/xml/load.ts`. Is de module al geladen, dan
  maakt de weergave de editor in dezelfde render, zoals vóór de splitsing.
- *Zware, zelden gebruikte schermen lui geladen* (besluit lead): *Try the test*, de
  scoringseditor en de catalogusvensters, via `apps/web/src/shell/lazyViews.tsx`. Samen met de
  XML-editor scheelt dit 12% bij een eerste bezoek: −478 KiB ruw, −133 KiB gzip, −84 KiB
  brotli. Een geladen scherm rendert direct, zonder Suspense. De keuze valt per instantie bij het
  mounten, zodat een open venster nooit opnieuw mount. `lazyViews.test.ts` en `load.test.ts`
  houden de imports dynamisch. De importbalk (8 KiB) laadt niet lui: na een import moet de focus
  er meteen op kunnen, ook vóór het vooraf laden (review frontend-editor).
- *Een mislukte lading:* het scherm of de XML-editor probeert het meteen één keer opnieuw. Mislukt
  dat ook, dan volgt een melding met *Try again* (`LoadFailed.tsx`), die echt opnieuw laadt.
  Chromium en WebKit vragen een mislukte `import()` dan opnieuw op (`e2e/xml-edit.spec.ts`).
  Tests zonder de vitest-preload volgen de echte laadweg: `shellFlows.test.tsx` (*Try the test*,
  scoring, XML, importbalk), `a11y/Catalog.test.tsx` (de drie vensters), `xml/loading.test.tsx`.
- *Vooraf laden als de app niets doet* (besluit lead): `prefetchWhenIdle` in `main.tsx` laadt de
  Citolab-speler, de XML-editor en de lui geladen schermen. Dat gebeurt via
  `requestIdleCallback`, of na 3 s waar de browser dat niet kent (Safari). Het eerste gebruik is
  daardoor net zo snel als vóór de splitsing. De vitest-setup laadt ze vooraf, zodat tests een
  venster direct zien; de tests hierboven vergeten dat weer.
- *Dode dependency:* `zustand` stond in `packages/ui` maar werd daar niet gebruikt.

**Besloten, niet uitgevoerd:**
- *Afgeslankte GStreamer-set:* nee. Het risico op H.264 is te groot (lead).
- *Lettertype splitsen:* nee (lead).
- *`opt-level = "s"`:* nee. Gemeten op dit programma:
  - het programma wordt 1,5 MiB kleiner (8,9 → 7,4 MiB, −17%);
  - in de deb is de winst kleiner, want die is ingepakt;
  - de start tot het Start-tabblad (Xvfb, 3 keer om en om) kostte mediaan 1,31 s met `opt-level` 3
    en 1,67 s met `"s"`. De metingen spreiden veel (1,2–2,0 s), maar zijn met `"s"` niet sneller.
  - Wat de Rust-kant doet (atomisch opslaan, bestanden lezen, IPC), wordt met `"s"` eerder trager dan sneller.

  De winst weegt daar niet tegen op; het release-profiel blijft `opt-level` 3.

## Externe stand

- **Citolab qti-components:** het voorbeeld draait sinds 66da0455 op 10.0.0-next.106 (besluit 26-12: de nieuwste `next`,
  niet wachten op 10.0.0); `latest` is nog 9.6.2. Omwegen 8 en 26 zijn weg, 16 en 21–23 aangepast; de nieuwe omweg
  `areas.ts` dekt C9. Open bij Citolab:
  - 13: CC2-templates worden genegeerd;
  - 22: een rubric block met een `view`-lijst blijft verborgen. Wij werken eromheen met `applyView` en `narrowViews`.

  Het plan voor de overstap staat in `docs/team/citolab-10-overstap.md`.
- **1EdTech:** er is geen nieuwer XSD dan 3.0.1. De match-table-fout (ADR 0014, 0065) is niet verbeterd en niet
  openbaar gemeld.
- **Bron:** het **ASI Information Model 3.0.1** (1 september 2024) is leidend (`docs/bronnen.md`).
- **Meldingen:** de teksten liggen klaar in `.git/lead-patches/externe-meldingen.md`:
  - 1EdTech: A (match table);
  - Citolab: B1 en B2 (issues 13 en 22) en C1–C9;
  - base 16 ("Cannot convert ff") gaat in het artifact.

  Wij dienen niets in; zie 3.6 in `docs/oplevering.md`.

## Openstaand bij de opdrachtgever

De besluiten staan in `docs/oplevering.md`, elk met opties en ons advies.
- Al beslist: de repo is openbaar, en vraag 15 is beslist (25-12).
- Nog open:
  - ondertekening;
  - de updater;
  - de AppImage;
  - een echte schermlezer- en gebruikerstest;
  - nalezen door moedertaalsprekers;
  - de externe meldingen;
  - handtests op echte Windows- en Mac-hardware.
