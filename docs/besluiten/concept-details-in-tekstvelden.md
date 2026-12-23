# ADR-concept: blokinhoud (details) in tekstvelden van de pagina

Status: concept, wacht op akkoord architect. Nummer toe te kennen door de architect.
Auteur: frontend-editor. Bouwt pas na akkoord.

## Vraag

Mag `details` (Collapsible text) staan in `figcaption`, `caption` van een tabel, `qti-prompt` en
`qti-simple-choice`, en gaat er iets verloren als een item dat bevat wordt geopend?

## Bevinding 1: er gaat niets verloren

Test `packages/editor/test/detailsInTextFields.test.ts` (4 gevallen, groen, XSD-geldig, ASI 3.0.1):
een item met `<details><summary>..</summary><p>..</p></details>` in elk van de vier velden gaat
via `initialDoc` en `writeItem` zonder verlies terug.

- `figcaption` en `caption`: het schema is `inline*`; `details` wordt een `opaque_inline`-atoom
  met de XML ongewijzigd (mapping.ts `inlineFrom`). Lossless, maar de docent kan het niet bewerken
  en het atoom staat inline terwijl de XML een blok is.
- `qti-prompt` en `qti-simple-choice`: het invoerveld in de node view wordt `readOnly` zodra de
  inhoud niet platte tekst is (`isPlainText`), de XML blijft in het node-attribuut. Lossless, maar
  het veld is dan niet te bewerken.

Dus geen fout met voorrang; wel een beperking: bestaande details in deze velden zijn alleen te
lezen.

## Bevinding 2: wat de XSD toestaat

`details` is toegestaan in de contentbodies van figcaption (BaseHTML5Flow), caption, Prompt,
SimpleChoice, SimpleAssociableChoice, LI, DD, TDH, Div, Figure, BlockQuote en meer. Alle vier de
velden dragen dus volgens de XSD blokinhoud (flow), niet alleen inline.

## Voorstel (niet bouwen vóór akkoord)

Niveau A, klein: Collapsible text blijft alleen in blokcontexten (nu zo: `collapsibleNotHere`).
Bestaande details in de vier velden blijven read-only atoom/veld. Geen schemawijziging.

Niveau B, volledig: velden mogen blokinhoud dragen.
- `figcaption` en `table_caption`: `content: '(paragraph | details_block)+'`-achtig (flow i.p.v.
  `inline*`); de eerste alinea blijft de gewone bijschrifttekst. Gevolg: `Mapping` moet een
  bijschrift met alleen tekst blijven schrijven als `<figcaption>tekst</figcaption>` (geen `<p>`
  introduceren), anders verandert de round-trip van bestaande items. Regel: een enkele alinea
  zonder attributen schrijft terug als kale tekst.
- `qti-prompt`/`qti-simple-choice`: nu `input`-velden in node views, geen PM-inhoud. Blokinhoud vraagt
  een geneste editor (contenteditable in de node view) of een apart dialoog. Grote ingreep, raakt
  toetsenbord (Tab-volgorde), a11y en alle interactiekinds.
- Round-trip: lossless-regel blijft: wat niet bewerkt wordt, wordt byte-voor-byte teruggeschreven.
- UI-control-id's en UI-tot-XML-tests komen er voor elk veld bij; matrix-regels voor `details` in
  figcaption/caption/prompt/simple-choice krijgen status "UI" in plaats van "gelezen en bewaard".

## Aanbeveling

Niveau A nu (staat al), niveau B voor `figcaption` en `caption` als vervolg (beperkt: schema + mapping
+ tests), niveau B voor prompt en keuzes alleen als de architect de geneste editor in node views wil.

## Vragen aan de architect

1. Akkoord met niveau A als huidige stand, en B voor figcaption/caption?
2. Prompt en keuzes: geneste editor, dialoog of read-only laten?
3. Mag een kale tekst in figcaption/caption terugschrijven zonder `<p>` (round-trip-regel hierboven)?
