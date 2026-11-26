# 0021 — Interpretaties voor outcome processing op toetsniveau en template processing

Datum: 2026-11-26 · Status: besloten (spec-analist, op vragen van de conformance-tester)

Bron: open vragen bij `packages/conformance/outcome-cases` en `template-cases`. Algemene lijn als in
ADR 0018. Waar de spec zwijgt, staat dat erbij.

| Nr. | Geval | Besluit | Grond |
|---|---|---|---|
| 1 | `qti-template-declaration.json#no-default-never-set` | **NULL**, ook bij integer/float | De 0-regel geldt uitdrukkelijk voor outcomevariabelen (`info§2.2.2#Variables`, 2.2.2.3); voor templatevariabelen zegt de spec het niet. Wij breiden de uitzondering niet uit (spec zwijgt) |
| 2 | `qti-number-correct.json#unselected-item` | **Niet geteld**: de deelverzameling bestaat alleen uit items die in deze sessie zijn geselecteerd. N=1 | Een niet-geselecteerd item heeft geen sessie en geen antwoorden; `qti-number-selected` telt selectie apart (2.11.2.5). Spec zwijgt over de deelverzameling |
| 3 | `qti-number-incorrect.json#null-response-after-attempt` | **Telt als fout**: een geprobeerd item met NULL-respons voldoet niet aan zijn correct response. N=2 | 2.11.2.2 "at least one … does not match", over geprobeerde items; zo zijn number-correct en number-incorrect samen alle geprobeerde items met een correct response. De NULL-regel van `qti-match` geldt voor de operator, niet voor deze telling |
| 4 | `qti-number-responded.json#cleared-default` | **Niet responded**. Een respons die NULL is of gelijk aan zijn default telt als niet gegeven. N=0 | `info§7.19.6` (allow-skipping) definieert "geen antwoord" als "default value or NULL" en zegt dat die definitie gelijk is aan die van number-responded; dat gaat boven de letterlijke lezing van 2.11.2.4 |
| 5 | `qti-outcome-maximum.json#item-without-the-outcome-gives-null` | **Item genegeerd**; het resultaat komt van I1 alleen. NULL alleen als een item de outcome wél declareert maar zonder `normal-maximum` | `info§7.28.4` → `§7.39.4` "Items with no matching variable are ignored"; de NULL-regel in 2.11.2.7 gaat over "no declared maximum" bij een gevonden variabele |
| 6, 7, 8 | `weighted-maximum`, `weighted-minimum`, `qti-weight.json#weighted-score-percentage` | **Gewicht toepassen**: per item normal-maximum resp. normal-minimum × het gewicht van dat item; ontbrekend gewicht = 1.0; resultaat float. Dus 9, 8 en X = 0.75 | `info§7.28.5` "as per … qti-test-variables" en `§7.39.5`: "the defined weight is applied to each variable"; ontbrekend gewicht 1.0 (`info§7.47` weight-identifier) |

## Gevolgen
- De conformance-tester zet per geval `decidedBy: "ADR 0021"`.
- Vraag 6–8 en 2 staan voor de duidelijkheid ook op de 1EdTech-lijst (vraag 16): de spec definieert
  het gewicht alleen voor variabelewaarden en de deelverzameling niet expliciet.
