# Samenhangsronde 2026-12-12 · toegankelijkheid door de hele app

Getest op commit 0e0e00e, webbuild (`vite build --mode e2e`), Chromium en voor de belangrijkste flows
WebKit, `--workers=1`. Scripts: Playwright met axe (WCAG 2 A/AA, 2.1 A/AA, 2.2 AA) en eigen metingen van
focus, live-regio's, doelgrootte, reflow, forced colors en tekstspatiëring. Alleen gelezen en gemeten; geen
code gewijzigd.

## Oordeel

De app voldoet **nog niet** als geheel aan WCAG 2.2 AA, maar het zit dicht bij. De onderdelen zijn
goed: axe vond in elke weergave en dialoog (licht en donker, Chromium en WebKit) niets, de focus belandt
nergens op `body`, dialogen geven de focus terug aan hun opener, de focusring is overal zichtbaar, forced
colors werkt, doelgroottes halen 24 px op een paar uitzonderingen na, en opslaan, fix, verwijderen en
Check melden zich via een live-regio. WebKit gedraagt zich gelijk aan Chromium.

Wat ontbreekt zit in de **doorloop**, niet in een onderdeel:

1. Bij 400% zoom (320 CSS px breed) is het document niet meer te zien of te bereiken: de ene fout die een
   gebruiker echt blokkeert (P1).
2. Undo en redo zijn stil, terwijl delete wel "Ctrl+Z restores it" zegt.
3. De toegankelijkheidsfuncties zijn op vier plekken te vinden, met drie verschillende patronen, en de
   menu's zeggen bij een deel ervan "later" terwijl de functie al bestaat.

## P1 — blokkeert een gebruiker

### P1-1 · Reflow: bij 400% zoom is het document weg · 1.4.10 Reflow, 1.4.4 · omvang L
- **Plek**: de hele shell (`Shell.tsx`, `app.css`); menubalk, werkbalk, tabbladen en statusbalk samen.
- **Stappen**: open een item met een vraag, zet het venster op 320×256 CSS px (400% op 1280×1024), of
  gebruik Ctrl+plus in de browser. Probeer te scrollen naar het blad.
- **Bewijs** (hoogte van `main.qe-doc`, de plek waar het document staat):

  | Viewport (CSS px) | Overeenkomt met | Hoogte document | Rest |
  |---|---|---|---|
  | 1280×720 | 100% | 586 px | |
  | 640×360 | 200% op 1280×720 | 154 px | pagina scrolt óók (scrollHeight 652) |
  | 427×341 | 300% | 47 px | statusbalk 146 px hoog |
  | 320×256 | 400% op 1280×1024 | **0 px** | menu 60 + werkbalk 206 + statusbalk 197 > 256 |

  Bij 320×256 blijft alleen chrome over; de focus zet het blad op y=290, onder de viewport, en scrollen
  toont een lege pagina (`vp320-scrolled.png` in de scratchpad). Eigenschappen en Package zijn dan al
  drawers (goed), maar de statusbalk (7 segmenten) en de werkbalk breken om en worden samen hoger dan het
  scherm.
- **Richting**: onder ongeveer 600 px breed de chrome terugbrengen tot één compacte rij (menu en "More"),
  de statusbalk samenvouwen tot problemen plus één menu voor de rest, en het document minstens de helft
  van de hoogte garanderen. Eén scrollcontainer, geen dubbele scroll op 200%.

## P2 — AA-fout of grote inconsistentie

### P2-1 · Undo en redo zijn niet te horen · 4.1.3 Status Messages · omvang S
- **Plek**: Edit › Undo/Redo, Ctrl+Z, Ctrl+Shift+Z, de werkbalkknoppen.
- **Stappen**: verwijder een vraag (melding: "Question deleted. Ctrl+Z restores it."), druk Ctrl+Z.
- **Bewijs**: `data-announcer` en alle `role=status` krijgen geen mutatie bij undo, redo of de
  undoknop; ook niet na "undo picture" (blijft staan op "Picture inserted."). De content verandert
  zonder dat een schermlezer het hoort.
- **Richting**: een korte melding met de naam van de teruggedraaide stap ("Undone: delete question"),
  ook bij redo en ook voor de eigen undo van onderdelen (item-onderdelen, ADR in 0e0e00e).

### P2-2 · Controlepaneel spreekt zichzelf tegen · 1.3.1 en 3.3.1 (begrijpelijkheid van meldingen) · omvang S
- **Plek**: paneel Problems (`AccessibilityCheck.tsx`), kop links.
- **Stappen**: item met een lege keuze en een formule, F7. Of open Scoring met het paneel open.
- **Bewijs**: links "Errors: 0 · Warnings: 0 · Tips: 1" of zelfs "Nothing found.", rechts een lijst met drie
  Warnings en een Error; de statusbalk zegt "1 error, 3 warnings". Een schermlezer leest "Nothing found"
  vlak voor de problemen.
- **Richting**: één bron voor de tellingen. Als het paneel twee soorten controles mengt (toegankelijkheid
  en geldigheid), twee duidelijke koppen met elk hun telling; nooit "Nothing found" naast een lijst.

### P2-3 · Slider in Try it heeft geen naam en geen waarde · 4.1.2 Name, Role, Value · omvang M
- **Plek**: Preview/Try it, `qti-slider-interaction` van de speler.
- **Stappen**: item met een slider, weergave Preview, axe.
- **Bewijs**: axe `aria-input-field-name` en `aria-required-attr` (`aria-valuenow`) op
  `qti-slider-interaction`; focus komt er wel op (`role=slider`, leeg label). `chain.spec.ts` zet precies
  deze regels uit voor "preview" met de aantekening "left out until fixed".
- **Richting**: naam uit de prompt/label en `aria-valuenow`/`valuetext` zetten in de adapter of speler;
  daarna de uitzondering uit `chain.spec.ts` halen. Tekstinvoer en lang antwoord niet opnieuw getoetst
  (invoegen via commando mislukte in mijn script).

### P2-4 · Menu's zeggen "later" voor functies die al bestaan · 3.2.4 Consistent Identification, ADR 0043 en visie §2 · omvang M
- **Plek**: Insert, Format en Item.
- **Bewijs**: uitgeschakeld met "later": Item › Accessibility…, Feedback…, Item settings…; Insert ›
  Glossary term…, Table…; Format › Language of selection…, Screen-reader label…, Speech › Pronounce as/
  Pause/Emphasis. Dezelfde functies werken wel in Properties (Language of this text, Screen reader
  label, Alternatives) en in Shift+F10. Alt+Q op "Glossary" of "Speech" levert de uitgeschakelde
  menu-items en daaronder losse instellingen als "None" en "alert". Ontwerper-a vond dit ook bij
  Item›Feedback en Item›Accessibility.
- **Richting**: menu-items doorverbinden naar de bestaande dialoog of het Properties-blad, of weghalen;
  nooit een uitgeschakeld item voor iets wat er al is. Zoekresultaten schonen (geen losse enumwaarden).

### P2-5 · Drie patronen voor dezelfde soort toegankelijkheidstaak · 3.2.3/3.2.4 consistente bediening · omvang M
- **Plek**: de bovenbalk van het blad en Properties › Accessibility.
- **Bewijs**:
  - "Alternatives…", "+ Tool" en "Simulate PNP" openen een modaal dialoog (sluiten met Esc, focus terug).
  - "Read aloud" opent een inline balk met `aria-expanded`; Esc sluit hem niet, de focus blijft op de
    knop en het paneel zit buiten de F6-volgorde.
  - Alternatieven staan ook als blok in Properties › Accessibility, en "Simulate PNP" staat in de
    statusbalk terwijl Try it eigen "Supports the student asks for" heeft (ontwerper-a punt 14).
  - Catalog-instellingen: "Read by" staat in `CatalogDialog`, de ARIA-velden staan in het Properties-tab
    en in een kaart op de vraag ("The ARIA attributes of this object are in Properties › Attributes",
    een verwijzing naar een ander tabblad in plaats van de velden).
- **Richting**: kies per soort: instelling = Properties-blad, overzicht/tabel = dialoog, tijdelijke hulp
  (voorlezen) = inline balk met Esc. Laat Read aloud Esc ondersteunen en neem hem op in de F6-ring.

### P2-6 · Dubbele scroll en bedekt blad door het Problems-paneel · 1.4.10 en 2.4.11 Focus Not Obscured (minimum) · omvang M
- **Plek**: Problems-paneel onder het blad, bij hoogte ≤ 720 px.
- **Stappen**: F7 in een item met meldingen in weergave Page, Structure of Scoring.
- **Bewijs**: het paneel neemt vast ongeveer 45% van de hoogte; het blad en de Scoring-weergave worden
  doorgesneden (knop "Go to the page" half zichtbaar, `Scored a▾` afgekapt). Bedekte focus zelf
  niet aangetoond: mijn hit-test op 1280×720 vond 0 van 60 bedekte tabstops; het risico zit in het kleine formaat
  en bij het scrollen van het blad (2.4.11 niet getoetst met paneel open).
- **Richting**: paneel resizable met een minimum voor het blad, en `scroll-padding-bottom` gelijk aan
  de paneelhoogte.

## P3 — verbeteringen

- **P3-1 · F6 landt op de resize-balk van een lege Properties** (2.4.3, S): zonder selectie of op Start
  is `Resize panel` het eerste focusbare element van het paneel, niet de tab Properties.
  `docs/…/a11y.spec.ts` B1 test alleen het geval mét inhoud.
- **P3-2 · F6-volgorde ≠ visuele volgorde** (2.4.3, S): ring is document → problems → properties →
  status → commands → package → tabs → document; de tabbladen staan visueel boven Package en document,
  maar na Package in de ring.
- **P3-3 · Splitter van 6 px breed** (2.5.8, 2.5.7, S): `Resize panel` is 6×586 px naast een tab en heeft
  geen enkelvoudig-pointeralternatief (wel pijltoetsen). "Simulate PNP" is 76×17 px naast "English (UK)"
  op minder dan 24 px afstand. Maak de klikzone 24 px of geef ruimte.
- **P3-4 · Paneel- en venstertitel** (2.4.2, S): `document.title` blijft "QTI 3 Editor" bij elk
  tabblad; naam van item/toets en weergave erbij helpt wisselen tussen vensters.
- **P3-5 · Esc in een melding van het paneel** (2.1.2 niet geschonden, S): na F8 staat de focus op een
  melding in het paneel; Esc doet niets, terug kan alleen met F6. Een Esc die terugkeert naar het blad
  past bij de dialogen.
- **P3-6 · Eigenschappen-select loopt tegen de rand** (1.4.10, S): "Language of this text" select
  loopt rechts tot de paneelrand in Properties bij Paragraph.

## Wat goed gaat (geen actie)

- Focus zichtbaar en niet op `body` na invoegen (keuze, formule, afbeelding), dialoog sluiten, delete,
  Check, F7/F8, weergave wisselen; ook WebKit.
- Dialogen: naam, focus erin, Esc, focus terug naar opener, axe schoon (Add feedback, Alternatives,
  Tools, Simulate PNP, opslaan).
- Live-meldingen: invoegen, "Mark correct", delete, fix ("Solved. 3 notes are left."), Check, F8
  ("Warning 2 of 3"), opslaan ("Saved 14:00" in `role=status`).
- Doelgrootte: geen schending behalve P3-3; inline plaatjes in tekst zijn vrijgesteld.
- Contrast: axe 0 fouten in licht en donker in Page, Structure, Scoring, XML, Preview, drie
  Properties-tabs; status en fout nooit alleen met kleur (icoon plus woord).
- Forced colors: focus, geselecteerd tabblad en segment, uitgeschakelde knoppen (gestippeld) en de
  vraagkaders blijven te onderscheiden. `prefers-reduced-motion`: de tokens en shell.css zetten bewegen uit.
- Tekstspatiëring (1.4.12): geen afgekapte tekst in knoppen en labels.

## Niet gedaan

- Handmatige VoiceOver/NVDA/JAWS; alleen toegankelijkheidsboom, axe en live-regio-logging.
- Tauri-schil, Tab-gedrag in alle interactiebewerkers, glossary- en speech-dialogen volledig
  (alleen via Shift+F10 geopend, niet apart geaxet), Text entry/Extended text in Try it.
- Contrast van elk hover- en actief-van-toestand; axe ziet alleen de zichtbare toestand.

## Reproductie

Scripts staan in `/tmp/claude-1000/s/158815333352/scratchpad/samenhang-a11y/probes/` (zz-probe*.spec.ts);
kopieer naar `apps/web/e2e/` en draai met `E2E_PORT=<poort> pnpm exec playwright test <bestand>
--project=chromium --workers=1` tegen `vite preview --mode e2e`.
