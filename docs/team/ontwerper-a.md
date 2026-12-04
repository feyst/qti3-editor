# Overdracht ontwerper-a

Stand: 2026-12-04. Dit bestand wordt telkens overschreven; het is geen logboek.

## Opdracht
Gebruikerstest van de echte app (`apps/web`) als docent en als constructeur. Paden:
- meerkeuze met feedback;
- invulvraag;
- hotspot;
- scoring;
- XML;
- problemenlijst;
- licht en donker.

Per bevinding: wat ik deed, wat ik verwachtte volgens de ADR's, wat er gebeurde en een screenshot,
gesorteerd op ernst. Daarnaast 8–10 nette screenshots voor de opdrachtgever. Niets repareren, niet
committen.

Eerder opgeleverd en gecommit:
- stap 8 variant A (d0966fa);
- stap 11 variant A (40c316a);
- de dekkingsaudit;
- de dekkingsaanvullingen (ADR 0049).

## Klaar
- `docs/ontwerpen/gebruikerstest-2026-12-04.md` met 20 bevindingen: 1 kritiek, 4 hoog, 6 middel, 9 laag. Er staat ook in wat goed werkte.
- `docs/ontwerpen/gebruikerstest-2026-12-04/bevindingen/` bevat 25 bewijsscreenshots.
- `docs/ontwerpen/gebruikerstest-2026-12-04/galerij/` bevat 10 screenshots, licht en donker.
- Getest op een vaste build van commit bcf2ca4 plus de werkkopie van 22:01, in Chromium en voor een deel in WebKit.
- De XML van de drie testvragen is XSD-geldig in beide validators.

## Bezig
- Niets. De oplevering is gemeld aan de lead.

## Volgende stap
- Na de reparaties door de bouwers dezelfde paden opnieuw doorlopen.
- Werkwijze voor een hertest:
  1. `pnpm exec vite build --outDir <tmp>` en daarna `vite preview` op een eigen poort. Gebruik geen `pnpm dev`, want de bouwers herladen de pagina tijdens hun werk.
  2. Drijf de app met Playwright: Chromium 1440×900 met reducedMotion.
  3. Voor de echte player: zet de vlag `localStorage['qti3-editor.flag.citolabPreview']='1'`.
- De testscripts stonden in de scratchpad en zijn niet bewaard. Elk pad is in het rapport beschreven, dus opnieuw maken is eenvoudig.
