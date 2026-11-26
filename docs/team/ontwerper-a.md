# Overdracht ontwerper-a

Stand: 2026-11-26. Dit bestand wordt telkens overschreven; het is geen logboek.

## Opdracht
1. **3a definitief** (`docs/ontwerpen/03-interactie-editors/definitief/`): variant A met de
   overnames uit ADR 0023, `kaart.md` en de bouwspec `interacties.md`; bijgewerkt volgens
   **ADR 0026** (associate-standaard, `max-associations` altijd bij gap match, AUTH-11 als error).
2. **3b variant A** (`docs/ontwerpen/03-interactie-editors/3b/variant-a/`): "Het plaatje met een
   gebiedenlijst", met ADR 0026 voor graphic associate en graphic gap match.
3. Werkafspraak: bron- en testbestanden in `bron/` naast elk `index.html`, relatieve paden, geen
   screenshots. Niet committen (de lead doet dat). Niet in 3b variant B/C kijken.

## Klaar
- 3a definitief: `index.html`, `kaart.md`, `interacties.md` (ADR 0026 verwerkt: associate altijd
  multiple en stopt met volgen bij match-max ≠ 1; maximum gaat mee als een item vaker juist wordt;
  order "Only some" = eerste N als sleutel; AUTH-11 error met rode vlag; AUTH-10 ook bij alles
  vast; regel-id's in Problems).
- `definitief/bron/`: `lib.mjs`, `run3a.mjs` (met AUTH-11-check), `run3a-kb.mjs`,
  `run3a-conv.mjs`, `aria-snapshot.mjs`, `test.mjs`, `README.md`.
- 3b variant A: `index.html`, `kaart.md`, `rationale.md`, `images/*.svg`, met ADR 0026 en AUTH-11.
- `3b/variant-a/bron/`: `shell.html` + `app.js` + `build.mjs` (bouwt `index.html`, `--check`),
  `run3b.mjs`, `run3b-extra.mjs` (met AUTH-11-check), `lib.mjs`, `test.mjs`, `README.md`.

## Bezig
- Eindrun van `definitief/bron/test.mjs` en `3b/variant-a/bron/test.mjs` (beide engines + XSD)
  na de ADR-0026-wijzigingen. Geen bestanden onaf. Als de run faalt: `node <bron>/run….mjs
  chromium` toont het log per stap.

## Volgende stap
Na een groene eindrun: rapporteren aan de lead (bron-mappen, ADR 0026 verwerkt). Daarna wachten
op de jury van 3b. Wint A: afwerken in `3b/definitief/` met de overnames uit B en C, en een
bouwspec zoals `definitief/interacties.md`.
