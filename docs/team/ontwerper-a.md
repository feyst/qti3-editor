# Overdracht ontwerper-a

Stand: 2026-11-27. Dit bestand wordt telkens overschreven; het is geen logboek.

## Opdracht
Ontwerpstap **4, scoring**, als variant A in `docs/ontwerpen/04-scoring/variant-a/` (met `bron/`),
volgens `04-scoring/brief.md`, met `spec-brief.md` als leidraad voor volledigheid. Stijl ADR 0031.
Drie lagen in één model (gewoon · uitkomsten · eigen regels), visuele regel-editor voor de volledige
expressietaal, score-tester, tabellen, toegankelijkheid (treegrid). Zes paden uit de brief.
Opleveren: `index.html`, `kaart.md`, `rationale.md`, `bron/`. Niet committen; de andere varianten
niet bekijken; richting in drie zinnen rapporteren aan de lead.

## Klaar
- Eerdere stappen (3a definitief, 3b A, 3c A, 0b A, 0b definitief) zijn opgeleverd en gecommit.
- Stap 4: brief, spec-brief, ADR 0014/0018/0029 (met bereik en extern)/0030/0032 gelezen.
- Richting gekozen: **"Scoring als rekenblad"** — Excel als mentaal model naast Word: tabbladen
  Points · Variables · Rules, formules met Excel-achtige functienamen, "Insert function" en
  "Function arguments" voor getypeerd bewerken, "Evaluate formula" voor de score-tester.
- `bron/engine-entry.ts`: de echte RP-engine van `packages/qti-model` gebundeld (rolldown, 43 kB)
  zodat de score-tester ADR 0018-semantiek gebruikt.

## Bezig
- `bron/shell.html`, `bron/app.js`, `bron/build.mjs`, test-scripts: nog te schrijven.
- `kaart.md`, `rationale.md`: nog te schrijven.

## Volgende stap
Prototype bouwen (paden 1–6), testen in Chromium en WebKit (toetsenbord, axe, focus, XSD),
kaart en rationale schrijven, rapporteren aan de lead.
