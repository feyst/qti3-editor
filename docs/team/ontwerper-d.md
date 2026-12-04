# Overdracht ontwerper-d

## Opdracht
In opdracht van de lead (2026-12-04), niet committen (de lead commit):
1. varianten D voor stap 6, 9 en 10 (`docs/ontwerpen/<stap>/variant-d/`);
2. review op ontwerptrouw van de echte app tegen ADR 0034, 0042, 0043 en 0045, zonder code te wijzigen.

## Klaar
- **Stap 6 "Draws", stap 9 "The sharing sheet", stap 10 "The register"**: opgeleverd en gecommit door de lead
  (032eebb, 5266ac1, c57dd48). Elke variant heeft `index.html`, `kaart.md`, `rationale.md`, `bron/README.md`;
  `node bron/test.mjs` was groen in Chromium en WebKit.
- **Ontwerptrouw-review**: `docs/ontwerpen/ontwerptrouw-2026-12-04.md` met 58 screenshots (licht en donker) in
  `docs/ontwerpen/ontwerptrouw-2026-12-04/`. Per ADR: ontbreekt, wijkt af, toetsenbord, met bestand en
  component. Gekeken in Chromium op de dev-server (poort 4395), stand commit b4568e1 plus de werkmap van
  22:15–22:45 uur. Gemeld aan de lead.

## Bezig
Niets.

## Volgende stap
- De preview werd tijdens de review omgebouwd (`CitolabPreview.tsx`); de previewpunten in het rapport zijn een
  momentopname en moeten opnieuw worden nagekeken als hij stilstaat.
- Niet gedaan in de review: WebKit, schermlezer, de fixknoppen van de Accessibility check met het toetsenbord.
- Opnieuw kijken kan met een Playwright-script tegen de dev-server; bestanden openen lukt door
  `window.showOpenFilePicker` in een init-script te verwijderen (dan gebruikt de app een `<input type=file>`),
  Ctrl+O, en daarna Enter op het item in het pakketpaneel.
- Open punten van stap 10: zie `docs/ontwerpen/10-pakketten-metadata/variant-d/rationale.md` ("Bevindingen").
