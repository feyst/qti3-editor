# ontwerper-c — overdracht

## Opdracht
Ontwerpstap 10 (pakketten en metadata) als **variant C**, in
`docs/ontwerpen/10-pakketten-metadata/variant-c/` met `bron/`. Brief en `spec-brief.md` (leidend) in
`docs/ontwerpen/10-pakketten-metadata/`; ADR 0006, 0009, 0012, 0013, 0015, 0025, 0031. Engine uit
`packages/qti-model` (cp + validatie). Andere varianten niet bekijken. Niet committen.

## Klaar
- 3b, 0b, 3b definitief, 3c, 3c definitief, stap 4–9 variant C (opgeleverd).
- Stap 10 variant C "De paklijst": `index.html`, `kaart.md`, `rationale.md`, `bron/` (zie
  `bron/README.md`). Opgeleverd aan de lead, niet gecommit.
- Getest: `test-paths.mjs` (zes paden, alleen toetsenbord) en `test-extra.mjs` (axe op elke toestand
  en alles buiten de paden) groen in Chromium en WebKit; 70 XML-bestanden uit `bron/out/` geldig met
  `validate.mjs` en `validate-xerces.mjs`.

## Richting in het kort
Het pakket heeft één eigen pagina, de paklijst (eerste tab): aankomstverslag (aangepast / bewaard /
nog niet goed), etiket van het pakket, "Not right yet" met per melding de oplossing, en de inhoud
als regels per bestand met "used by …". Een regel klapt open tot zijn etiket (metadata): links wat
je invult, rechts wat automatisch is. F2 hernoemt, verwijzingen lopen mee. Opslaan = controle
vooraf met keuze "Solve it first" / "Save anyway" (markeert als draft).

## Bezig
Niets.

## Volgende stap
Wachten op de jury. Open: het antwoord van de spec-analist op de vraag of meertalige LOM als één
record met een `string` per taal mag (zo is het nu opgeslagen; rationale, bevinding 11). De
bevindingen voor model-dev en model-validatie staan in `rationale.md` onder "Bevindingen".
