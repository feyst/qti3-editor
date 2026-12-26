# Stand van het team — 2026-12-25 (a02f0a64, batches 40–42)

Deze stand geldt voor main a02f0a64: batch 40 (4464802e), 41 (5b1f9e2d) en 42 (a02f0a64). Het corpuscijfer komt uit batch 43, die met deze status landt. Wie wat heeft gedaan en wat er per onderdeel nog open staat,
staat in de teamdocs (`docs/team/<naam>.md`).

Werkwijze ongewijzigd:
- Alleen de lead commit.
- Teamleden leveren patches vanuit een eigen worktree en houden `docs/team/<naam>.md` bij.
- Na een herstart geldt `.git/lead-patches/HERSTART.md`.

Regels die sinds 23 december zijn bijgekomen:
- Elke nieuwe of gewijzigde Engelse UI-tekst krijgt nl, de, fr en es. Meervouden volgen
  Intl.PluralRules; fr en es hebben ook `_many`.
- De hele testsuite in CI blijft onder 10 minuten. De e2e-suite is daarvoor teruggebracht van 203 naar
  90 specs (land33).

## Wanneer is het af

De criteria zijn de vier harde eisen en de principes uit `docs/specs/01-visie-en-uitgangspunten.md`.

| Criterium | Stand | Waar |
|---|---|---|
| **Feature-compleet volgens QTI 3.0**: elk element en attribuut is in de UI in te stellen | **Gehaald** met gedeelde dekking: UI 100,0% (7356 van 7356), tests 100,0%. Per rij met eigen dekking is de UI 12,9%; de rest loopt via generieke besturing (ADR 0008), en telt sinds 2026-12-26 alleen voor elementen waarop een test die besturing ook echt gebruikt (`reach.json`). De 349 rijen met een UI-uitzondering tellen niet mee; van alle 7705 rijen is 95,5% instelbaar. | `spec/coverage/report.md` |
| **Aantoonbaar spec-conform** | **Gehaald voor eigen uitvoer:** elke uitvoer van de editor gaat in CI door de 3.0.1-XSD, en 8179 rijen zijn getest. De regelcatalogus heeft 129 regels. | `spec/coverage/report.md`, `docs/validatieregels.md` |
| **Nooit ongeldige uitvoer** | **Gehaald.** Eigen werk is XSD-geldig. De controle in de app heeft geen bekende gaten meer ten opzichte van de XSD (zie XSD in de app). Het praktijkcorpus geeft na batch 43 geen ongeldige uitvoer meer. | `packages/conformance/src/xsd-parity.test.ts` |
| **Lossless round trip** | **Gehaald,** behalve 2 van de 81 rijen in packaging (97,5%). | `spec/coverage/report.md` |
| **Web + Tauri op drie platformen** | **Gebouwd:** Windows, macOS en Linux. De installers zijn niet ondertekend en er is geen updater; daarover beslist de opdrachtgever. | ADR 0004, `docs/team/oplevering-vragen.md` |
| **WCAG 2.2 AA van de editor** | **Nog niet.** Gemeten op land34: 33 criteria voldoen, 11 niet, 11 n.v.t. De editor zelf is op één fout na schoon. Try it is met het toetsenbord te doen sinds batch 42 (F2, F3). Open: F4, F6 (de toetswerkbalk) en F9–F13. | `docs/team/wcag-2026-12-25.md`, `docs/team/toegankelijkheid.md` |
| **UX eerst**: een docent zonder QTI-kennis kan zonder handleiding een vraag maken | **Door het team getest** in doorlopen van testen.md, in het Nederlands, Duits, Frans en Spaans. **Nog niet met echte docenten** en niet met een echte schermlezer. | `docs/team/doorloop-2026-12-25b.md`, `docs/team/taalronde-2026-12-25.md` |
| **i18n vanaf dag één** | **Gehaald.** Vijf talen, zie hieronder. Er zijn nog geen moedertaalsprekers geweest die de vertalingen nalazen. | `docs/vertalen.md` |

**Hoe ver.** Technisch zijn alle eisen gehaald behalve WCAG AA. Wat nog open staat:
- de WCAG-punten F4, F6 en F9–F13;
- de punten uit de taalronde (G1, G4, G5 en de meervouden);
- de besluiten van de opdrachtgever. Die staan in `docs/team/oplevering-vragen.md`.

## Sinds 23 december (7a33916..a02f0a64)

- **Talen.**
  - De app is er in vijf talen: Engels (bron en terugval), Nederlands, Duits, Frans en Spaans.
  - De app kent 47 talen (`packages/ui/src/i18n/languages.ts`). Hij biedt een taal aan zodra
    `locales/<code>/` bestaat, en laadt hem pas als hij gekozen wordt.
  - Rechts-naar-links: de editor wordt gespiegeld (batch 40).
  - Een woordtest controleert per taal de vaste termen (model-validatie).
  - De taalronde op de, fr en es vond 1 H, namelijk de afgekapte toetswerkbalk, die ook in WCAG F6
    staat. Daarnaast zinnen en meervouden voor de vertalers
    (`docs/team/taalronde-2026-12-25.md`).
- **Toegankelijkheid.**
  - Een catalogus ook buiten het item, op gedeelde teksten en pop-ups (batch 40).
  - Meer bestanden per kaart, en *Listen as written* en *Read aloud* in Shift+F10.
  - De toets F6 springt van balk naar balk (batch 42).
  - Try it (Citolab-speler): de keuzes krijgen een rol en een naam (F2) en zijn met het toetsenbord
    te bedienen (F3), via `packages/preview-citolab/src/access.ts`.
  - Nog niet in *Try the test* (F4).
  - Bron: `docs/team/toegankelijkheid.md`.
- **XSD in de app** (ADR 0015, aanvulling 25-12).
  - De app draait geen xmllint. Ze controleert met tabellen uit de XSD en met de regelcatalogus.
  - Eerst was het oordeel in 98,0% van 4366 gevallen gelijk aan dat van de XSD, met 69 missers in
    vijf groepen: MathML, `xs:anyURI`, pattern-facetten, de `view`-lijst en `support`.
  - Batch 41 en 42 dichtten die gaten (model-validatie). `KNOWN_GAPS` in
    `packages/conformance/src/xsd-parity.test.ts` is nu leeg. Elke misser laat die test falen.
  - Strenger dan de XSD blijft de app alleen op twee punten: een IDREF zonder doel, en voorbeelden die
    als 3.0.0 zijn gedeclareerd.
- **Import QTI 2.x** (ontwerper-a, model-pakket).
  - Praktijkcorpus: 14 bronnen, 1898 unieke bestanden. Er zijn 0 crashes en 0 hangers.
  - Bestanden met ongeldige uitvoer: eerst 138, na batch 40 nog 81, na batch 43 **0**.
  - Import en herstel lopen via i18n, in alle vijf talen.
  - Mappingtabel: 2787 rijen. Daarvan zijn 2720 getest en 67 niet omzetbaar (dat wordt gemeld);
    er staat niets meer open.
- **Besluiten voor de opdrachtgever.** Acht punten staan in `docs/team/oplevering-vragen.md`:
  - de repo privé of openbaar;
  - ondertekening;
  - de XSD-licentie (vraag 15);
  - de updater;
  - de AppImage;
  - een echte schermlezer- en gebruikerstest;
  - nalezen door moedertaalsprekers;
  - de externe meldingen.
- **Pakket en toets.**
  - Een include opent in een eigen tab.
  - Pakketwijzigingen zijn ongedaan te maken.
  - Een export is geblokkeerd zolang er een to-do open staat.
  - Een toets krijgt een label in de app-taal.
  - Er is een deeltotaal per toets.

## Open per eigenaar

Alleen de hoofdpunten; de details staan in `docs/team/<naam>.md`.

| Eigenaar | Open |
|---|---|
| toegankelijkheid | WCAG F4 (Try the test) en F9–F13. |
| frontend-overig | Taalronde G1 (de toetswerkbalk, ook WCAG F6), G4 en G5, en de meervouden in fr en es. |
| architect | Updater en AppImage achter een vlag, `docs/release.md` en de groottecijfers. Geleverd, nog niet geland. |
| ontwerper-a | Bij een nieuwe Citolab-versie `repro.test.ts` draaien. Citolab staat nog op 9.6.2. |
| spec-analist | De testverwijzingen zonder rij nalopen. |
| lead | De vertalers: de TEST-08-zinnen in de, es en fr. |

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

- **Citolab qti-components:** `latest` is 9.6.2, waarop wij vastzitten. `next` is 10.0.0-next.106
  (22 december). De verschiltest over 236 items vindt 102 verschillen op 9.6.2 en 18 op next.106,
  elk met een verdict. In next.106 zijn issues 14–21 opgelost. Open zijn nog:
  - 13: CC2-templates worden genegeerd;
  - 22: een rubric block met een `view`-lijst blijft verborgen. Wij werken eromheen met `applyView`
    en `narrowViews`.
  Een meting van Citolab 10 staat in `docs/team/citolab-10-2026-12-25.md`.
- **1EdTech:** er is geen nieuwer XSD dan 3.0.1. Op purl is het schema byte-gelijk aan het onze
  (19 november 2024), en er is geen errata-pagina. De match-table-fout (ADR 0014, 0065) is niet
  verbeterd en niet openbaar gemeld.
- **Bron:** vanaf 23 december is het **ASI Information Model 3.0.1** (1 september 2024) leidend, in
  `spec/docs/info-3.0.1.html`; zie `docs/bronnen.md`. De `specRef`-anchors komen nog uit 3.0. De
  nummering is gelijk, en de 24 anchors die in 3.0.1 vervallen zijn worden nergens gebruikt.
- **Meldingen:** de teksten liggen klaar in `.git/lead-patches/externe-meldingen.md`:
  - 1EdTech: A (match table);
  - Citolab: B1 en B2 (issues 13 en 22) en C1–C6.

  Wij dienen niets in (vraag 16 in `docs/specs/07-open-vragen.md`); zie punt 8 in
  `docs/team/oplevering-vragen.md`.

## Openstaand bij de opdrachtgever

Acht besluiten, elk met opties en ons advies, in `docs/team/oplevering-vragen.md`.
