# 01 — Visie en uitgangspunten

## Wat we bouwen

Een desktop-editor voor QTI 3.0-toetsmateriaal die aanvoelt als een tekstverwerker. Een
gebruiker schrijft een vraag zoals hij een document schrijft: tekst typen, een afbeelding
plakken, een interactie invoegen zoals je in Word een tabel invoegt. Wat eruit komt is
**exact en volledig geldige QTI 3.0** — geen subset, geen eigen dialect.

De applicatie draait in de browser én als geïnstalleerde desktop-app op Windows, macOS en
Linux via Tauri. Eén
codebase; de Tauri-schil voegt alleen bestandssysteem-, venster- en installatiefuncties toe.

## De vier harde eisen

1. **UX eerst.** Een docent zonder kennis van XML of QTI moet een vraag kunnen maken zonder
   handleiding. Elke ontwerpstap doorloopt het ontwerpproces in
   [03-ontwerpproces.md](03-ontwerpproces.md): meerdere alternatieven, teambeoordeling, keuze.
2. **Feature-compleet volgens QTI 3.0.** Elk element, elk attribuut en elke optionele
   instelling uit de spec is via de UI in te stellen. "Kan alleen via de XML-weergave" telt
   niet als ondersteund. De volledige inventaris staat in [04-qti3-scope.md](04-qti3-scope.md).
3. **Web + Tauri op drie platformen.** De webversie is volwaardig; de Tauri-build levert
   installers voor Windows (MSI/NSIS), macOS (.dmg, Apple Silicon + Intel) en Linux
   (AppImage, .deb, .rpm). Sneltoetsen en menu's volgen de conventies van het platform
   (Ctrl ↔ Cmd, macOS-appmenu).
4. **Aantoonbaar spec-conform.** Tests bewaken dat de editor de spec haalt — niet alleen dat
   de code werkt. Zie [06-teststrategie.md](06-teststrategie.md).

## Ontwerpprincipes

- **Progressieve onthulling.** Het gewone pad is kort; geavanceerde QTI-opties zijn er
  altijd, maar zitten één laag dieper (eigenschappenpaneel, "meer opties"). Volledigheid mag
  de eenvoud van het gewone pad niet kosten, en eenvoud mag nooit betekenen dat een optie
  ontbreekt.
- **WYSIWYG met de echte renderer.** Wat de gebruiker ziet, is wat een kandidaat ziet.
- **Taal van de gebruiker, niet van de spec.** "Correct answer", "Points per answer",
  "Shuffle choices" — met de QTI-term als secundaire informatie (tooltip, eigenschappenpaneel)
  voor wie die zoekt.
- **Nooit ongeldige output.** Het model laat geen ongeldige toestand toe; waar dat niet kan
  (onvolledig werk), toont de editor een duidelijke, klikbare lijst met problemen, zoals
  een spellingcontrole.
- **Lossless round-trip.** Een geldig QTI 3-bestand openen en opslaan zonder wijzigingen
  levert semantisch identieke XML op. Onbekende-maar-geldige constructies gaan nooit verloren.
- **Toegankelijk.** De editor zelf voldoet aan WCAG 2.2 AA, en de accessibility-features van
  QTI 3 (catalog, PNP-ondersteuning, ARIA, SSML) zijn eersteklas burgers in de UI.

## Geen "AI-uiterlijk"

De UI moet eruitzien als een serieus, rustig vakgereedschap — denk aan Word, Affinity,
Sublime Merge — en niet als een gegenereerde SaaS-landingspagina. Concreet vermijden we:

- paarse/blauwe gradiënten, glow, glassmorphism, neon-accenten;
- alles in afgeronde kaarten met zachte schaduw; overmatige witruimte en grote hero-koppen;
- emoji als iconen, "✨"-knoppen, sparkle-iconografie;
- generieke Inter-op-wit met een enkele accentkleur zonder eigen karakter;
- lege-staat-illustraties met zwevende blobs.

Wel: een dichte maar ademende werkruimte, een herkenbaar documentvlak, consistente
iconenset met vaste lijndikte, systeemfont of een bewust gekozen werkfont, kleur spaarzaam en
functioneel (selectie, status, fouten), native-aanvoelende menu's en sneltoetsen
(Ctrl/Cmd+S, Ctrl/Cmd+Z, F1, Alt-navigatie op Windows/Linux). Het UX-team legt dit vast in een eigen visuele
richtlijn vóór er componenten gebouwd worden.

## Niet in scope (tenzij anders besloten)

- Afname/delivery-platform (we bevatten wel een previewer die afname simuleert, inclusief
  response processing, om scoring te kunnen testen).
- QTI 2.x schrijven. Importeren van QTI 2.1/2.2 komt later (ADR 0001).

## Taal

De UI is Engelstalig met i18n vanaf dag één: geen hardcoded teksten. Een Nederlandse
vertaling volgt later. Specs en teamcommunicatie zijn Nederlands.
- Itembank-/servermanagement.
