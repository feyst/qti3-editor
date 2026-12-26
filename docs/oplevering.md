# Oplevering

Stand: 26 december 2026, main 66da0455 (batch 59 en de overstap naar Citolab 10.0.0-next.106). Opgesteld door
spec-analist. Dit document vervangt `docs/team/oplevering-vragen.md` en de aanvulling van de lead over naam en
distributie.

Het document heeft drie delen:
1. wat af is;
2. wat extern openstaat;
3. de vragen aan u, per onderwerp.

Het team heeft niets ingediend, gekocht, ondertekend of aangezet. Bedragen van derden (Apple, Microsoft, SignPath)
nemen wij niet over uit eigen bronnen; controleer ze bij de leverancier.

## 1. Wat af is

De volledige stand staat in `docs/status.md`. Kort:

| Eis | Stand |
|---|---|
| Elk QTI 3.0-element en -attribuut in de UI | **Gehaald**: 100% (5114 van 5114), met gedeelde dekking (ADR 0008, 0074). |
| Aantoonbaar spec-conform | **Gehaald**: alle uitvoer gaat in CI door de 3.0.1-XSD; 7705 rijen zijn getest. |
| Nooit ongeldige uitvoer | **Gehaald**: geen bekende gaten tussen de controle in de app en de XSD. |
| Lossless round trip | **Gehaald**, op 2 van de 81 packaging-rijen na. |
| Web en desktop op drie platformen | **Gebouwd**: de release-run is groen voor Windows, macOS en Linux (x64 en ARM64). Niet ondertekend. |
| WCAG 2.2 AA | **Gehaald volgens de eigen audit**, niet met een echte schermlezer getest. |
| i18n | **Gehaald**: 46 talen. nl, de, fr en es zijn door het team vertaald. De andere komen uit vertaalrondes. |
| Voorbeeld in de echte speler | **Overgestapt** op Citolab 10.0.0-next.106 (66da0455). Omwegen die niet meer nodig zijn, zijn weg; zie `docs/team/citolab-10-overstap.md`. |

Al beslist:
- de repository is openbaar (25-12);
- `schema.ts`, `mathml.ts` en de dekkingsmatrix mogen in de repo en de app (vraag 15, 25-12);
- de overstap op de nieuwste `next` van Citolab, zonder op 10.0.0 te wachten (26-12).

## 2. Wat extern openstaat

Dit kan het team niet zelf doen. Elk punt hoort bij een vraag in deel 3.

| Punt | Wat nodig is | Vraag |
|---|---|---|
| Ondertekening | Een Apple-account, en voor Windows SignPath of Azure Artifact Signing. | 3.1 |
| Schermlezertest | Een ervaren gebruiker met NVDA en VoiceOver, plus 3 tot 5 docenten. De route ligt klaar in `lead/schermlezertest.md` en `docs/testen.md`. | 3.4 |
| Handtests op Windows en macOS | Echte hardware: de PCI-sandbox in WebView2 en WKWebView, Cmd+Q, de bestandsvensters (`docs/testen-desktop.md`). | 3.4 |
| Moedertaalsprekers | Nalezen van de, fr en es; later de andere talen. | 3.5 |
| Meldingen indienen | De teksten staan klaar in `.git/lead-patches/externe-meldingen.md` (A, B1, B2, C1–C9, C13, C14). | 3.6 |

## 3. Vragen aan u

### 3.1 Ondertekening

Zonder handtekening krijgt de gebruiker een waarschuwing:
- Windows toont SmartScreen;
- macOS laat de app pas toe via *Privacy en beveiliging → Toch openen*;
- Linux geeft geen blokkade.

**Opties.**
- macOS: het Apple Developer Program (Developer ID en notarisatie).
- Windows:
  - SignPath Foundation, gratis voor open source; kan omdat de repo openbaar is;
  - Azure Artifact Signing;
  - een OV-certificaat.
- Niets ondertekenen, met uitleg in de releasenotes.

**Advies.** Apple-account voor macOS en SignPath voor Windows.

Daarna is alleen configuratie nodig: de secrets in GitHub; de slots in `release.yml` staan klaar (ADR 0004).

### 3.2 Updater en AppImage

Beide staan achter een vlag en zijn uit (`docs/release.md`).

**Updater** (`QTI3_UPDATER=on`).
- Daarvoor maakt u zelf een minisign-sleutelpaar, en is een endpoint voor `latest.json` nodig.
- *Advies:* uit bij de eerste oplevering. Aan na de ondertekening op macOS.
- Bewaar de privésleutel in een wachtwoordkluis.

**AppImage** (`QTI3_APPIMAGE=on`).
- De AppImage is 158 MiB. deb en rpm zijn ongeveer 5 MiB.
- *Advies:* uit, tenzij docenten een distributie zonder deb, rpm of WebKitGTK 4.1 gebruiken.

### 3.3 Knop "Check against the official XSD"

De app controleert zelf al met tabellen uit de XSD, en CI valideert alle uitvoer met de echte XSD (ADR 0015).

Zo'n knop vraagt:
- netwerk;
- een uitzondering in de CSP;
- 256 MiB per controle.

**Advies.** Niet bouwen.

### 3.4 Schermlezer-, gebruikers- en handtests

Alle tests tot nu toe zijn door het team gedaan: de schermlezer via de toegankelijkheidsboom, en de gebruikers waren
ontwerpers uit het team.

**Advies.** Vóór bredere verspreiding:
- eerst de schermlezertest met NVDA en VoiceOver;
- daarna 3 tot 5 docenten die een eigen toets maken, inlezen en exporteren;
- handtests op echte Windows- en Mac-hardware;
- klembordopnames uit Word en Google Docs.

Bevindingen gaan als H/M/L naar het team.

### 3.5 Nalezen door moedertaalsprekers

Geen moedertaalspreker heeft de vertalingen gelezen. Dat geldt ook voor de, fr en es.

**Opties.**
- Nalezen per taal.
- De talen als "beta" aanbieden.
- Alleen en en nl officieel aanbieden.

**Advies.** Laat de, fr en es nalezen; de dump uit `docs/vertalen.md` volstaat. Bied de andere talen tot die tijd als beta aan.

### 3.6 Externe meldingen

Alles staat klaar in het Engels, zonder namen of interne paden. U dient in onder uw eigen account.

| Melding | Waar | Advies |
|---|---|---|
| A: fout in `target-value` van `qti-match-table-entry` (ADR 0014, 0065) | 1EdTech-forum of `1EdTech/QTI` | indienen |
| B1, B2: Citolab-issues 13 (CC2-templates) en 22 (rubric met `view`-lijst) | `Citolab/qti-components` | indienen |
| C1–C6, C8, C9: concepten met repro en spec-toets | `Citolab/qti-components` | indienen |
| C13, C14: vaste Engelse namen in de speler (position object; de lijnen van graphic associate) | `Citolab/qti-components` | indienen, na een zoektocht naar dubbele meldingen |
| C7, issues 17–21 | — | niet indienen: opgelost in next.106 |

Twee aandachtspunten:
- Controleer vlak vóór het indienen of een nieuwere `next` het al oplost. Op 26-12 is `next` nog 10.0.0-next.106.
- Voor C13 en C14 is nog niet gezocht naar dubbele meldingen bij Citolab; doe dat vóór het indienen.

### 3.7 Naam en distributie

Niets hiervan staat in de repo. Een kandidaat-merknaam hoort pas na het merkonderzoek online.

**Naam.**
- Voorstel: Itemwright. Alternatieven: Itemsmith, Testwright, Toetsel/Opgaaf, Tessera.
- U kiest een shortlist. Daarna volgt merkonderzoek: EUIPO, BOIP, USPTO, domeinen en stores.
- Geen "QTI" in de merknaam; wel in de ondertitel en de zoektermen.

**Microsoft Store.** Zoektermen per taal; geen trefwoorden in de naam.

**Mac App Store.** GPL-3.0 is daar vermoedelijk niet verenigbaar mee (FSF, VLC 2011); dat moet actueel worden getoetst.
Het alternatief is een genotariseerde DMG en Homebrew; dat vraagt ook het Apple-account uit 3.1.

**Linux.** Flathub.

**Verder.**
- De productlijst van 1EdTech, na certificering.
- Een website met zoektermen per taal.

## Bijlage: licentiefeiten (spec-analist, geen juridisch advies)

- **De 1EdTech-XSD's** zijn "All Rights Reserved". De specificatielicentie is niet overdraagbaar en niet
  sublicentieerbaar (§3), en geeft geen recht op afgeleiden (§4).
- **De W3C MathML 3-XSD** valt onder de W3C Software and Document License. Die is GPL-compatibel; `mathml.ts` gaat mee
  met de W3C-vermelding.
- **`schema.ts`** is afgeleid van de 1EdTech-XSD. Of dat een afgeleid werk is, is niet vastgesteld. U hebt op 25-12
  beslist dat openbaar goed is ("een abstractie").
- **De app** valt onder GPL-3.0 (ADR 0003). Wie installers verspreidt, stelt de broncode beschikbaar; dat gebeurt via
  de openbare repo.
