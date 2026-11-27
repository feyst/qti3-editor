# Brief ontwerpstap 9 — stimuli (gedeelde bronteksten) en companion materials

## Uitgangspunten
- Stijl ADR 0031; schil ADR 0012 (documenttabs, pakketpaneel met filter); vlak ADR 0019 (de stimulus
  body gebruikt hetzelfde vel en dezelfde blokken als het item body, zonder interacties).
- Spec-keuzes: **ADR 0015** (geen interacties in een stimulus; "stimulus hier plaatsen" schrijft
  `data-stimulus-idref` + `qti-shared-stimulus`; companion materials op toetsniveau via een
  hulpfunctie die ze naar elk item schrijft).
- Stap 7 (toegankelijkheid) ontwerpt companion materials **per item**; deze stap gaat over hetzelfde
  materiaal **over meerdere items** heen en over catalog-inhoud in een stimulus. Sluit aan op de
  winnaar van stap 7 zodra die er is; tot dan geldt de spec-brief.
- Stap 8 (toets-samensteller): "items die bij één stimulus horen" is daar een sectie met
  `keep-together`; hier alleen de verwijzing ernaartoe.
- **`spec-brief.md` in deze map is leidend.**

## Wat het ontwerp moet regelen
1. **Een stimulus maken en bewerken** als eigen document (tekst, afbeeldingen, tabellen, media,
   MathML), met duidelijk verschil met een item: geen vragen, geen scoring. Ook: een bestaand stuk
   tekst uit een item "naar een stimulus verplaatsen".
2. **Koppelen:** een stimulus aan één of meer items hangen, en per item de plaats vastleggen ("stimulus
   hier plaatsen") of de player laten beslissen. Een item met twee stimuli.
3. **Samen zien, apart bewerken:** het item tonen met de stimulus erbij zoals de kandidaat hem ziet
   (naast of boven de vraag), en vanuit daar de stimulus bewerken. Altijd zichtbaar **welke items
   deze stimulus gebruiken**, en een waarschuwing vóór een wijziging die alle items raakt.
4. **Stylesheets en catalogus van de stimulus:** dat ze alleen voor de stimulus gelden, zonder dat
   de docent dat hoeft te weten; alternatieven (stap 7) ook in een stimulus.
5. **Companion materials over items heen:** voor een reeks items (selectie in het pakketpaneel of
   een toets) dezelfde rekenmachine/liniaal instellen, zien waar ze afwijken en ze gelijk trekken.
6. **Controle:** STIM-01, TEST-07, PKG-03, CAT-01, CAT-03 in de problemenlijst, met een oplossing
   waar die bestaat (bijv. ontbrekende dependency toevoegen).

## Opleveren (in `variant-<x>/`, met `bron/`)
- `index.html`, paden: (1) van een leestekst in een item een stimulus maken en die in drie andere
  items gebruiken; (2) in één item de stimulus links van de vraag plaatsen; (3) de stimulus bewerken
  en zien welke vier items geraakt worden; (4) een tweede stimulus (een tabel) aan één item hangen;
  (5) aan vijf items dezelfde wetenschappelijke rekenmachine geven en één afwijkend item gelijk
  trekken; (6) een kapotte stimulusverwijzing in de problemenlijst vinden en herstellen.
- XML (stimulus en items) XSD-geldig met beide validators; engine en validatie uit
  `packages/qti-model`.
- `kaart.md`, `rationale.md`.
