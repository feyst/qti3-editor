# 0008 — Dekkingstest per declaratie en matrix per categorie

Datum: 2026-11-26 · Status: besloten (lead, op advies van de qti-spec-analist)

Audit 2026-12-26 (66da0455): geldt; aangevuld door ADR 0076 (tabel G). Zie `docs/team/adr-audit-2026-12-26.md`.

## Context
De dekkingsmatrix heeft 7279 attribuutrijen, waarvan 5499 `role`/`aria-*`: dezelfde attributen,
één keer gedeclareerd in een basistype (`ARIABaseDType` e.d.), op vrijwel elk element. Eén
`uiLocation` per (element, attribuut) zou duizenden identieke verwijzingen vragen. Daarnaast was
`matrix.json` 5,6 MB in één bestand, slecht te reviewen.

## Keuze
1. **Groeperen via `declaredIn` mag.** Een attribuutrij telt als gedekt als zij zelf een
   `uiLocation` heeft, óf als er een generieke dekking is voor de combinatie
   (`declaredIn`, `attribute`). Eén generiek control (bijv. het ARIA-paneel) dekt zo een globaal
   attribuut voor alle elementen die het via dat type krijgen. Hetzelfde geldt voor `tests`.
   Generieke dekkingen staan in de index (`spec/coverage/index.json`, sectie `shared`, nog aan te
   maken door de matrix-bijhouder) met `declaredIn`, `attribute`, `uiLocation`, `tests`.
2. **Uitzondering:** als een element voor een geërfd attribuut een eigen betekenis of beperking
   heeft (bijv. `role` op `h1`, regel ARIA-02; `class` met shared-vocabulary-klassen die per
   interactie verschillen), krijgt die rij een eigen `uiLocation`.
3. **Matrix per categorie:** `spec/coverage/index.json` (metadata, samenvatting, content sets,
   bestandslijst) plus `spec/coverage/<categorie>.json` per categorie. De generator bewaart de
   handmatige velden per `id` en `--check` controleert alle bestanden.

## Gevolgen
- De dekkingstest (conformance-tester) leest alle categoriebestanden plus de generieke
  dekkingen; hij meldt per categorie het percentage en faalt na de opbouwfase op elke rij zonder
  dekking.
- `docs/specs/04-qti3-scope.md` beschrijft dit; zie daar.

## Aanvulling: gedeelde UI-dekking telt alleen waar een auteur bij kan (2026-12-26)
- **Aanleiding.** Het rapport gaf 100% UI, maar 1961 attribuutrijen telden mee via een gedeeld control dat
  op dat element nergens te vinden was: tekstopmaak (`strong`, `em`, `a`, ...), losse antwoorden en
  gebieden, de vraagtekst (`qti-prompt`), regeleinden, ruby-delen, instructies van een toets en
  `div`/`section`/`article`. Werkelijk instelbaar was ongeveer 70% van alle rijen.
- **Regel.** Een gedeelde `uiLocation` telt alleen voor een element dat in `spec/coverage/reach.json` staat.
  Voor `tests` verandert er niets.
- **Meting.** `apps/web/src/shell/attributes/attributeReach.test.tsx` loopt voorbeelditems langs zoals een
  auteur dat doet, zet via het echte paneel een `id`, kijkt in de opgeslagen XML welk element het kreeg en
  noteert welke attributen daar een control hebben. De test faalt als een element een attribuut mist of als
  `reach.json` niet klopt. Bijwerken: `UPDATE_REACH=1 pnpm exec vitest run attributeReach` in `apps/web`.
  Het schrijven zelf is alleen met `id` gemeten; de andere rijen gaan door dezelfde schrijfroute.
- **De ontbrekende plekken** zitten nu in dezelfde lijst, *Properties › More › Attributes › Set attributes
  of*: de opmaak en het regeleinde bij de cursor, en de delen van een vraag of ruby. Een wijziging aan
  opmaak geldt voor het hele opgemaakte stuk, ook als er andere opmaak in begint.
- **Schrijven van opmaak.** De opmaak die het langst doorloopt, komt buitenaan, en bij overlap houdt alleen
  het eerste stuk het `id`. Anders zou `<em id="e">een <strong>twee</strong></em>` het `id` drie keer
  schrijven, en dat is geen geldige XML (`xs:ID`).
- **Eén plek in het paneel** (26-12-2026, bij het samenvoegen met [ADR 0076](0076-dekkingsuitzonderingen-tabel-g.md)).
  Tabel G had voor een deel van dezelfde attributen eigen secties: *Attributes of the formatting* in Properties en
  *Attributes of a part* in Properties › Accessibility. Beide zijn vervallen; opmaak en delen van een vraag staan
  alleen in *Set attributes of*. Die lijst biedt alle geërfde attributen (ook role, aria-live, id en data-\*, die
  tabel G bij (c) hield, en lang, dir en data-ssml die daar onder Accessibility stonden), en `reach.json` meet het.
  Daarmee vervallen de `excludes` en de uitzonderingsrijen van tabel G. De subset-secties van tabel G voor
  qti-position-object-interaction en qti-stimulus-body blijven.
