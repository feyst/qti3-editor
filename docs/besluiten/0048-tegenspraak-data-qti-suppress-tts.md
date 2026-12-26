# 0048 — Wanneer spreekt `data-qti-suppress-tts` een voorouder tegen (TTS-01)

Datum: 2026-12-04 · Status: besloten (spec-analist, op vraag van model-validatie namens de lead)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Wat de spec zegt
- `data-qti-suppress-tts` [0..1], waarde uit `SuppressTTSEnum`: `computer-read-aloud`,
  `screen-reader` of `all` ("applied to ALL devices") (`info§8.34`).
- "Sub-elements should NOT contradict higher-level elements on whether the content should be read
  or not read out loud. The use of this characteristic should NOT be interpreted as meaning that the
  content should be visually hidden" (`info§5.20.9`; dezelfde tekst in §5.15.10–§5.21.9).
- Er is geen waarde die voorlezen weer aanzet. Wat "contradict" betekent bij deelwaarden
  (één soort lezer tegenover `all`), **zegt de spec niet**.

## Besluit
1. **Lezing**: onderdrukking erft. Een element onderdrukt voor de lezers van zijn eigen waarde plus
   die van alle voorouders. Zo leest `read-as.ts` het al ("a child cannot switch it off").
2. **Tegenspraak** = een nakomeling met een waarde die niet alle lezers dekt die een voorouder al
   onderdrukt. Bijvoorbeeld `screen-reader` onder `all`, of `computer-read-aloud` onder
   `screen-reader`. Zo'n waarde suggereert dat de andere lezer de inhoud wel voorleest. Dat is
   precies de verwarring die de spec wil voorkomen.
3. **Geen tegenspraak**: dezelfde waarde (overbodig, geen melding) en een nakomeling die méér
   onderdrukt (`all` onder één lezer). Dat is een verfijning: de voorouder zegt nergens "wel
   voorlezen".
4. **Vergelijken met alle voorouders samen**, niet alleen met de dichtstbijzijnde of de bovenste.
   Voorbeeld: `computer-read-aloud` › `all` › `screen-reader`. Het binnenste element spreekt
   tegen, want de voorouders samen onderdrukken beide lezers.
5. Regel **TTS-01**, categorie spec, **warning** ("should NOT"). Per document: een stimulus erft
   niets van het item dat hem gebruikt. Onbekende waarden laat de XSD al afkeuren.
6. Snelle oplossing in de editor (ADR 0043): "Remove this setting". Het element erft dan de
   instelling van zijn voorouders.
