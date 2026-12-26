# 0032 — Overige interacties (ontwerpstap 3c)

Datum: 2026-11-26 · Status: besloten (team, op advies van de jury)

Audit 2026-12-26 (66da0455): geldt; de genoemde bestanden en code zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
Drie varianten, blind beoordeeld met spec-oordeel (`docs/ontwerpen/03-interactie-editors/3c/jury.md`):
C "De zin is het formulier" 59/75, A "Elk object zegt wat de editor weet" 54, B "What students hand in,
and who scores it" 53.

## Keuze
Variant C: onder elke vraag één zin waarin de wijzigbare woorden velden zijn; rijen waar iets op te
sommen valt; Properties houdt alles (vier vaste secties); PCI als eerlijk atoom (model C).

Overnemen uit B: hint-RP met `completionStatus`; diff-dialoog en round-trip-controle bij PCI; status
van modulebestanden; één scoringskeuze voor alle soorten; feitenregel in de aria-label.
Overnemen uit A: alle `data-qti-media-player-*`-velden; ADR 0010-omzetknop met bevestiging; markup als
inerte voorvertoning; "A range" direct op de slider.
Herstellen in C: Tab-focus uit een veld in de zin; ADR 0029-vorm; hintknop inline in de zin;
`pause-*`-vocabulaire.

## Beslispunten
1. **Externe scoring** (ADR 0029 §5): scoort niets anders, dan is SCORE zelf `external-scored` met
   `normal-maximum`, zonder RP. Gemengd item: SCORE = automatisch deel, elke menselijk gescoorde vraag
   een eigen `SCORE_<rid>`. Nooit `external-scored` op een outcome die de RP zet.
2. **Sliderbereik:** `qti-and(qti-gte, qti-lte)` in het base-type plus een correct-response binnen het
   bereik (de sleutel, anders het midden); zichtbaar als band op de slider, in de zin en in Properties.
   ADR 0029 krijgt de regelvorm "bereik".
3. **Hintknop:** maakt het item in één stap adaptief, zichtbaar: vinkje in de popover (standaard aan),
   melding dat het item adaptief wordt, Ctrl+Z draait terug. RP adaptief-veilig: SCORE eerst op 0,
   `completionStatus` = "completed" bij een gewone inzending, `count-attempt="false"` op de knop.
4. **PCI:** eerlijk atoom met formulier, geen sandbox op het vel. Lossless = DOM bewaren en ter plekke
   wijzigen, met C14N-test, controle bij openen, diff bij opslaan; ADR 0010-omzetting alleen na
   bevestiging.
5. **De zin blijft:** één i18n-sleutel per hele zin met benoemde plaatshouders (i18next `Trans`), nooit
   zinsdelen plakken, hoogstens zes velden; Properties blijft de volledige vorm met labels; een locale
   mag per sleutel terugvallen op velden met labels.
