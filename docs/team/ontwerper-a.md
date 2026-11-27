# Overdracht ontwerper-a

Stand: 2026-11-27. Dit bestand wordt telkens overschreven; het is geen logboek.

## Opdracht
**Stap 4 definitief** (ADR 0034: variant A "The score sheet" won) in `docs/ontwerpen/04-scoring/definitief/`:
`index.html` met alle overnames, herstelpunten en beslispunten; `kaart.md`; `scoring.md` (bouwspec voor
frontend-dev, met het tracer-contract voor model-dev); `bron/`. Stijl ADR 0031; beide validators; Chromium en
WebKit, alleen toetsenbord. Niet committen; kort rapporteren.

## Klaar
- `definitief/bron/` en `index.html` met:
  - de echte trace-callback van de engine (model-dev, `rp/trace.ts`) voedt Try scoring, kolommen, Evaluate en
    Function arguments; geen eigen rekenaar;
  - voorbeeldleerlingen als kolommen, kiezer per gat ("Needed here", "From this item", uitgeschakeld met reden),
    laagbalk met de afwijkende regel, Ctrl+Shift+I, kant-en-klare waarden, Ctrl+Shift+R met haakjes;
  - herstel: adaptief (ADR 0029 §1 + ADAPT-01 met snelle oplossing), één role=status, lexicale vorm van
    literalen, zoek-rangorde;
  - beslispunten: MAXSCORE "set by you"/leeg met noot; inklappen met aantal, groepsnaam (commentaar
    `qte-label`), F8 naar het volgende probleem, "Go to the rule that set SCORE last", lange voorwaarde → stap;
    i18n-demo (View › Language: zinnen en namen Nederlands, formules gelijk);
  - tekenen van gebieden met de pen van ADR 0027 (geen gebied in het midden).
- `scoring.md` (bouwspec, §8 = contract van model-dev), `kaart.md` en `bron/README.md` geschreven.

## Bezig
Niets onaf. Eindrun `test.mjs`: groen in Chromium en WebKit (141 controles, 32 axe-staten per engine), 16 XML
geldig in libxml2 en Xerces; `build.mjs --check` en `make-sample.mjs --check` slagen. Gerapporteerd.

## Volgende stap
Na het rapport van 4-definitief: ontwerpstap 7 (toegankelijkheid en catalogus) als variant A in
`docs/ontwerpen/07-toegankelijkheid/variant-a/`, volgens `07-toegankelijkheid/brief.md`. Stap 5/6 niet (ontwerper-d).
Niet in de andere varianten kijken.
