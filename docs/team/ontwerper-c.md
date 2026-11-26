# Overdracht ontwerper-c

Stand: 2026-11-26, na de jury van 3b. Dit bestand wordt telkens overschreven; het is geen logboek.

## Opdracht
Twee opdrachten van de lead, na elkaar; na elke opdracht apart rapporteren, niet committen.
1. **3b afwerken** (variant C heeft gewonnen, ADR 0027, `3b/jury.md`). Opleveren in
   `docs/ontwerpen/03-interactie-editors/3b/definitief/`: `index.html`, `kaart.md`, `grafisch.md`
   (bouwspec voor frontend-dev) en `bron/` (bouw- en testscripts). Alle overnames, herstelpunten en
   beslispunten uit ADR 0027; serializerfouten herstellen; XML geldig in beide validators; testen in
   Chromium en WebKit, ook alleen toetsenbord.
2. **3c variant C** (overige interacties), brief `brief-3c.md`, in `3c/variant-c/` met `bron/`.

## Klaar
- 3b/variant-c (prototype, kaart, rationale, bron) — gecommit door de lead.

## Bezig
- `3b/definitief/bron/` = kopie van `3b/variant-c/bron/` waarin de punten van ADR 0027 worden
  verwerkt. `./build.sh` bouwt `../index.html`. Nog onaf: zie de lijst hieronder; wat af is, staat in
  `3b/definitief/bron/STAND.md` zodra dat bestand bestaat.
- Te verwerken (uit ADR 0027 en jury.md, "Overnemen" en "Herstellen"):
  AUTH-10 live + vaste sortering + *Mix the order* / *Keep it*; leesvolgorde naar tab Accessibility;
  één `role=status`; galerij ↓/↑/Home/End; radio-focus in dialogen; eerste sleep tekent (plaatshouder
  niet aanklikbaar); geen "Decorative only"; juist punt door de auteur (`T`) bij select point, met
  point-in-polygon-waarschuwing; `upper-bound`; toetsen 1–9; Snap/Zoom; teller "n of n described";
  schalen met vinkje en proporties; gap match `max-associations` = som `match-max`; graphic associate
  altijd multiple; serializer: `match-group`, `template-identifier`/`show-hide`, `label` alleen met
  `tool-name`; Try it naam-mismatch; tabel met `caption` voor het raster.
- Nog niet begonnen: `3b/definitief/kaart.md`, `grafisch.md`.

## Volgende stap
1. Punten hierboven in `3b/definitief/bron/part*.js|html` verwerken, bouwen, tests aanpassen en draaien.
2. `kaart.md` en `grafisch.md` schrijven (voorbeeld voor de vorm: `definitief/interacties.md` van 3a).
3. Rapporteren aan de lead; daarna 3c.
