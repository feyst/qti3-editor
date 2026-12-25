# Besluiten bij de oplevering

Stand: 25 december 2026, main 8dc7e35a, samen met de klaargezette landing 72fafcff (updater en
AppImage achter een vlag, `docs/release.md`). Bijgewerkt op 25 december 2026 (avond) door spec-analist:
main f6789730 met batch 49 en 50 en de geleverde patches op f6789730.

Hieronder staan acht besluiten die alleen de opdrachtgever kan nemen. Per besluit staat:
- wat er te beslissen is;
- de opties;
- ons advies;
- wat het besluit in gang zet.

Het team heeft voor geen van deze punten iets ingediend, gekocht of aangezet.

Bedragen van derden (Apple, Microsoft, SignPath, certificaatverkopers) neemt het team niet over uit
eigen bronnen. Controleer ze bij de leverancier voordat u beslist.

De besluiten hangen van elkaar af: **1 bepaalt 2, 3 en 4.** Begin dus bij 1.

## Stand per punt

*Gedaan* is besloten of gebouwd. *Loopt* is werk dat een teamlid nu doet. *Open* wacht op een besluit of handeling van
de opdrachtgever.

| Punt | Stand | Toelichting |
|---|---|---|
| 1. Repository | **gedaan**; CI **loopt** (conformance-tester, architect) | Openbaar op GitHub (gecontroleerd 25-12). De eerste CI-run (30 min) en de eerste release-run zijn mislukt: conformance-tester zoekt de CI uit, architect de release-build op Windows en macOS. |
| 2. Ondertekening | **open** | Niets ingesteld; `release.yml` heeft alleen de lege slots. Door de openbare repo is SignPath nu een optie voor Windows. |
| 3. XSD-licentie (vraag 15) | **gedaan**: besloten op 25-12 | De opdrachtgever vindt openbaar goed: `schema.ts` is een abstractie van de XSD. `schema.ts`, `mathml.ts` en de matrix blijven in de repo en in de app. |
| 3. Knop "Check against the official XSD" | **open** (advies: niet bouwen) | |
| 4. Updater | knop **gedaan**; besluit **open** | Help › Check for updates is gebouwd (commit 0ffe04fb) en verschijnt alleen in een build met de updater. Er is een rooktest voor de updater (commit 4a436a8f). Sleutel, endpoint en `QTI3_UPDATER` ontbreken nog. |
| 5. AppImage | vlag **gedaan**; besluit **open** | `QTI3_APPIMAGE` staat in `release.yml` op main. |
| 6. Schermlezer- en gebruikerstest | **open** | Ook de klembordopnames uit Word en Google Docs zijn open. |
| 7. Nalezen de/fr/es | **open**; vertalen van de overige talen **loopt** (lead, vertaalgolf) | Geen moedertaalspreker heeft de, fr of es gelezen. De vertaalgolf voor de andere talen is in golf 3 en nog niet geland. |
| 8. Externe meldingen | **open**; de base-16-melding **loopt** (ontwerper-a, lead) | Niets ingediend. Sinds de lijst hieronder is C8 klaargezet (toegankelijke naam van interacties; in het artifact). Ook nieuw: base 16 bij `qti-extended-text-interaction` en `qti-text-entry-interaction` ("Cannot convert ff"; 9.6.2 en next.106). Die gaat het artifact in. C12 is in next.106 opgelost en wordt niet ingediend. Citolab stond op 25-12 nog op latest 9.6.2 en next 10.0.0-next.106. |

---

## 1. GitHub-repository privé of openbaar

**Wat.** *(Stand 25-12: gedaan, de repo is openbaar; zie de tabel bovenaan.)* Er moest een GitHub-repository komen, onder andere voor CI en
releases (ADR 0001: GitHub en GitHub Actions). Status, "Openstaand bij de opdrachtgever": pushen
naar een (privé) repo voor CI.

**Opties.**
- **Privé.** CI kost Actions-minuten. macOS-minuten tellen op een privé-repo tienmaal (ADR 0004,
  "CI-kosten"); daarom draait de volledige bundelmatrix nu alleen bij een release.
- **Openbaar.** Runners zijn gratis, ook die voor ARM64-Linux (ADR 0004, aanvulling 2026-12-25).

**Advies.** Eerst privé, voor CI en de eerste releases. Openbaar zodra vraag 15 (punt 3) is
beantwoord. *(Achterhaald: vraag 15 is op 25-12 beslist en de repo is openbaar.)*

**Gevolg.**
- **GPL.** De verspreide app valt onder GPL-3.0 (ADR 0003). Wie de installers of de webapp
  verspreidt, moet de broncode beschikbaar stellen. ADR 0003 gaat uit van een openbare repo. Blijft
  de repo privé en worden er toch installers verspreid, dan moet de broncode op een andere manier
  beschikbaar komen (GPL-3.0 §6). De About-dialoog moet dan ook ergens anders naar verwijzen.
- **Updater.** Met de updater via GitHub Releases (punt 4) moet de repo openbaar zijn. Anders is er
  een eigen server nodig (`docs/release.md`, stap 4).
- **Ondertekening.** SignPath voor open source (punt 2) kan alleen bij een openbare repo.
- **XSD.** Vraag 15 is op 25-12 beslist: openbaar is goed (punt 3).

## 2. Ondertekening van de installers

**Wat.** Er staat nu geen handtekening op de installers (ADR 0004, "Ongetekende builds";
`docs/release.md`). Wat gebruikers zonder handtekening zien:
- **Windows:** SmartScreen meldt "Windows protected your PC". Doorgaan kan via *More info* →
  *Run anyway*.
- **macOS:** Gatekeeper weigert de app. Sinds macOS 15 opent hij alleen nog via *Systeeminstellingen
  → Privacy en beveiliging → Toch openen*. De app is ad-hoc ondertekend, want zonder handtekening
  start hij niet op Apple Silicon. Dat voorkomt de melding niet.
- **Linux:** geen blokkade. Bij de release staat een bestand `SHA256SUMS.txt`.

Dit is vraag 9 in `docs/specs/07-open-vragen.md`. ADR 0004 noemt het een expliciet risico en een
drempel voor adoptie.

**Opties.**

| Platform | Optie | Kosten (opgave, niet door ons nagerekend) | Opmerking |
|---|---|---|---|
| macOS | Apple Developer Program met Developer ID en notarisatie | $99 per jaar | De enige manier om de Gatekeeper-melding weg te krijgen. |
| Windows | Azure Artifact Signing (voorheen Trusted Signing) | ongeveer $10 per maand | Cloudondertekening; geen token nodig. Voorwaarden voor organisatie en land: zie Microsoft. |
| Windows | OV-codesigningcertificaat | prijs per verkoper | Hoeveel van de SmartScreen-melding er verdwijnt, hangt af van reputatie. Controleer dit bij de verkoper. |
| Windows | SignPath Foundation | gratis voor open source | Alleen bij een openbare repo met een open-sourcelicentie (punt 1). Voorwaarden: zie SignPath. |
| alle | Niets | geen | Uitleg met schermafdrukken in de releasenotes, zoals nu. |

**Advies.**
- **macOS:** het Apple-account. Zonder dat account is de extra handeling op macOS voor docenten
  een echte drempel.
- **Windows bij een openbare repo:** SignPath.
- **Windows bij een privé-repo:** Azure Artifact Signing.

**Gevolg.**
- De workflow heeft al lege slots voor secrets (ADR 0004). Aanzetten is configuratie: certificaat of
  account, secrets in GitHub, en een regel in `release.yml`.
- Hoort bij **macOS** daarna een proef met de updater (punt 4). `docs/release.md` noemt Developer ID
  als mogelijk nodig voor updates zonder Gatekeeper-melding.

## 3. XSD-licentie (vraag 15) en de knop "Check against the official XSD"

**Besluit vraag 15 (25-12-2026, opdrachtgever).** Openbaar is goed. De opdrachtgever: "Het is ook een abstractie ervan,
dus dat is geen probleem." `schema.ts`, `mathml.ts` en de dekkingsmatrix blijven in de repo en in de app. De
1EdTech-voorbeelden in CI vallen ook onder het besluit: ze worden opgehaald en niet meegeleverd, dus daar is niets
voor nodig. Alleen de knop is nog open.

**Wat.** De XSD's, specdocumenten en voorbeelden van 1EdTech zitten niet in de repo; `spec/fetch.sh`
haalt ze op. Open is of de volgende afgeleiden mogen:
- **De dekkingsmatrix.** Die bevat namen, typen en anchors, maar geen spec-tekst. Hij staat alleen
  in de repo.
- **`packages/qti-model/src/generated/schema.ts`.** Ongeveer 220 kB aan elementnamen, attributen,
  typen, enumeraties en contentmodellen, gegenereerd uit de ASI 3.0.1-XSD. Dit bestand zit in de
  repo én in elke verspreide app, web en desktop. Het weegt daarom zwaarder.
- **De voorbeelden van 1EdTech in CI.** Mogen niet-leden die gebruiken?

Bron: vraag 15 in `docs/specs/07-open-vragen.md`; `docs/spec-inventaris.md`, twijfelpunten 1–2;
ADR 0003, "Nog open".

**De knop.** ADR 0015 heeft een aanvulling van 25 december over punt 11 (architect). Daarin staat:
- De app draait geen echte XSD-validator. Ze controleert met tabellen uit de XSD (`checkSerializable`)
  en met de regelcatalogus. Op 4366 gevallen geeft dat in 98,0% hetzelfde oordeel als de XSD.
- Elke fout in het QTI-contentmodel wordt gevangen. Er zijn vijf kleine, benoemde gaten, waarvan
  MathML de grootste is.
- De echte XSD-run zit in CI: daar wordt alles wat de editor schrijft gevalideerd.

Een optionele knop *Check against the official XSD* zou de XSD's op verzoek ophalen bij purl.imsglobal.org
en ze in een worker controleren. Dat kost netwerk, een uitzondering in de CSP en enkele seconden en
256 MiB per run. Of purl CORS toestaat, is niet bekend. Deze knop staat op de B-lijst, samen met vraag
15.

**Opties.**
1. **Bij 1EdTech navragen** of `schema.ts`, de matrix en het gebruik van de voorbeelden in CI
   mogen. Daarna de repo eventueel openbaar maken.
2. **Zelf beslissen** dat feitelijke namen en typen geen beschermd werk zijn. Daar zit juridisch
   risico in; ADR 0003 is geen juridisch advies.
3. **`schema.ts` niet meeleveren.** De app haalt de XSD's bij de eerste start op, controleert de
   hash uit `spec/sources.lock.json` en maakt de tabel lokaal. Gevolgen: de eerste start vraagt
   netwerk, er is een foutpad voor offline nodig, en de generator moet in de app draaien.

Over de knop:
- **(a)** niet bouwen;
- **(b)** bouwen, als iemand een expliciete controle tegen de officiële XSD wil, bijvoorbeeld bij een
  levering aan derden.

**Advies.**
- **Vraag 15:** beslist op 25-12; zie het besluit hierboven.
- **Knop:** (a). CI bewijst al dat de eigen uitvoer XSD-geldig is. De knop helpt vooral bij
  ingelezen materiaal en bij *Edit XML*, en die gaten worden met tabellen gedicht.

**Licentiefeiten** (spec-analist; geen juridisch advies):
- De 1EdTech-XSD's zijn "All Rights Reserved". De specificatielicentie is "nontransferable" en
  "nonsublicenseable" (§3) en geeft geen recht op "derivatives" (§4).
- De W3C MathML 3-XSD valt onder de W3C Software and Document License, en die is GPL-compatibel.
  `mathml.ts` kan dus mee, met de W3C-vermelding.
- `schema.ts` is afgeleid van de 1EdTech-XSD: namen, typen, enumeraties en patronen. Of dat een "derivative" is, is
  niet vastgesteld. GPL-3.0 §7 en §10 staan geen extra beperkingen toe.

**Gevolg.**
- Kiest u (b), dan zijn er nodig: een CSP-uitzondering (`connect-src`) voor web en desktop, een
  proef met CORS en een worker met xmllint-wasm (760 KiB).

## 4. Updater aan of uit

**Wat.** De Tauri-updater is klaargezet maar staat uit (`docs/release.md`, "De updater"). In een
gewone build zit geen updater-code en de app praat met geen enkele server. Aanzetten gaat met de
repository-variabele `QTI3_UPDATER=on`. Dan zijn nodig:
- een minisign-sleutelpaar dat u zelf maakt; het team maakt het niet;
- de publieke sleutel in `apps/desktop/src-tauri/tauri.updater.conf.json`;
- twee secrets: `TAURI_SIGNING_PRIVATE_KEY` en `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`;
- een endpoint voor `latest.json`.

In de app staat *Help › Check for updates…* klaar (`apps/web/src/shell/UpdatesDialog.tsx`). Dat menu-item verschijnt
alleen in een build met de updater.

**Opties.**
- **Uit.** Gebruikers installeren elke nieuwe versie met de hand.
- **Aan via GitHub Releases.** Alleen bij een openbare repo en een gepubliceerde (geen concept-)release.
- **Aan via een eigen server.** Werkt ook bij een privé-repo.

**Advies.**
- Uit bij de eerste oplevering.
- Aan zodra punt 1 en punt 2 (macOS) beslist zijn.
- Bewaar de privésleutel in een wachtwoordkluis. Wie hem kwijtraakt, kan geïnstalleerde apps geen
  update meer sturen.

**Gevolg.**
- Alleen versies die ná de eerste versie mét updater komen, werken zichzelf bij.
- Voor elk platform een proef: N installeren, N+1 publiceren, en kijken of N de update vindt.
- In `deny.toml` komt `features = ["updater"]`.
- De privacyverklaring moet vermelden dat de app `latest.json` opvraagt.
- Of de app ook bij het starten zelf zoekt, is een apart besluit (`docs/release.md`, "Risico's").

## 5. Linux-AppImage achter de vlag

**Wat.** De release bouwt standaard deb en rpm, elk 4,4 MiB. Die gebruiken de WebKitGTK van het
systeem. De AppImage komt alleen mee met de repository-variabele `QTI3_APPIMAGE=on`
(`release.yml` in 72fafcff). Hij is 158 MiB, omdat hij WebKitGTK, GStreamer en ffmpeg meeneemt
(status, "Grootte"). Hij draait wel op vrijwel elke distributie en werkt zichzelf bij als de
updater aan staat.

**Opties.**
- **Uit:** alleen deb en rpm.
- **Aan:** de AppImage gaat mee in elke release.
- **Aan, maar kleiner:** eerst een proef met een gerichte set GStreamer-plugins. Geschatte winst: een
  derde. Risico: MP4/H.264 en AAC spelen niet meer af (status, "Voorgesteld, niet uitgevoerd").

**Advies.** Uit, tenzij er docenten zijn op een distributie zonder deb of rpm, of zonder WebKitGTK
4.1. Komt die vraag, dan aan zoals hij nu is. De verkleining pas na een proef met de media uit het
corpus.

**Gevolg.** Bij aan:
- de bibliotheken in de AppImage vallen onder LGPL; de notices noemen ze al (ADR 0003, "AppImage");
- de releasenotes moeten verwijzen naar de bron van de meegeleverde bibliotheken.

## 6. Een echte schermlezer- en gebruikerstest

**Wat.** Alle tests tot nu toe zijn door het team gedaan. De schermlezerdoorloop las de
toegankelijkheidsboom met Playwright, "geen echte NVDA" (`walkthrough-schermlezer-2026-12-23.md`).
De gebruikerstests deden ontwerpers uit het team (`docs/ontwerpen/gebruikerstest-2026-12-04.md`).
Volgens de status staan bij u nog open:
- een echte schermlezertest;
- echte klembordopnames uit Word en Google Docs.

**Opties.**
- **Schermlezer:** een test door een ervaren gebruiker met NVDA (Windows) en VoiceOver (macOS), op
  de route uit de doorloop.
- **Gebruikers:** 3 tot 5 docenten die een eigen toets maken, inlezen en exporteren, met testen.md
  als leidraad.
- **Klembord:** opnames van plakken uit Word en Google Docs.

**Advies.** Alle drie, vóór een bredere verspreiding. Begin met de schermlezer: WCAG 2.2 AA is een
uitgangspunt (`docs/specs/01-visie-en-uitgangspunten.md`), en de Playwright-doorloop kan niet horen
wat een schermlezer werkelijk zegt.

**Gevolg.** De bevindingen gaan als H/M/L naar het team, net als bij de eigen doorlopen.

## 7. Nalezen van Duits, Frans en Spaans door moedertaalsprekers

**Wat.** Het team heeft de, fr en es vertaald en gecontroleerd. Er zijn controles op meervouden
(Intl.PluralRules) en op woordkeus, en er was een taalronde (`docs/team/taalronde-2026-12-25.md`).
Toch heeft geen moedertaalspreker het gelezen. De taalronde vond onder meer zinnen die niet lopen
en verkeerde meervouden. De andere aangeboden talen tonen Engels waar nog niets vertaald is
(`docs/vertalen.md`).

**Opties.**
- **Nalezen per taal** door een moedertaalspreker met onderwijservaring, vóór de taal standaard
  wordt aangeboden.
- **Aanbieden als "beta"** en meldingen van gebruikers verzamelen.
- **Alleen en en nl** officieel aanbieden.

**Advies.** Laat de, fr en es nalezen. Een lezer per taal heeft genoeg aan de dump uit
`docs/vertalen.md` plus de schermafdrukken van de taalronde. Tot dat gebeurd is, de talen als beta
aanbieden.

**Gevolg.** Correcties gaan via de vertaalbestanden. Elke nieuwe Engelse tekst krijgt nl, de, fr en
es (teamregel). Een vertaler moet dus ook later beschikbaar blijven.

## 8. Externe meldingen bij 1EdTech en Citolab

**Wat.** De teksten staan klaar in `.git/lead-patches/externe-meldingen.md`, in het Engels en zonder
namen of interne paden. Het team dient niets in: dat is externe communicatie en gebeurt alleen met
uw akkoord (vraag 16). Te melden:
- **A, 1EdTech:** de fout in `target-value` van `qti-match-table-entry` (ADR 0014, 0065). Er is geen
  errata-pagina en het is niet openbaar gemeld. Bij 1EdTech kan ook de langere lijst uit vraag 16:
  tegenstrijdigheden tussen het Information Model en de XSD, en de punten uit ADR 0015, 0018, 0021,
  0024 en 0026.
- **B1 en B2, Citolab:** issue 13 (CC2-templates worden genegeerd) en issue 22 (een rubric block met
  een `view`-lijst blijft verborgen). Wij werken eromheen met `applyView` en `narrowViews`.
- **C1–C7, Citolab:** concepten die gereproduceerd zijn en een spec-toets hebben gehad:
  - C1–C3: context-variabelen, `QTI_CONTEXT`, math- en param-variable;
  - C4: `qti-outcome-maximum`;
  - C5: CSP van het PCI-frame;
  - C6: gebieden op een `object`-plaatje;
  - C7 is opgelost in next.106; indienen raden wij af.
- **Issues 17–21:** opgelost in 10.0.0-next.106. Niet indienen.

**Opties.**
- **Indienen.** A in het openbare QTI-forum of de leden-repo `1EdTech/QTI`; de andere via de GitHub
  issues van `Citolab/qti-components`.
- **Niet indienen.** De omwegen blijven dan in de code.

**Advies.**
- Dien A, B1, B2 en C1–C6 in.
- Controleer vlak vóór het indienen bij Citolab of de laatste `next` het al oplost: de lijst is van
  23–24 december, en Citolab brengt vaak nieuwe versies uit.

**Gevolg.**
- Lost Citolab 22 op, dan kunnen `narrowViews` en een deel van `applyView` weg (ontwerper-a,
  `repro.test.ts`).
- Een antwoord van 1EdTech op A kan ADR 0014 en 0065 veranderen. De spec-analist verwerkt dat.
- Indienen gebeurt onder uw eigen account. Het team zet geen naam of organisatie in de teksten.
