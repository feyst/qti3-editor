# 0044 — Template-items: vaste sleutel (AUTH-17), gedeelde zichtbaarheid (AUTH-18) en de reikwijdte van ID-01

Datum: 2026-12-04 · Status: besloten (spec-analist, op vraag van de lead na het spec-oordeel van
stap 6)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

## 1. Vaste sleutel in een variërende vraag (AUTH-17)

**Wat de spec zegt.** Een clone is gelijk aan het template, op de waarden van de
templatevariabelen na (`info§2.7`). Wil de scoring per clone anders zijn, dan zet template
processing de sleutel met `qti-set-correct-response`
(`info§6.50.5#AbstractAttribute_TemplateRuleGroup_qti-set-correct-response`), of leest de
response processing templatevariabelen. Een vaste `qti-correct-response` (`info§5.35`) in een
template-item is geldige QTI. De spec zegt niet dat hij fout is.

**Probleem.** "7 rijen van 4 potloden" wordt "6 rijen van 9", maar de sleutel blijft 28. Ontwerp 1
en 3 van stap 6 vonden dit los van elkaar en stelden beide een waarschuwing voor.

**Besluit: AUTH-17, warning (editorregel).** Een melding per responsevariabele R als alle
voorwaarden hieronder gelden:
1. De template processing trekt iets willekeurigs: `qti-random`, `qti-random-integer` of
   `qti-random-float`, op welke diepte ook.
2. De vraag toont een templatevariabele, op een van deze manieren:
   - een `qti-printed-variable` naar een templatevariabele;
   - een templatedeclaratie met `math-variable="true"` of `param-variable="true"`;
   - een `qti-template-block` of `qti-template-inline`.
3. R heeft een `qti-correct-response`.
4. Er is geen `qti-set-correct-response` voor R.
5. De response processing leest geen enkele templatevariabele. Er is dus geen `qti-variable`
   en geen variabele-referentie in een attribuut (`info§2.7.2`) die naar een
   templatedeclaratie wijst. Een RP-template telt als "leest niets".

Een sleutel als `qti-mapping` of `qti-area-mapping` geeft geen melding: daar is een vaste sleutel
vaak bedoeld, bijvoorbeeld een keuze die alleen in zichtbaarheid varieert. Ook zonder template
processing komt er geen melding. Dit is een heuristiek, en daarom een warning en geen error.

## 2. Reikwijdte van de uniekheid van keuze-identifiers (ID-01)

**Wat de spec zegt.** Bij elke keuzesoort staat: "This identifier must not be used by any other
choice or item variable". Hetzelfde staat er met *gap*, *text*, *image*, *hotspot* en *hottext
choice* (`info§5.132.1` en de gelijke characteristics van gap, gap text, gap img, hottext,
hotspot choice en associable hotspot). Of "any other choice" over het hele item gaat of over de
eigen interactie, **laat de spec open**. De XSD controleert het niet.

**De officiële voorbeelden.** 16 items in `spec/examples` (1EdTech) hergebruiken
keuze-identifiers over interacties heen. Voorbeelden:
- `Item_QTI3_Luggage_05`: twaalf choice-interacties, elk met `ChoiceA`… ;
- `Item_QTI3_Hotspot_02`: vier hotspot-interacties met `A`–`D`;
- `Item_QTI3_RichardTake2_01`: tien inline-choices met `G`, `L`, `Y`.

Een responswaarde wordt ook altijd gelezen binnen haar eigen responsevariabele. Hergebruik
schaadt de scoring dus niet.

**Besluit.** ID-01 blijft zoals het is (error):
- uniek binnen de eigen interactie;
- niet gelijk aan een itemvariabele.

Een itembrede eis zou de voorbeelden van 1EdTech zelf afkeuren. Het enige mechanisme dat
identifiers over interacties heen vergelijkt, is zichtbaarheid via `template-identifier`
(`info§5.132.4`: de variabele "matches, or contains, the identifier of the choice"). Dat ene
risico vangt AUTH-18.

## 3. Keuzes in verschillende vragen met één schakelaar (AUTH-18)

**Probleem.** Hebben twee keuzes in verschillende interacties dezelfde identifier en dezelfde
`template-identifier`, dan zijn ze altijd samen zichtbaar of samen verborgen. "B alleen als a even
is" in vraag 1 geldt dan ook voor B in vraag 2. Dit is gevonden in ontwerp 2 van stap 6 (lijst
`SHOWN`).

**Besluit: AUTH-18, warning (editorregel).**
- Er komt een melding bij twee of meer keuze-elementen in **verschillende** interacties met
  dezelfde `identifier` en dezelfde `template-identifier`.
- Het gaat om de negen keuzesoorten van ID-01.
- Het is een warning, omdat het geldige QTI is en bedoeld kan zijn.
- De editor zelf veroorzaakt het niet. Hij maakt per element een variabele (`SHOW_<id>`, NULL als
  onwaar) of één lijst per interactie (spec-brief stap 6 §3).

## Gevolgen
- `spec/rules/catalog.json`: AUTH-17 en AUTH-18. Model-validatie bouwt ze.
- Spec-brief stap 6 §3 verwijst al naar het risico van een gedeelde lijst.
- Geen wijziging aan ID-01.
