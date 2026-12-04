# 0039 — Toegankelijkheidsattributen op een formule: een omhullende `span`

Datum: 2026-12-04 · Status: besloten (2026-12-04) (spec-analist, op vraag van de lead)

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
