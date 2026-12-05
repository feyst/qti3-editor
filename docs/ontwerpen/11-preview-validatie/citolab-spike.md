# Spike: de echte preview met Citolab `qti-components`

Datum: 2026-12-04 · ADR 0001 (preview-renderer), ADR 0003 (licentie), spec-brief stap 11 open punt 3
("players kunnen verschillen", met logging).

**Uitkomst:** het werkt. Eén item wordt door de Citolab-player getekend, de antwoorden komen terug,
en de score van onze engine staat ernaast. In 37 vergelijkbare pogingen op de voorbeeldvragen van
stap 11 C gaven player en engine dezelfde SCORE, in Chromium en WebKit. De bouw kan hierop
verder; de kosten zitten in wat de player niet doet of anders doet (lijst onderaan).

## Wat er staat

| Bestand | Wat |
|---|---|
| `packages/preview-citolab/src/index.ts` | `mountPreviewItem(host, xml)`: laadt de player en zijn stylesheet pas bij gebruik, tekent het item, en geeft `responses()`, `invalid()`, `endAttempt()` (outcomes, numAttempts, welke feedback de player toont) en `dispose()` |
| `apps/web/src/shell/CitolabPreview.tsx` | de preview achter de vlag: item van de player, *Check answer*, daaronder een tabel "This player / The editor" per outcome en één zin met het oordeel |
| `apps/web/src/shell/playerLog.ts` | het logboek van verschillen, in het geheugen van de sessie |
| `apps/web/src/shell/Shell.tsx` | toont `CitolabPreview` als preview (sinds 2026-12-05 de standaard; de plaatshouder `PreviewView` is weg) |
| `apps/web/e2e/citolab-preview.spec.ts` | drie tests, Chromium en WebKit |
| `packages/ui/.../en/common.json` | de teksten onder `preview.player.*` |

**Aanzetten:** niet meer nodig. Sinds 2026-12-05 is dit *Try it* (F5 op desktop, Ctrl+F2 op het web;
ADR 0052); de vlag `citolabPreview` bestaat niet meer. De kantlijn *What happened* toont per poging
het antwoord, de score van de eigen engine en de feedback (`apps/web/src/shell/preview/`).

**Getest:** `E2E_PORT=4391 E2E_OUT=dist-e2e-citolab pnpm exec playwright test e2e/citolab-preview.spec.ts`
in `apps/web`: zes keer groen (drie tests, twee engines). De tests maken een vraag in de editor, kiezen
het antwoord in de player met de muis en met het toetsenbord, controleren dat beide scores 1 en 0
geven, dat axe niets vindt op het scherm met uitslag, en dat er geen verzoek naar een andere host
gaat. Typecheck, lint, de bestaande previewtest en de shell-tests zijn groen.

## Licentie en versie

- Geïnstalleerd: `@citolab/qti-components` **9.6.2**, vastgepind in `packages/preview-citolab`. Dat
  is op 2026-12-04 nog `latest` op npm; `next` is `10.0.0-next.50`. Licentie op npm: `GPL-3.0-only`.
  Dat klopt met ADR 0003.
- De app importeert Citolab alleen via `packages/preview-citolab`; ESLint bewaakt dat.
- De build bevat `LICENSE.txt` (GPL-3.0), `LICENSE-MIT.txt`, `NOTICE.txt` en
  `THIRD-PARTY-NOTICES.txt` met Citolab, `lit`, `lit-html`, `lit-element`, `@lit/context` en
  `@lit/reactive-element`.
- **Twee dingen die op 2026-12-04 zijn rechtgezet** (RequireJS staat nu in de notices via
  `licenses/bundled/`, en de notices gaan naar de echte uitvoermap):
  - Citolab heeft RequireJS 2.3.8 (MIT) in zijn eigen bundel zitten, voor PCI-modules. Dat is geen
    npm-afhankelijkheid en staat dus niet in `THIRD-PARTY-NOTICES.txt`.
  - `vite.config.ts` schrijft `THIRD-PARTY-NOTICES.txt` altijd naar `dist-e2e/`, ook als
    `E2E_OUT` een andere map noemt. Een build in een eigen map heeft het bestand dan niet.

## Netwerk

De player krijgt het item als XML-tekst en haalt zelf niets op. Bij de acht voorbeeldvragen ging er
geen enkel verzoek uit, behalve naar de afbeeldingen van het item zelf (relatieve paden). In de
bundel zitten wel zes `fetch`-aanroepen: voor items en toetsen via een URL, stylesheets en
PCI-modules. De adapter gebruikt die paden niet. Voor de spike is één keer `npm view` gedaan voor
versie en licentie; daar gaat alleen de pakketnaam mee.

## Wat werkt

- **Tekenen:** keuze (één en meer), tekstinvoer, eindknop, feedback (modal, block, inline),
  printed variables, shuffle met `fixed`.
- **Antwoorden terug:** `item.variables` geeft elke responsevariabele als tekst of lijst. Dat past
  zonder omzetten op `scoreItem(item, given)` uit `packages/editor`.
- **Score:** 37 van 37 gelijk op zes vragen (leeg, elke keuze apart, twee en drie keuzes samen,
  tekstantwoorden waaronder `abc` en `2,5`), in beide engines. Niet meegeteld: de templatevraag
  (apart getest, zie hieronder) en de vraag met een contextvariabele (zie de tabel). `0.0` tegenover `0` is alleen notatie;
  de vergelijking is numeriek.
- **Feedback:** elk feedback-element heeft `showStatus` (`on`/`off`). De player toont dezelfde
  feedback als onze engine verwacht, en bij de vraag met de FB-01-fout (identifier "incorrect")
  toont hij net als wij niets.
- **Template-items:** de player trekt zelf waarden. Onze waarden erin zetten kan ook:
  `updateTemplateVariable` en `updateCorrectResponse`, waarna de tekst meeverandert en het goede
  antwoord 1 scoort. Zo kan "Draw again" en "Lock values" (ADR 0014) bij onze engine blijven.
- **Adaptief en eindknop:** de hintknop zet `FEEDBACK` op "hint" zonder een poging te tellen.
- **Geldigheid:** elke interactie heeft `validate()`, en de player toont de eigen tekst van de vraag
  (`data-min-selections-message`).
- **Stijl:** de stylesheet van de player staat helemaal in CSS-lagen; de stijl van de app wint dus
  altijd. Of de stijl van de app een vraag in de player verstoort, is alleen bij een keuzevraag
  bekeken.
- **Laden:** de player is een eigen chunk van 852 kB (192 kB gzip) plus 109 kB stijl (11 kB gzip),
  en wordt pas opgehaald bij de eerste preview.
- **Toegankelijkheid:** axe vindt niets bij vier van de vijf geteste vragen. Keuzes zijn met Tab te
  bereiken en met spatie te kiezen.

## Wat niet werkt of anders is

| Wat | Gevolg voor de bouw |
|---|---|
| Een `qti-variable` naar een contextvariabele (`qti-context-declaration`, `QTI_CONTEXT`) of naar iets dat niet gedeclareerd is: `processResponse()` gooit een TypeError en laat de outcomes leeg, ook `completionStatus`. *(Verbeterd op 2026-12-04: eerder stond hier dat `qti-custom-operator` de oorzaak was. Dat klopt niet; een custom operator geeft netjes een lege waarde met een waarschuwing in de console.)* | de adapter vangt het en meldt het; "Values from outside" uit het ontwerp kan de player niet volgen, dus zo'n item vergelijken we niet |
| `max-choices`: in WebKit verdwijnen eerder gekozen antwoorden bij een volgende keuze (bij `max-choices` 2 en 3 op drie keuzes; niet bij 0, en niet bij de voorbeeldvraag met `min-choices` 2 en `max-choices` 3 op vier keuzes) | nog met de hand in Safari te bevestigen; zie `citolab-issues.md` |
| Catalog-kaarten (`qti-catalog-info`) staan als gewone tekst onder de vraag | de adapter haalt ze nu weg; "Simulate PNP" moet onze eigen laag worden, de player heeft er niets voor |
| Afbeeldingen en ander media: relatieve paden worden tegen de pagina opgelost | bestanden uit het pakket in het geheugen moeten als blob-URL in de XML gezet worden voor het tekenen (`.fn` van de transformer). Niet gebouwd |
| PCI-modules worden met RequireJS van een URL geladen | niet geprobeerd; hoort bij de PCI-stap |
| `max-choices` in Chromium: de player laat een keuze boven het maximum aanvinken en zegt daarna dat het niet geldig is | verschil met een player die de vierde weigert; in het verslag van de poging benoemen |
| `processResponse()` weigert een ongeldig antwoord niet | `validate-responses` moeten wij zelf afdwingen, met `checkResponses` uit het model |
| `completionStatus` wordt `incomplete` bij een ongeldig antwoord (de beginwaarde `unknown` klopt met een begonnen poging) | niet vergelijken met onze sessie; alleen tonen |
| `numAttempts` is bij de player een responsevariabele, `duration` ontbreekt | de adapter filtert `numAttempts`; duur komt van ons |
| Lege outcome: de player geeft `null`, onze `scoreItem` een lege tekst | bij vergelijken gelijkstellen |
| Shuffle: `shuffleInteractions()` geeft zonder seed telkens dezelfde volgorde | seed van ons meegeven, dan is "Draw again" ook hier van ons |
| Pijltjestoetsen verplaatsen de focus niet tussen de keuzes van één vraag | elke keuze is een tabstop; voor `toegankelijkheid` om te beoordelen |
| Tekstinvoer zonder label: axe meldt `label` (critical) bij `qti-text-entry-interaction` | melden bij Citolab, of zelf een `aria-label` zetten vanuit de adapter |
| `view` van rubric blocks, review en solution | niet geprobeerd; Citolab heeft er een aparte "corrections"-laag voor |

## Wat de spike zelf niet doet

- Vergelijkt alleen SCORE. De andere outcomes staan naast elkaar in de tabel, zonder oordeel.
- Vergelijkt niet bij een template-item (de player trok eigen waarden) en niet zonder response
  processing. Het scherm zegt dat.
- Het paneel *Result* rechts toont nog de oude placeholder.
- Het logboek leeft in het geheugen en verdwijnt bij herladen. In alle tests bleef het leeg; een echt
  verschil is dus nog niet op het scherm gezien.
- Eén poging per keer; geen sessieregels.

## Wat het de bouw kost

In volgorde van nut. De schattingen zijn grof.

1. **Onze sessie leidend maken** (klein): `createItemSession` in plaats van `scoreItem`, de
   templatewaarden en de schudvolgorde van onze engine in de player zetten. Daarna zijn
   template-items ook vergelijkbaar.
2. **Media uit het pakket** (klein tot middel): blob-URL's voor `img`, `audio`, `video`, `object` en
   stylesheets, en ze weer vrijgeven.
3. **Het ontwerp van stap 11 eromheen** (groot, maar dat is de stap zelf): het verslag per poging,
   de sessieregels, review en solution. De adapter levert er al de gegevens voor: antwoorden,
   geldigheid, outcomes, getoonde feedback.
4. **Items afvangen die de player niet aankan** (klein): PREV-03 uit het model, en items met
   contextvariabelen, vóór het tekenen.
5. **PNP en catalogs** (middel): eigen weergave bovenop de player.
6. **Logboek bewaren en tonen** (klein): bij het document of in de statusbalk, zoals het ontwerp
   kiest.
7. **Licentie-eindjes** (klein): RequireJS in de notices, en het pad van
   `THIRD-PARTY-NOTICES.txt`.
8. **PCI** (onbekend): pas te schatten in de PCI-stap.

Risico: 9.6.2 is de laatste stabiele versie, maar `next` zit al op 10.0.0. De adapter gebruikt vier
dingen van de player (`variables`, `processResponse`, `validate`, `showStatus`) en de transformer;
bij een overstap naar 10 zijn dat de plekken om na te lopen.

De bevindingen die bij Citolab horen staan als concept-issues in
[citolab-issues.md](citolab-issues.md).
