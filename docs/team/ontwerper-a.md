# Overdracht ontwerper-a

Stand: 2026-12-04. Dit bestand wordt telkens overschreven; het is geen logboek.

## Opdracht
Ontwerpstap **11, preview en validatie**, variant A in `docs/ontwerpen/11-preview-validatie/variant-a/` (met
`bron/`), volgens `brief.md`; `spec-brief.md` is leidend. Aansluiten op ADR 0034, 0042, 0043; engine en
preview-signalen uit `packages/qti-model`. Niet committen. (Stap 8 variant A is opgeleverd en gecommit, d0966fa.)

## Klaar
- Opgeleverd aan de lead (2026-12-04): `index.html`, `kaart.md`, `rationale.md`, `bron/` (app.js, build.mjs,
  engine-entry.ts, shell.html, samples/ met 7 items, run11a/b/c.mjs, lib.mjs, test.mjs).
- `node bron/test.mjs`: run11a (paden 1–3), run11b (paden 4–6), run11c (pakket van 200, custom operator,
  menu's/F6) groen in Chromium en WebKit; axe schoon in 18 toestanden; 16 XML-bestanden geldig in libxml2 en
  Xerces; `build.mjs --check` klopt.

## Bezig
- Niets. Wacht op de jury.

## Volgende stap
`index.html` bundelt `packages/qti-model` bij het bouwen. Verandert de engine, dan geeft
`node bron/build.mjs --check` een verschil: opnieuw `node bron/build.mjs` en `node bron/test.mjs` draaien.
Stand-ins (te vervangen bij de bouw): studentweergave i.p.v. qti-components, `readAs` (PNP), geldig-antwoordcontrole
(alleen min-choices).
