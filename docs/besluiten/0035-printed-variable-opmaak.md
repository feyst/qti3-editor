# 0035 — Opmaak van qti-printed-variable

Datum: 2026-11-27 · Status: besloten (spec-analist, op vraag van model-dev)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

Bron: kopcommentaar van `packages/qti-model/src/rp/printed-variable.ts` (tien lezingen).

## Spec
- **info §7.30 (PrintedVariable)** en de XSD-documentatie van `PrintedVariableDType`:
  - NULL wordt genegeerd; string is een "simple run of text".
  - Integer en float gaan via de opmaakregels. "Float values should only be formatted in the e,
    E, f, g, G, r or R styles."
  - Duration "treated as floats".
  - File en uri worden "rendered using a control that enables the user to open" het bestand of
    de bron.
  - Ordered met `index` geeft één waarde, anders een lijst met `delimiter`. Multiple geeft een
    lijst. Record met `field` geeft één veld, anders naam, `mapping-indicator` en waarde.
- **Attributen:** `format` is "the format conversion specifier" (§7.30.7). `base` is alleen voor
  `i` (§7.30.8). `index` is voor ordered (§7.30.9). Verder: `power-form` "e+n is changed to x 10
  to the power n" (§7.30.10), `field` (§7.30.11), `delimiter` met default ";" en `mapping-indicator`
  met default "=" (§7.30.12–13). Voor `delimiter` en `mapping-indicator` geldt: "Implementations
  can override this default with personal preferences or locale settings."
- **info §2.3.4:** C-printf-specifier met flags `# 0 - spatie +`, width, precision en de codes
  `E e f G g r R i o X x`, "interpreted according to the C standard". Uitzonderingen zijn `i` (met
  `base`) en `r/R`.

## Besluit per lezing

| # | Lezing van model-dev | Oordeel |
|---|---|---|
| 1 | Zonder `format`: integer als `%i`, float als `%g` | **Anders.** Zie hieronder. |
| 2 | `format` = één specifier, met letterlijke tekst eromheen en `%%` toegestaan; anders melden en de default gebruiken | **Akkoord.** De spec noemt "the … specifier" (enkelvoud) en zegt niets over tekst eromheen. C staat het toe, en het kan geen kwaad. Nul of meer dan één specifier: melden en de default (punt 1) gebruiken. |
| 3 | `i` in `base` 2–36, kleine letters; precision is het minimum aantal cijfers | **Akkoord.** De spec geeft geen bereik voor `base`. 2–36 is de gangbare grens; daarbuiten melden en 10 gebruiken. `base` mag een variabelenaam zijn (IntegerOrVariableRef): eerst ophalen. |
| 4 | `o/x/X` van een negatief getal: teken plus grootte | **Akkoord.** C vraagt hier een unsigned waarde; een wrap-around zegt de kandidaat niets. De spec zwijgt. |
| 5 | `e E f g G` exact volgens C (half-even op de exacte decimale expansie); `r/R` als `g/G` met de eigen regel voor wetenschappelijk | **Akkoord, met twee aanvullingen.** (a) `r/R` verwijdert, net als `g/G`, nullen achteraan, behalve met `#` ("in the same way as g/G"). (b) Maximeer de precision op 100 en meld wat erboven ligt. De spec stelt geen grens, maar `%.1000000f` uit een template mag de preview niet laten hangen. Let op: dit wijkt bewust af van `qti-round-to` (ADR 0018, nr. 4: weg van nul), want §2.3.4 verwijst naar C. |
| 6 | Float met `i/o/x/X`: melden, `%g`; integer met `e/f/g/r`: melden en als float opmaken | **Deels anders.** Float met een integercode: melden ("should only", §7.30) en terugvallen op de default van punt 1. **Integer met `e E f g G r R`: niet melden**, gewoon als float opmaken. De spec beperkt alleen floats. Duration is een float. |
| 7 | `power-form`: `e±n` wordt `× 10ⁿ` (U+00D7, superscript), alleen bij een wetenschappelijke uitkomst; `parts` geeft de exponent los | **Akkoord.** Ook bij een negatieve exponent (`× 10⁻³`); plusteken en voorloopnullen van de exponent vallen weg. Het geldt voor elke uitkomst met een exponent, dus ook een integer die met `e` is opgemaakt. De spec zegt "float", maar de weergave is hetzelfde. Zonder `power-form` blijft de C-vorm `1.5e+06`. |
| 8 | `index` 1-gebaseerd; buiten bereik negeren en melden | **Akkoord.** 1-gebaseerd zoals `qti-index`. Buiten bereik is de waarde NULL, dus wordt het element genegeerd (§7.30), met een melding voor de auteur. `index` mag een variabelenaam zijn. Bij multiple heeft `index` geen betekenis (alleen ordered, §7.30.9): negeren en melden. |
| 9 | Delimiter letterlijk, zonder extra spatie; record zonder `field` als naam, indicator en waarde, gescheiden door de delimiter | **Akkoord.** De volgorde van de recordvelden is de volgorde in de waarde. Een onbekend `field` levert NULL op, dus negeren en melden. |
| 10 | Niet-getallen: string en identifier als tekst, boolean `true/false`, pair `A B`, point `x y`, uri en file als tekst; NULL en lege string negeren | **Deels anders.** Uri en file zijn volgens de spec een **bedieningselement** (link of "open file"), geen kale tekst. `parts` moet ze dus herkenbaar teruggeven (bijvoorbeeld `kind: 'uri'`/`'file'`), zodat de weergave een link maakt. De tekst blijft de URI of de bestandsnaam. De rest is akkoord. Een lege string telt als NULL (info §2.11, ADR 0018). |
| — | Opdrachttekst "field-separator" | Het attribuut heet `field` (§7.30.11) en kiest een veld. Het scheidingsteken is `delimiter`. |

## Punt 1: geen `format`
De spec zegt niet hoe een getal zonder `format` wordt opgemaakt. C kent geen standaard, en
`%g` (precisie 6) verliest stil cijfers: 1234567.5 wordt `1.23457e+06`, en 3.14159265 wordt
`3.14159`. Dat is voor een kandidaat misleidend.

- **Integer** wordt decimaal opgemaakt, zoals `%i`, zodat `base` werkt.
- **Float (en duration)** krijgt de kortste decimale vorm die terug naar dezelfde double leidt.
  Dat zijn de regels van ECMAScript Number::toString: vast voor 10⁻⁶ ≤ |x| < 10²¹, daarbuiten
  met exponent als `1.5e+21`. Zo geeft 2.5 "2.5", 1234567.5 "1234567.5" en 0.1 "0.1".
- **`power-form`** geldt ook voor die exponentvorm.
- **Op de 1EdTech-lijst**: de default-opmaak zonder `format`. Ook de zin bij `power-form`
  ("rendered using the e or E format") zou als default gelezen kunnen worden, maar dat strookt
  niet met `format`.

## Gevolgen
model-dev past `printed-variable.ts` en `test/printed-variable.test.ts` aan:
- punt 1 (default voor floats);
- punt 6 (geen melding bij een integer met een float-code);
- punt 5 (trailing zeros bij `r/R`, maximale precision 100);
- punt 8 (`index` bij multiple);
- punt 10 (uri/file als `parts` met soort);
- het kopcommentaar verwijst naar dit ADR.
