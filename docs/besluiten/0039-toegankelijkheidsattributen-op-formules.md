# 0039 — Toegankelijkheidsattributen op een formule: een omhullende `span`

Datum: 2026-12-04 · Status: besloten (2026-12-04) (spec-analist, op vraag van de lead)

Audit 2026-12-26 (66da0455): geldt (spec-interpretatie); de genoemde regels en tests zijn aanwezig. Zie `docs/team/adr-audit-2026-12-26.md`.

Bron: stap 7, alle drie de ontwerpen (ontwerp 3 bevinding 3); ADR 0019 punt 5 ("uitspraak via
aria-label/data-ssml op een omhullend element"). Zie
`docs/ontwerpen/07-toegankelijkheid/jury-anon/spec-oordeel.md`.

## Wat de spec zegt
- QTI 3.0.1 importeert de MathML 3-XSD. Op `m:math` staan alleen MathML-attributen
  (`math.attributes`: o.a. `id`, `class`, `style`, `display`, `alttext`, `altimg`) en attributen
  uit een **andere** namespace (`mathml3-common.xsd`, `CommonAtt`: `anyAttribute
  namespace="##other"`). `data-qti-suppress-tts`, `data-ssml`, `data-catalog-idref`, `aria-*` en
  `role` hebben geen namespace en zijn dus **ongeldig op `m:math`**.
  Nagerekend: `<math data-qti-suppress-tts="all">` en `<math aria-label="…">` worden door libxml2
  en Xerces afgewezen; dezelfde `math` in een `span` (ook met `display="block"`) of `div` met het
  attribuut is geldig.
- `data-qti-suppress-tts` geldt voor "the associated content", en "Sub-elements should NOT
  contradict higher-level elements on whether the content should be read or not read out loud"
  (`info§5.20.9`). Een attribuut op een element om de formule geldt dus voor de hele formule.
- `data-ssml` "is recommended only for elements containing text, ideally words, numbers or short
  phrases" (data-ssml 1.0 §4.1): een aanbeveling, geen verbod.
- `impl` §5.2 kent een voorleestekst via een kaart `spoken`; dat werkt op elk element met
  `data-catalog-idref`.

## Voorstel
1. **Nooit op `m:math`.** Elk QTI-attribuut dat de auteur op een formule zet
   (`data-qti-suppress-tts`, `data-ssml`, `data-catalog-idref`, `aria-*`, `role`, `lang`) komt op
   een `span` direct om de `math`. Altijd `span`, ook bij `display="block"`: dan blijft de plek in
   de tekst gelijk en hoeft de editor geen alinea te splitsen.
2. **Herkennen.** Een `span` waarvan de enige inhoud (witruimte niet meegerekend) één `m:math` is,
   toont de editor als "de formule"; zijn attributen staan in Properties van de formule. Dat geldt
   ook voor gelezen materiaal.
3. **Opruimen.** Haalt de auteur het laatste attribuut weg en heeft de span verder niets (geen
   `id`, `class` of ander attribuut), dan verdwijnt de span. Een span met een `id` waar iets naar
   verwijst (`aria-describedby`, `data-catalog-idref`) blijft.
4. **Niet tegenspreken.** Binnen de formule biedt de editor geen eigen voorleesinstelling aan; een
   formule in een element met `all` kan geen "read aloud" krijgen (keuze uitgeschakeld met reden,
   `info§5.20.9`).
5. **Uitspraak van een formule.** De editor biedt voor formules de kaart `spoken` aan ("Text to
   read aloud"), niet `data-ssml`. Gelezen `data-ssml` op zo'n span blijft staan en is bewerkbaar.
6. **Wat MathML zelf heeft** (`alttext`, `altimg`) bewaart de editor; `alttext` is instelbaar in
   Properties van de formule onder *MathML*. Welke van `alttext` en `aria-label` op de span
   hulpmiddelen beter voorlezen, is een WAI-ARIA-vraag buiten QTI; die ligt bij de agent
   `toegankelijkheid`.

## Gevolgen
- Model en serializer: `checkSerializable` meldt een niet-MathML-attribuut zonder namespace op
  `m:math` (nu vangt alleen de XSD-validator het).
- Plakken van MathML met zulke attributen (bijv. uit een webpagina): het attribuut verhuist naar
  een span, met melding.

## Aanvulling 2026-12-04: de kaart `spoken` en `data-reading-type`

Aanleiding: spec-check van `readAs` (`packages/qti-model/src/read-as.ts`).

**Wat de spec zegt.**
- Een kaart `spoken` komt in twee rollen voor. Als **aanvulling**: "Add supplemental content to be read
  aloud by referencing a catalog" (`impl` §5.2.1, §5.2.7.6). Als **alternatief** voor de inhoud zelf:
  ingesproken audio in een `spoken`-kaart, als vervanging van wat de stem anders voorleest (`impl`
  §5.2.8.3). Welke rol een kaart heeft, **legt de spec niet vast**.
- Beide voorbeelden zetten de inhoud per lezer in een `qti-card-entry` met
  `data-reading-type="computer-read-aloud"` of `"screen-reader"` (`impl` §5.2.7.6, §5.2.8.3). Het
  `spoken`-support van de PNP heeft beide reading-types (`impl` §5.2.1.1).

**Besluit.**
1. Bij een **formule** (punt 5) is de `spoken`-kaart een alternatief: de stem zegt de kaarttekst in
   plaats van de formule. Volgorde: kaart `spoken`, dan `alttext`, dan de tekst van de MathML-tokens.
   Dat is wat `readAs` doet.
2. Bij **andere inhoud** leest `readAs` de kaart ook als alternatief. Dat is een lezing, want de spec
   onderscheidt de twee rollen niet in de XML. De editor noemt de kaart daarom "Text to read aloud
   instead". Een kaart die als aanvulling bedoeld was (§5.2.7.6), toont Simulate PNP dus als
   vervanging. Op de 1EdTech-lijst.
3. **Keuze van de entry** binnen een `spoken`-kaart, in deze volgorde:
   - eerst `data-reading-type` gelijk aan de lezer;
   - dan een entry zonder `data-reading-type`;
   - daarbinnen de bestaande volgorde: `xml:lang`, dan `default="true"`, dan de eerste.

   Een entry met het andere reading-type wordt nooit gekozen. Een kaart of entry zonder
   `data-reading-type` geldt voor **beide** lezers, ook `screen-reader`.
4. Catalogi erven niet: een kaart hoort bij het element met `data-catalog-idref`. Een nakomeling met
   een eigen verwijzing heeft zijn eigen kaarten. De spec beschrijft geen overerving (`impl`
   §3.7.10.2); dit volgt uit het verwijzen zelf.
