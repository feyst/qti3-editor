# Overdracht ontwerper-a

Stand: 2026-12-04. Dit bestand wordt telkens overschreven; het is geen logboek.

## Opdracht
Ontwerpstap **8, toets-samensteller**, variant A in `docs/ontwerpen/08-toets-samensteller/variant-a/` (met `bron/`),
volgens `brief.md`; `spec-brief.md` is leidend. ADR 0036, ADR 0037, TEST-02/TEST-09. Niet committen.

## Klaar
- Opgeleverd aan de lead (2026-12-04): `index.html`, `kaart.md`, `rationale.md`, `bron/`.
- `node bron/test.mjs`: run8a (paden 1–3), run8b (paden 4–6, TEST-09, opruimen SCORE_A), run8c (60 items, "More",
  slepen), groen in Chromium en WebKit; XML geldig (libxml2 + Xerces); axe schoon.
- Verloop op `createTestSession` (flow.js is een adapter). Sectiescore in ADR 0037-vorm; categorieën `CATEGORY_<c>`.

## Bezig
- Niets. Wacht op de jury.

## Volgende stap
Let op: `index.html` bundelt `packages/qti-model` bij het bouwen. Verandert de engine, dan geeft
`node bron/build.mjs --check` een verschil: opnieuw `node bron/build.mjs` en `node bron/test.mjs` draaien.
