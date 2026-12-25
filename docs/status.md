# Stand van het team — 2026-12-26 (main 8f0e012d, batch 52)

Deze stand geldt voor main 8f0e012d (batch 52). Bijgewerkt door spec-analist. De stand hiervoor was a02f0a64 (batch 42).

Wie wat heeft gedaan en wat er per onderdeel nog open staat, staat in de teamdocs (`docs/team/<naam>.md`).

Werkwijze ongewijzigd:
- Alleen de lead commit.
- Teamleden leveren patches vanuit een eigen worktree en houden `docs/team/<naam>.md` bij.
- Na een herstart geldt `.git/lead-patches/HERSTART.md`.

Regels die sinds 23 december zijn bijgekomen:
- Elke nieuwe of gewijzigde Engelse UI-tekst krijgt nl, de, fr en es. Meervouden volgen Intl.PluralRules; fr en es
  hebben ook `_many`.
- Een tekst die een knop, menu of veld noemt, gebruikt letterlijk de naam van dat label. `uiReferences.test.ts`
  controleert dat in en, nl, de, fr en es.
- De hele testsuite in CI blijft onder 10 minuten.

## Wanneer is het af

De criteria zijn de vier harde eisen en de principes uit `docs/specs/01-visie-en-uitgangspunten.md`.

| Criterium | Stand | Waar |
|---|---|---|
| **Feature-compleet volgens QTI 3.0**: elk element en attribuut is in de UI in te stellen | **Gehaald, op de geplande rijen van tabel G na.** Met gedeelde dekking is de UI 100,0% (4970 van 4970); per rij met eigen dekking 19,0%. De rest loopt via generieke besturing (ADR 0008). Rijen met een bewuste uitzondering tellen niet mee (ADR 0074, tabel G). Daarvan zijn ruim 130 rijen (b): gepland, en volgens de afspraak met de opdrachtgever horen die bij "af". Het rapport telt ze nog als gedekt; dat wordt eerlijk zodra de excludes-patch van conformance-tester landt (batch 53). | `spec/coverage/report.md`, ADR 0074 |
| **Aantoonbaar spec-conform** | **Gehaald voor eigen uitvoer.** Elke uitvoer van de editor gaat in de tests door de 3.0.1-XSD; 7705 rijen zijn getest. De regelcatalogus heeft 129 regels. `conf-features.json` koppelt de 150 features uit bijlage A van het Conformance-document aan de matrix. Ook "Run in CI op GitHub" moet nog groen worden (zie Open). | `spec/coverage/report.md`, `docs/validatieregels.md`, `spec/coverage/conf-features.json` |
| **Nooit ongeldige uitvoer** | **Gehaald.** Eigen werk is XSD-geldig. De controle in de app heeft geen bekende gaten ten opzichte van de XSD (`KNOWN_GAPS` is leeg). Het praktijkcorpus QTI 2.x geeft geen ongeldige uitvoer. | `packages/conformance/src/xsd-parity.test.ts`, `docs/team/corpus2x-2026-12-25.md` |
| **Lossless round trip** | **Gehaald,** behalve 2 van de 81 rijen in packaging (97,5%). | `spec/coverage/report.md` |
| **Web + Tauri op drie platformen** | **Gebouwd:** Windows, macOS en Linux (x64 en ARM64). Release-fixes voor Windows en macOS zitten in batch 51, maar er is nog geen geslaagde release-run op GitHub. De installers zijn niet ondertekend. De updater is klaargezet maar staat uit. | ADR 0004, `docs/release.md`, `docs/team/oplevering-vragen.md` |
| **WCAG 2.2 AA van de editor** | **Gehaald volgens de eigen audit.** Van de 55 criteria A en AA voldoen er 44, 11 zijn n.v.t. en geen enkele voldoet niet. F1–F13 zijn verholpen; de laatste fout (4.1.2) zit in batch 50. **Niet met een echte schermlezer gecontroleerd**: het oordeel rust op axe, de toegankelijkheidsboom en toetsenbordproeven. | `docs/team/wcag-2026-12-25.md` |
| **UX eerst**: een docent zonder QTI-kennis kan zonder handleiding een vraag maken | **Door het team getest** in doorlopen van testen.md (stap 1–30), in het Nederlands, Duits, Frans en Spaans. **Nog niet met echte docenten.** | `docs/team/doorloop-2026-12-25b.md`, `docs/team/doorloop-2026-12-25c.md`, `docs/team/taalronde-2026-12-25.md` |
| **i18n vanaf dag één** | **Gehaald.** 39 talen in `locales/`. Engels is de bron; nl, de, fr en es zijn door het team vertaald en gecontroleerd. De overige 34 komen uit de vertaalgolf van 25-12. Geen moedertaalspreker heeft ze nagelezen. | `docs/vertalen.md` |

**Hoe ver.** Technisch zijn alle eisen gehaald. Nog open:
- de (b)-rijen van tabel G;
- een paar punten die een docent raakt (zie Open);
- de besluiten en handtests van de opdrachtgever (`docs/team/oplevering-vragen.md`).

## Sinds a02f0a64 (batch 43–52)

- **Talen.**
  - Van 5 naar 39 talen in drie golven, met rechts-naar-links (Arabisch en Hebreeuws) en een pseudotaal `ar-XA` voor
    de tests.
  - `uiReferences.test.ts` bewaakt dat teksten knoppen en velden bij hun echte naam noemen.
  - Samengestelde zinnen zijn gesplitst, zodat ze goed te vertalen zijn.
- **Toegankelijkheid.**
  - WCAG F1–F13 zijn verholpen, ook in Try the test en de toetswerkbalk.
  - Alternatieven (catalog) zijn er nu op alle soorten keuzes en op een gedeelde tekst als geheel.
  - Tabel G legt per groep vast welke geërfde attributen een bedienelement krijgen (ADR 0074).
- **Editor.**
  - Er zijn invoegpaden voor regeleinde (Shift+Enter), citaat, vooropgemaakte tekst, horizontale lijn,
    definitielijst, figuur met onderschrift, adres, computercode en een voettekstrij in tabellen.
  - Zware schermen laden pas als ze nodig zijn, en een mislukte lading wordt opnieuw geprobeerd.
  - *Help › Check for updates* staat klaar voor een build met de updater.
- **Check en XSD.** De controle in de app volgt de XSD ook bij witruimte, taalcodes en MathML-attributen. Valse
  waarschuwingen bij geplakte inhoud zijn weg.
- **Import QTI 2.x.**
  - Fouten in de bron worden getoond.
  - Een gemengde score blijft een decimaal getal, en gehele resultaten waar een toets op filtert blijven geheel.
  - Herstelacties en duidelijker meldingen bij sprongdoelen.
- **Tests.** De e2e is gesnoeid tot 97 specs (Chromium), met een WebKit-budget. De XSD wordt één keer per testproces
  gecompileerd.
- **Repository.** De repo staat openbaar op GitHub. Vraag 15 (de XSD-licentie) is op 25-12 door de opdrachtgever
  beslist: openbaar is goed.

## Open

Blokkerend voor "af", in het team:
- **frontend-properties, frontend-editor, toegankelijkheid:** de (b)-rijen van tabel G.
  - ARIA-subset, klassen en suppress-tts: geleverd, landt in batch 53.
  - Taal, richting en uitspraak van een keuze: aanvulling ADR 0074.
  - Catalog op losse blokken (G6): geleverd.
  - Catalog op het label van een dropdown.
- **model-pakket:** de plaatjes naast een los QTI 2.x-item, ook na herstel.
- **lead:** de gewijzigde Engelse teksten ook in de andere talen bijwerken. Nu staat daar nog de oude tekst (`lead/i18n-changed-keys.json`).
- **ontwerper-c:** de werkbalk van de toetsopbouw meten in nl, de, fr en es en zo nodig repareren.
- **conformance-tester:** CI groen op GitHub, onder 10 minuten (fix in batch 53).
- **architect:** een geslaagde release-run voor Windows en macOS.

Niet blokkerend: de lijst van de lead (`af-lijst.md`). Bijvoorbeeld:
- het paneel Problems op 800 px;
- "Add to package" voor een los item;
- vaste aanhalingstekens in de code;
- ARM64 voor Linux;
- de bewaking van de Citolab-gaten 21, 23, 29 en 30 (`docs/team/citolab-10-overstap.md`).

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

- **Citolab qti-components:** `latest` is 9.6.2, waarop wij vastzitten. `next` is 10.0.0-next.106 (22 december;
  op 26 december nog steeds). Open bij Citolab:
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

  Wij dienen niets in; zie punt 8 in `docs/team/oplevering-vragen.md`.

## Openstaand bij de opdrachtgever

De besluiten staan in `docs/team/oplevering-vragen.md`, elk met opties en ons advies.
- Al beslist: de repo is openbaar, en vraag 15 is beslist (25-12).
- Nog open:
  - ondertekening;
  - de updater;
  - de AppImage;
  - een echte schermlezer- en gebruikerstest;
  - nalezen door moedertaalsprekers;
  - de externe meldingen;
  - handtests op echte Windows- en Mac-hardware.
