# Doorloop testen.md stap 11–20 (web, Chromium, 1280×800) op 1ff85e17 + mijn L3-patch

Door ontwerper-b, 2026-12-26. Gelopen met Playwright op de e2e-build. Bestanden kiezen en bewaren gaat
daarin via de geheugenschijf van het e2e-platform, niet via het systeemvenster van de browser. Desktop is
niet gelopen.

## Uitkomst

Geen H-punten. Eén M, opgelost. Eén L opgelost, één L open. Stap 11–20 werken zoals testen.md ze beschrijft.

| Stap | Stand |
|---|---|
| 11 Opslaan | In orde: venster "Save" met Name en "One file (.zip)", daarna "Saved 14:00", en alle tabbladen zonder punt. Ctrl+S in het tabblad van de toets bewaart zonder venster. |
| 12 Sluiten en openen | In orde: "Close package" laat alleen Start over. Het .zip opent met "Packing list", Items 2 en Tests 1, en het item is zoals het was. Een tweede keer openen gaat terug naar "Packing list". |
| 13 2.x openen | In orde: de balk zegt woordelijk wat testen.md zegt. Het item heet "Identifying Sentence Errors". |
| 14 Rapport | In orde: gewone zinnen met regelnummers. "Copy report" en "Save report…" geven dezelfde tekst (511 tekens), en "Dismiss" haalt de balk weg. |
| 15 Opslaan als QTI 3 | In orde: de naam is `hottext-qti3`, het origineel blijft byte voor byte gelijk en het nieuwe bestand is QTI 3. Het CAT-pakket opent in 0,5 s met "14 things were changed", 11 items en 1 test, en 16 waarschuwingen over identifiers onder "Not right yet". |
| 16 Zoeken en vervangen | In orde: Alt+Q "Replace" geeft het commando als eerste. Daarna "2 replaced. Ctrl+Z restores them." en het vinkje bij A blijft staan. |
| 17 Ongedaan maken | In orde: "Undone: Replace all." en "Redone: Replace all." |
| 18 Check | In orde: "No problems in this item." |
| 19 Exporteren | In orde: "Fix these before exporting" met "To do: Give the correct answer. — Short answer 1". Na "Amsterdam" in Accepted answers zegt de app "rivers-delivery.zip is ready for delivery". |
| 20 Afsluiten | In orde: "Save changes?" met Save, Don't save en Cancel. Na een crash staat op Start "Recovered: …" met "Open recovered version" en "Discard". |

## M

- **M1. (opgelost)** Op het tabblad van een toets (en op de paklijst en het pakketblad) zijn "Insert
  question" en "Paragraph style" helemaal actief: 20 vraagsoorten en 7 stijlen. Een keuze doet niets en
  zegt niets; de schermlezer herhaalt de vorige melding ("2 items added."). Dit is dezelfde fout als L3 op
  Start. Nu zijn beide uit en zeggen ze "This goes on the page of an item. Switch to the tab of an item
  first.". Met de tekst van instructies of feedback open hebben ze wel een pagina, en dan werken ze.
  Test in shellFlows.test.tsx.

## L

- **L1. (opgelost)** Na het sluiten van een menu stond de tooltip van "Add test part" over de tabbalk. Die
  ving de klik op een tabblad op: Playwright kon "Short answer 1" niet aanklikken. Een tooltip laat een
  klik nu door (`pointer-events: none`). E2e in walkthrough-26.spec.ts.
- **L2.** (frontend-pakket) De statusbalk van de paklijst van het CAT-pakket zegt "No problems", terwijl
  op de pagina "Not right yet (16)" staat, met 16 waarschuwingen.
