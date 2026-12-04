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
Wachten op de jury. Stap 10 volgt ADR 0041 (meertalige LOM) en raadt geen pakkettaal meer (ADR 0038).
Open, wacht op de lead: de spec-analist meldde vier afwijkingen van **stap 9 variant C** tegen ADR
0040 (docking-div genest in de kolom-div schrijven, impl §3.7.7; bij Left/Right de hele rest van het
item body in de vraagkolom; rationale r.39 klopt alleen voor links; ook 4/8, 5/7, 7/5, 8/4 in
Properties). Niet aangepast: valt buiten de opdracht van stap 10.
